"""Admin-only timing capture control over Home Assistant's authenticated WebSocket."""
from __future__ import annotations

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import DOMAIN

COMMAND = f"{DOMAIN}/timing_capture"


@websocket_api.websocket_command({
    vol.Required("type"): COMMAND,
    vol.Required("action"): vol.In(("status", "start", "stop")),
})
@websocket_api.async_response
async def websocket_timing_capture(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict,
) -> None:
    if not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Administrator only")
        return
    instances = list(hass.data.get(DOMAIN, {}).values())
    if len(instances) != 1:
        connection.send_error(msg["id"], "unavailable", "Expected one active integration")
        return
    coordinator = instances[0]
    recorder = coordinator.timing_capture
    if coordinator.no_spoiler:
        connection.send_error(msg["id"], "spoiler_mode", "Capture disabled in No Spoiler mode")
        return
    action = msg["action"]
    if action == "start":
        live = coordinator.live_data
        try:
            status = recorder.start(live, dt_util.utcnow())
        except ValueError as exc:
            connection.send_error(msg["id"], "not_ready", str(exc))
            return
        buffered = recorder.flush_prebuffer()
        if buffered:
            await hass.async_add_executor_job(recorder.write, buffered)
    elif action == "stop":
        status = recorder.stop()
    else:
        status = recorder.status()
    connection.send_result(msg["id"], status)


def async_register_timing_capture(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, websocket_timing_capture)
