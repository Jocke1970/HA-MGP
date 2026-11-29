'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const file=process.argv[2]||'frontend/ha-mgp-header-track.js';
const src=fs.readFileSync(file,'utf8');
assert.match(src,/header-track-history-20261125-01/);
const docs=[];
class Overview {
  static buildInfo={version:'0.2.0-split.2'};
  constructor(){
    this._ids={race:'sensor.motogp_next_race',weather:'sensor.motogp_track_weather'};
    this._hass={states:{
      'sensor.motogp_next_race':{attributes:{circuit:'Lusail International Circuit',country:'Qatar',event_id:'qatar-gp',date_start:'2026-11-07',
         records_by_category:{
           MotoGP:[
             {type:'LAP_RECORD',time:'01:50.028',rider:'BEZZECCHI',year:2026,speed:176},
             {type:'POLE_LAP',time:'01:50.028',rider:'BEZZECCHI',speed:176},
             {type:'BEST_RACE_LAP',time:'01:52.561',rider:'MARQUEZ',year:2025,speed:172},
             {type:'UNKNOWN_RECORD',time:'00:00.001',rider:'INJECTED'}
           ],
           Moto2:[{type:'LAP_RECORD',time:'01:01.001',rider:'OTHER CLASS'}]
         },
         records_session_by_category:{MotoGP:{type:'SPR'}},
         sessions_all:[{category:'MotoGP',name:'WUP',date_utc:'2099-11-08T11:40:00Z',status:'SCHEDULED'}]}},
      'sensor.motogp_track_weather':{attributes:{
        results_event_uuid:'qatar-gp',category:'Moto2',session:'Q1',air:'31º',ground:'42°',humidity:'51%',track:'Dry',weather:'Clear',
        updated_at:new Date().toISOString()
      }}
    }};
    this.showButton=true;
    this.root={innerHTML:'',querySelector:q=>q==='[data-mgp-venue-style]'?docs[0]||null:null,
      appendChild:x=>docs.push(x),getElementById:id=>id==='app'?this.root:null};
    this.shadowRoot=this.root;
  }
  _weather(){return '<section class="panel">OLD SEPARATE WEATHER PANEL</section>';}
  _schedule(){return this.customSchedule||'<section><div class="head"><strong>🗓️ Helgens schema</strong><span class="muted">Status</span></div><div class="cats">Filters</div><div class="day">Days</div><div class="empty">Inga pass i aktuell evenemangsdata för valt filter.</div></section>';}
  _click(){}

