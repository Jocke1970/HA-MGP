/* HA-MGP season calendar: off-weekend alternative for the overview card. */
(() => {
  'use strict';
  const TAG='ha-motogp-next-overview-card';
  const BUILD='calendar-20261114-01';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const parseDate=raw=>{
    const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw||''));
    if(!m)return null;
    const d=new Date(+m[1],+m[2]-1,+m[3],12);
    return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d:null;
  };
  const dateKey=d=>d?''+[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'):'';
  // FIM/MotoGP's provisional 2027 season, published 25 September 2026.
  // Explicitly an offline calendar snapshot, NOT a Pulselive event UUID.
  // Do not request historical classifications for a published-only ID.
  // https://www.fim-moto.com/en/news/news-detail/article/2027-provisional-fim-motogptm-world-championship-calendar
  const PUBLISHED_2027=Object.freeze([["2027-03-05","2027-03-07","Thailand","Thailand","Buriram"],["2027-03-12","2027-03-14","Qatar","Qatar","Lusail"],["2027-04-02","2027-04-04","Brazil","Brazil","Goiania"],["2027-04-09","2027-04-11","Argentina","Argentina","Buenos Aires"],["2027-04-23","2027-04-25","USA","USA","Austin"],["2027-05-07","2027-05-09","Spain","Spain","Jerez"],["2027-05-14","2027-05-16","France","France","Le Mans"],["2027-05-28","2027-05-30","Italy","Italy","Mugello"],["2027-06-11","2027-06-13","Catalonia","Spain","Barcelona"],["2027-06-25","2027-06-27","Netherlands","Netherlands","Assen"],["2027-07-09","2027-07-11","Germany","Germany","Sachsenring"],["2027-07-16","2027-07-18","Czechia","Czechia","Brno"],["2027-08-13","2027-08-15","Great Britain","Great Britain","Silverstone"],["2027-08-27","2027-08-29","Austria","Austria","Red Bull Ring"],["2027-09-10","2027-09-12","San Marino","San Marino","Misano"],["2027-09-17","2027-09-19","Aragon","Spain","MotorLand Aragón"],["2027-10-01","2027-10-03","Portugal","Portugal","Portimao"],["2027-10-15","2027-10-17","Japan","Japan","Motegi"],["2027-10-22","2027-10-24","Malaysia","Malaysia","Sepang"],["2027-10-29","2027-10-31","Indonesia","Indonesia","Mandalika"],["2027-11-12","2027-11-14","Australia","Australia","Adelaide Street Circuit"],["2027-11-26","2027-11-28","Valencia","Spain","Ricardo Tormo"]].map(
    ([date_start,date_end,short_name,country,circuit],i)=>({
      id:'published-2027-'+String(i+1).padStart(2,'0'),
      date_start,date_end,short_name:short_name+' GP',country,circuit,provisional:true
    })
  ));
  // Published pre-season dates, separate from the 22 championship rounds.
  // Display IDs are NOT Results UUIDs, Broadcast IDs or timing IDs.
  // Valencia's timing event 600 is verified separately, but must be resolved
  // to a Results UUID before requesting a historical classification.
  const PRESEASON_2027=Object.freeze([
    ['2026-12-01','2026-12-01','Valencia Test','MotoGP','Spain','Ricardo Tormo','official'],
    ['2027-01-29','2027-01-30','Sepang Shakedown','MotoGP','Malaysia','Sepang','official'],
    ['2027-01-31','2027-02-01','Sepang Official Test','MotoGP','Malaysia','Sepang','official'],
    ['2027-02-06','2027-02-07','Buriram Official Test','MotoGP','Thailand','Buriram','official'],
    ['2027-02-16','2027-02-17','Jerez Private Test','Moto2','Spain','Jerez','private'],
    ['2027-02-18','2027-02-19','Jerez Official Test','Moto3','Spain','Jerez','official'],
    ['2027-02-20','2027-02-21','Jerez Official Test','Moto2','Spain','Jerez','official']
  ].map(([date_start,date_end,short_name,test_category,country,circuit,test_access],i)=>({
    id:'published-test-2027-'+String(i+1).padStart(2,'0'),date_start,date_end,
    short_name,test_category,country,circuit,test_access,provisional:true,test:true
  })));
  // Image credits are displayed with any preview; an artwork licence does
  // not establish that a historical/proposed geometry matches MotoGP 2027.
  const REFERENCE_ARTWORK=Object.freeze({
    'Adelaide Street Circuit':{
      author:'Houseofsloth',
      license:'CC BY 4.0',
      licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
      source:'https://commons.wikimedia.org/w/index.php?curid=198168198',
      preview:'https://commons.wikimedia.org/wiki/Special:Redirect/file/Adelaide_MotoGP_Proposal.svg',
      label:'Föreslagen MotoGP-sträckning · ej verifierad för 2027'
    },
    'Buenos Aires':{
      author:'Gustavo Girardelli',
      license:'CC BY-SA 4.0',
      licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
      source:'https://commons.wikimedia.org/w/index.php?curid=38920822',
      preview:null,
      label:'Historisk banreferens · 2027 års MotoGP-variant ej verifierad',
      dataCredit:'Innehåller OpenStreetMap-data (ODbL)'
    }
  });
  const referenceArtwork=circuit=>REFERENCE_ARTWORK[String(circuit||'').trim()]||null;
  const artworkCredit=ref=>ref?
    '<div class="mgp-season-art-credit">'+
    '<span>'+esc(ref.label)+'</span>'+
    '<span>Bild: <a href="'+esc(ref.source)+'" target="_blank" rel="noopener noreferrer">'+esc(ref.author)+'</a>'+
    ' · <a href="'+esc(ref.licenseUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(ref.license)+'</a>'+
    (ref.dataCredit?' · '+esc(ref.dataCredit):'')+'</span></div>':'';
  const flagCountry={
    thailand:'🇹🇭',argentina:'🇦🇷',brazil:'🇧🇷',brasil:'🇧🇷',usa:'🇺🇸',qatar:'🇶🇦',
    spain:'🇪🇸',france:'🇫🇷',italy:'🇮🇹',netherlands:'🇳🇱',germany:'🇩🇪',
    hungary:'🇭🇺',austria:'🇦🇹',sanmarino:'🇸🇲','san marino':'🇸🇲',japan:'🇯🇵',
    indonesia:'🇮🇩',australia:'🇦🇺',malaysia:'🇲🇾',portugal:'🇵🇹',valencia:'🇪🇸',
    'united kingdom':'🇬🇧','great britain':'🇬🇧','czech republic':'🇨🇿',czechia:'🇨🇿',
    kazakhstan:'🇰🇿',india:'🇮🇳',finland:'🇫🇮',turkey:'🇹🇷',
  };
  const flagFor=c=>flagCountry[String(c||'').trim().toLowerCase()]||'🏁';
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
  const medalFor=rank=>['🥇','🥈','🥉'][rank-1]||'';
  const dateRange=(start,end,locale)=>{
    const opts={day:'numeric',month:'short'};
    const lang=['en','sv','es','it','fr'].includes(locale)?locale:'en';
    const fmt=d=>d.toLocaleDateString(lang,opts);
    if(!start||!end)return '—';
    return dateKey(start)===dateKey(end)?fmt(start):fmt(start)+' – '+fmt(end);
  };
  const raceWeekend=(card,now,events)=>{
    const states=card._hass?.states||{};
    const binary=states['binary_sensor.motogp_race_weekend_active']||
      states['binary_sensor.motogp_race_week'];
    const state=String(binary?.state||'').toLowerCase();
    if(state==='on')return true;
    if(state==='off')return false;
    // Fallback when race-week binary is missing. Use the event's actual
    // inclusive date span instead of inferring that a completed session ends the GP.
    const today=dateKey(now);
    return events.some(e=>today>=dateKey(e.start)&&today<=dateKey(e.end));
  };
  function offWeekHero(card,now,logo){
    const states=card._hass?.states||{};
    const season=states[card._ids?.season||'sensor.motogp_current_season'];
    const year=Number(season?.attributes?.year??season?.state);
    const race=states[card._ids?.race];
    const raw=race?.attributes?.season_calendar;
    const entries=Array.isArray(raw)?raw.filter(e=>!e.test&&parseDate(e.date_end)):[];
    const today=dateKey(now);
    const complete=Number.isInteger(year)&&entries.length>=10&&
      realEventsForYear(entries,year)&&entries.every(e=>dateKey(parseDate(e.date_end))<today);
    const test=PRESEASON_2027.find(e=>e.date_start<=today&&e.date_end>=today);
    const safe=typeof card._spoiler==='function'&&!card._spoiler();
    const standings=states[card._ids?.standings||'sensor.motogp_rider_standings']?.attributes||{};
    const seasonId=season?.attributes?.season_id;
    const matching=Boolean(seasonId&&standings.standings_season_id===seasonId);
    const rows=matching&&safe&&complete&&!test&&Array.isArray(standings.standings_by_category?.MotoGP)?
      standings.standings_by_category.MotoGP.filter(r=>[1,2,3].includes(Number(r.position))).sort((a,b)=>Number(a.position)-Number(b.position)):[];
    const podium=rows.length===3&&rows.every((r,i)=>Number(r.position)===i+1&&r.rider&&r.points!=null);
    const mode=test?'testweek':complete&&safe?'championship':'offweek';
    const title=test?esc(test.short_name):mode==='championship'?'Championship Edition · '+year:'Race mode: standby';
    const artwork='<svg viewBox="0 0 480 160" aria-hidden="true" class="mgp-off-art"><path d="M0 130L480 55M0 155L480 80M150 160L480 108" stroke="#ef4444" stroke-width="3" opacity=".55"/><g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="280" cy="111" r="31"/><circle cx="414" cy="111" r="31"/><path d="M280 111l38-48 54 11 42 37-54-4-42-44-31 13m68-12 25-32 31 8m-31-8-30-10-37 25-38 7m47-49 37 10"/><circle cx="356" cy="18" r="11"/></g></svg>';
    const top=podium?'<div class="mgp-off-podium">'+[1,0,2].map(i=>{
      const r=rows[i];return '<div><b>'+medalFor(Number(r.position))+' '+riderFlag(r.nation)+esc(r.rider)+'</b><small>'+esc(r.points)+' p</small></div>';
    }).join('')+'</div>':'';
    return '<section class="mgp-off-hero" data-mgp-mode="'+mode+'">'+artwork+
      '<div class="mgp-off-brand">'+(logo||'<b>MGP</b>')+'</div><h2>'+title+'</h2>'+
      '<p>'+(test?'Testsession · inga VM-poäng':mode==='championship'?'Avslutad säsong · MotoGP':'Mellan tävlingshelgerna')+'</p>'+top+
      '<nav class="mgp-off-nav">'+(safe?'<button data-mgp-off-nav="standings">🏆 VM-ställning</button>':'')+
      '<button data-mgp-off-nav="calendar">🗓️ Kalender</button>'+
      '<button data-mgp-off-nav="past">🏁 Historik</button>'+
      '<button data-mgp-off-nav="tests">🧪 Tester</button></nav></section>';
  }
  const STYLES=`
    .mgp-off-hero{position:relative;isolation:isolate;overflow:hidden;padding:22px;border-radius:15px;color:#fff;background:linear-gradient(120deg,#101318,#252b36 65%,#731e22);margin-bottom:10px}
    .mgp-off-art{position:absolute;inset:auto 0 0 auto;width:min(70%,480px);z-index:-1;opacity:.24}
    .mgp-off-brand{display:flex;align-items:center;font-size:23px;font-weight:900;letter-spacing:.1em}
    .mgp-off-brand img{width:42px;height:42px;object-fit:contain}
    .mgp-off-hero h2{margin:10px 0 4px;font-size:clamp(20px,4vw,32px);line-height:1.15}
    .mgp-off-hero p{margin:0 0 16px;font-size:12px;color:#e5e7eb}
    .mgp-off-nav{display:flex;flex-wrap:wrap;gap:7px}
    .mgp-off-nav button{background:#ffffff18;color:#fff;border:1px solid #ffffff45;border-radius:9px;padding:8px 11px;font:inherit;font-size:12px;cursor:pointer}
    .mgp-off-podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:12px 0;align-items:end}
    .mgp-off-podium>div{background:#0005;border:1px solid #ffffff40;border-radius:8px;padding:9px;overflow-wrap:anywhere;font-size:12px}
    .mgp-off-podium>div:nth-child(2){border-color:#e7bc55;padding-block:17px}
    .mgp-off-podium small{display:block;margin-top:5px}

    .mgp-season{container-type:inline-size;min-width:0;border:1px solid var(--divider-color,#ddd);border-radius:15px;overflow:hidden;background:var(--ha-card-background,var(--card-background-color,#fff))}
    .mgp-season-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:13px 16px;border-bottom:1px solid var(--divider-color,#ddd)}
    .mgp-season-head strong{font-size:20px;font-weight:900}
    .mgp-season-head small{font-size:11px;color:var(--secondary-text-color)}
    .mgp-season-years{display:flex;align-items:center;gap:6px}
    .mgp-season-years button{cursor:pointer;font:inherit;border:1px solid var(--divider-color,#ddd);border-radius:8px;padding:5px 10px;background:transparent;color:inherit;font-size:12px;font-weight:800}
    .mgp-season-years button[aria-selected=true]{border-color:var(--primary-color,#039be5);background:rgba(0,153,220,.12)}
    .mgp-season-provisional{padding:2px 14px 10px;color:var(--secondary-text-color);font-size:11px}
    .mgp-season-next{margin:13px;border:1px solid rgba(225,6,0,.4);border-left:4px solid #e10600;border-radius:12px;padding:15px;display:grid;gap:5px;background:rgba(225,6,0,.045)}
    .mgp-season-next-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(140px,34%);align-items:center;gap:15px}
    .mgp-season-next-copy{display:grid;align-content:center;gap:5px;min-width:0}
    .mgp-season-track{position:relative;display:flex;align-items:center;justify-content:center;min-width:0;overflow:hidden}
    .mgp-season-track svg{display:block;width:100%;height:100%;max-height:100%;fill:none;overflow:visible}
    .mgp-season-track path{stroke:var(--primary-text-color,#222);stroke-width:4;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
    .mgp-season-track img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0}
    .mgp-season-track img.is-ready{opacity:1}
    .mgp-season-track img.is-ready+svg{opacity:0}
    .mgp-season-track--next{height:155px}
    .mgp-season-track--detail{height:clamp(240px,43dvh,400px);margin:6px 0 12px}
    .mgp-season-detail-map .mgp-season-track--next{height:clamp(240px,43dvh,400px);margin:6px 0 12px}
    .mgp-season-detail-map svg{width:100%;height:100%;max-width:660px}
    .mgp-season-track--detail svg{max-width:660px;width:100%;height:100%}
    .mgp-season-track--tile{height:106px;margin:2px 0}
    .mgp-season-track-note{display:block;font-size:10px;color:var(--secondary-text-color);text-align:center}
    .mgp-season-art-credit{display:grid;gap:3px;margin-top:5px;font-size:10px;color:var(--secondary-text-color)}
    .mgp-season-art-credit a{color:var(--primary-color,#039be5)}
    .mgp-season-track-missing{font-size:11px;color:var(--secondary-text-color);text-align:center}
    .mgp-season-next h3{font-size:20px;line-height:1.2;margin:2px 0;font-weight:900}
    .mgp-season-next small{color:var(--secondary-text-color)}
    .mgp-season-mark{font-size:11px;font-weight:800;color:#e10600}
    .mgp-season-title{display:flex;align-items:center;gap:8px;min-width:0}
    .mgp-season-list{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:11px}
    .mgp-season-event{padding:12px;min-width:0;display:flex;flex-direction:column;gap:8px;border:1px solid var(--divider-color,#ddd);border-radius:11px;color:inherit;text-align:left;background:transparent;font:inherit}
    button.mgp-season-event{cursor:pointer;width:100%}
    button.mgp-season-event:hover{border-color:var(--primary-color,#039be5)}
    button.mgp-season-event:focus-visible{outline:2px solid var(--primary-color,#039be5);outline-offset:2px}
    .mgp-season-event .mgp-open-label{font-size:10px;color:var(--primary-color,#039be5);margin-top:auto}
    /* Race details share the broad, compact visual hierarchy of live timing. */
    .mgp-season-dialog{box-sizing:border-box;position:relative;display:flex;flex-direction:column;width:100%;height:auto;max-height:none;min-width:0;margin:13px 0 0;padding:0;border-radius:13px;border:1px solid var(--divider-color,#ddd);color:var(--primary-text-color);background:var(--ha-card-background,var(--card-background-color,#fff));overflow:hidden}
    .mgp-season-dialog[hidden]{display:none}
    .mgp-season-dialog-head{display:flex;flex:0 0 auto;flex-direction:column;gap:12px;padding:14px 19px;border-bottom:1px solid var(--divider-color,#ddd);background:var(--ha-card-background,var(--card-background-color,#fff))}
    .mgp-season-dialog-heading-line{display:flex;align-items:center;gap:13px;min-width:0;width:100%}
    .mgp-season-dialog-flag{font-size:30px;line-height:1;flex:0 0 auto}
    .mgp-season-dialog-flag:empty{display:none}
    .mgp-season-dialog-heading{display:grid;gap:3px;min-width:0;flex:1}
    .mgp-season-dialog-heading strong{font-size:19px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}
    .mgp-season-dialog-race{font-size:15px;font-weight:650;line-height:1.3}
    .mgp-season-dialog-dates{font-size:12px;color:var(--secondary-text-color)}
    .mgp-season-detail-close{display:flex;align-items:center;justify-content:center;width:100%;height:clamp(240px,43dvh,400px);min-height:clamp(240px,43dvh,400px);padding:0;border:0;background:transparent;color:inherit;cursor:zoom-out;font:inherit}
    .mgp-season-detail-close:focus-visible{outline:2px solid var(--primary-color,#039be5);outline-offset:2px}
    .mgp-season-dialog-body{flex:1 1 auto;min-height:0;overflow:visible;padding:14px 19px}
    .mgp-season-fastest{display:flex;flex-wrap:wrap;gap:7px;align-items:center;font-size:12px;padding:8px 11px;background:var(--secondary-background-color,rgba(127,127,127,.06));border-radius:8px}
    .mgp-season-fastest strong{font-weight:850;font-variant-numeric:tabular-nums}
    .mgp-season-fastest-missing small{color:var(--secondary-text-color);font-size:11px}
    .mgp-lap-comparison{min-width:0;border:1px solid var(--divider-color,#ddd);border-radius:10px;overflow:hidden}
    .mgp-lap-comparison>summary{list-style:none;padding:9px;display:block;cursor:pointer}
    .mgp-lap-comparison>summary::-webkit-details-marker{display:none}
    .mgp-lap-comparison>summary:focus-visible{outline:2px solid var(--primary-color,#039be5);outline-offset:-2px}
    .mgp-lap-comparison-head{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .mgp-lap-half{display:grid;gap:4px;min-width:0}
    .mgp-lap-half span,.mgp-lap-half small{font-size:11px;color:var(--secondary-text-color);overflow-wrap:anywhere}
    .mgp-lap-half strong{font-size:15px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    .mgp-lap-hint{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:8px}
    .mgp-lap-comparison[open] .mgp-lap-hint{display:none}
    .mgp-lap-sectors{border-top:1px solid var(--divider-color,#ddd);padding:10px;display:grid;gap:6px}
    .mgp-lap-sector{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:8px;font-size:12px}
    .mgp-lap-sector>strong{font-variant-numeric:tabular-nums}
    .mgp-lap-source{font-size:11px;color:var(--secondary-text-color)}
    .mgp-season-detail-grid .mgp-lap-comparison{margin-top:7px}
    @container (max-width:470px){.mgp-lap-half strong{font-size:13px}.mgp-lap-comparison-head{gap:6px}}

    .mgp-season-track-details{margin:18px 0 0;padding:12px;border:1px solid var(--divider-color,#ddd);border-radius:10px}
    .mgp-season-track-details>summary{cursor:pointer;font-size:13px;font-weight:800}
    .mgp-season-header-close{flex:0 0 auto;border:1px solid var(--divider-color,#ddd);border-radius:50%;background:transparent;color:inherit;cursor:pointer;font:inherit;width:34px;height:34px}
    .mgp-season-detail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
    .mgp-season-detail-grid.mgp-race-lap-grid{align-items:start;grid-template-columns:repeat(3,minmax(0,1fr))}
    .mgp-season-detail-grid.mgp-race-lap-grid:not([data-class="MotoGP"]){grid-template-columns:repeat(2,minmax(0,1fr))}
    @media(max-width:660px){.mgp-season-detail-grid.mgp-race-lap-grid,.mgp-season-detail-grid.mgp-race-lap-grid:not([data-class="MotoGP"]){grid-template-columns:1fr}}
    .mgp-season-detail-grid>span{min-width:0;border:1px solid var(--divider-color,#ddd);padding:10px 12px;border-radius:8px;font-size:13px;line-height:1.45}
    .mgp-season-detail-grid b{display:block;margin-top:4px;font-size:15px;font-weight:750;overflow-wrap:anywhere}
    .mgp-season-detail-grid small{display:block;margin-top:6px;color:var(--secondary-text-color);font-size:11px;overflow-wrap:anywhere}
    .mgp-season-analysis-link{display:block;margin-top:5px;font-size:11px;overflow-wrap:anywhere}
    .mgp-season-facts-status{display:flex;align-items:center;gap:7px;margin:12px 0 9px;font-size:13px;font-weight:650;color:var(--primary-text-color)}
    .mgp-season-facts-dot{display:inline-block;width:9px;height:9px;flex:0 0 9px;border-radius:50%;background:#d97706}
    .mgp-season-facts-status[data-status="verified"] .mgp-season-facts-dot{background:#16a34a}
    .mgp-season-results-tabs{display:flex;gap:6px;flex-wrap:wrap}
    .mgp-season-results-tabs button{border:1px solid var(--divider-color,#ddd);border-radius:9px;background:transparent;color:inherit;padding:8px 12px;cursor:pointer;font:inherit}
    .mgp-season-results-tabs button[aria-selected=true]{border-color:var(--primary-color,#039be5);background:rgba(0,153,220,.12)}
    .mgp-season-pole-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#d97706;margin-left:5px;vertical-align:middle}
    .mgp-season-pole-dot[data-status=partial]{background:#e0a000}
    .mgp-season-pole-dot[data-status=verified]{background:#2e9c4b}
    .mgp-season-podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:10px;width:100%;min-width:0}
    .mgp-podium-card{box-sizing:border-box;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;padding:11px 9px;text-align:center;border:1px solid var(--divider-color,#ddd);border-radius:12px 12px 5px 5px;background:var(--secondary-background-color,rgba(120,120,120,.08))}
    .mgp-podium-card[data-mgp-podium-rank="1"]{min-height:152px;border-color:rgba(218,165,32,.65);background:linear-gradient(180deg,rgba(218,165,32,.24),rgba(218,165,32,.06))}
    .mgp-podium-card[data-mgp-podium-rank="2"]{min-height:123px;border-color:rgba(160,170,182,.55);background:linear-gradient(180deg,rgba(160,170,182,.18),rgba(160,170,182,.04))}
    .mgp-podium-card[data-mgp-podium-rank="3"]{min-height:106px;border-color:rgba(179,112,62,.45);background:linear-gradient(180deg,rgba(179,112,62,.20),rgba(179,112,62,.04))}
    .mgp-podium-rank{font-size:20px;font-weight:900;line-height:1.2}
    .mgp-podium-name{display:block;max-width:100%;font-size:14px;font-weight:850;line-height:1.25;overflow-wrap:anywhere;white-space:normal}
    .mgp-podium-team{display:block;max-width:100%;font-size:11px;color:var(--secondary-text-color);line-height:1.25;overflow-wrap:anywhere}
    .mgp-podium-points{display:block;font-size:12px;font-weight:850;margin-top:3px}
    .mgp-season-podium-empty{font-size:12px;color:var(--secondary-text-color);margin:0}
    .mgp-season-race-meta{margin:12px 0 15px}
    .mgp-season-timing{width:100%;display:grid;gap:3px;font-size:13px}
    .mgp-season-timing-head,.mgp-season-timing-row{display:grid;grid-template-columns:58px minmax(0,2fr) minmax(85px,1fr) 70px;gap:10px;align-items:center}
    .mgp-season-timing-head{padding:9px 13px;color:var(--secondary-text-color);font-size:11px;font-weight:800;border-bottom:1px solid var(--divider-color,#ddd)}
    .mgp-season-timing-row{padding:10px 13px;border-radius:8px;background:var(--secondary-background-color,rgba(127,127,127,.06));min-width:0}
    .mgp-season-timing-row[data-rank="1"]{border-left:3px solid #d6a52e}
    .mgp-season-timing-row[data-rank="2"]{border-left:3px solid #abb3bd}
    .mgp-season-timing-row[data-rank="3"]{border-left:3px solid #ba865c}
    .mgp-season-timing-position{font-size:15px;font-weight:850}
    .mgp-season-timing-person{min-width:0;display:grid;gap:3px}
    .mgp-season-timing-person strong{font-size:13px;line-height:1.25;overflow-wrap:anywhere}
    .mgp-season-timing-person small{font-size:10px;color:var(--secondary-text-color);line-height:1.25;overflow-wrap:anywhere}
    .mgp-season-timing-time{min-width:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    .mgp-season-timing-score{text-align:right;font-size:13px;font-weight:850;font-variant-numeric:tabular-nums}
    .mgp-season-standings-unavailable{margin:12px 13px;padding:10px;border:1px dashed var(--divider-color,#aaa);border-radius:8px}
    .mgp-season-standings{margin:12px 13px;border:1px solid var(--divider-color,#ddd);border-radius:11px;padding:0 12px 12px}
    .mgp-season-standings summary{cursor:pointer;font-weight:850;font-size:13px;padding:12px 0}
    .mgp-season-standings table{width:100%;border-collapse:collapse;font-size:12px}
    .mgp-season-standings td{padding:7px 4px;border-bottom:1px solid var(--divider-color,#ddd)}
    .mgp-season-standings td:last-child{text-align:right;font-weight:800}
    @media(max-width:660px){.mgp-season-detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.mgp-season-dialog-head{padding:11px}.mgp-season-dialog-body{padding:11px}.mgp-podium-name{font-size:12px}.mgp-podium-team{font-size:10px}.mgp-season-podium{gap:5px}.mgp-season-timing-head,.mgp-season-timing-row{grid-template-columns:39px minmax(0,1fr) 73px 40px;gap:5px;padding:8px 5px}.mgp-season-timing-person small{font-size:9px}}
    @media(max-width:390px){.mgp-season-detail-grid>span{padding:8px;font-size:12px}.mgp-season-detail-grid b{font-size:14px}.mgp-podium-card{padding:8px 4px}.mgp-podium-name{font-size:11px}.mgp-season-timing-time{font-size:11px}}
    .mgp-season-detail-note{font-size:12px;color:var(--secondary-text-color);margin:12px 0}
    .mgp-season-event.is-next{border-color:#e10600}
    .mgp-season-event.is-past{background:var(--secondary-background-color,rgba(127,127,127,.065));opacity:.65;filter:grayscale(1)}
    .mgp-season-dialog .mgp-season-track{opacity:1;filter:none}
    .mgp-season-event.is-past .mgp-round::before{content:'✓ ';font-weight:900}
    .mgp-season-event.is-past:hover{opacity:.85}
    .mgp-season-event b{font-size:13px;overflow-wrap:anywhere}
    .mgp-season-event small{color:var(--secondary-text-color);font-size:11px}
    .mgp-season-event .mgp-round{font-weight:900;color:var(--secondary-text-color);font-size:11px}
    .mgp-season-section{padding:12px 13px 0;font-size:13px;font-weight:850}
    .mgp-season-tests{margin:12px 13px;border:1px solid var(--divider-color,#ddd);border-radius:11px;overflow:hidden}
    .mgp-season-tests>summary{cursor:pointer;font-size:13px;font-weight:850;padding:12px}
    .mgp-season-tests .mgp-season-list{padding:8px}
    .mgp-season-test-category{font-size:11px;font-weight:800;color:var(--primary-color,#039be5)}
    .mgp-season-test-source{padding:0 12px 12px;font-size:11px;color:var(--secondary-text-color)}
    .mgp-season-past{margin:0 13px 13px;padding:8px 0;border-top:1px solid var(--divider-color,#ddd)}
    .mgp-season-past>summary{cursor:pointer;font-size:12px;font-weight:800;padding:8px 3px}
    .mgp-season-empty{padding:18px;color:var(--secondary-text-color)}
    @container (max-width:850px){.mgp-season-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @container (max-width:470px){.mgp-season-list{grid-template-columns:1fr}.mgp-season-head strong{font-size:17px}.mgp-season-next-layout{grid-template-columns:minmax(0,1fr)}.mgp-season-track--next{height:130px}}
  `;
  // The UI exposes only seasons we can identify; new Pulselive seasons
  // appear automatically rather than freezing the buttons at 2026/2027.
  // Historical calendars remain unavailable unless a real source provides them.
  const yearsFor=(now,backendYear)=>{
    const latest=Math.max(2027,now.getFullYear(),Number.isInteger(backendYear)?backendYear:2026);
    return Array.from({length:latest-2026+1},(_,i)=>2026+i);
  };
  const selectedSeason=(card,now,backendYear)=>{
    const years=yearsFor(now,backendYear);
    const desired=Number(card._mgpCalendarYear);
    if(Number.isInteger(desired)&&years.includes(desired))return desired;
    // Keep completed 2026 results as the winter home view. Switch the default
    // to 2027 on 1 February, ahead of the first championship weekend.
    const transition=new Date(2027,1,1);
    const preferred=now<transition?2026:Math.max(2027,now.getFullYear());
    return Math.min(preferred,years[years.length-1]);
  };
  // A stale HA race sensor can still contain last season's calendar after
  // backend season rolls over. Never relabel those entries as the new year.
  const realEventsForYear=(rows,year)=>Array.isArray(rows)&&rows.length>0&&
    rows.every(e=>e&&typeof e==='object'&&
      /^\d{4}-\d{2}-\d{2}/.test(String(e.date_start||''))&&
      Number(String(e.date_start).slice(0,4))===year);
  const yearButtons=(years,selectedYear)=>years.map(y=>
    '<button type="button" data-mgp-season-year="'+y+
    '" role="tab" aria-selected="'+(y===selectedYear)+'">'+y+'</button>').join('');
  function calendar(card,now,useStandardHeader=false){
    const states=card._hass?.states||{};
    const race=states[card._ids?.race];
    const liveCalendar=race?.attributes?.season_calendar;
    const backendYear=Number(states[card._ids?.season||'sensor.motogp_current_season']?.state);
    const selectedYear=selectedSeason(card,now,backendYear);
    const years=yearsFor(now,backendYear);
    // The published 2027 schedule remains available even if Pulselive
    // switches its current season to 2027 before publishing event entries.
    // Only verified Pulselive event IDs may be used for results requests.
    // Date-validated existing season data may remain useful while HA's
    // season entity changes. Trust the events' actual year, not a stale
    // or prematurely advanced backend-year label.
    const apiCalendar=realEventsForYear(liveCalendar,selectedYear)?liveCalendar:[];
    const publishedFallback=selectedYear===2027&&!apiCalendar.length;
    const raw=publishedFallback?PUBLISHED_2027:apiCalendar;
    if(!Array.isArray(raw)||!raw.length){
      if(selectedYear!==backendYear||selectedYear>=2027){
        return '<section class="mgp-season"><header class="mgp-season-head"><strong>🗓️ Säsong '+selectedYear+'</strong>'+
          '<div class="mgp-season-years" role="tablist" aria-label="Säsong">'+
          yearButtons(years,selectedYear)+'</div></header>'+
          '<p class="mgp-season-empty">'+(selectedYear>2027?'Kalendern för ':'Historisk kalender för ')+selectedYear+
          ' är inte tillgänglig från Pulselive just nu. Inga lopp från en annan säsong visas.</p></section>';
      }
      return null;
    }
    const tests=(selectedYear===2026||selectedYear===2027)?PRESEASON_2027.map(e=>({
      ...e,start:parseDate(e.date_start),end:parseDate(e.date_end)
    })):[];
    const entries=raw.map((e,i)=>{
      if(!e||typeof e!=='object')return null;
      const start=parseDate(e.date_start),end=parseDate(e.date_end);
      if(!start||!end||end<start)return null;
      return {...e,start,end,originalOrder:i};
    }).filter(Boolean).sort((a,b)=>a.start-b.start);
    if(!entries.length)return null;
    if(raceWeekend(card,now,entries))return null;
    const lang=String(card._hass?.language||'en').split(/[-_]/)[0].toLowerCase();
    const locale=['en','sv','es','it','fr'].includes(lang)?lang:'en';
    const year=selectedYear;
    const isProvisional=publishedFallback;
    const today=dateKey(now);
    const next=entries.find(e=>dateKey(e.end)>=today);
    const index=next?entries.indexOf(next):-1;
    const future=index>=0?entries.slice(index):[];
    const past=index>=0?entries.slice(0,index):entries;
    const labels={
      en:['Season calendar','Next Grand Prix','Upcoming races','Completed races','Season complete','No race data available'],
      sv:['Tävlingskalender','Nästa Grand Prix','Kommande tävlingar','Avverkade tävlingar','Säsongen avslutad','Ingen kalenderdata'],
      es:['Calendario de la temporada','Próximo Gran Premio','Próximas carreras','Carreras disputadas','Temporada terminada','Sin datos del calendario'],
      it:['Calendario stagionale','Prossimo Gran Premio','Prossime gare','Gare concluse','Stagione conclusa','Dati calendario non disponibili'],
      fr:['Calendrier de la saison','Prochain Grand Prix','Prochaines courses','Courses terminées','Saison terminée','Pas de données de calendrier']
    }[locale];
    const eventName=e=>{
      const candidates=[e.event_name,e.sponsored_name,e.name,e.short_name].map(v=>String(v||'').trim()).filter(Boolean);
      const descriptive=candidates.find(v=>!/^[A-Z0-9]{2,5}$/.test(v));
      const place=String(e.circuit||'').toLowerCase();
      const known=place.includes('valencia')||place.includes('ricardo tormo')?'Valencia GP':
        place.includes('portim')?'Portugal GP':null;
      const countryName=String(e.country||'').trim();
      const fallback=countryName?countryName+' GP':'Grand Prix';
      return esc(descriptive||known||fallback);
    };
    const country=e=>esc(e.country||'');
    const circuit=e=>esc(e.circuit||'');
    const dates=e=>esc(dateRange(e.start,e.end,locale));
    const countdown=e=>{
      if(!e||dateKey(e.start)<=today)return '';
      const days=Math.max(0,Math.ceil((e.start.getTime()-now.getTime())/86400000));
      const unit=({sv:'dagar kvar',en:'days to go',es:'días restantes',it:'giorni mancanti',fr:'jours restants'})[locale];
      return days+' '+unit;
    };
    // Only draw shapes from the central MotoGP circuit registry. A missing or
    // unverified layout is never substituted with a different circuit's path.
    const trackHtml=(e,large=false)=>{
      const circuitName=String(e.circuit||'').trim();
      const track=typeof card._mgpCalendarTrack==='function'?card._mgpCalendarTrack(circuitName):null;
      if(!track||!/^[a-z][a-z0-9]*$/.test(String(track.id||''))||
          !/^M[\d., LZz-]+$/.test(String(track.d||''))){
        return '<div class="mgp-season-track mgp-season-track--'+(large?'next':'tile')+
          '"><span class="mgp-season-track-missing">Banlayout saknas</span></div>';
      }
      const path=esc(track.d);
      // Pre-existing geometry is schematic, not an asserted MotoGP race variant.
      const vector='<svg viewBox="0 0 280 160" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Schematisk banlayout för '+
        esc(circuitName)+'"><path d="'+path+'"></path></svg>';
      const local=track.localPath&&/^\/local\/ha-mgp\/circuits\/[a-z0-9]+\.svg$/.test(track.localPath)?
        '<img src="'+esc(track.localPath)+'" alt="" loading="lazy" decoding="async">':'';
      return '<div class="mgp-season-track mgp-season-track--'+(large?'next':'tile')+'">'+
        local+vector+'</div>';
    };
    const cardHtml=(e,isPast=false)=>{
      const i=entries.indexOf(e)+1;
      const isTest=e.test===true;
      const clickable=String(e.id||'').length>0&&String(e.id||'').length<=128;
      return (clickable?'<button type="button" data-mgp-season-event="'+esc(e.id)+'"':'<div')+
        ' class="mgp-season-event'+(isPast?' is-past':'')+'">'+
        '<span class="mgp-round">'+(isTest?'🧪 TEST':('R'+i))+'</span>'+
        (isTest?'<span class="mgp-season-test-category">'+esc(e.test_category)+
          (e.test_access==='private'?' · Privat test':' · Officiellt test')+'</span>':'')+
        '<div class="mgp-season-title"><span>'+flagFor(e.country)+'</span><b>'+eventName(e)+'</b></div>'+
        '<small>'+dates(e)+'</small>'+trackHtml(e)+'<small>'+circuit(e)+'</small><small>'+country(e)+'</small>'+
        (clickable?'<span class="mgp-open-label">Visa baninformation ⤢</span>':'')+
        (clickable?'</button>':'</div>');
    };
    // The highlighted GP is already represented in the hero: never repeat it.
    // A future-season preview is a calendar, not the currently active GP.
    // Show every round including R1 as an ordinary clickable tile.
    const futurePreview=publishedFallback||selectedYear>now.getFullYear()||selectedYear>backendYear;
    const upcoming=future.filter(e=>futurePreview||e!==next).map(e=>cardHtml(e,false)).join('');
    // Display completed GPs newest-first, preserving original round numbering.
    const previous=[...past].reverse().map(e=>cardHtml(e,true)).join('');
    const nextHtml=next?'<div class="mgp-season-next"><div class="mgp-season-next-layout"><div class="mgp-season-next-copy"><span class="mgp-season-mark">'+labels[1]+' · R'+(index+1)+'</span>'+
      '<h3>'+flagFor(next.country)+' '+eventName(next)+'</h3><b>'+dates(next)+'</b>'+
      '<small>'+circuit(next)+(next.country?' · '+country(next):'')+'</small>'+ (countdown(next)?'<strong class="mgp-season-mark">'+esc(countdown(next))+'</strong>':'')+
      '</div><div>'+trackHtml(next,true)+'<span class="mgp-season-track-note">Schematisk banlayout</span></div></div></div>':
      '<div class="mgp-season-empty">'+labels[4]+'</div>';

    const selected=[...entries,...tests].find(e=>
      String(e.id||'')&&String(e.id)===String(card._mgpSelectedEventId||''));
    const detail=selected?(()=>{
      const isPast=dateKey(selected.end)<today;
      const facts=typeof card._mgpCalendarFacts==='function'?card._mgpCalendarFacts(selected.circuit,selectedYear):null;
      const dimensions=facts?[
        ['Banlängd',facts.length],['Bredd',facts.width],
        ['Längsta raka',facts.straight],['Högerkurvor',facts.right],
        ['Vänsterkurvor',facts.left]
      ].filter(([_,value])=>value).map(([label,value])=>
        '<span>'+esc(label)+'<b>'+esc(value)+'</b></span>').join(''):'';
      const ref=selected.provisional?referenceArtwork(selected.circuit):null;
      const proposed=ref?.preview?
        '<div class="mgp-season-track mgp-season-track--next"><img src="'+esc(ref.preview)+
        '" alt="Föreslagen banprofil, ej verifierad" loading="lazy" style="opacity:1;position:relative;max-height:170px"></div>':'';
      const referenceHtml=ref?'<h3>Banreferens (ej verifierad MotoGP-layout)</h3>'+
        proposed+artworkCredit(ref):'';
      const factsStatus=facts?.provisional?'preliminary':'verified';
      const factsCaption=facts?.provisional?'Preliminära banfakta':'Verifierade banfakta';
      const factsHtml=dimensions?'<div class="mgp-season-facts-status" data-status="'+factsStatus+'"><span class="mgp-season-facts-dot" aria-hidden="true"></span>'+factsCaption+'</div>'+
        '<p class="mgp-season-detail-note">'+esc(facts.note||'Banmått från angiven källa')+'</p><div class="mgp-season-detail-grid">'+dimensions+'</div>'+
        (String(facts.source||'').startsWith('https://')?
          '<p><a href="'+esc(facts.source)+'" target="_blank" rel="noopener noreferrer">Källa för banfakta</a></p>':''):
        '<p class="mgp-season-detail-note">🟡 Banmått saknas i säsongens tillgängliga underlag.</p>';
      const selectedId=String(selected.id||'');
      const server=card._mgpEventResultsCache?.[selectedId];
      const pending=card._mgpEventResultsPending===selectedId;
      const error=card._mgpEventResultsError?.[selectedId];
      const selectedClass=['MotoGP','Moto2','Moto3'].includes(card._mgpEventResultsClass)?card._mgpEventResultsClass:'MotoGP';
      const classes=server?.categories||{};
      const source=server?.event_id===selectedId&&server?.source==='pulselive_results';
      const group=source?classes[selectedClass]:null;
      const pole=group?.pole;
      const results=Array.isArray(group?.race)?group.race:[];
      const sprint=Array.isArray(group?.sprint)?group.sprint:[];
      const sprintWinner=sprint.find(r=>Number(r?.position)===1);
      // Both the podium and the timing-style classification share one immutable
      // rank-indexed result list. Never derive one from another session/cache.
      const raceRanking=results.map(r=>({...r,rank:Number(r.position)}))
        .filter(r=>Number.isInteger(r.rank)&&r.rank>=1).sort((a,b)=>a.rank-b.rank);
      const raceRows=raceRanking.slice(0,40).map(r=>
        '<div class="mgp-season-timing-row" role="row" data-rank="'+r.rank+'">'+
        '<span class="mgp-season-timing-position" role="cell">'+(medalFor(r.rank)?'<span aria-label="Pallplats '+r.rank+'">'+medalFor(r.rank)+'</span> ':'')+esc(r.rank)+'</span>'+
        '<span class="mgp-season-timing-person" role="cell"><strong>'+esc(r.rider||'—')+
        '</strong><small>'+esc(r.team||'')+'</small></span>'+
        '<span class="mgp-season-timing-time" role="cell">'+esc(r.time||r.gap||r.status||'—')+'</span>'+
        '<strong class="mgp-season-timing-score" role="cell">'+esc(r.points??'—')+'</strong></div>').join('');
      const podium=raceRanking.filter(r=>r.rank<=3);
      const completePodium=podium.length===3&&
        podium.every((r,i)=>r.rank===i+1&&String(r.rider||'').trim());
      const podiumHtml=completePodium?
        '<div class="mgp-season-podium" aria-label="Prispallen">'+[2,1,3].map(place=>{
          const r=podium[place-1];
          return '<div class="mgp-podium-card" data-mgp-podium-rank="'+place+
            '" data-mgp-podium-rider="'+esc(r.rider)+'">'+
            '<span class="mgp-podium-rank">'+(place===1?'🥇':place===2?'🥈':'🥉')+' '+place+'</span>'+
            '<strong class="mgp-podium-name">'+riderFlag(r.nation)+esc(r.rider)+'</strong>'+
            '<small class="mgp-podium-team">'+esc(r.team||'')+'</small>'+
            '<span class="mgp-podium-points">'+esc(r.points??'—')+' p</span></div>';
        }).join('')+'</div>':'';
      const hasPublishedResults=!selected.test&&isPast&&
        !(typeof card._spoiler==='function'&&card._spoiler())&&source&&!pending&&!error;
      const tabsHtml='<div class="mgp-season-results-tabs" role="tablist" aria-label="Tävlingsklass">'+
        ['MotoGP','Moto2','Moto3'].map(c=>'<button type="button" data-mgp-season-category="'+c+
          '" role="tab" aria-selected="'+(c===selectedClass)+'">'+c+'</button>').join('')+'</div>';
      const sprintDocument=group?.analysis_documents?.sprint;
      const sprintDocumentHtml=typeof sprintDocument==='string'?
        '<a class="mgp-season-analysis-link" href="'+esc(sprintDocument)+'" target="_blank" rel="noopener noreferrer">Officiell sprintanalys (PDF)</a>':'';
      const fastest=group?.fastest_lap;
      const lapReason=d=>{
        if(!d||typeof d!=='object')return '';
        if(d.reason==='best_lap_absent')return 'Pulselive saknar best_lap i klassificeringen';
        if(d.reason==='best_lap_time_absent')return 'Pulselive saknar best_lap.time';
        if(d.reason==='best_lap_time_format')return 'Varvtidsformatet känns inte igen';
        if(d.reason==='rider_identity_missing')return 'Förare saknas för varvtiden';
        if(d.reason==='classification_missing')return 'Klassificeringen saknas';
        return d.reason==='lap_available'?'Varvtidsdata hittad, men kunde inte visas':'';
      };
      // Only a verified Analysis adapter may supply four sector rows.
      const idealLap=kind=>{
        const item=group?.theoretical_laps?.[kind];
        if(!item||item.available!==true||!Array.isArray(item.sectors)||
            item.sectors.length!==4||!/^\d+:\d{2}\.\d{3}$/.test(String(item.theoretical_time||'')))return null;
        if(!item.sectors.every((part,i)=>part&&Number(part.sector)===i+1&&
            typeof part.rider==='string'&&part.rider.trim()&&
            typeof part.time==='string'&&/^\d+(?::\d{2})?\.\d{3}$/.test(part.time)))return null;
        return item;
      };
      const lapCompare=(kind,actual,missingReason)=>{
        const ideal=idealLap(kind);
        const known=actual?.rider&&actual?.time;
        const sectors=ideal?ideal.sectors.map(part=>
          '<div class="mgp-lap-sector"><b>S'+esc(part.sector)+'</b><span>'+esc(part.rider)+
          (Number.isInteger(part.lap)?' · varv '+esc(part.lap):'')+'</span><strong>'+
          esc(part.time)+'</strong></div>').join(''):'';
        const gap=ideal&&Number.isFinite(ideal.gap_to_actual_ms)&&ideal.gap_to_actual_ms>=0?
          '−'+(ideal.gap_to_actual_ms/1000).toFixed(3)+' s mot faktiskt varv':'';
        const label=kind==='q2'?'kvalvarv':kind==='sprint'?'sprintvarv':'racevarv';
        return '<details class="mgp-lap-comparison" data-mgp-lap-session="'+kind+'">'+
          '<summary aria-label="Visa bästa sektortider för '+label+'">'+
          '<div class="mgp-lap-comparison-head">'+
          '<div class="mgp-lap-half"><span>⏱️ Snabbaste '+label+'</span>'+
          '<strong>'+(known?esc(actual.time):'Ej tillgänglig')+'</strong>'+
          '<small>'+(known?esc(actual.rider):esc(missingReason||'Källdata saknas'))+'</small></div>'+
          '<div class="mgp-lap-half"><span>🧮 Teoretiskt snabbast</span>'+
          '<strong>'+(ideal?esc(ideal.theoretical_time):'Ej tillgänglig')+'</strong>'+
          '<small>'+esc(gap||'Sektordata saknas')+'</small></div></div>'+
          '<span class="mgp-lap-hint">Visa bästa sektortider ▾</span></summary>'+
          '<div class="mgp-lap-sectors">'+(sectors||
            '<span class="mgp-lap-source">Ingen verifierad sektoranalys för denna session.</span>')+
          (ideal?'<span class="mgp-lap-source">Teoretisk tid = S1 + S2 + S3 + S4 · ej officiellt varvrekord</span>':'')+
          '</div></details>';
      };
      const fastestHtml=lapCompare('race',fastest,lapReason(group?.lap_diagnostics?.race));
      const poleHtml=lapCompare('q2',
        pole?.session==='Q2'?pole:null,'Kvaldata saknas i integrationens hämtning');
      const sprintHtml=lapCompare('sprint',group?.sprint_fastest_lap,
        lapReason(group?.lap_diagnostics?.sprint));
      const resultsHtml=selected.test?
        '<p class="mgp-season-detail-note">Testsessioner ger inga VM-poäng. '+
        'Livetiming och resultat kopplas in först när motsvarande Pulselive-ID är verifierade. '+
        'Denna kalenderpost är publicerad information, inte ett Results UUID.</p>':
        !isPast?
        '<p class="mgp-season-detail-note">Pole-tider och raceresultat visas efter att tävlingen avgjorts. Inga framtida värden uppskattas.</p>':
        (typeof card._spoiler==='function'&&card._spoiler())?
        '<p class="mgp-season-detail-note">Resultat är dolda när spoilerläget är aktivt.</p>':
        (pending?'<p class="mgp-season-detail-note">Hämtar Pulselive-resultat …</p>':
        error?'<p class="mgp-season-detail-note">Resultat kunde inte hämtas från Pulselive.</p>':
        !source?'<p class="mgp-season-detail-note">Välj ett avslutat GP för att hämta resultaten.</p>':
        '<div class="mgp-season-detail-grid mgp-race-lap-grid" data-class="'+selectedClass+'"><span>Race'+fastestHtml+'</span><span>Pole (Q2) <i class="mgp-season-pole-dot" data-status="'+
          (pole?.rider&&pole?.time&&pole?.session==='Q2'?'verified':pole?.rider||pole?.time?'partial':'missing')+
          '" aria-label="'+(pole?.rider&&pole?.time&&pole?.session==='Q2'?'Verifierat kval':pole?.rider||pole?.time?'Delvis verifierat kval':'Kvaldata saknas')+
          '" title="'+(pole?.rider&&pole?.time&&pole?.session==='Q2'?'Verifierat kval':pole?.rider||pole?.time?'Delvis verifierat kval':'Kvaldata saknas')+
          '"></i>'+
          poleHtml+'</span>'+
          (selectedClass==='MotoGP'?'<span>Sprint<b>'+
             (sprintWinner?esc(sprintWinner.rider||'—'):'Ej tillgängligt')+'</b>'+
             sprintHtml+sprintDocumentHtml+'</span>':'')+
          '</div>'+
        (raceRows?'<h3>Raceresultat · '+selectedClass+'</h3><div class="mgp-season-timing" role="table" aria-label="Raceresultat '+selectedClass+'"><div class="mgp-season-timing-head" role="row"><span role="columnheader">Pos</span><span role="columnheader">Förare / team</span><span role="columnheader">Tid</span><span role="columnheader">Poäng</span></div>'+
          raceRows+'</div>':
          '<p class="mgp-season-detail-note">Inget verifierat raceresultat för denna klass.</p>')+
        '<p class="mgp-season-detail-note">Källa: MotoGP Pulselive Results API · ingen egen varvtidsdatabas.</p>');
      return '<section class="mgp-season-dialog" role="region" aria-label="GP-detaljer för '+eventName(selected)+'">'+
        '<div class="mgp-season-dialog-head"><div class="mgp-season-dialog-heading-line">'+
        '<span class="mgp-season-dialog-flag" aria-hidden="true">'+
        (flagFor(selected.country)==='🏁'?'':flagFor(selected.country))+'</span>'+
        '<div class="mgp-season-dialog-heading"><strong>'+circuit(selected)+'</strong>'+
        '<span class="mgp-season-dialog-race">'+eventName(selected)+'</span>'+
        '<span class="mgp-season-dialog-dates">'+dates(selected)+
        (selected.country?' · '+country(selected):'')+'</span></div>'+
        '<button type="button" data-mgp-season-close aria-label="Stäng GP-detaljer" class="mgp-season-header-close">✕</button></div>'+
        (hasPublishedResults?tabsHtml+(podiumHtml||'<p class="mgp-season-podium-empty">Verifierad topp tre saknas i hämtningen.</p>'):'')+
        '</div>'+
        '<div class="mgp-season-dialog-body">'+
        (hasPublishedResults?resultsHtml:'')+
        '<details class="mgp-season-track-details"'+(hasPublishedResults?'':' open')+'>'+
        '<summary>Baninformation · '+circuit(selected)+'</summary>'+
        '<div class="mgp-season-detail-map"><button type="button" class="mgp-season-detail-close" data-mgp-season-close aria-label="Stäng GP-detaljer genom att trycka på banbilden">'+
        trackHtml(selected,true)+'</button></div>'+referenceHtml+factsHtml+
        '<p class="mgp-season-detail-note">Rekord visas bara när banvariant och officiell rekordkälla är verifierade.</p></details>'+
        (hasPublishedResults?'':resultsHtml)+'</div></section>';
    })():'';
    return '<section class="mgp-season" aria-label="'+labels[0]+'">'+
      '<header class="mgp-season-head"><strong>🗓️ '+labels[0]+' '+esc(year)+'</strong>'+
      '<div class="mgp-season-years" role="tablist" aria-label="Säsong">'+
      yearButtons(years,selectedYear)+
      '<small>'+entries.length+' GP</small></div></header>'+
      (()=>{
        const available=states[card._ids?.standings||'sensor.motogp_rider_standings']?.attributes?.standings_by_category;
        const standings=selectedYear===backendYear&&Array.isArray(available?.MotoGP)?available.MotoGP:
          selectedYear===backendYear&&Array.isArray(states[card._ids?.standings||'sensor.motogp_rider_standings']?.attributes?.standings)?
          states[card._ids?.standings||'sensor.motogp_rider_standings'].attributes.standings:[];
        const safe=typeof card._spoiler==='function'&&!card._spoiler();
        if(!safe)return '';
        if(!standings.length)return '<p class="mgp-season-detail-note mgp-season-standings-unavailable">🏆 VM-ställning '+selectedYear+
          ' är inte tillgänglig i Home Assistant. Kontrollera sensorn för förarställning och dess attribut.</p>';
        return '<details class="mgp-season-standings" open><summary>🏆 VM-ställning · '+selectedYear+
          ' · MotoGP</summary><table><tbody>'+standings.slice(0,12).map(r=>
            '<tr><td>'+esc(r.position??'—')+'</td><td>'+esc(r.rider||'—')+
            '</td><td>'+esc(r.points??'—')+' p</td></tr>').join('')+
          '</tbody></table><small>Källa: Pulselive · säsongens förarställning</small></details>';
      })()+
      (isProvisional?'<div class="mgp-season-provisional">Preliminär FIM-kalender 2027, publicerad 25 september 2026. Tider och datum kan ändras.</div>':'')+
      (tests.length?'<details class="mgp-season-tests" open><summary>🧪 Försäsongstester 2027 ('+tests.length+')</summary>'+
        '<div class="mgp-season-list">'+tests.map(e=>cardHtml(e,dateKey(e.end)<today)).join('')+'</div>'+
        '<div class="mgp-season-test-source">Publicerade testdatum · separata från VM-omgångarna · '+
        'resultat och livetiming kräver verifierad API-koppling</div></details>':'')+
      (useStandardHeader||futurePreview?'':nextHtml)+(upcoming?'<div class="mgp-season-section">'+labels[2]+'</div>'+
      '<div class="mgp-season-list">'+upcoming+'</div>':'')+
      (previous?'<details class="mgp-season-past"><summary>✓ '+labels[3]+' ('+past.length+')</summary>'+
       '<div class="mgp-season-list">'+previous+'</div></details>':'')+'</section>'+detail;
  }
  function install(){
    const Card=customElements.get(TAG);
    if(!Card||Card.prototype._mgpSeasonCalendar)return;
    const original=Card.prototype._render;
    Card.prototype._render=function(...args){
      const result=original.apply(this,args);
      if(!this._hass||!this.shadowRoot)return result;
      const view=this.shadowRoot.getElementById?.('app');
      if(!view)return result;
      // Preserve the genuine event header with its existing schedule,
      // championship tabs, circuit panel, records and interaction handlers.
      const originalHeader=view.querySelector?.('section.panel.header');
      const backendYear=Number(this._hass?.states?.[this._ids?.season||'sensor.motogp_current_season']?.state);
      const selectedYear=selectedSeason(this,new Date(),backendYear);
      const useStandardHeader=Boolean(
        originalHeader?.outerHTML?.includes('data-mgp-hero-grid')&&selectedYear===backendYear
      );
      const logo=originalHeader?.outerHTML?.match(/<img class="mgp-brand-logo"[^>]*>/)?.[0]||'';
      const headerHtml=offWeekHero(this,new Date(),logo);
      const standingsHtml=useStandardHeader&&this._standingOpen===true?
        (view.querySelector?.('.np-card[aria-label="VM-ställning"]')?.outerHTML||''):'';
      // The real GP's existing modal owns the UI while its schedule, circuit
      // facts or championship panel is open. Do not replace it with calendar HTML.
      if(this._scheduleOpen===true||this._circuitOpen===true||this._standingOpen===true)return result;
      const value=calendar(this,new Date(),false);
      if(!value)return result;
      if(!this.shadowRoot.querySelector?.('[data-mgp-calendar-style]')){
        const style=document.createElement('style');
        style.setAttribute('data-mgp-calendar-style','');
        style.textContent=STYLES;
        this.shadowRoot.appendChild(style);
      }
      // During non-race weeks the calendar replaces the live overview content.
      // Live timing stays in its separate card, unchanged and spoiler-protected.
      const footer=(view.innerHTML.match(/<div class="foot">[\s\S]*?<\/div>/)||[])[0]||'';
      view.innerHTML='<div class="root">'+headerHtml+standingsHtml+value+footer+'</div>';
      // The selected GP is an ordinary inline region, never a native modal.
      // Keep native circuit dialogs separate from calendar result details.
      const circuitDialog=view.querySelector?.('.mgp-circuit-dialog');
      if(circuitDialog&&this._circuitOpen===true&&useStandardHeader&&
          typeof circuitDialog.showModal==='function'&&!circuitDialog.open){
        circuitDialog.addEventListener('cancel',event=>{
          event.preventDefault();this._circuitOpen=false;this._render();
        },{once:true});
        circuitDialog.showModal();
      }
      // Use locally supplied SVG only after a successful load. Until then
      // the built-in vector outline remains visible, even if the local file 404s.
      for(const img of view.querySelectorAll?.('.mgp-season-track img')||[]){
        img.addEventListener('load',()=>{if(img.naturalWidth>0)img.classList.add('is-ready');},{once:true});
        img.addEventListener('error',()=>{img.classList.remove('is-ready');},{once:true});
        if(img.complete&&img.naturalWidth>0)img.classList.add('is-ready');
      }
      return result;
    };

    const previousClick=Card.prototype._click;
    Card.prototype._click=function(e){
      const target=e?.target;
      const nav=target?.closest?.('[data-mgp-off-nav]');
      if(nav){
        const key=nav.getAttribute('data-mgp-off-nav');
        const selectors={standings:'.mgp-season-standings, .mgp-season-standings-unavailable',calendar:'.mgp-season',past:'.mgp-season-past',tests:'.mgp-season-tests'};
        const node=selectors[key]?this.shadowRoot?.querySelector?.(selectors[key]):null;
        if(node){if(node.tagName==='DETAILS')node.open=true;node.scrollIntoView?.({behavior:'smooth',block:'start'});}
        return;
      }
      const year=target?.closest?.('[data-mgp-season-year]');
      if(year){
        const value=Number(year.getAttribute('data-mgp-season-year'));
        const backendYear=Number(this._hass?.states?.[this._ids?.season||'sensor.motogp_current_season']?.state);
        if(yearsFor(new Date(),backendYear).includes(value)){
          this._mgpCalendarYear=value;
          this._mgpSelectedEventId=null;
          this._mgpEventResultsPending=null;
          this._scheduleOpen=false;
          this._circuitOpen=false;
          this._render();
        }
        return;
      }
      if(target?.closest?.('[data-mgp-season-close]')){
        this._mgpSelectedEventId=null;this._render();return;
      }
      const category=target?.closest?.('[data-mgp-season-category]');
      if(category){
        this._mgpEventResultsClass=category.getAttribute('data-mgp-season-category');
        this._render();return;
      }
      const event=target?.closest?.('[data-mgp-season-event]');
      if(event){
        const id=String(event.getAttribute('data-mgp-season-event')||'');
        const backendYear=Number(this._hass?.states?.[this._ids?.season||'sensor.motogp_current_season']?.state);
        const selectedYear=selectedSeason(this,new Date(),backendYear);
        const liveEntries=this._hass?.states?.[this._ids?.race]?.attributes?.season_calendar;
        const entries=id.startsWith('published-test-2027-')&&
          (selectedYear===2026||selectedYear===2027)?
          PRESEASON_2027:selectedYear===2027&&
          !realEventsForYear(liveEntries,selectedYear)?
          PUBLISHED_2027:liveEntries;
        const record=Array.isArray(entries)?entries.find(x=>String(x.id||'')===id):null;
        if(!record||!id)return;
        this._mgpSelectedEventId=id;
        this._mgpEventResultsClass='MotoGP';
        this._scheduleOpen=false;
        this._circuitOpen=false;
        this._render();
        this.shadowRoot?.querySelector?.('.mgp-season-dialog')?.scrollIntoView?.({behavior:'smooth',block:'start'});
        const end=parseDate(record.date_end);
        const past=end&&dateKey(end)<dateKey(new Date());
        if(!past||record.provisional||record.test||id.startsWith('published-')||
          typeof this._spoiler==='function'&&this._spoiler())return;
        if(this._mgpEventResultsCache?.[id]||this._mgpEventResultsPending===id)return;
        if(typeof this._hass?.callWS!=='function')return;
        this._mgpEventResultsPending=id;
        this._render();
        this._hass.callWS({type:'motogp_sensor/event_results',event_id:id}).then(data=>{
          if(!data||String(data.event_id)!==id||data.source!=='pulselive_results')throw Error('Unexpected Pulselive event identity');
          this._mgpEventResultsCache={...(this._mgpEventResultsCache||{}),[id]:data};
          this._mgpEventResultsError={...(this._mgpEventResultsError||{}),[id]:false};
        }).catch(()=>{
          this._mgpEventResultsError={...(this._mgpEventResultsError||{}),[id]:true};
        }).finally(()=>{
          if(this._mgpEventResultsPending===id)this._mgpEventResultsPending=null;
          if(this._mgpSelectedEventId===id)this._render();
        });
        return;
      }
      return previousClick.call(this,e);
    };
    Card.prototype._mgpSeasonCalendar=BUILD;
  }
  customElements.whenDefined(TAG).then(install);
})();
