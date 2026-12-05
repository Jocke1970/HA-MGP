"""Data coordinator for the MotoGP Sensor integration."""

from __future__ import annotations

import copy
import logging
from collections import deque
from datetime import datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import MotogpApiClient, MotogpApiError
from .api_diagnostics import PulseliveDiagnostics
from .api_event_archive import PulseliveEventArchive, DiagnosticArchiveError
from .timing_capture import TimingCapture
from .session_lap_archive import ArchiveError, SessionLapArchive
from .session_status_overlay import observe_session_status, refreshed_results_statuses
from .qualifying_grid import q1_eliminated_rows
from .weather_conditions import select_session_weather, observe_weather_report
from .openmeteo_weather import circuit_location, forecast_parameters, normalise_forecast
from .broadcast_schedule import broadcast_schedule_rows, results_sessions_for_event
from .schedule_time import (
    canonical_time_zone,
    scheduled_session_start_near,
    session_wall_time_to_utc,
)
from .const import (
    DOMAIN,
    EVENT_LIVE_TIMING_OFFLINE,
    EVENT_LIVE_TIMING_ONLINE,
    EVENT_MOTOGP,
    EVENT_RACE_WEEK_ENDED,
    EVENT_RACE_WEEK_STARTED,
    EVENT_SESSION_CANCELLED,
    EVENT_SESSION_DELAYED,
    EVENT_SESSION_FINISHED,
    EVENT_SESSION_IN_PROGRESS,
    EVENT_SESSION_RED_FLAG,
    LIVE_POLLING_ACTIVE,
    LIVE_POLLING_IDLE,
    LIVE_POLLING_PRESTART,
    LIVE_POLLING_STANDBY,
    LIVE_SOURCE_AUTO,
    LIVE_SOURCE_OFFICIAL,
    LIVE_SOURCE_PULSELIVE,
    GRID_RECORDS_REFRESH_INTERVAL,
    STATIC_REFRESH_INTERVAL,
    WEATHER_REFRESH_INTERVAL,
)
from .helpers import (
    EVENT_WINDOW_GRACE,
    aggregate_constructor_standings,
    events_to_calendar,
    find_next_event,
    is_race_week,
    parse_api_date,
    parse_classification,
    parse_live_timing,
    parse_standings,
    add_official_standings_colors,
)

_LOGGER = logging.getLogger(__name__)

# Session types, best race first (used to pick "the race" of a weekend).
RACE_SESSION_PRIORITY = ("RAC", "SPR")
LIVE_SESSION_STATUS_IDS = frozenset({"I", "S", "R", "D"})


class MotogpCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """Fetch and hold MotoGP live and static data."""

    def __init__(
        self,
        hass: HomeAssistant,
        api: MotogpApiClient,
        live_source: str,
        race_week_start_day: str,
        enabled_sensors: list[str],
    ) -> None:
        """Initialize the coordinator."""
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=LIVE_POLLING_IDLE,
        )
        self.api = api
        self._standings_store = Store(hass, 1, f"{DOMAIN}.standings")
        self._standings_cache: dict[str, Any] | None = None
        self.api_diagnostics = PulseliveDiagnostics()
        self.timing_capture = TimingCapture(hass.config.path('motogp_data'))
        self._api_event_archive = PulseliveEventArchive(hass.config.path("motogp_data"))
        # Backend-owned archive: no UI, sensor-property or helper dependency.
        self._session_lap_archive = SessionLapArchive(hass.config.path("motogp_data"))
        self.live_source = live_source
        self.race_week_start_day = race_week_start_day
        self.enabled_sensors = set(enabled_sensors)
        self.device_id: str | None = None
        self.no_spoiler = False
        self._race_week = False

        self._last_static_refresh: datetime | None = None
        self._last_grid_records_refresh: datetime | None = None
        self._last_weather_refresh: datetime | None = None
        self._last_openmeteo_refresh: datetime | None = None
        self._openmeteo_event_id: str | None = None
        self._last_live_poll_at: datetime | None = None
        self._prev_live_online: bool | None = None
        self._prev_session_status: str | None = None
        # Keep recently finished matching sessions on a bounded refresh cadence
        # long enough to receive final rider corrections after the chequered flag.
        self._last_raw_session_key: tuple[str, str, str] | None = None
        self._last_raw_session_status: str | None = None
        self._finish_refresh_key: tuple[str, str, str] | None = None
        self._finish_refresh_until: datetime | None = None
        self._prev_race_week: bool | None = None
        self._status_event_id: str | None = None
        self._observed_session_status: dict[str, dict[str, dict[str, str]]] = {}

        # TV-sync buffer. Raw live snapshots are retained here and the
        # coordinator exposes a snapshot from N seconds ago.
        self._live_history: deque[tuple[datetime, dict[str, Any]]] = deque()
        self._tv_delay_seconds = 0
        self._tv_delay_effective_seconds = 0
        self._tv_delay_ready = True

        self.static: dict[str, Any] = {
            "season": None,
            "events": [],
            "calendar": [],
            "next_event": None,
            "rider_standings": [],
            "rider_standings_by_category": {},
            "constructor_standings": [],
            "last_race_results": [],
            "start_grids": {},
            "entry_lists": {},
            "next_weekend_api_status": {},
            "qualifying_q1_eliminated": {},
            "records_by_category": {},
            "records_session_by_category": {},
            "categories": [],
            "weekend_sessions": [],
            "weekend_sessions_all": [],
            "session_status_by_category": {},
            "schedule_categories": [],
            "track_weather": None,
            "openmeteo_forecast": None,
        }

    # ── Public helpers for entities ─────────────────────────────────────────
    @property
    def live_data(self) -> dict[str, Any] | None:
        """Return the parsed live timing payload (or None)."""
        data = self.data.get("live") if self.data else None
        return data

    @property
    def live_online(self) -> bool:
        """True when a live timing feed is currently reachable."""
        return bool(self.data and self.data.get("live_online"))

    @property
    def session_in_progress(self) -> bool:
        """True when the current session is in progress."""
        live = self.live_data
        if not live:
            return False
        return live.get("session_status_id") in LIVE_SESSION_STATUS_IDS

    @property
    def race_week(self) -> bool:
        """True when we are inside the current race week window."""
        return self._race_week

    @property
    def live_poll_at(self) -> datetime | None:
        """Timestamp of the most recent successful live timing poll."""
        return self._last_live_poll_at

    def _fire_event(self, event_type: str) -> None:
        """Fire a MotoGP device event on the HA bus."""
        if not self.device_id:
            return
        self.hass.bus.async_fire(
            EVENT_MOTOGP,
            {"device_id": self.device_id, "type": event_type},
        )
        _LOGGER.debug("Fired MotoGP event: %s", event_type)

    # ── TV delay / broadcast sync ───────────────────────────────────────────
    def _read_tv_delay_seconds(self) -> int:
        """Read the requested broadcast delay from the HA helper."""
        state = self.hass.states.get("input_number.motogp_tv_delay_seconds")
        if state is None:
            return 0

        try:
            value = int(round(float(state.state)))
        except (TypeError, ValueError):
            return 0

        return max(0, min(value, 300))

    def _apply_tv_delay(
        self,
        raw_live: dict[str, Any] | None,
        now: datetime,
    ) -> dict[str, Any] | None:
        """Return live timing delayed to approximately match the TV feed."""
        requested = self._read_tv_delay_seconds()
        self._tv_delay_seconds = requested

        # Keep pristine parsed snapshots in the history.
        if raw_live is not None:
            self._live_history.append(
                (now, copy.deepcopy(raw_live))
            )

        # Keep enough history for the maximum useful delay plus margin.
        keep_seconds = max(600, requested + 180)
        cutoff = now - timedelta(seconds=keep_seconds)

        while self._live_history and self._live_history[0][0] < cutoff:
            self._live_history.popleft()

        if requested <= 0:
            self._tv_delay_effective_seconds = 0
            self._tv_delay_ready = True

            if raw_live is None:
                return None

            result = copy.deepcopy(raw_live)
            result["tv_delay_seconds"] = 0
            result["tv_delay_effective_seconds"] = 0
            result["tv_delay_ready"] = True
            return result

        if not self._live_history:
            self._tv_delay_effective_seconds = 0
            self._tv_delay_ready = False
            return None

        target = now - timedelta(seconds=requested)

        selected_time = None
        selected_live = None

        # Newest snapshot at or before the target time.
        for snapshot_time, snapshot in reversed(self._live_history):
            if snapshot_time <= target:
                selected_time = snapshot_time
                selected_live = snapshot
                break

        # Immediately after startup there may not yet be enough buffered
        # history. Expose the oldest available sample and flag warm-up.
        ready = selected_live is not None

        if selected_live is None:
            selected_time, selected_live = self._live_history[0]

        effective = max(
            0,
            int(round((now - selected_time).total_seconds())),
        )

        self._tv_delay_effective_seconds = effective
        self._tv_delay_ready = ready

        result = copy.deepcopy(selected_live)
        result["tv_delay_seconds"] = requested
        result["tv_delay_effective_seconds"] = effective
        result["tv_delay_ready"] = ready

        return result

    # ── Update loop ─────────────────────────────────────────────────────────
    async def _async_update_data(self) -> dict[str, Any]:
        """Fetch the latest data."""
        now = dt_util.utcnow()

        # 1. Live timing (with source fallback)
        live: dict[str, Any] | None = None
        payload: dict[str, Any] | None = None
        live_online = False
        try:
            payload = await self.api.async_get_live_timing(self.live_source)
            live = parse_live_timing(payload)
            live_online = True
            self._last_live_poll_at = dt_util.utcnow()
        except MotogpApiError as err:
            _LOGGER.debug("Live timing failed on %s: %s", self.live_source, err)
            if self.live_source in (LIVE_SOURCE_AUTO, LIVE_SOURCE_OFFICIAL):
                try:
                    payload = await self.api.async_get_live_timing(LIVE_SOURCE_PULSELIVE)
                    live = parse_live_timing(payload)
                    live_online = True
                    self._last_live_poll_at = dt_util.utcnow()
                except MotogpApiError as err2:
                    _LOGGER.debug("Live timing fallback failed: %s", err2)

        # 2. Static data refresh (throttled)
        if (
            self._last_static_refresh is None
            or now - self._last_static_refresh >= STATIC_REFRESH_INTERVAL
        ):
            try:
                await self._async_refresh_static(now)
                self._last_static_refresh = now
            except MotogpApiError as err:
                _LOGGER.warning("Static data refresh failed: %s", err)

        # 2a. Weekend start grid + records (5-minute cache).
        if (
            self.static.get("next_event") is not None
            and (
                self._last_grid_records_refresh is None
                or now - self._last_grid_records_refresh
                >= GRID_RECORDS_REFRESH_INTERVAL
            )
        ):
            try:
                await self._async_refresh_grid_records(now)
                self._last_grid_records_refresh = now
            except MotogpApiError as err:
                _LOGGER.debug(
                    "Grid/records refresh failed: %s",
                    err,
                )

        # 2a2. Independent model forecast (never blocks live timing).
        # Refresh at most every 30 minutes on race weekends, otherwise 3 h.
        event = self.static.get("next_event")
        event_id = str(event.get("id") or "") if isinstance(event, dict) else ""
        if event_id != (self._openmeteo_event_id or ""):
            self.static["openmeteo_forecast"] = None
            self._openmeteo_event_id = event_id
            self._last_openmeteo_refresh = None
        forecast_interval = timedelta(minutes=30) if self._race_week else timedelta(hours=3)
        if event_id and (self._last_openmeteo_refresh is None or
                         now - self._last_openmeteo_refresh >= forecast_interval):
            self._last_openmeteo_refresh = now
            try:
                await self._async_refresh_openmeteo(now)
            except (MotogpApiError, ValueError, TypeError) as err:
                _LOGGER.debug("Open-Meteo forecast unavailable: %s", err)

        # 2b. Track/weather conditions for the active session.
        if (
            live is not None
            and live.get("session_status_id") in LIVE_SESSION_STATUS_IDS
            and (
                self._last_weather_refresh is None
                or now - self._last_weather_refresh >= WEATHER_REFRESH_INTERVAL
            )
        ):
            await self._async_refresh_live_conditions(live, now)
            self._last_weather_refresh = now

        # A final race result can arrive after the first FINISHED status.
        # The public feed must keep being checked briefly; otherwise a 5-minute
        # idle interval outlives the UI's post-finish settling window.
        raw_key = None
        raw_status = None
        if isinstance(live, dict):
            parts = tuple(str(live.get(field) or "") for field in
                          ("event_id", "category", "session_id"))
            raw_key = parts if all(parts) else None
            raw_status = str(live.get("session_status_id") or "").upper()
        if raw_key != self._last_raw_session_key:
            self._finish_refresh_key = None
            self._finish_refresh_until = None
        if (raw_key and raw_status in ("F", "C") and
            self._last_raw_session_key == raw_key and
            self._last_raw_session_status in LIVE_SESSION_STATUS_IDS):
            self._finish_refresh_key = raw_key
            self._finish_refresh_until = now + timedelta(minutes=4)
        if raw_key:
            self._last_raw_session_key = raw_key
            self._last_raw_session_status = raw_status

        # Apply broadcast delay only to the exposed live snapshot.
        # Polling activity still follows the real/raw feed so the history
        # continues to be sampled quickly while a session is active.
        raw_live = live
        live = self._apply_tv_delay(raw_live, dt_util.utcnow())
        # A Results timetable can remain NOT-STARTED after a restarted race.
        # Remember only observed, TV-delayed timing statuses for the current
        # event/class/pass. The frontend can then distinguish Finished from a
        # passed wall-clock start without inventing the missing transition.
        current_event = self.static.get("next_event")
        current_event_id = (
            str(current_event.get("id") or "")
            if isinstance(current_event, dict) else ""
        )
        if current_event_id != self._status_event_id:
            self._status_event_id = current_event_id
            self._observed_session_status = {}
        if live is not None and live.get("tv_delay_ready") is True:
            self._observed_session_status = observe_session_status(
                self._observed_session_status,
                live,
                current_event,
                self.static.get("weekend_sessions_all"),
            )
        self.static["session_status_by_category"] = self._observed_session_status
        # Reuse the current polling cadence; never add a capture-only API poll.
        # Sector-shaped raw keys are retained only when the TV delay is zero.
        capture_rows = self.timing_capture.observe(
            live, dt_util.utcnow(),
            raw=payload if live is not None and
                self._tv_delay_effective_seconds == 0 and
                live.get("tv_delay_ready") is True and
                isinstance(payload, dict) else None,
            auto=not self.no_spoiler,
        )
        if capture_rows and not self.no_spoiler:
            try:
                await self.hass.async_add_executor_job(
                    self.timing_capture.write, capture_rows
                )
            except (OSError, ValueError) as err:
                _LOGGER.warning("Timing capture write failed: %s", err)
                self.timing_capture.stop()
        if self.no_spoiler:
            self.timing_capture.stop()
        diagnostic_events = self.api_diagnostics.observe(live, live_online, dt_util.utcnow())
        if diagnostic_events:
            try:
                await self.hass.async_add_executor_job(
                    self._api_event_archive.append, diagnostic_events
                )
            except (DiagnosticArchiveError, OSError, ValueError) as err:
                _LOGGER.warning("Pulselive diagnostic archive write failed: %s", err)

        # Archive ONLY a validated, coordinator-exposed TV-delayed sample.
        # Do not record raw_live or an unready warm-up sample.
        if live is not None and live.get("tv_delay_ready") is True:
            season = self.static.get("season")
            year = season.get("year") if isinstance(season, dict) else None
            if year is not None:
                try:
                    await self.hass.async_add_executor_job(
                        self._session_lap_archive.observe, live, int(year)
                    )
                except (ArchiveError, OSError, ValueError, TypeError) as err:
                    _LOGGER.warning("MotoGP lap archive write failed: %s", err)
        # 3. Detect state transitions and fire events
        # MOTOGP_POSTRACE_ADVANCE_V1
        self._advance_after_final_motogp_race(live, now)

        self._detect_transitions(live, live_online, now)

        # 4. Adapt polling interval to session activity
        active = (
            live_online
            and raw_live is not None
            and raw_live.get("session_status_id") in LIVE_SESSION_STATUS_IDS
        )
        prestart = (
            live_online
            and not active
            and scheduled_session_start_near(
                self.static.get("weekend_sessions_all"),
                now,
                before=timedelta(minutes=5),
                after=timedelta(minutes=10),
            )
        )
        standby = (
            live_online
            and not active
            and not prestart
            and scheduled_session_start_near(
                self.static.get("weekend_sessions_all"),
                now,
                before=timedelta(minutes=0),
                after=timedelta(minutes=30),
            )
        )
        settling = (
            raw_key is not None and raw_status in ("F", "C")
            and raw_key == self._finish_refresh_key
            and self._finish_refresh_until is not None
            and now < self._finish_refresh_until
        )
        if active:
            self.update_interval = LIVE_POLLING_ACTIVE
        elif settling:
            self.update_interval = LIVE_POLLING_PRESTART
        elif prestart:
            self.update_interval = LIVE_POLLING_PRESTART
        elif standby:
            self.update_interval = LIVE_POLLING_STANDBY
        else:
            self.update_interval = LIVE_POLLING_IDLE

        return {"live": live, "live_online": live_online}

    async def _async_refresh_openmeteo(self, now: datetime) -> None:
        """Refresh only the verified circuit for the selected weekend."""
        event = self.static.get("next_event")
        if not isinstance(event, dict) or not event.get("id"):
            return
        circuit = event.get("circuit")
        name = circuit.get("name") if isinstance(circuit, dict) else circuit
        location = circuit_location(name)
        if location is None:
            _LOGGER.debug("Open-Meteo: no verified coordinates for %s", name)
            return
        data = await self.api.async_get_openmeteo(forecast_parameters(location))
        forecast = normalise_forecast(
            data, event_id=str(event["id"]), circuit=location,
            sessions=self.static.get("weekend_sessions_all") or [], fetched_at=now,
        )
        self.static["openmeteo_forecast"] = forecast

    async def _async_refresh_live_conditions(
        self, live: dict[str, Any], now: datetime,
    ) -> None:
        """Refresh matching Results API session report; not proven live weather."""
        event = self.static.get("next_event")
        if not isinstance(event, dict) or not event.get("id"):
            return
        category_name = str(live.get("category") or "").strip()
        shortname = str(live.get("session_shortname") or "").strip().upper()
        if not category_name or not shortname:
            return
        category_uuid = next((
            str(c["id"]) for c in self.static.get("categories", [])
            if isinstance(c, dict) and c.get("id")
            and self._grid_records_category_name(c.get("name")) == category_name
        ), None)
        if not category_uuid:
            return
        event_uuid = str(event["id"])
        fetch_status = "ok"
        try:
            sessions = await self.api.async_get_sessions(event_uuid, category_uuid)
        except MotogpApiError as err:
            _LOGGER.debug("Live condition lookup failed: %s", err)
            sessions = None
            fetch_status = "error"
        report = select_session_weather(
            sessions, event_uuid=event_uuid, category_uuid=category_uuid,
            session_shortname=shortname,
        )
        if report is None and fetch_status == "ok":
            fetch_status = "no_data"
        observation = observe_weather_report(
            report, self.static.get("track_weather"), checked_at=now.isoformat(),
            event_uuid=event_uuid, category_uuid=category_uuid,
            session=shortname, status=fetch_status,
        )
        observation["category"] = category_name
        observation["session"] = shortname
        self.static["track_weather"] = observation

    @staticmethod
    def _grid_records_category_name(value: Any) -> str:
        raw = str(value or "").strip()
        lowered = raw.lower()

        if "motogp" in lowered:
            return "MotoGP"
        if "moto2" in lowered:
            return "Moto2"
        if "moto3" in lowered:
            return "Moto3"
        if "motoe" in lowered:
            return "MotoE"

        return raw

    @staticmethod
    def _normalize_grid(
        grid: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = []

        for item in grid:
            if not isinstance(item, dict):
                continue

            rider = item.get("rider")
            if not isinstance(rider, dict):
                rider = {}

            team = item.get("team")
            if not isinstance(team, dict):
                team = {}

            constructor = item.get("constructor")
            if not isinstance(constructor, dict):
                constructor = {}

            category = item.get("category")
            if not isinstance(category, dict):
                category = {}

            rider_country = rider.get("country")
            if not isinstance(rider_country, dict):
                rider_country = {}

            result.append(
                {
                    "position": item.get("qualifying_position")
                    or item.get("position"),
                    "time": item.get("qualifying_time")
                    or item.get("time")
                    or "",
                    "rider": rider.get("full_name") or "",
                    "number": rider.get("number"),
                    "nation": rider_country.get("iso") or "",
                    "team": team.get("name")
                    or item.get("team_name")
                    or "",
                    "constructor": constructor.get("name") or "",
                    "category": category.get("name") or "",
                }
            )

        result.sort(
            key=lambda x: (
                x.get("position") is None,
                x.get("position") or 999,
            )
        )
        return result

    @staticmethod
    def _normalize_records(
        records: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = []

        for item in records:
            if not isinstance(item, dict):
                continue

            rider = item.get("rider")
            if not isinstance(rider, dict):
                rider = {}

            rider_country = rider.get("country")
            if not isinstance(rider_country, dict):
                rider_country = {}

            best_lap = item.get("bestLap")
            if not isinstance(best_lap, dict):
                best_lap = item.get("best_lap")
            if not isinstance(best_lap, dict):
                best_lap = {}

            result.append(
                {
                    "type": item.get("type") or "",
                    "rider": rider.get("full_name") or "",
                    "number": rider.get("number"),
                    "nation": rider_country.get("iso") or "",
                    "time": best_lap.get("time") or "",
                    "lap": best_lap.get("number"),
                    "speed": item.get("speed") or "",
                    "year": item.get("year"),
                    "is_new_record": bool(
                        item.get("isNewRecord")
                        or item.get("is_new_record")
                    ),
                }
            )

        return result

    async def _async_refresh_grid_records(
        self,
        now: datetime,
    ) -> None:
        event = self.static.get("next_event")
        if not isinstance(event, dict) or not event.get("id"):
            return

        categories = self.static.get("categories", [])
        if not isinstance(categories, list) or not categories:
            return

        active_names = self.static.get("schedule_categories", [])
        if not isinstance(active_names, list):
            active_names = []

        grids: dict[str, list[dict[str, Any]]] = {}
        q1_eliminated: dict[str, list[dict[str, Any]]] = {}
        records_by_category: dict[str, list[dict[str, Any]]] = {}
        record_sessions: dict[str, dict[str, Any]] = {}

        for category in categories:
            if not isinstance(category, dict):
                continue

            category_uuid = category.get("id")
            category_name = self._grid_records_category_name(
                category.get("name")
            )

            if not category_uuid or not category_name:
                continue

            if active_names and category_name not in active_names:
                continue

            try:
                raw_grid = await self.api.async_get_grid(
                    event["id"],
                    category_uuid,
                )
                grids[category_name] = self._normalize_grid(raw_grid)
            except MotogpApiError as err:
                _LOGGER.debug(
                    "Grid refresh failed for %s: %s",
                    category_name,
                    err,
                )
                grids[category_name] = []

            try:
                sessions = await self.api.async_get_sessions(
                    event["id"],
                    category_uuid,
                )
            except MotogpApiError as err:
                _LOGGER.debug(
                    "Record sessions failed for %s: %s",
                    category_name,
                    err,
                )
                sessions = []

            # Stale Results sessions must not drive Q1, records or status for this GP.
            sessions, _ = results_sessions_for_event(sessions, event)
            # Reuse the existing 5-minute Results fetch to refresh published
            # schedule status without waiting for the 6-hour static refresh.
            self.static["weekend_sessions_all"] = refreshed_results_statuses(
                self.static.get("weekend_sessions_all", []), category_name, sessions
            )

            # Never expose classified Q1 eliminations during Q1 itself.
            # Only request them after this category's scheduled Q2 begins.
            # Q1->Q2 promotion rules come from the 2026 FIM regulations.
            q1_sessions = [
                sess for sess in sessions
                if isinstance(sess, dict) and str(sess.get("type") or "").upper() == "Q"
                and str(sess.get("number")) == "1" and sess.get("id")
            ]
            q2_sessions = [
                sess for sess in sessions
                if isinstance(sess, dict) and str(sess.get("type") or "").upper() == "Q"
                and str(sess.get("number")) == "2" and sess.get("id")
            ]
            if (
                category_name in ("MotoGP", "Moto2", "Moto3")
                and len(q1_sessions) == 1
                and len(q2_sessions) == 1
                and not self.no_spoiler
            ):
                q2 = q2_sessions[0]
                q2_start = parse_api_date(
                    session_wall_time_to_utc(
                        q2.get("date"), self.static.get("schedule_time_zone")
                    ) or q2.get("date")
                )
                if q2_start is not None and now >= q2_start:
                    try:
                        q1_payload = await self.api.async_get_classification(
                            q1_sessions[0]["id"]
                        )
                    except MotogpApiError as err:
                        _LOGGER.debug("%s Q1 classification unavailable: %s", category_name, err)
                    else:
                        q1_eliminated[category_name] = q1_eliminated_rows(
                            q1_payload, category_name,
                            self.static.get("rider_standings_by_category", {}).get(
                                category_name, []
                            ),
                        )

            eligible: list[dict[str, Any]] = []
            for sess in sessions:
                if not isinstance(sess, dict) or not sess.get("id"):
                    continue

                session_date = parse_api_date(
                    session_wall_time_to_utc(
                        sess.get("date"), self.static.get("schedule_time_zone")
                    )
                    or sess.get("date")
                )
                if session_date is not None and session_date > now:
                    continue

                eligible.append(sess)

            eligible.sort(
                key=lambda s: parse_api_date(
                    session_wall_time_to_utc(
                        s.get("date"), self.static.get("schedule_time_zone")
                    )
                    or s.get("date")
                )
                or now
            )

            records: list[dict[str, Any]] = []
            source_session: dict[str, Any] = {}

            for sess in reversed(eligible):
                try:
                    classification = await self.api.async_get_classification(
                        sess["id"]
                    )
                except MotogpApiError:
                    continue

                raw_records = classification.get("records", [])
                if not isinstance(raw_records, list) or not raw_records:
                    continue

                records = self._normalize_records(raw_records)
                source_session = {
                    "id": sess.get("id"),
                    "type": sess.get("type"),
                    "number": sess.get("number"),
                    "date": sess.get("date"),
                    "date_utc": session_wall_time_to_utc(
                        sess.get("date"), self.static.get("schedule_time_zone")
                    ),
                    "status": sess.get("status"),
                }
                break

            records_by_category[category_name] = records
            record_sessions[category_name] = source_session

        self.static["start_grids"] = grids
        self.static["qualifying_q1_eliminated"] = q1_eliminated
        self.static["records_by_category"] = records_by_category
        self.static["records_session_by_category"] = record_sessions

    # ── Static data ─────────────────────────────────────────────────────────
    async def _async_refresh_static(self, now: datetime) -> None:
        """Fetch season, events, standings and last race results."""
        # Season
        seasons = await self.api.async_get_seasons()
        # At year-end Pulselive may mark next year's season current before
        # any race has taken place. Keep the actual calendar year's complete
        # classification visible instead of prematurely switching the whole
        # integration to the coming season.
        # Retain the previous Results season through January every year.
        # Independent timing can still expose new-season TEST sessions.
        results_year = now.year - 1 if now.month == 1 else now.year
        year_season = next(
            (item for item in seasons
             if isinstance(item, dict) and type(item.get("year")) is int
             and item["year"] == results_year),
            None,
        )
        season = year_season or next(
            (item for item in seasons
             if isinstance(item, dict) and item.get("current")),
            next((item for item in seasons if isinstance(item, dict)), None),
        )
        season_uuid = season.get("id") if season else None
        self.static["season"] = season

        if not season_uuid:
            return

        # Category (MotoGP class)
        categories = await self.api.async_get_categories(season_uuid)
        self.static["categories"] = categories
        category = next(
            (c for c in categories if str(c.get("name", "")).startswith("MotoGP")),
            categories[0] if categories else None,
        )
        category_uuid = category.get("id") if category else None

        # Events + calendar
        events = await self.api.async_get_events(season_uuid)
        events = [e for e in events if isinstance(e, dict)]
        self.static["events"] = events
        self.static["calendar"] = events_to_calendar(events)
        self.static["next_event"] = find_next_event(events, now)

        # ── All-category weekend schedule ──
        self.static["next_weekend_api_status"] = {}
        self.static["weekend_sessions_all"] = []
        self.static["schedule_categories"] = []

        schedule_event = self.static.get("next_event")
        self.static["schedule_time_zone"] = None

        broadcast_event = None
        if isinstance(schedule_event, dict):
            broadcast_uuid = schedule_event.get("toad_api_uuid")
            if broadcast_uuid:
                try:
                    broadcast_event = await self.api.async_get_broadcast_event(
                        str(broadcast_uuid)
                    )
                except MotogpApiError as err:
                    _LOGGER.debug("Broadcast event timezone lookup failed: %s", err)
                else:
                    self.static["schedule_time_zone"] = canonical_time_zone(
                        broadcast_event.get("time_zone")
                    )

        def _schedule_category_name(value: Any) -> str:
            raw = str(value or "").strip()
            lowered = raw.lower()

            if "motogp" in lowered:
                return "MotoGP"
            if "moto2" in lowered:
                return "Moto2"
            if "moto3" in lowered:
                return "Moto3"
            if "motoe" in lowered:
                return "MotoE"

            return raw

        def _schedule_session_name(sess: dict[str, Any]) -> str:
            session_type = str(sess.get("type") or "").upper()
            session_number = sess.get("number")

            if session_type == "FP":
                return f"FP{session_number}" if session_number else "Free Practice"
            if session_type == "PR":
                return "Practice"
            if session_type == "Q":
                return f"Q{session_number}" if session_number else "Qualifying"
            if session_type == "SPR":
                return "Sprint"
            if session_type == "RAC":
                return "Race"
            if session_type == "WUP":
                return "Warm Up"

            return session_type or "Session"

        self.static["entry_lists"] = {}
        if schedule_event is not None:
            event_uuid = str(schedule_event.get("id") or "")
            self.static["next_weekend_api_status"] = {
                "event_id": event_uuid,
                "schedule": {"color": "yellow", "status": "preliminary", "reason": "schedule_pending"},
                "circuit": {"color": "yellow", "status": "preliminary", "reason": "track_variant_not_cross_checked"},
                "entry_list": {"color": "yellow", "status": "unavailable", "reason": "no_verified_event_entry_endpoint"},
            }
            schedule_errors = 0
            stale_results_rows = 0
            all_sessions: list[dict[str, Any]] = []
            seen_categories: list[str] = []

            for schedule_category in categories:
                if not isinstance(schedule_category, dict):
                    continue

                schedule_category_uuid = schedule_category.get("id")
                schedule_category_name = _schedule_category_name(
                    schedule_category.get("name")
                )

                if not schedule_category_uuid or not schedule_category_name:
                    continue

                # An entrant list is not available from a verified Results endpoint.
                # Leave it absent rather than calling an unsupported path.
                try:
                    category_sessions = await self.api.async_get_sessions(
                        schedule_event["id"], schedule_category_uuid
                    )
                except MotogpApiError as err:
                    schedule_errors += 1
                    _LOGGER.debug(
                        "Weekend schedule failed for %s: %s",
                        schedule_category_name,
                        err,
                    )
                    continue

                category_sessions, rejected = results_sessions_for_event(category_sessions, schedule_event)
                stale_results_rows += rejected
                if rejected:
                    _LOGGER.debug(
                        "Ignored %d stale Results timetable rows for %s in %s",
                        rejected, schedule_category_name, event_uuid,
                    )

                if category_sessions and schedule_category_name not in seen_categories:
                    seen_categories.append(schedule_category_name)

                for sess in category_sessions:
                    if not isinstance(sess, dict):
                        continue

                    session_date = sess.get("date")
                    if not session_date:
                        continue

                    condition = sess.get("condition")
                    if not isinstance(condition, dict):
                        condition = {}

                    all_sessions.append(
                        {
                            "id": sess.get("id"),
                            "category": schedule_category_name,
                            "category_raw": schedule_category.get("name") or "",
                            "category_id": schedule_category_uuid,
                            "name": _schedule_session_name(sess),
                            "type": str(sess.get("type") or "").upper(),
                            "number": sess.get("number"),
                            "date": session_date,
                            "date_utc": session_wall_time_to_utc(
                                session_date, self.static.get("schedule_time_zone")
                            ),
                            "status": sess.get("status") or "",
                            "circuit": sess.get("circuit") or "",
                            "track": condition.get("track") or "",
                            "air": condition.get("air") or "",
                            "ground": condition.get("ground") or "",
                            "humidity": condition.get("humidity") or "",
                            "weather": condition.get("weather") or "",
                        }
                    )

            # Broadcast API is a schedule-only fallback for future sessions;
            # never use Broadcast UUIDs as authenticated Results IDs.
            broadcast_rows = broadcast_schedule_rows(
                broadcast_event, all_sessions, self.static.get("schedule_time_zone")
            )
            all_sessions.extend(broadcast_rows)
            for item in broadcast_rows:
                if item["category"] not in seen_categories:
                    seen_categories.append(item["category"])

            all_sessions.sort(
                key=lambda s: parse_api_date(
                    session_wall_time_to_utc(
                        s.get("date"), self.static.get("schedule_time_zone")
                    )
                    or s.get("date")
                ) or now
            )

            preferred = ["MotoGP", "Moto2", "Moto3", "MotoE"]
            ordered_categories = [
                name for name in preferred if name in seen_categories
            ]
            ordered_categories.extend(
                name for name in seen_categories if name not in ordered_categories
            )

            status = self.static["next_weekend_api_status"]
            status["results_sessions_rejected"] = stale_results_rows
            status["broadcast_fallback_count"] = len(broadcast_rows)
            self.static["weekend_sessions_all"] = all_sessions
            self.static["schedule_categories"] = ordered_categories
            status = self.static["next_weekend_api_status"]
            valid = bool(all_sessions) and all(
                item.get("date_utc") and item.get("category_id") and item.get("id")
                for item in all_sessions
            )
            if valid and schedule_errors == 0:
                status["schedule"] = {
                    "color": "green", "status": "verified",
                    "reason": "dated_sessions_with_event_and_category",
                }
            elif all_sessions:
                status["schedule"] = {
                    "color": "yellow", "status": "preliminary",
                    "reason": (
                        "stale_results_sessions_rejected" if stale_results_rows
                        else "partial_schedule_or_missing_timestamp"
                    ),
                }
            elif schedule_errors:
                status["schedule"] = {
                    "color": "red", "status": "failed",
                    "reason": "session_api_failure",
                }
            # No verified entry API is currently available. Do not substitute
            # riders/teams directories for event-specific entrants.
            # Circuit remains provisional until a reviewed track UUID matches.

        # Keep every championship classification bound to the exact category
        # returned by the official seasons/categories API. Never relabel MotoGP
        # standings as Moto2 or Moto3 if another endpoint fails.
        # Never reuse a classification across Results seasons.
        if self._standings_cache is None:
            try:
                loaded = await self._standings_store.async_load()
            except Exception as err:
                _LOGGER.warning("Cannot load saved standings: %s", err)
                loaded = None
            self._standings_cache = loaded if isinstance(loaded, dict) else {}
        saved = self._standings_cache.get(str(season_uuid), {})
        saved = saved if isinstance(saved, dict) else {}
        previous_standings = {
            name: rows for name, rows in saved.items()
            if name in ("MotoGP", "Moto2", "Moto3") and isinstance(rows, list)
            and all(isinstance(row, dict) for row in rows)
        }
        if self.static.get("standings_season_uuid") == season_uuid:
            previous_standings.update(self.static.get("rider_standings_by_category", {}))
        by_category: dict[str, list[dict[str, Any]]] = copy.deepcopy(previous_standings)
        fresh_categories: set[str] = set()
        for standing_category in categories:
            if not isinstance(standing_category, dict):
                continue
            name = self._grid_records_category_name(standing_category.get("name"))
            cat_id = standing_category.get("id")
            if name not in ("MotoGP", "Moto2", "Moto3") or not cat_id:
                continue
            try:
                payload = await self.api.async_get_standings(season_uuid, cat_id)
                classification = payload.get("classification")
                if not isinstance(classification, list):
                    raise ValueError("Unexpected standings classification type")
                rows = parse_standings(classification)
                if not rows and previous_standings.get(name):
                    raise ValueError("Empty standings would discard verified classification")
                by_category[name] = rows
                if rows:
                    fresh_categories.add(name)
            except (MotogpApiError, ValueError, TypeError) as err:
                _LOGGER.debug("%s rider standings failed: %s", name, err)
                by_category[name] = previous_standings.get(name, [])
        # Broadcast team colors are metadata, not race results. The Broadcast
        # API uses DIFFERENT category UUIDs from Results: resolve by season year
        # and category name before joining, never pass a results category ID.
        season_year = season.get("year") if isinstance(season, dict) else None
        if isinstance(season_year, int) and 1900 <= season_year <= 2100:
            try:
                broadcast_categories = await self.api.async_get_broadcast_categories(
                    season_year
                )
            except (MotogpApiError, ValueError, TypeError) as err:
                _LOGGER.debug("Broadcast team colors unavailable: %s", err)
            else:
                verified_categories: dict[str, str] = {}
                for cat in broadcast_categories:
                    name = self._grid_records_category_name(cat.get("name"))
                    category_id = cat.get("id")
                    if name in by_category and category_id:
                        verified_categories[name] = str(category_id)
                for name, category_id in verified_categories.items():
                    try:
                        teams = await self.api.async_get_broadcast_teams(
                            category_id, season_year
                        )
                    except (MotogpApiError, ValueError, TypeError) as err:
                        _LOGGER.debug("%s team colors unavailable: %s", name, err)
                        continue
                    by_category[name] = add_official_standings_colors(
                        by_category[name], teams
                    )
        self.static["rider_standings_by_category"] = by_category
        self.static["standings_season_uuid"] = season_uuid
        self.static["standings_source_by_category"] = {
            name: "api" if name in fresh_categories else "saved" if rows else "unavailable"
            for name, rows in by_category.items()
        }
        if any(by_category.values()) and saved != by_category:
            self._standings_cache[str(season_uuid)] = copy.deepcopy(by_category)
            try:
                await self._standings_store.async_save(self._standings_cache)
            except Exception as err:
                _LOGGER.warning("Cannot persist standings: %s", err)
        # Backward compatible sensor semantics: MotoGP's own leaderboard
        # and constructor standings remain the legacy entity values.
        rider_standings = by_category.get("MotoGP", [])
        self.static["rider_standings"] = rider_standings
        self.static["constructor_standings"] = aggregate_constructor_standings(
            rider_standings
        )

        if category_uuid:
            # Last race results + track weather use the MotoGP category.
            await self._async_refresh_event_details(events, category_uuid, now)

    async def _async_refresh_event_details(
        self, events: list[dict[str, Any]], category_uuid: str, now: datetime
    ) -> None:
        """Fetch sessions/classification for the relevant events."""
        past = [
            e
            for e in events
            if parse_api_date(e.get("date_end")) is not None
            and parse_api_date(e.get("date_end")) < now
        ]
        past.sort(
            key=lambda e: parse_api_date(e.get("date_end")) or now, reverse=True
        )
        last_event = past[0] if past else None

        # ── Weekend schedule for next/current MotoGP event ──
        self.static["weekend_sessions"] = []
        schedule_event = self.static.get("next_event")

        if schedule_event is not None:
            try:
                schedule_sessions = await self.api.async_get_sessions(
                    schedule_event["id"], category_uuid
                )
            except MotogpApiError as err:
                _LOGGER.debug("Weekend schedule sessions failed: %s", err)
                schedule_sessions = []

            schedule_sessions, _ = results_sessions_for_event(schedule_sessions, schedule_event)
            normalized_sessions: list[dict[str, Any]] = []

            for sess in schedule_sessions:
                if not isinstance(sess, dict):
                    continue

                session_date = sess.get("date")
                if not session_date:
                    continue

                session_type = str(sess.get("type") or "").upper()
                session_number = sess.get("number")

                if session_type == "FP":
                    if session_number:
                        session_name = f"FP{session_number}"
                    else:
                        session_name = "Free Practice"

                elif session_type == "PR":
                    session_name = "Practice"

                elif session_type == "Q":
                    if session_number:
                        session_name = f"Q{session_number}"
                    else:
                        session_name = "Qualifying"

                elif session_type == "SPR":
                    session_name = "Sprint"

                elif session_type == "RAC":
                    session_name = "Race"

                elif session_type == "WUP":
                    session_name = "Warm Up"

                else:
                    session_name = session_type or "Session"

                condition = sess.get("condition")
                if not isinstance(condition, dict):
                    condition = {}

                normalized_sessions.append(
                    {
                        "id": sess.get("id"),
                        "name": session_name,
                        "type": session_type,
                        "number": session_number,
                        "date": session_date,
                        "date_utc": session_wall_time_to_utc(
                            session_date, self.static.get("schedule_time_zone")
                        ),
                        "status": sess.get("status") or "",
                        "circuit": sess.get("circuit") or "",
                        "track": condition.get("track") or "",
                        "air": condition.get("air") or "",
                        "ground": condition.get("ground") or "",
                        "humidity": condition.get("humidity") or "",
                        "weather": condition.get("weather") or "",
                    }
                )

            normalized_sessions.sort(
                key=lambda s: parse_api_date(s.get("date_utc") or s.get("date")) or now
            )

            self.static["weekend_sessions"] = normalized_sessions

        # Historical session weather. Never overwrite a report belonging to
        # the active live session with another session's weather.
        weather_event = self.static.get("next_event") or last_event
        active_weather = self.static.get("track_weather")
        if isinstance(weather_event, dict) and weather_event.get("id") and category_uuid:
            try:
                weather_sessions = await self.api.async_get_sessions(
                    str(weather_event["id"]), str(category_uuid)
                )
            except MotogpApiError as err:
                _LOGGER.debug("Historical session weather unavailable: %s", err)
            else:
                report = select_session_weather(
                    weather_sessions, event_uuid=str(weather_event["id"]),
                    category_uuid=str(category_uuid),
                )
                # Keep an exact-session report even if historical static
                # refresh runs during or immediately after that session.
                if report and not (
                    isinstance(active_weather, dict)
                    and active_weather.get("results_event_uuid") == str(weather_event["id"])
                    and active_weather.get("session") == active_weather.get("source_session")
                    and active_weather.get("source_session")
                ):
                    observation = observe_weather_report(
                        report, self.static.get("track_weather"),
                        checked_at=now.isoformat(),
                        event_uuid=str(weather_event["id"]),
                        category_uuid=str(category_uuid),
                        session=report["source_session"],
                    )
                    observation["category"] = "MotoGP"
                    observation["session"] = report["source_session"]
                    self.static["track_weather"] = observation

        # Last race results: from the most recent finished event
        if last_event is None:
            self.static["last_race_results"] = []
            return

        try:
            sessions = await self.api.async_get_sessions(
                last_event["id"], category_uuid
            )
        except MotogpApiError as err:
            _LOGGER.debug("Sessions failed: %s", err)
            self.static["last_race_results"] = []
            return

        # Pick the best session type (RAC > SPR)
        race = None
        for s_type in RACE_SESSION_PRIORITY:
            race = next(
                (
                    s
                    for s in sessions
                    if s.get("type") == s_type and s.get("status") == "FINISHED"
                ),
                None,
            )
            if race:
                break
        if race:
            try:
                classification = await self.api.async_get_classification(race["id"])
                self.static["last_race_results"] = parse_classification(
                    classification.get("classification", [])
                )
            except MotogpApiError as err:
                _LOGGER.debug("Classification failed: %s", err)
                self.static["last_race_results"] = []
        else:
            self.static["last_race_results"] = []

    def _advance_after_final_motogp_race(
        self,
        live: dict[str, Any] | None,
        now: datetime,
    ) -> None:
        # Advance next_event immediately when final MotoGP RAC is done.
        if not live:
            return

        status_id = str(live.get("session_status_id") or "").upper()
        session = str(live.get("session_shortname") or "").upper()
        category = str(live.get("category") or "").upper()
        championship_id = str(live.get("championship_id") or "")
        remaining = str(live.get("remaining") or "").strip()

        is_motogp = (
            category == "MOTOGP"
            or championship_id == "3"
        )

        final_race_finished = (
            is_motogp
            and session == "RAC"
            and status_id in ("C", "F")
            and remaining in ("0", "0.0", "")
        )

        if not final_race_finished:
            return

        events = [
            event
            for event in self.static.get("events", [])
            if isinstance(event, dict)
            and not event.get("test", False)
        ]

        future = []

        for event in events:
            start = parse_api_date(event.get("date_start"))

            if start is not None and start > now:
                future.append((start, event))

        future.sort(key=lambda item: item[0])

        new_next_event = (
            future[0][1]
            if future
            else None
        )

        old_next_event = self.static.get("next_event")

        old_id = (
            old_next_event.get("id")
            if isinstance(old_next_event, dict)
            else None
        )

        new_id = (
            new_next_event.get("id")
            if isinstance(new_next_event, dict)
            else None
        )

        if old_id != new_id:
            # Existing static refresh will run on the next coordinator cycle.
            # Invalidate only event-scoped caches; do not add an API request
            # from the live-timing/finish path or discard prior results.
            self._last_static_refresh = None
            self._last_grid_records_refresh = None
            self.static["weekend_sessions"] = []
            self.static["weekend_sessions_all"] = []
            self.static["schedule_categories"] = []
            self.static["schedule_time_zone"] = None
            self.static["entry_lists"] = {}
            self.static["start_grids"] = {}
            self.static["records_by_category"] = {}
            self.static["records_session_by_category"] = {}
            self.static["next_weekend_api_status"] = (
                {
                    "event_id": str(new_id),
                    "schedule": {"color": "yellow", "status": "preliminary", "reason": "refresh_queued"},
                    "circuit": {"color": "yellow", "status": "preliminary", "reason": "track_variant_not_cross_checked"},
                    "entry_list": {"color": "yellow", "status": "unavailable", "reason": "no_verified_event_entry_endpoint"},
                } if new_id else {}
            )
            _LOGGER.info(
                "Final MotoGP race finished; advancing next event from %s to %s",
                (
                    old_next_event.get("name")
                    if isinstance(old_next_event, dict)
                    else None
                ),
                (
                    new_next_event.get("name")
                    if isinstance(new_next_event, dict)
                    else None
                ),
            )

        self.static["next_event"] = new_next_event


    # ── Transitions / device events ─────────────────────────────────────────
    def _detect_transitions(
        self,
        live: dict[str, Any] | None,
        live_online: bool,
        now: datetime,
    ) -> None:
        """Fire events when the state changes between updates."""

        # Live timing online/offline
        if self._prev_live_online is not None:
            if live_online and not self._prev_live_online:
                self._fire_event(EVENT_LIVE_TIMING_ONLINE)
            elif not live_online and self._prev_live_online:
                self._fire_event(EVENT_LIVE_TIMING_OFFLINE)
        self._prev_live_online = live_online

        # Session status changes
        if live is not None:
            status_id = live.get("session_status_id")
            if status_id != self._prev_session_status:
                if status_id in ("I", "S"):
                    self._fire_event(EVENT_SESSION_IN_PROGRESS)
                elif status_id in ("F", "C"):
                    self._fire_event(EVENT_SESSION_FINISHED)
                elif status_id == "R":
                    self._fire_event(EVENT_SESSION_RED_FLAG)
                elif status_id == "D":
                    self._fire_event(EVENT_SESSION_DELAYED)
                self._prev_session_status = status_id
        elif self._prev_session_status is not None:
            self._prev_session_status = None

        # Race week start/end
        race_week = is_race_week(
            self.static.get("next_event"), now, self.race_week_start_day
        )
        self._race_week = race_week
        if self._prev_race_week is not None:
            if race_week and not self._prev_race_week:
                self._fire_event(EVENT_RACE_WEEK_STARTED)
            elif not race_week and self._prev_race_week:
                self._fire_event(EVENT_RACE_WEEK_ENDED)
        self._prev_race_week = race_week