  _render(){
    this.root.innerHTML='<div class="root"><section class="panel header">'+
      '<div class="eyebrow">MOTOGP NEXT</div><h2>GRAND PRIX OF QATAR</h2>'+
      '<div class="sub">Lusail International Circuit</div>'+
      (this.showButton?'<div class="np-top-actions"><button>Visa VM</button></div>':'')+
      '</section>'+this._weather()+this._schedule()+'<div class="foot">Version footer</div></div>';
  }
}
class Timing {
  constructor(){
    this._live=null;
    this._ids={race:'sensor.motogp_next_race'};
    this._hass={states:{'sensor.motogp_next_race':{attributes:{sessions_all:[]}}}};
  }
  _timing(){return 'TIMING';}
}
const context={customElements:{
  get:name=>name==='ha-motogp-next-overview-card'?Overview:name==='ha-motogp-next-timing-card'?Timing:null,
  whenDefined:()=>Promise.resolve()
},document:{createElement:()=>({setAttribute(){},textContent:''})},console};
(async()=>{
  vm.runInNewContext(src,context);
  await Promise.resolve();await Promise.resolve();
  const card=new Overview();
  card._render();
  assert.match(card.root.innerHTML,/mgp-venue-strip/);
  assert.match(card.root.innerHTML,/data-mgp-hero-grid/,'header contains the unified hero');
  assert.match(card.root.innerHTML,/mgp-track-svg/,'Lusail verified layout rendered');
  assert.match(card.root.innerHTML,/\/local\/ha-mgp\/circuits\/lusail\.svg/,'local SVG is preferred when installed');
  assert.match(card.root.innerHTML,/mgp-track-fallback/,'fallback remains while SVG is unavailable');
  assert.match(card.root.innerHTML,/data-mgp-circuit-open/,'circuit map clickable');
  assert.match(card.root.innerHTML,/mgp-circuit-dialog/,'detail modal exists');
  assert.match(card.root.innerHTML,/data-mgp-circuit-dismiss/,'clicking the track closes the popup');
  assert.doesNotMatch(card.root.innerHTML,/data-mgp-circuit-dismiss>Stäng/,'no visible close button');
  assert.match(card.root.innerHTML,/mgp-circuit-dialog-head/,'circuit dialog has its own styled header');
  assert.match(src,/\.mgp-circuit-dialog-head\{display:flex/,'header aligns title and close button');
  assert.match(src,/\.mgp-dialog-image-close:focus-visible/,'image-close is keyboard accessible');
  assert.match(src,/circuitDialog\.querySelector\?\.\('\.mgp-dialog-image-close'\)/,
    'direct click listener on full-map button');
  assert.match(src,/height:clamp\(255px,43dvh,400px\)/,'fixed rectangular map hitbox');
  assert.match(card.root.innerHTML,/Official MotoGP-page/,'official circuit source link label');
  assert.match(src,/getBoundingClientRect\(\)/,'backdrop dismissal checks visible dialog geometry');
  assert.match(src,/event\.clientX<rect\.left/,'outside click closes modal, not empty internal padding');
  assert.match(card.root.innerHTML,/mgp-dialog-heading/,'circuit name and GP title shown in header');
  // Date-window guard: a stale Moto3 session 12h away must NOT be selected
  // when the displayed GP begins two days later.
  const nextAttrs=card._hass.states['sensor.motogp_next_race'].attributes;
  const priorSchedule={start:nextAttrs.date_start,end:nextAttrs.date_end,sessions:nextAttrs.sessions_all};
  const now=Date.now();
  const dayISO=d=>d.toISOString().slice(0,10);
  nextAttrs.date_start=dayISO(new Date(now+2*86400000));
  nextAttrs.date_end=dayISO(new Date(now+4*86400000));
  nextAttrs.sessions_all=[
    {category:'Moto3',name:'FP2',date_utc:new Date(now+12*3600000).toISOString(),status:'SCHEDULED'},
    {category:'MotoGP',name:'FP1',date_utc:new Date(now+2*86400000+9*3600000).toISOString(),status:'SCHEDULED'}
  ];
  card._render();
  assert.match(card.root.innerHTML,/MotoGP · FP1/,'select in-weekend session instead of stale Moto3 FP2');
  assert.doesNotMatch(card.root.innerHTML,/Moto3 · FP2/,'discard cross-weekend session');
  nextAttrs.sessions_all=[{category:'Moto3',name:'FP2',date_utc:new Date(now+12*3600000).toISOString(),status:'SCHEDULED'}];
  card._render();
  assert.match(card.root.innerHTML,/Nästa pass ej verifierat/,'no fake next session if schedule mismatches weekend');
  assert.doesNotMatch(card.root.innerHTML,/data-next-start=/,'do not show countdown for wrong GP');
  nextAttrs.date_start=priorSchedule.start;nextAttrs.date_end=priorSchedule.end;nextAttrs.sessions_all=priorSchedule.sessions;
  card._render();
  // Real Pulselive calendar abbreviations must not replace readable GP names.
  const attrs=card._hass.states['sensor.motogp_next_race'].attributes;
  const original={...attrs};
  attrs.circuit='Circuit Ricardo Tormo';attrs.country='Spain';attrs.short_name='VAL';
  delete attrs.event_name;delete attrs.sponsored_name;delete attrs.name;
  card._render();
  assert.match(card.root.innerHTML,/mgp-dialog-race">Valencia GP</,'VAL resolves to a readable event name');
  assert.doesNotMatch(card.root.innerHTML,/mgp-dialog-race">VAL</,'do not render track code as GP');
  // 2025 Valencia results are previous-year only, scoped to circuit + year.
  assert.match(card.root.innerHTML,/data-mgp-history/,'2026 Valencia has historical GP panel');
  assert.match(card.root.innerHTML,/data-mgp-history-open aria-expanded="false"/);
  card._click({target:{closest:selector=>selector==='[data-mgp-history-open]'?{}:null}});
  assert.equal(card._mgpHistoryOpen,true);
  assert.match(card.root.innerHTML,/Marco Bezzecchi/,'MotoGP prior-year pole and winner');
  assert.match(card.root.innerHTML,/Daniel Holgado/,'Moto2 previous year pole');
  assert.match(card.root.innerHTML,/Izan Guevara/,'Moto2 previous year winner');
  assert.match(card.root.innerHTML,/Adrián Fernández/,'Moto3 historical pole and winner');
  assert.match(card.root.innerHTML,/Álvaro Carpe/,'Moto3 best race lap');
  assert.match(card.root.innerHTML,/Källa 1/,'history has provenance');
  assert.match(card.root.innerHTML,/Absolut banrekord/,'absolute class record belongs in history');
  // 2026 Valencia Moto2 pole beats the prior absolute record. Display a
  // clearly marked 2026 candidate, retaining 2025 as the verified baseline.
  const savedRecords=attrs.records_by_category;
  attrs.records_by_category={...savedRecords,Moto2:[]};
  attrs.start_grids={Moto2:[{position:1,time:"1'31.389",rider:'Senna Agius'}]};
  card._render();
  assert.match(card.root.innerHTML,/Senna Agius · 1&#39;31.389/);
  assert.match(card.root.innerHTML,/Rekordkandidat 2026/);
  assert.match(card.root.innerHTML,/Tidigare publicerat: Daniel Holgado · 1&#39;31.715/);
  attrs.start_grids.Moto2=[{position:1,time:"1'32.050",rider:'Slower Rider'}];
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/Rekordkandidat 2026/,
    'a slower pole must not be presented as a new absolute-record candidate');
  attrs.start_grids.Moto2=[{position:1,time:'invalid',rider:'Invalid'}];
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/Rekordkandidat 2026/,
    'invalid qualifying times must not produce records');
  delete attrs.start_grids;
  attrs.records_by_category=savedRecords;

  // Explicit open/close control must survive ordinary HA re-renders.
  assert.match(card.root.innerHTML,/data-mgp-history-close/);
  assert.match(card.root.innerHTML,/data-mgp-history-open aria-expanded="true"/);
  card._render();card._render();
  assert.equal(card._mgpHistoryOpen,true,'sensor refresh does not collapse history');
  assert.match(card.root.innerHTML,/data-mgp-history-close/);
  card._click({target:{closest:selector=>selector==='[data-mgp-history-close]'?{}:null}});
  assert.equal(card._mgpHistoryOpen,false);
  assert.doesNotMatch(card.root.innerHTML,/data-mgp-history-close/);
  assert.doesNotMatch(src,/addEventListener\('toggle',event=>/,'no delayed native details toggle');

  attrs.date_start='2027-11-26'; card._render();
  assert.doesNotMatch(card.root.innerHTML,/data-mgp-history/,'2025 is not previous year in 2027');
  attrs.date_start='2026-11-27'; card._render();
  assert.match(card.root.innerHTML,/data-mgp-history/,'historical data resumes in its valid season');
  attrs.circuit='Autódromo Internacional do Algarve';attrs.country='Portugal';attrs.short_name='POR';
  card._render();
  assert.match(card.root.innerHTML,/mgp-dialog-race">Portugal GP</,'POR resolves to a readable event name');
  attrs.event_name='Grande Prémio de Portugal';
  card._render();
  assert.match(card.root.innerHTML,/mgp-dialog-race">Grande Prémio de Portugal</,'full source event name takes precedence');
  attrs.short_name='XYZ';attrs.country='Qatar';attrs.circuit='Lusail International Circuit';
  delete attrs.event_name;
  card._render();
  assert.match(card.root.innerHTML,/mgp-dialog-race">Qatar GP</,'unknown short code falls back to country GP');
  Object.assign(attrs,original);
  card._render();
  assert.match(card.root.innerHTML,/🇶🇦/,'host-country flag included in dialog');

  assert.match(src,/mgp-circuit-detail-grid/,'responsive circuit facts present');
  assert.match(src,/top:calc\(50% \+ 12px\);left:50%;transform:translate\(-50%,-50%\)/,
    'circuit popup centers within viewport rather than clipping above it');
  assert.match(src,/document\.body\.appendChild\(circuitDialog\)/,
    'native circuit dialog is portaled to the document top layer above sibling Lovelace cards');
  assert.match(src,/this\._mgpCircuitPortal\.remove\?\.\(\)/,
    'detached circuit dialog is cleaned up on card disconnect');
  assert.match(src,/\.mgp-circuit-dialog\[open\]\{display:flex;flex-direction:column\}/,
    'circuit popup keeps close button fixed while body scrolls');

  assert.match(src,/addEventListener\('load'/,'verified local image can replace fallback');
  assert.match(src,/addEventListener\('error'/,'missing local image safely keeps fallback');
  assert.match(card.root.innerHTML,/5,38 km/,'verified lap length shown in header');
  assert.match(card.root.innerHTML,/1 068 m/,'longest straight shown in header');
  assert.match(card.root.innerHTML,/10 · ↰ 6/,'right and left turns shown');
  assert.match(card.root.innerHTML,/qat-info\.svg/,'official SVG is linked, not loaded as an unverified replacement');
  const eventHeader=card.root.innerHTML.match(/<section class="panel header">([\s\S]*?)<\/section>/);
  assert.ok(eventHeader,'single event header exists');
  assert.match(eventHeader[1],/GRAND PRIX OF QATAR/);
  assert.match(eventHeader[1],/mgp-brand-logo/,'approved MGP logo in header');
  assert.match(eventHeader[1],/alt="MGP"/);
  assert.doesNotMatch(eventHeader[1],/<div class="eyebrow">🏁 /,'emoji replaced by logo');
  assert.match(eventHeader[1],/mgp-country-flag/,'host country flag beside event name');
  assert.match(eventHeader[1],/🇶🇦/,'Qatar must use country flag, not guessed SVG');
  assert.match(eventHeader[1],/aria-label="Flagga: Qatar"/);
  assert.doesNotMatch(eventHeader[1],/UI-information/,'diagnostics moved out of hero');
  assert.match(card.root.innerHTML,/ⓘ UI-information/,'diagnostics in footer');
  assert.match(card.root.innerHTML,/Backendversion hanteras separat/);
  assert.match(eventHeader[1],/mgp-weather-panel/);
  assert.match(eventHeader[1],/mgp-circuit-panel/);
  assert.doesNotMatch(eventHeader[1],/mgp-records|mgp-record-chip/,'records moved to timing card');
  assert.ok(eventHeader[1].indexOf('mgp-hero-copy')<eventHeader[1].indexOf('mgp-weather-panel'),
    'event info left, weather center');
  assert.ok(eventHeader[1].indexOf('mgp-weather-panel')<eventHeader[1].indexOf('mgp-circuit-panel'),
    'weather must be to the left of rightmost circuit map');
  assert.doesNotMatch(card.root.innerHTML.slice(card.root.innerHTML.indexOf('</section>')+10),
    /mgp-venue-strip/,'venue is not duplicated below the event header');
  assert.match(eventHeader[1],/np-top-actions/,'existing standings toggle remains in left column');
  assert.match(eventHeader[1],/data-mgp-schedule-jump/,'schedule toggle in hero');
  assert.match(eventHeader[1],/aria-expanded="false"/,'schedule initially collapsed');
  assert.match(eventHeader[1],/mgp-next-chip/,'next session chip in hero');
  assert.match(eventHeader[1],/Nästa pass ej verifierat/,'stale source schedule must not masquerade as next pass');
  assert.doesNotMatch(eventHeader[1],/data-next-start=/,'stale 2099 session rejected for 2026 GP');
  assert.match(eventHeader[1],/Nästa pass ej verifierat/,'no unverified countdown');
  assert.match(card.root.innerHTML,/<div class="foot"><details class="mgp-ui-footer">/,'UI details live in footer');
  assert.equal((card.root.innerHTML.match(/ⓘ UI-information/g)||[]).length,1,'only one diagnostics expander');
  assert.ok(card.root.innerHTML.indexOf('mgp-hero-grid')<card.root.innerHTML.indexOf('Version footer'),
    'venue lives before the footer when the schedule is collapsed');
  assert.match(card.root.innerHTML,/Schematisk banform/);
  assert.match(card.root.innerHTML,/31 °C/);
  assert.match(card.root.innerHTML,/42 °C/);
  assert.match(card.root.innerHTML,/51 %/);
  assert.match(card.root.innerHTML,/>Dry</);
  assert.match(card.root.innerHTML,/Clear/);
  assert.match(card.root.innerHTML,/Moto2 · Q1/);
  assert.match(card.root.innerHTML,/Sessionsrapport · ingen verifierad live-mätning/);
  const raceAttrs=card._hass.states['sensor.motogp_next_race'].attributes;
  raceAttrs.event_id='different-event';
  card._render();
  assert.match(card.root.innerHTML,/tidigare sessionsvärden döljs/,'weather must match displayed GP');
  assert.doesNotMatch(card.root.innerHTML,/31 °C/,'previous GP temperature cannot show');
  raceAttrs.event_id='qatar-gp';
  card._render();
  const report=card._hass.states['sensor.motogp_track_weather'];
  report.attributes={...report.attributes,fetch_status:'ok',poll_count:4,change_count:2,
    checked_at:new Date().toISOString(),last_success_at:new Date().toISOString(),
    updated_at:new Date(Date.now()-9*60000).toISOString(),data_age_seconds:540};
  card._render();
  assert.match(card.root.innerHTML,/Kontroller 4/);
  assert.match(card.root.innerHTML,/Ändringar 2/);
  assert.match(card.root.innerHTML,/Ändrat för 9 min sedan/);
  assert.match(card.root.innerHTML,/31 °C/,'values can be displayed as an explicitly labeled recent session report');
  report.attributes.updated_at=new Date(Date.now()-11*60000).toISOString();
  card._render();
  assert.match(card.root.innerHTML,/Ingen aktuell banvädermätning/,'stale Results weather cannot look live');
  assert.doesNotMatch(card.root.innerHTML,/31 °C/,'stale air temperature hidden');
  assert.doesNotMatch(card.root.innerHTML,/42 °C/,'stale track temperature hidden');
  assert.match(card.root.innerHTML,/Sessionsrapport · ingen verifierad live-mätning/);
  report.attributes.fetch_status='error';
  card._render();
  assert.match(card.root.innerHTML,/API-fel · senast kända rapport/);
  report.attributes.fetch_status='no_data';
  card._render();
  assert.match(card.root.innerHTML,/Ingen ny sessionsrapport/);
  delete report.attributes.fetch_status;
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/OLD SEPARATE WEATHER PANEL/);
  assert.ok(eventHeader[1].indexOf('np-top-actions')<eventHeader[1].indexOf('mgp-weather-panel'),
    'VM toggle remains beside event title, before the weather and circuit');
  assert.doesNotMatch(card.root.innerHTML,/<section>Schedule<\/section>/,'schedule hidden until opened');
  assert.equal(card._schedule(),'', 'schedule collapsed on initial load');
  card._scheduleOpen=true;
  assert.match(card._schedule(),/Filters/,'schedule filters remain');
  assert.match(card._schedule(),/Days/,'schedule day list remains');
  assert.match(card._schedule(),/<section class="mgp-weekend-inline"/,'open schedule uses an inline section');
  assert.doesNotMatch(card._schedule(),/<dialog/,'inline schedule never opens a top-layer dialog');
  assert.match(card._schedule(),/data-mgp-schedule-dismiss/,'inline schedule has a close button');
  assert.match(card._schedule(),/Helgens schema/,'inline schedule has accessible schedule title');
  assert.match(card._schedule(),/Detaljerat helgschema är ännu inte tillgängligt/);
  assert.match(card._schedule(),/Visa MotoGP:s officiella schema/);
  // Forecast belongs in the proper future session tile, not a second station.
  const forecastAttrs=card._hass.states['sensor.motogp_next_race'].attributes;
  forecastAttrs.openmeteo_forecast={kind:'model_forecast',event_id:'qatar-gp',
    current:{temperature_2m:18,wind_speed_10m:7.2,relative_humidity_2m:55},
    sessions:[{category:'Moto2',name:'Race',scheduled_start_utc:'2026-11-29T11:15:00Z',
      temperature_2m:16.5,precipitation_probability:20,precipitation:0.3}]};
  card.customSchedule='<section><div class="head"><strong>🗓️ Helgens schema</strong><span class="muted">Status</span></div>'+
    '<div class="day"><button class="daybtn" data-day="2026-11-29">SÖNDAG</button>'+
    '<div class="tiles"><div class="tile"><div class="row"><strong>12:15</strong></div>'+
    '<div class="name">Moto2 · Race</div></div></div></div></section>';
  const forecastSchedule=card._schedule();
  assert.match(forecastSchedule,/mgp-session-weather/,'forecast inserted into the Moto2 Race tile');
  assert.match(forecastSchedule,/16,5 °C/);
  assert.match(forecastSchedule,/20 %/);
  assert.match(forecastSchedule,/0,3 mm/);
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/Sessionsprognos · Open-Meteo/,
    'event hero no longer duplicates per-session forecast list');
  assert.ok(card.root.innerHTML.includes('Vind (modell)</small><strong>2,0 m/s'),
    'stale report uses Open-Meteo model current wind in m/s');
  report.attributes.updated_at=new Date().toISOString();
  card._render();
  assert.ok(card.root.innerHTML.includes('Vind (Open-Meteo): 2,0 m/s'),
    'fresh session weather can include model wind without duplicate station');

  delete card.customSchedule;
  delete forecastAttrs.openmeteo_forecast;
  card._scheduleOpen=false;
  card._render();
  const first=card.root.innerHTML;
  card._render();assert.equal(card.root.innerHTML,first,'no duplicate panels');
  assert.equal(docs.length,1,'single style');
  const timeCard=new Timing();
  const times=timeCard._hass.states['sensor.motogp_next_race'].attributes;
  // The fixture must identify the current GP; nearby stale sessions are not valid.
  const today=new Date().toISOString().slice(0,10);
  times.date_start=today;times.date_end=today;times.event_id='current-gp';
  times.sessions_all=[{date_utc:new Date(Date.now()+35*60*1000).toISOString(),status:'SCHEDULED'}];
  assert.equal(timeCard._timing(),'','timing stays hidden more than 30 min before next pass');
  times.sessions_all=[{date_utc:new Date(Date.now()+25*60*1000).toISOString(),status:'SCHEDULED'}];
  assert.equal(timeCard._timing(),'TIMING','timing appears within 30 min');
  times.sessions_all=[{date_utc:new Date(Date.now()-15*60*1000).toISOString(),status:'SCHEDULED'}];
  assert.equal(timeCard._timing(),'TIMING','timing remains around delayed scheduled start');
  times.sessions_all=[{date_utc:new Date(Date.now()-15*60*1000).toISOString(),status:'FINISHED'}];
  assert.equal(timeCard._timing(),'','finished session cannot open timing by schedule alone');
  timeCard._live={name:'Race',category:'MotoGP'};
  assert.equal(timeCard._timing(),'TIMING','verified live status always shows timing');
  timeCard._live=null;
  times.sessions_all=[{date_utc:new Date(Date.now()+31*60*1000).toISOString(),status:'SCHEDULED'}];
  assert.equal(timeCard._timing(),'','31-minute boundary must remain hidden');
  // Three independent session paths must reject a stale nearby pass for a later GP.
  const laterGP=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  times.date_start=laterGP;times.date_end=laterGP;times.event_id='portugal-gp';
  times.sessions_all=[
    {event_id:'old-gp',category:'Moto2',name:'FP2',date_utc:new Date(Date.now()+5*60000).toISOString(),status:'SCHEDULED'},
    {event_id:'portugal-gp',category:'Moto3',name:'FP1',date_utc:new Date(Date.now()+5*86400000).toISOString(),status:'SCHEDULED'}];
  assert.equal(timeCard._timing(),'','nearby stale FP2 may not reveal timing for Portugal');
  times.sessions_all=[{event_id:'old-gp',category:'Moto2',name:'FP2',
    date_utc:new Date(Date.now()+25*60000).toISOString(),status:'SCHEDULED'}];
  assert.equal(timeCard._timing(),'','mismatched event ID never opens timing within 30 min');

  assert.match(docs[0].textContent,/@container \(max-width:900px\)/);
  assert.match(docs[0].textContent,/@container \(max-width:680px\)/);
  assert.match(docs[0].textContent,/@container \(max-width:355px\)/);
  assert.match(docs[0].textContent,/mgp-hero-grid\{display:grid/);
  assert.match(docs[0].textContent,/mgp-circuit-panel\{justify-self:end/);
  assert.match(docs[0].textContent,/mgp-weather-panel,.mgp-circuit-panel\{min-width:0;padding:0;margin:0;border:0;background:transparent\}/,
    'no gray weather/track cards inside the white header');
  assert.match(docs[0].textContent,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  const other=card._hass.states['sensor.motogp_next_race'];
  other.attributes.country='Unknown Country';
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/mgp-country-flag/,'unknown country cannot invent a flag');
  other.attributes.country='Qatar';
  other.attributes.circuit='Unknown Track Name';
  card._render();
  assert.match(card.root.innerHTML,/Ingen verifierad banritning tillgänglig/);
  assert.doesNotMatch(card.root.innerHTML,/mgp-track-svg/,'no fabricated outline');
  other.attributes.circuit='Balaton Park Circuit';
  card._render();
  assert.match(card.root.innerHTML,/\/local\/ha-mgp\/circuits\/balatonpark\.svg/,'Hungarian MotoGP track uses Balaton Park');
  other.attributes.circuit='Le Mans Bugatti Circuit';
  card._render();
  assert.match(card.root.innerHTML,/\/local\/ha-mgp\/circuits\/lemans\.svg/,'Le Mans local-only asset mapped');
  assert.match(card.root.innerHTML,/Lokal SVG saknas/,'Le Mans without SVG uses an explicit neutral placeholder');
  other.attributes.circuit='Autódromo Internacional do Algarve';
  card._render();
  assert.match(card.root.innerHTML,/data-mgp-circuit-open/,'Portimao track is clickable');
  assert.match(card.root.innerHTML,/4,59 km/,'Portimao track length verified');
  assert.match(card.root.innerHTML,/970 m/,'Portimao longest straight verified');
  assert.match(card.root.innerHTML,/1&#39;37\.226/,'Portimao record shown safely in detail');
  other.attributes.circuit='Misano World Circuit';
  card._render();
  assert.match(card.root.innerHTML,/mgp-track-svg/,'other track mapped too');
  other.attributes.circuit='Track <img src=x onerror=alert(1)>';
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/<img src=x/,'untrusted names escaped');
  other.attributes.circuit='Lusail International Circuit';
  const weather=card._hass.states['sensor.motogp_track_weather'];
  weather.attributes={results_event_uuid:'qatar-gp',updated_at:new Date().toISOString(),
    air:'bad-script',ground:'0°C',humidity:'500%',track:'<script>alert(1)</script>',
    weather:'<img onerror=alert(1)>'};
  card._render();
  assert.doesNotMatch(card.root.innerHTML,/<script>|<img onerror=/);
  assert.match(card.root.innerHTML,/>0 °C</,'zero Celsius is valid');
  assert.match(card.root.innerHTML,/>—</,'invalid numerical data shows unavailable');
  weather.attributes={};
  card.showButton=false;
  card._render();
  assert.match(card.root.innerHTML,/tidigare sessionsvärden döljs/);
  assert.match(card.root.innerHTML,/mgp-venue-strip/,'render works without standings button');
  assert.match(card.root.innerHTML,/<section class="panel header"><div class="mgp-hero-grid"/);
  assert.ok(card.root.innerHTML.indexOf('mgp-weather-panel')<card.root.innerHTML.indexOf('mgp-circuit-panel'),
    'mobile and spoiler-mode fallback preserve weather/map order');
  assert.doesNotMatch(card.root.innerHTML,/OLD SEPARATE WEATHER PANEL/);
  console.log('PASS: one white three-part event hero, weather left of far-right track, toggle preserved, 21 tracks, real weather, responsive and missing-data safety');
})().catch(e=>{console.error(e);process.exitCode=1;});
