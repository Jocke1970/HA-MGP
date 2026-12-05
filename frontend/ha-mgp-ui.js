/* MotoGP Next UI preview: bundled after lap-stats. Read-only; no new HA resource. */
(() => {
  'use strict';
  const OVERVIEW='ha-motogp-next-overview-card';
  const TIMING='ha-motogp-next-timing-card';
  const REQUIRED='0.2.0-split.2';
  const BUILD='ui-preview-20261121-01';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const valid=v=>v!==null&&v!==undefined&&!['','unknown','unavailable','none','null','hidden'].includes(String(v).trim().toLowerCase());
  const cat=v=>{const m=/moto\s*(gp|2|3|e)/i.exec(String(v||''));return m?({gp:'MotoGP','2':'Moto2','3':'Moto3',e:'MotoE'})[m[1].toLowerCase()]:String(v||'');};
  // Country codes originate from the feed. Unknown codes are not guessed.
  const countryFlag=value=>{
    const raw=String(value||'').trim().toUpperCase();
    const codes={ITA:'IT',SPA:'ES',ESP:'ES',AUS:'AU',FRA:'FR',GBR:'GB',JPN:'JP',
      NED:'NL',BEL:'BE',CZE:'CZ',COL:'CO',INA:'ID',IDN:'ID',ARG:'AR',BRA:'BR',
      USA:'US',TUR:'TR',THA:'TH',GER:'DE',POR:'PT',RSA:'ZA',ZAF:'ZA',SUI:'CH',
      AUT:'AT',FIN:'FI',DEN:'DK',SWE:'SE',IRL:'IE',UKR:'UA',POL:'PL',CAN:'CA',
      NZL:'NZ',MAL:'MY',MAS:'MY',IND:'IN',CHN:'CN',KOR:'KR',PHI:'PH',PHL:'PH',
      MEX:'MX',HUN:'HU',SVK:'SK',CRO:'HR',HRV:'HR',ROU:'RO',ROM:'RO',
      VEN:'VE',ECU:'EC',CHI:'CL',CHL:'CL',PER:'PE',URU:'UY'};
    const iso=/^[A-Z]{2}$/.test(raw)?raw:codes[raw];
    return iso?String.fromCodePoint(...Array.from(iso,c=>127397+c.charCodeAt(0))):'';
  };
  const riderFlag=value=>{
    const flag=countryFlag(value);
    return flag?'<span class="mgp-rider-flag" role="img" aria-label="Nation: '+esc(String(value).toUpperCase())+'">'+flag+'</span>':'';
  };
  // Genuine 2024 class SVGs, not skewed-font imitations. Wikimedia Commons
  // identifies these as PD-textlogo (trademark caveat applies). External
  // images are optional; accessible plain text survives failed image loads.
  // https://commons.wikimedia.org/wiki/Category:MotoGP_logos
  const CLASS_LOGOS=Object.freeze({
    MotoGP:'https://upload.wikimedia.org/wikipedia/commons/f/f9/MotoGP_logo_%282024%29.svg',
    Moto2:'https://upload.wikimedia.org/wikipedia/commons/4/46/Moto2_logo_%282024%29.svg',
    Moto3:'https://upload.wikimedia.org/wikipedia/commons/d/d7/Moto3_logo_%282024%29.svg'
  });
  const classMark=value=>{
    const name=String(value||'');
    if(!Object.prototype.hasOwnProperty.call(CLASS_LOGOS,name))return esc(name);
    return '<span class="mgp-class-logo-wrap"><img class="mgp-class-mark" src="'+
      CLASS_LOGOS[name]+'" alt="" loading="lazy" decoding="async" data-ready="false">'+
      '<span class="mgp-class-logo-fallback">'+esc(name)+'</span></span>';
  };
  const readyClassMarks=view=>{
    for(const img of view.querySelectorAll?.('img.mgp-class-mark')||[]){
      const ready=()=>{img.dataset.ready='true';};
      const failed=()=>{img.dataset.ready='false';};
      img.addEventListener('load',ready,{once:true});
      img.addEventListener('error',failed,{once:true});
      if(img.complete){if(img.naturalWidth>0)ready();else failed();}
    }
  };
  // Only explicitly typed, class-scoped Pulselive records are historical
  // circuit records. In captured 2026 Results data, recordLap is the all-time
  // lap record and bestLap is the best race lap. fastestLap is session-scoped,
  // while poleLap can be the current qualifying pole, not a historical best.
  // Never relabel either of those as an all-time circuit record.
  const recordKind=value=>{
    const key=String(value||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
    return ({RECORDLAP:'lap',LAPRECORD:'lap',ALLTIMELAPRECORD:'lap',
      ALLTIMERECORD:'lap',BESTLAP:'race',BESTRACELAP:'race',
      RACELAPRECORD:'race',BESTRACERECORD:'race'})[key]||'';
  };
  const recordChips=(card,category)=>{
    if(!['MotoGP','Moto2','Moto3'].includes(category))return '';
    const attrs=card._hass?.states?.[card._ids?.race]?.attributes||{};
    const rows=attrs.records_by_category?.[category];
    const found=new Map(),names={lap:'Absolut varvrekord',pole:'Pole · aktuellt kval',race:'Snabbaste racevarv'};
    const timeOk=time=>/^(?:\d{1,2}[:'])?\d{1,2}\.\d{3}$/.test(time);
    const currentYear=Number(String(attrs.date_start||'').slice(0,4));
    const validYear=year=>Number.isInteger(year)&&year>=1949&&year<=new Date().getFullYear()+1;
    const chip=(kind,time,rider,year,speed)=>{
      const meta=[String(rider||'').trim(),validYear(year)?String(year):''].filter(Boolean).join(' · ');
      const detail=[meta,Number.isFinite(speed)&&speed>0&&speed<500?
        String(Math.round(speed*10)/10)+' km/h':''].filter(Boolean).join(' · ');
      return '<span class="mgp-timing-record-chip" title="'+esc(detail)+'" aria-label="'+
        esc(names[kind]+': '+time+(detail?' · '+detail:''))+'">'+
        '<small class="mgp-record-kind">'+esc(names[kind])+'</small>'+
        '<strong>'+esc(time)+'</strong>'+
        (meta?'<span class="mgp-record-meta">'+esc(meta)+'</span>':'')+'</span>';
    };
    for(const record of Array.isArray(rows)?rows:[]){
      if(!record||typeof record!=='object')continue;
      const type=recordKind(record.type);
      if(type!=='race'||found.has(type))continue;
      const time=String(record.time??'').trim();
      if(!timeOk(time))continue;
      const rider=String(record.rider||'').trim(),year=Number(record.year),speed=Number(record.speed);
      found.set(type,chip(type,time,rider,year,speed));
    }
    // The current GP pole is P1's verified qualifying time, not a poleLap
    // value drawn from an unrelated session's records payload.
    const grid=attrs.start_grids?.[category];
    const leaders=Array.isArray(grid)?grid.filter(r=>Number(r?.position)===1):[];
    if(leaders.length===1){
      const pole=leaders[0],time=String(pole?.time??'').trim();
      if(timeOk(time))found.set('pole',chip('pole',time,String(pole.rider||'').trim(),currentYear));
    }
    if(!found.size)return '';
    return '<div class="mgp-timing-records" role="group" aria-label="'+esc(category)+' circuit records">'+
      ['pole','race'].map(k=>found.get(k)||'').join('')+'</div>';
  };
  // An ended session must keep its fastest observed lap with its own frozen
  // same-session roster, never with the incoming race's live attributes.
  const lapSeconds=raw=>{
    const match=/^(?:(\d+)[:'])?(\d{1,2})\.(\d{3})$/.exec(lap(raw));
    if(!match)return null;
    const seconds=Number(match[1]||0)*60+Number(match[2])+Number(match[3])/1000;
    return Number.isFinite(seconds)&&seconds>0?seconds:null;
  };
  const fastestSnapshotLap=card=>{
    const snap=card._snapshot;
    if(!snap||snap.day!==card._today||!Array.isArray(snap.riders))return null;
    const times=snap.riders.map(r=>lapSeconds(r.best_lap_time)).filter(v=>v!==null);
    return times.length?Math.min(...times):null;
  };
  const session=v=>({RAC:'Race',SPR:'Sprint'})[String(v||'').toUpperCase()]||String(v||'');
  const number=v=>/^#?\d+$/.test(String(v??'').trim())?String(Number(String(v).replace('#',''))):'';
  // Use only colors explicitly supplied by the provider; neutral fallback.
  const teamColor=v=>{
    const c=String(v??'').trim();
    return /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(c)?
      c:'var(--divider-color,#b4b4b4)';
  };
  const lap=v=>valid(v)&&!/^0+(?:[.:']0+)?$/.test(String(v).trim())?String(v):'—';
  const RACE_POINTS=[25,20,16,13,11,10,9,8,7,6,5,4,3,2,1];
  const SPRINT_POINTS=[12,9,7,6,5,4,3,2,1];
  const finishPoints=(r,category,name)=>{
    const rank=Number(r?.position);
    const currentLap=Number(r?.num_lap),completedLap=Number(r?.last_lap);
    // num_lap is the lap entered, NOT proof of passing the finish line.
    // Require the last lap to have been completed, even when the rider was lapped.
    // Missing/stale completed-lap data is not evidence of a finish.
    if(!Number.isInteger(rank)||rank<1||
      !Number.isInteger(currentLap)||currentLap<=0||
      !Number.isInteger(completedLap)||completedLap<currentLap)return null;
    const isRace=/^race$/i.test(String(name||''));
    const isSprint=category==='MotoGP'&&/^sprint$/i.test(String(name||''));
    if(!isRace&&!isSprint)return null;
    // MotoGP live id 1 is classifiable on the final result; id 20 is retired.
    // Never use the numeric id before the session has completed.
    const classified=String(r?.status_id??'')==='1'||
      /^(CL|CLASSIFIED|FINISHED)$/i.test(String(r?.status_name||'').trim());
    if(!classified)return null;
    return (isSprint?SPRINT_POINTS:RACE_POINTS)[rank-1]??0;
  };
  const finalClassification=card=>{
    const snap=card._snapshot,st=card._hass?.states?.[card._ids?.status];
    if(!snap||card._live||!/^(race|sprint)$/i.test(String(snap.name||'')))return false;
    const session=card._hass?.states?.[card._ids?.session];
    const stCat=cat(st?.attributes?.category||session?.attributes?.category);
    const rawName=String(st?.attributes?.session_shortname||session?.state||'').trim().toUpperCase();
    const stName=({RAC:'Race',SPR:'Sprint'})[rawName]||rawName;
    const matching=stCat===snap.category&&stName.toLowerCase()===String(snap.name).toLowerCase();
    const complete=String(st?.attributes?.session_status_id||'').toUpperCase()==='F'||
      String(st?.state||'').toLowerCase()==='finished';
    if(matching&&complete)card._mgpFinalResultKey=snap.key||[snap.day,snap.category,snap.name].join('|');
    return card._mgpFinalResultKey===(snap.key||[snap.day,snap.category,snap.name].join('|'));
  };

  // Only compare two complete observations in the SAME session.
  // Never confuse race movement with starting-grid differences.
  const movementFor=card=>{
    const snap=card._snapshot;
    const sessionKey=[card._activeKey||'',snap?.day||'',snap?.category||'',snap?.name||''].join('|');
    const entries=Array.isArray(snap?.riders)?snap.riders:[];
    if(!sessionKey||entries.length<2||card._spoiler()){
      card._racePositionHistory=null;
      return new Map();
    }
    const current=new Map();
    for(const rider of entries){
      const id=String(rider?.rider_id??'').trim();
      const rank=Number(rider?.position);
      if(!id||!Number.isInteger(rank)||rank<=0||current.has(id))continue;
      current.set(id,rank);
    }
    if(current.size<2)return card._racePositionHistory?.key===sessionKey?
      card._racePositionHistory.changes:new Map();
    const fingerprint=[...current].sort((a,b)=>a[0].localeCompare(b[0]))
      .map(([id,rank])=>id+':'+rank).join(',');
    const previous=card._racePositionHistory;
    if(previous?.key===sessionKey&&previous.fingerprint===fingerprint)return previous.changes;
    const changes=new Map();
    if(previous?.key===sessionKey){
      for(const [id,rank] of current){
        const old=previous.positions.get(id);
        if(Number.isInteger(old)&&old!==rank)changes.set(id,old-rank);
      }
    }
    card._racePositionHistory={key:sessionKey,fingerprint,positions:current,changes};
    return changes;
  };

  const style=`
    .nt-live-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#e10600;margin-right:9px;box-shadow:0 0 0 3px rgba(225,6,0,.13)}
    .nt-table{min-width:1040px!important}
    .nt-row{grid-template-columns:72px minmax(230px,1.7fr) 58px minmax(145px,1fr) 92px 92px minmax(108px,.8fr)!important}
    .nt-heading>span:nth-child(2){text-align:left!important}
    .nt-lap-pair{display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:0}
    .nt-lap-pair>small{font-size:10px;color:var(--secondary-text-color);font-weight:650;white-space:nowrap}
    .nt-lap-pair>small.nt-session-best{color:var(--motogp-fastest-lap-color,var(--error-color,#b71c1c));font-weight:850}
    .nt-lap-pair .nt-last-main{font-weight:850;white-space:nowrap}
    .nt-lap-pair .nt-best-main{font-size:13px;font-weight:900;white-space:nowrap}
    .mgp-tv-delay{display:flex;flex-direction:column;align-items:flex-start;gap:6px;position:relative;padding:4px 12px;width:max-content;max-width:100%;box-sizing:border-box}
    .mgp-tv-delay button{font:inherit;font-size:11px;border:1px solid var(--divider-color,#ddd);
      border-radius:8px;padding:5px 9px;background:var(--card-background-color,#fff);
      color:var(--primary-text-color);cursor:pointer}
    .mgp-tv-panel{display:flex;flex-direction:column;gap:10px;position:relative;z-index:2;
      width:min(300px,calc(100vw - 60px));box-sizing:border-box;
      padding:10px 12px;border:1px solid var(--divider-color,#ddd);border-radius:9px;
      background:var(--card-background-color,#fff)}
    .mgp-tv-panel label{display:block;font-size:12px;font-weight:800}
    .mgp-tv-panel input{display:block;width:100%;height:24px;margin:0;box-sizing:border-box;accent-color:var(--primary-color)}
    .mgp-tv-panel small{display:block;color:var(--secondary-text-color)}

    .nt-status-pair{display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:0}
    .nt-status-pair small{font-size:10px;color:var(--secondary-text-color)}
    .nt-position-up{color:#16803b;font-weight:900}.nt-position-down{color:#d39a00;font-weight:900}
    .nt-race-pos{display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;font-variant-numeric:tabular-nums;width:100%;height:100%;min-height:34px;box-sizing:border-box;border-radius:5px}
    .nt-race-pos.up{background:rgba(22,128,59,.23)}.nt-race-pos.down{background:rgba(211,154,0,.26)}
    .nt-race-pos-change{font-size:14px;font-weight:900;line-height:1}
    .nt-race-pos-change.up{color:#16803b}.nt-race-pos-change.down{color:#d39a00}
    .nt-position-zero{color:var(--secondary-text-color);font-weight:750}
    .nt-position-empty{color:var(--secondary-text-color)}
    .nt-podium-medal{display:inline-block;font-size:15px;line-height:1;vertical-align:middle}
    .nt-race-points{font-size:12px;font-weight:850;color:var(--primary-text-color);white-space:nowrap}
    .nt-session-record strong{color:var(--motogp-fastest-lap-color,var(--error-color,#b71c1c))}
    /* Records and observed fastest lap are part of the timing HEADER, not table rows. */
    .mgp-timing-header{border-bottom:1px solid var(--divider-color,#ddd)}
    .mgp-timing-header>.nt-head{width:100%}
    .mgp-capture-start,.mgp-capture-stop{font:inherit;font-size:11px;font-weight:750;border:1px solid var(--divider-color,#aaa);border-radius:8px;padding:7px 10px;margin:3px 4px 5px 12px;background:var(--secondary-background-color,rgba(127,127,127,.06));color:inherit;cursor:pointer}
    .mgp-capture-start{border-color:var(--success-color,#169b62);color:var(--success-color,#169b62)}
    .mgp-capture-running{display:inline-flex;align-items:center;font-size:11px;font-weight:750;padding:7px 8px 7px 14px}
    .mgp-capture-start:focus-visible,.mgp-capture-stop:focus-visible{outline:2px solid var(--primary-color,#039be5);outline-offset:2px}
    .mgp-timing-records{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:5px 16px 10px}
    .mgp-timing-record-chip{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:6px;row-gap:4px;align-items:center;min-width:0;border:1px solid var(--divider-color,#ddd);border-radius:9px;padding:7px 9px;background:var(--secondary-background-color,rgba(127,127,127,.045))}
    .mgp-timing-record-chip .mgp-record-kind{font-size:9px;font-weight:700;color:var(--secondary-text-color);min-width:0}
    .mgp-timing-record-chip strong{font-size:12px;font-weight:850;font-variant-numeric:tabular-nums;white-space:nowrap}
    .mgp-timing-record-chip .mgp-record-meta{grid-column:1/-1;font-size:10px;line-height:1.3;color:var(--secondary-text-color);overflow-wrap:anywhere;min-width:0}
    @media(max-width:560px){.mgp-timing-records{gap:4px;padding:6px}.mgp-timing-record-chip{grid-template-columns:minmax(0,1fr);gap:2px;padding:6px 5px;text-align:center}.mgp-timing-record-chip .mgp-record-kind{font-size:8px}.mgp-timing-record-chip strong{font-size:11px}.mgp-timing-record-chip .mgp-record-meta{font-size:9px}}
    .np-card{background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color);border:1px solid var(--divider-color,#ddd);border-radius:15px;overflow:hidden;min-width:0}
    .np-heading{display:flex;align-items:center;justify-content:space-between;gap:9px;border-bottom:1px solid var(--divider-color,#ddd);padding:11px 13px;font-size:14px;font-weight:900}
    .np-note{font-size:11px;color:var(--secondary-text-color);font-weight:550}
    .cats{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;align-items:stretch}
    .cats .cat{min-width:0;min-height:52px;display:flex;align-items:center;justify-content:center;gap:6px}
    .mgp-all-mark{font-size:15px;font-weight:900;letter-spacing:.04em}
    @media(max-width:480px){.cats{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.cats .cat{min-height:45px}}
    .np-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:10px 12px}
    .mgp-class-logo-wrap{display:flex;align-items:center;justify-content:center;width:100%;height:31px}
    .mgp-class-mark{display:none;max-width:min(100%,146px);max-height:29px;width:auto;height:auto;object-fit:contain}
    .mgp-class-mark[data-ready="true"]{display:block}
    .mgp-class-logo-fallback{font-size:16px;font-weight:900;font-style:normal}
    .mgp-class-mark[data-ready="true"]+.mgp-class-logo-fallback{display:none}
    .mgp-rider-flag{display:inline-block;vertical-align:-.08em;line-height:1;margin-right:6px;font-size:15px;white-space:nowrap}
    .nt-person-text .mgp-rider-flag{font-size:15px}
    @media(max-width:480px){.np-tabs{gap:5px;padding:8px}.mgp-class-logo-wrap{height:24px}.mgp-class-mark{max-height:22px}.mgp-rider-flag{font-size:13px}}
    .np-tab{border:1px solid var(--divider-color,#ddd);background:transparent;border-radius:13px;padding:7px 9px;color:inherit;font:inherit;font-size:11px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;min-height:41px}
    .np-tab[aria-selected=true]{border-color:#0099dc;background:rgba(0,153,220,.12)}
    /* Compact leaderboard rather than a full-width spreadsheet. */
    .np-card{container-type:inline-size}
    .np-standings{width:100%;table-layout:fixed;border-spacing:0;border-collapse:separate;font-size:12px}
    .np-standings th,.np-standings td{padding:11px 13px;border-top:1px solid var(--divider-color,#ddd);text-align:left;vertical-align:middle}
    .np-standings thead th{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.055em;
      color:var(--secondary-text-color)}
    .np-standings tbody tr{transition:background-color .15s ease}
    .np-standings tbody tr:hover{background:var(--secondary-background-color,rgba(127,127,127,.045))}
    .np-standings tbody tr:first-child{background:rgba(197,153,53,.055)}
    .np-standings th:first-child{width:64px}
    .np-standing-num{width:70px;white-space:nowrap;text-align:center!important}
    .np-standing-rank{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;
      border:1px solid transparent;border-radius:9px;font-size:12px;font-weight:900;
      font-variant-numeric:tabular-nums}
    .np-standing-rank.top-1{background:rgba(192,148,30,.12);border-color:rgba(192,148,30,.25);color:var(--primary-text-color)}
    .np-standing-rank.top-2{background:rgba(125,139,156,.12);border-color:rgba(125,139,156,.22)}
    .np-standing-rank.top-3{background:rgba(170,107,58,.11);border-color:rgba(170,107,58,.20)}
    .np-standing-number{display:inline-block;font-size:12px;font-weight:850;
      padding:5px 7px;border-radius:7px;background:var(--secondary-background-color,rgba(127,127,127,.075))}
    .np-standing-person{display:flex;align-items:center;gap:11px;min-width:0}
    .np-standing-color{display:inline-block;flex:none;width:5px;height:39px;border-radius:4px;
      background:var(--divider-color,#b4b4b4)}
    .np-standing-driver{min-width:0;display:flex;flex-direction:column;gap:5px}
    .np-standing-driver strong{font-size:13px;line-height:1.15;font-weight:850;overflow-wrap:anywhere}
    .np-standing-driver small{font-size:10.5px;color:var(--secondary-text-color);line-height:1.25;overflow-wrap:anywhere}
    .np-standing-visual{width:30%}
    .np-standing-track{height:9px;width:100%;box-sizing:border-box;border-radius:99px;
      border:1px solid var(--divider-color,rgba(127,127,127,.24));
      background:var(--secondary-background-color,rgba(127,127,127,.13));overflow:hidden}
    .np-standing-fill{display:block;height:100%;border-radius:99px;max-width:100%;
      background:var(--divider-color,#b4b4b4)}
    .np-standing-points{width:115px;text-align:right!important;font-variant-numeric:tabular-nums}
    .np-standing-score{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
    .np-standing-score strong{font-size:14px;line-height:1.1;font-weight:900}
    .np-standing-score small{font-size:9px;font-weight:750;color:var(--secondary-text-color);
      letter-spacing:.01em;white-space:nowrap}
    @container (max-width:760px){
      .np-standings .np-standing-visual{display:none}
      .np-standings th:first-child{width:52px}
      .np-standing-num{width:55px}
      .np-standing-points{width:90px}
      .np-standings th,.np-standings td{padding:9px 9px}
      .np-standing-driver strong{font-size:12px}
    }
    @container (max-width:430px){
      .np-standings th:first-child{width:39px}
      .np-standing-num{width:45px}
      .np-standing-points{width:67px}
      .np-standings th,.np-standings td{padding:8px 5px}
      .np-standing-person{gap:6px}
      .np-standing-color{width:4px;height:36px}
      .np-standing-driver strong{font-size:11px}
      .np-standing-driver small{font-size:9px}
      .np-standing-number{font-size:10px;padding:4px 3px}
      .np-standing-rank{min-width:26px;height:27px;font-size:11px}
      .np-standing-score strong{font-size:12px}
      .np-standing-score small{font-size:8px}
    }
    .np-modes{display:flex;flex-wrap:wrap;gap:7px;padding:10px 13px;border-top:1px solid var(--divider-color,#ddd)}
    .np-modes button{font:inherit;font-size:12px;font-weight:800;border-radius:10px;padding:7px 12px;cursor:pointer;background:transparent;color:inherit;border:1px solid var(--divider-color,#ddd)}
    .np-modes button[aria-pressed="true"]{background:rgba(3,169,244,.12);border-color:var(--primary-color,#03a9f4)}
    .np-projection-shift{display:inline-block;font-size:12px;font-weight:900;margin-left:4px}
    .np-empty{padding:13px;color:var(--secondary-text-color);font-size:12px}
    .np-top-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}
    .np-hide-row{display:flex;justify-content:flex-end;padding:7px 12px}
    .np-show-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;
      padding:7px 12px;border:1px solid var(--divider-color,#ddd);border-radius:18px;
      font:inherit;font-size:12px;font-weight:800;cursor:pointer;background:transparent;color:inherit}
    .np-show-button[aria-expanded=true]{border-color:var(--primary-color,#039be5);
      background:rgba(0,153,220,.1)}
    .np-grid.note{grid-template-columns:repeat(2,minmax(0,1fr))}
    @media(max-width:600px){.np-note{font-size:10px}}
  `;
  function ensureStyle(card) {
    if(!card.shadowRoot||card.shadowRoot.querySelector('[data-motogp-ui-preview]'))return;
    const s=document.createElement('style');s.setAttribute('data-motogp-ui-preview','');s.textContent=style;
    card.shadowRoot.appendChild(s);
  }
  // One grid entry for one number only. Refuse duplicates rather than attributing a
  // rider's start position to the wrong competitor or another class.
  function startPosition(card,r) {
    const snap=card._snapshot,live=card._live;
    if(!live||!snap||!['Race','Sprint'].includes(session(snap.name)))return null;
    if(snap.category!==live.category||session(snap.name)!==session(live.name))return null;
    const race=card._hass?.states?.[card._ids.race],a=race?.attributes||{};
    const grids=a.start_grids||{};
    const grid=grids[snap.category],num=number(r.number),position=Number(r.position);
    if(!Array.isArray(grid)||!num||!Number.isInteger(position)||position<=0)return null;
    const candidates=grid.filter(x=>number(x?.number)===num);
    if(candidates.length!==1)return null;
    const start=Number(candidates[0].position);
    if(!Number.isInteger(start)||start<=0||grid.filter(x=>Number(x?.position)===start).length!==1)return null;
    return start-position;
  }
  // The old lap cell can include nested PB spans. Find its balanced closing tag
  // instead of matching against a regex that truncates the PB badge.
  function lapCellRange(row,r) {
    const count=Number(r.num_lap),shown=Number.isFinite(count)&&count>0?String(r.num_lap):'—';
    const anchor=`</span></span><span>${esc(shown)}</span>`;
    const offset=row.indexOf(anchor);
    if(offset<0)return null;
    const begin=row.indexOf('<span',offset+anchor.length);
    if(begin<0)return null;
    const tags=/<\/?span\b[^>]*>/g;tags.lastIndex=begin;
    let depth=0,match;
    while((match=tags.exec(row))) {
      depth+=match[0].startsWith('</')?-1:1;
      if(depth===0)return {begin,end:tags.lastIndex};
    }
    return null;
  }
  function install() {
    const Overview=customElements.get(OVERVIEW),Timing=customElements.get(TIMING);
    if(Overview?.buildInfo?.version!==REQUIRED||Timing?.buildInfo?.version!==REQUIRED) {
      console.error(`[MotoGP UI preview] Expected ${REQUIRED}; no changes`);return;
    }
    if(Timing.prototype._motogpUiPreview)return;
    const oldTiming=Timing.prototype._timing;
    Timing.prototype._timing=function() {
      let html=oldTiming.call(this);
      ensureStyle(this);
      if(this._spoiler())return html;
      // The API lap counter denotes the current lap, not completed laps.
      // The legacy base computes total-current ("after this lap"); show
      // remaining including the lap in progress. Never relabel a finished
      // session or fabricate a current lap before verified live timing.
      const lapState=this._hass?.states?.[this._ids?.laps];
      const current=Number(lapState?.state);
      const total=Number(lapState?.attributes?.num_laps);
      if(this._live&&/^(race|sprint)$/i.test(String(this._live.name||''))&&
          Number.isInteger(current)&&Number.isInteger(total)&&
          current>0&&total>0&&current<=total){
        const previous='Varv '+current+'/'+total+' · '+(total-current)+' kvar';
        const next='Varv '+current+'/'+total+' · '+
          (current===total?'Sista varvet':(total-current+1)+' kvar');
        html=html.replace(previous,next);
      }
      const category=this._live?.category||this._snapshot?.category;
      // Extend the existing timing header: title/lap/feed toggle stays a button,
      // while official circuit records and observed session best stay in the same
      // visual header region, outside the button. Keep the rider table separate.
      if(html.includes('<button type="button" class="nt-head"')&&html.includes('</button>')){
        const helper=this._hass?.states?.['input_number.motogp_tv_delay_seconds'];
        const rawDelay=Number(helper?.state);
        const min=Number(helper?.attributes?.min),max=Number(helper?.attributes?.max),step=Number(helper?.attributes?.step);
        const rangeOk=helper&&Number.isFinite(min)&&Number.isFinite(max)&&min>=0&&max>=min&&max<=300;
        const increment=Number.isFinite(step)&&step>0?step:1;
        const haveDelay=rangeOk&&Number.isFinite(rawDelay)&&rawDelay>=min&&rawDelay<=max;
        const delayValue=haveDelay?rawDelay:0;
        const delayControl=this._live&&!this._spoiler()?'<div class="mgp-tv-delay">'+
          '<button type="button" data-mgp-tv-delay aria-expanded="'+Boolean(this._tvDelayOpen)+'">'+
          '⏱ TV-delay '+(haveDelay?delayValue+' s':'ej inställd')+'</button>'+
          (this._tvDelayOpen?'<div class="mgp-tv-panel"><label>TV-fördröjning · '+(haveDelay?delayValue+' s':'saknar giltig hjälpare')+'</label>'+
            (haveDelay?'<input type="range" data-mgp-tv-slider min="'+min+'" max="'+max+'" step="'+increment+'" value="'+delayValue+'" aria-label="TV-fördröjning i sekunder">'+
              '<small>Tillåtet intervall: '+min+'–'+max+' s · steg '+increment+' s</small>':
              '<small>Kontrollera input_number.motogp_tv_delay_seconds och dess min/max/step i Home Assistant.</small>')+
            '</div>':'')+'</div>':'';
        // Capture runs in HA backend. Query status at most every 10 seconds;
        // never fetch additional live timing from the browser.
        if(this._live&&typeof this._hass?.callWS==='function'&&
           (!this._captureProbeAt||Date.now()-this._captureProbeAt>10000)){
          this._captureProbeAt=Date.now();
          this._hass.callWS({type:'motogp_sensor/timing_capture',action:'status'}).then(status=>{
            const before=Boolean(this._captureStatus?.active);
            this._captureStatus=status;
            if(before!==Boolean(status?.active))this._render();
          }).catch(()=>{this._captureStatusError=true;});
        }
        const captureControl=this._live&&typeof this._hass?.callWS==='function'?
          this._captureStatus?.active?
            '<span class="mgp-capture-running" role="status">🔴 Spelar in · '+esc(this._captureStatus.method||'')+'</span>'+
              '<button type="button" class="mgp-capture-stop" data-mgp-capture-stop>Stoppa</button>':
            '<button type="button" class="mgp-capture-start" data-mgp-capture-start'+
              (this._capturePending?' disabled':'')+'>'+
              (this._capturePending?'⏳ Startar…':'⏺ Starta loggning')+'</button>':
          '';
        const headerDetails=delayControl+captureControl+recordChips(this,category);
        if(headerDetails){
          html=html.replace('<button type="button" class="nt-head"',
            '<div class="mgp-timing-header"><button type="button" class="nt-head"');
          html=html.replace('</button>','</button>'+headerDetails+'</div>');
        }
      }
      if(!this._snapshot?.riders?.length||this._snapshot.day!==this._today)return html;
      if(this._live)html=html.replace('<span class="nt-label">🏁 ',
        '<span class="nt-label"><span class="nt-live-dot" aria-label="Live"></span>');
      // In the single-file lap-stats addon the lightning bolt only denotes
      // a session record; personal-best labels remain unchanged.
      html=html.replace(/⚡/g,'⏱');
      html=html.replace('<span>SENASTE</span>','<span>SENASTE VARV</span>')
        .replace('<span>Δ FRAMFÖR</span>','<span>FRAMFÖR</span>')
        .replace('<span>Δ LEDARE</span>','<span>LEDARE</span>');
      const raceFinished=finalClassification(this);
      if(raceFinished)html=html.replace('<span>LEDARE</span>','<span>VINNARE</span>');
      const fastest=fastestSnapshotLap(this);
      const positionChanges=movementFor(this);
      let n=0;
      // The rider-lap popup extension can install before this UI extension.
      // It adds safe data-* / accessibility attributes to <div class="nt-row">.
      // Match both plain and enriched opening tags; never silently skip the
      // entire row (which hides the per-rider fastest-lap and position details).
      const riderStart=/<div class="nt-row(?: unclassified)?"(?:\s[^>]*)?>/;
      const parts=('\u0000'+html).split(/(?=<div class="nt-row(?: unclassified)?"(?:\s[^>]*)?>)/);
      html=parts.map((row,i)=>{
        if(!i||!riderStart.test(row.slice(0,400)))return row;
        const r=this._snapshot.riders[n++];if(!r)return row;
        if(raceFinished){
          const rank=Number(r.position);
          if(Number.isInteger(rank)&&rank>=1&&rank<=3){
            const medal=['🥇','🥈','🥉'][rank-1];
            const cell='<span>'+esc(rank)+'</span>';
            if(row.includes(cell))row=row.replace(cell,
              '<span class="nt-race-pos"><span class="nt-podium-medal" aria-label="Pallplats '+rank+'">'+medal+'</span> '+rank+'</span>');
          }
          if(rank===1)row=row.replace('<span>LEDARE</span>','<span>VINNARE</span>');
        }
        const riderId=String(r.rider_id??'').trim();
        const movement=raceFinished?null:positionChanges.get(riderId);
        if(Number.isInteger(movement)&&movement!==0){
          const rank=Number(r.position);
          const upward=movement>0;
          const marker='<span class="nt-race-pos-change '+(upward?'up':'down')+
            '" title="'+esc((upward?'Upp ':'Ner ')+Math.abs(movement)+' positioner sedan föregående uppdatering')+
            '" aria-label="'+esc((upward?'Upp ':'Ner ')+Math.abs(movement)+' positioner')+'">'+
            (upward?'▲':'▼')+Math.abs(movement)+'</span>';
          // Scope replacement to the very first position cell in this rider row.
          const rankCell='<span>'+esc(rank)+'</span>';
          if(rank>0&&row.includes(rankCell))row=row.replace(rankCell,
            '<span class="nt-race-pos '+(upward?'up':'down')+'">'+esc(rank)+marker+'</span>');
        }
        if(r.nation)row=row.replace('<span class="nt-person-text"><b>',
          '<span class="nt-person-text"><b>'+riderFlag(r.nation));
        const range=lapCellRange(row,r);
        if(range) {
          const original=row.slice(range.begin,range.end),best=lap(r.best_lap_time);
          const seconds=lapSeconds(r.best_lap_time);
          const overall=fastest!==null&&seconds!==null&&Math.abs(seconds-fastest)<0.0005;
          const qualifying=/^(Q1|Q2)$/i.test(String(this._live?.name||this._snapshot?.name||''));
          const cell=qualifying?
            `<span class="nt-lap-pair"><span class="nt-best-main"${overall?' style="color:var(--motogp-fastest-lap-color,var(--error-color,#b71c1c))"':''}>${esc(best)}</span>`+
              `<small>Senaste: ${original}</small></span>`:
            `<span class="nt-lap-pair"><span class="nt-last-main">${original}</span>`+
              `<small${overall?' class="nt-session-best"':''}>Snabbaste: ${overall?'⏱ ':''}${esc(best)}</small></span>`;
          row=row.slice(0,range.begin)+cell+row.slice(range.end);
        }
        const status=r.on_pit?'PIT':valid(r.status_name)?String(r.status_name):valid(r.status_id)?String(r.status_id):'—';
        const change=startPosition(this,r);
        const text=change===null?'—':change>0?`▲ +${change}`:change<0?`▼ −${Math.abs(change)}`:'= 0';
        const cl=change===null?'nt-position-empty':change>0?'nt-position-up':change<0?'nt-position-down':'nt-position-zero';
        const end=`<span>${esc(status)}</span></div>`;
        if(raceFinished){
          const points=finishPoints(r,this._snapshot.category,this._snapshot.name);
          const awarded=points===null?'—':points+' p';
          if(row.includes(end))row=row.replace(end,
            '<span class="nt-status-pair"><strong class="nt-race-points">'+esc(awarded)+
            '</strong><small>'+esc(status)+'</small></span></div>');
        }else if(row.includes(end))row=row.replace(end,`<span class="nt-status-pair"><strong class="${cl}">${text}</strong>`+
          `<small>${esc(status)}</small></span></div>`);
        return row;
      }).join('').slice(1);
      return html;
    };
    const oldClick=Overview.prototype._click;
    Overview.prototype._click=function(e) {
      const target=e.target;
      const standings=target?.closest?.('[data-motogp-standings-toggle]');
      if(standings){this._standingOpen=!this._standingOpen;if(this._standingOpen)this._scheduleOpen=false;this._render();return;}
      const tab=target?.closest?.('[data-motogp-standing]');
      if(tab){this._standingTab=tab.getAttribute('data-motogp-standing');this._render();return;}
      const mode=target?.closest?.('[data-motogp-standing-mode]');
      if(mode){this._standingMode=mode.getAttribute('data-motogp-standing-mode');this._render();return;}
      return oldClick.call(this,e);
    };
    const oldSchedule=Overview.prototype._schedule;
    Overview.prototype._schedule=function(race,now) {
      const html=oldSchedule.call(this,race,now);
      // Preserve native filter attributes/click handling; only replace visible marks.
      const formatted=html.replace(/(<button type="button" class="cat" data-category=")(MotoGP|Moto2|Moto3)("[^>]*>)(?:MotoGP|Moto2|Moto3)(<\/button>)/g,
        (_full,start,name,end,close)=>start+name+end+classMark(name)+close)
        .replace(/(<button type="button" class="cat" data-category="Total"[^>]*>)Total(<\/button>)/g,
          '$1<span class="mgp-all-mark">🏁 ALL</span>$2');
      // Weekend schedule visibility is owned solely by the event-header modal.
      // Never insert a second panel above the separately rendered timing card.
      return formatted;
    };
    // The official classification is never modified. Projections are rendered only on request.
    const racePoints=[25,20,16,13,11,10,9,8,7,6,5,4,3,2,1];
    const sprintPoints=[12,9,7,6,5,4,3,2,1];
    const numericPoints=v=>valid(v)&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
    const formatted=n=>String(Math.round(n*100)/100).replace('.',',');
    function seasonState(card){
      const season=card._hass?.states?.[card._ids?.season||'sensor.motogp_current_season'];
      const race=card._hass?.states?.[card._ids?.race];
      const calendar=race?.attributes?.season_calendar;
      const year=Number(season?.attributes?.year??season?.state);
      if(!Number.isInteger(year)||!Array.isArray(calendar)||calendar.length<10)return null;
      const periods=calendar.map(e=>({
        start:Date.parse(String(e?.date_start??'').slice(0,10)+'T00:00:00Z'),
        end:Date.parse(String(e?.date_end??'').slice(0,10)+'T23:59:59Z')
      })).filter(e=>Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>=e.start);
      if(periods.length!==calendar.length||periods.some(e=>new Date(e.start).getUTCFullYear()!==year))return null;
      periods.sort((a,b)=>a.start-b.start);
      const now=Date.now();
      return {total:periods.length,remaining:periods.filter(e=>e.end>=now).length,
        finished:now>periods[periods.length-1].end+48*3600000,year};
    }
    function liveProjection(card,tab,rows,season){
      if(!season||season.remaining>Math.ceil(season.total/2))return null;
      const live=card._live,snap=card._snapshot;
      if(!live||!snap||!card._today||snap.day!==card._today||live.category!==tab||snap.category!==tab||
          session(live.name)!==session(snap.name))return null;
      const name=session(live.name);
      if(name!=='Race'&&!(name==='Sprint'&&tab==='MotoGP'))return null;
      const points=name==='Sprint'?sprintPoints:racePoints;
      if(!Array.isArray(snap.riders)||!snap.riders.length)return null;
      const liveNumbers=new Map(),observedPositions=new Set();
      for(const rider of snap.riders){
        const number=Number(rider.number),pos=Number(rider.position);
        if(!Number.isInteger(number)||number<=0||liveNumbers.has(number))return null;
        if(!Number.isInteger(pos)||pos<=0)continue;
        if(observedPositions.has(pos))return null;
        observedPositions.add(pos);
        // A rider flagged as retired must not receive projected points.
        const retired=[20,21,22].includes(Number(rider.status_id));
        liveNumbers.set(number,retired?0:(points[pos-1]??0));
      }
      const officialNumbers=new Set();
      for(const row of rows){
        const n=Number(row.number);
        if(!Number.isInteger(n)||n<=0||officialNumbers.has(n))return null;
        officialNumbers.add(n);
      }
      if(![...liveNumbers.keys()].some(n=>officialNumbers.has(n)))return null;
      const projected=rows.map(r=>({...r,officialPosition:Number(r.position),
        projectedPoints:numericPoints(r.points)===null?null:
          numericPoints(r.points)+(liveNumbers.get(Number(r.number))??0),
        addedPoints:liveNumbers.get(Number(r.number))??0}));
      if(projected.some(r=>r.projectedPoints===null))return null;
      projected.sort((a,b)=>b.projectedPoints-a.projectedPoints||a.officialPosition-b.officialPosition);
      return projected.map((r,i)=>({...r,position:i+1,points:r.projectedPoints}));
    }
    function standingsHtml(card) {
      if(card._spoiler())return '';
      const tab=['Moto3','Moto2','MotoGP'].includes(card._standingTab)?card._standingTab:'MotoGP';
      const state=card._hass?.states?.[card._ids?.standings||'sensor.motogp_rider_standings'];
      const season=seasonState(card);
      const mode=['official','live','title'].includes(card._standingMode)?card._standingMode:'official';
      const buttons=['Moto3','Moto2','MotoGP'].map(c=>'<button type="button" class="np-tab"'+
        ' data-motogp-standing="'+c+'" role="tab" aria-label="'+c+'" aria-selected="'+(c===tab)+'">'+classMark(c)+'</button>').join('');
      let head='<section class="np-card" aria-label="VM-ställning"><div class="np-heading">'+
        '<span>🏆 '+(season?.finished?'Slutlig VM-ställning':'VM-ställning')+'</span></div>'+
        '<div class="np-tabs" role="tablist" aria-label="VM-klass">'+buttons+'</div>';
      const classes=state?.attributes?.standings_by_category;
      const rows=classes&&Object.prototype.hasOwnProperty.call(classes,tab)?
        classes[tab]:tab==='MotoGP'?state?.attributes?.standings:null;
      if(!Array.isArray(rows)||!rows.length)return head+'<div class="np-empty">'+esc(tab)+': inväntar verifierad klassvis data från backend.</div></section>';
      const eligible=season&&season.remaining<=Math.ceil(season.total/2)&&!season.finished;
      const modes=[['official','Officiell'],['live','Live'],['title','Mästerskapskamp']];
      if(eligible)head+='<div class="np-modes" role="group" aria-label="VM-visning">'+
        modes.map(([key,label])=>'<button type="button" data-motogp-standing-mode="'+key+
        '" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div>';
      const active=eligible?mode:'official';
      const projected=active==='live'?liveProjection(card,tab,rows,season):null;
      const shown=projected??rows;
      let note=active==='live'?(projected?
        'PRELIMINÄR PROGNOS – baserad på liveplacering. Poängen bokförs inte officiellt.':
        'Ingen säker liveprognos för vald klass just nu; officiell ställning visas.') :
        'Senast publicerad VM-ställning · uppdateras separat från livetiming.';
      if(active==='title'){
        if(!season)note='Kalenderunderlag saknas – kan inte beräkna återstående poäng.';
        else{
          const perWeek=tab==='MotoGP'?37:25;
          const max=season.remaining*perWeek;
          note='🏁 '+season.remaining+' GP-helger återstår · upp till '+max+
            ' poäng kvar (teoretiskt övre tak'+(tab==='MotoGP'?', förutsätter sprint varje helg':'')+
            '). Förare som inte kan nå ledaren ens med detta tak är matematiskt utslagna.';
        }
      }
      const leader=Math.max(0,...shown.map(r=>numericPoints(r.points)??0));
      const officialLead=Math.max(0,...rows.map(r=>numericPoints(r.points)??0));
      const cap=season?season.remaining*(tab==='MotoGP'?37:25):null;
      const leaderboard=shown.map(r=>{
        const rank=Number(r.position);
        const podium=Number.isInteger(rank)&&rank>=1&&rank<=3?' top-'+rank:'';
        const trophy=active==='official'&&season?.finished&&rank>=1&&rank<=3?
          ['🏆','🥈','🥉'][rank-1]+' ':'';
        const accent=teamColor(r.team_color);
        const score=numericPoints(r.points);
        const proportion=leader>0&&score!==null?Math.max(0,Math.min(100,score/leader*100)):0;
        const gap=leader>0&&score!==null?Math.max(0,Math.round((leader-score)*100)/100):null;
        let gapText=gap===null?'':gap===0?'LEDARE':'−'+formatted(gap)+' p';
        if(active==='official'&&season?.finished&&rank===1)gapText='VÄRLDSMÄSTARE';
        if(projected)gapText='Prognos: '+(r.addedPoints>0?'+':'')+formatted(r.addedPoints)+' p';
        if(active==='title'&&cap!==null&&score!==null)
          gapText=score+cap<officialLead?'UTSLAGEN':'TEORETISKT MÖJLIG · max '+formatted(score+cap)+' p';
        const bar=leader>0&&score!==null?
          '<div class="np-standing-track" role="img" aria-label="Poäng relativt ledaren: '+esc(formatted(proportion))+' procent">'+
          '<span class="np-standing-fill" style="width:'+proportion.toFixed(1)+'%;background:'+accent+'"></span></div>':'';
        const officialRank=projected?Number(r.officialPosition):null;
        const change=Number.isInteger(officialRank)&&officialRank!==rank?
          ' <small class="np-projection-shift">'+(officialRank>rank?'▲':'▼')+Math.abs(officialRank-rank)+'</small>':'';
        return '<tr><td><span class="np-standing-rank'+podium+'">'+trophy+esc(r.position??'—')+'</span>'+change+'</td>'+
          '<td class="np-standing-num"><span class="np-standing-number">'+(r.number===null||r.number===undefined||r.number===''?'—':'#'+esc(r.number))+'</span></td>'+
          '<td><div class="np-standing-person"><span class="np-standing-color" style="background:'+accent+'"></span>'+
          '<span class="np-standing-driver"><strong>'+riderFlag(r.nation)+esc(r.rider||'—')+'</strong><small>'+esc(r.team||'Team saknas')+'</small></span></div></td>'+
          '<td class="np-standing-visual">'+bar+'</td>'+
          '<td class="np-standing-points"><div class="np-standing-score"><strong>'+esc(score===null?'—':formatted(score))+'</strong><small>'+esc(gapText)+'</small></div></td></tr>';
      }).join('');
      return head+'<table class="np-standings"><thead><tr><th>Pos</th><th class="np-standing-num">Nr</th>'+
        '<th>Förare / team</th><th class="np-standing-visual">Relativ poäng</th><th class="np-standing-points">Poäng</th></tr></thead><tbody>'+
        leaderboard+'</tbody></table><p class="np-note" style="padding:11px 13px 13px">'+esc(note)+'</p></section>';
    }
    const oldRender=Overview.prototype._render;
    Overview.prototype._render=function() {
      oldRender.call(this);ensureStyle(this);
      if(!this._hass)return;
      const view=this.shadowRoot?.getElementById('app');if(!view)return;
      // Startgrid belongs exclusively to the timing card (pre-session).
      // Never insert a second, older T-15 grid into the overview.
      if(this._spoiler())return;
      const open=this._standingOpen===true;
      const button='<div class="np-top-actions"><button type="button" class="np-show-button" '+
        'data-motogp-standings-toggle aria-expanded="'+open+'">'+
        '🏆 '+(open?'Dölj VM-ställning':'Visa VM-ställning')+'</button></div>';
      // The button lives at the event header, before the schedule. The standings
      // are on-demand and no longer push live timing below the fold.
      view.innerHTML=view.innerHTML.includes('</section>')
        ?view.innerHTML.replace('</section>',button+'</section>')
        :view.innerHTML.includes('<div class="foot">')
          ?view.innerHTML.replace('<div class="foot">',button+'<div class="foot">')
          :view.innerHTML+button;
      if(open){
        const standings=standingsHtml(this);
        view.innerHTML=view.innerHTML.includes('</section>')
          ?view.innerHTML.replace('</section>', '</section>'+standings)
          :view.innerHTML.includes('<div class="foot">')
            ?view.innerHTML.replace('<div class="foot">',standings+'<div class="foot">')
            :view.innerHTML+standings;
      }
      readyClassMarks(view);
    };
    const oldTimingClick=Timing.prototype._click;
    Timing.prototype._click=function(e){
      const action=e.target?.closest?.('[data-mgp-capture-start]')?'start':
        e.target?.closest?.('[data-mgp-capture-stop]')?'stop':null;
      if(action){
        if(this._capturePending||this._spoiler()||typeof this._hass?.callWS!=='function')return;
        this._capturePending=true;this._render();
        this._hass.callWS({type:'motogp_sensor/timing_capture',action}).then(status=>{
          this._captureStatus=status;this._capturePending=false;
          this._captureProbeAt=Date.now();this._render();
        }).catch(()=>{
          this._capturePending=false;this._captureStatusError=true;this._render();
        });
        return;
      }
      if(e.target?.closest?.('[data-mgp-tv-delay]')){
        this._tvDelayOpen=!this._tvDelayOpen;
        this._render();
        return;
      }
      return oldTimingClick.call(this,e);
    };
    const oldTimingRender=Timing.prototype._render;
    Timing.prototype._render=function(){
      if(!this._tvDelayChangeBound&&this.shadowRoot?.addEventListener){
        this.shadowRoot.addEventListener('change',e=>{
          if(!e.target?.matches?.('[data-mgp-tv-slider]'))return;
          const helper=this._hass?.states?.['input_number.motogp_tv_delay_seconds'];
          if(!helper)return;
          const min=Number(helper.attributes?.min),max=Number(helper.attributes?.max);
          const step=Number(helper.attributes?.step);
          const value=Number(e.target.value);
          if(!Number.isFinite(value)||!Number.isFinite(min)||!Number.isFinite(max)||
             !Number.isFinite(step)||step<=0||min<0||max>300||max<min||
             value<min||value>max||Math.abs((value-min)/step-Math.round((value-min)/step))>1e-7)return;
          this._hass.callService('input_number','set_value',{
            entity_id:'input_number.motogp_tv_delay_seconds',value
          });
        });
        this._tvDelayChangeBound=true;
      }
      return oldTimingRender.call(this);
    };
    Timing.prototype._motogpUiPreview=BUILD;
    Overview.prototype._motogpUiPreview=BUILD;
    console.info(`[MotoGP UI preview] ${BUILD} installed in the existing one-file Next resource`);
  }
  Promise.all([customElements.whenDefined(OVERVIEW),customElements.whenDefined(TIMING)]).then(install);
})();
