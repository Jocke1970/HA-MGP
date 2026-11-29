'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
process.env.TZ='Europe/Stockholm';
let now=Date.parse('2026-09-20T13:46:00+02:00');
class Clock extends Date {constructor(...a){super(...(a.length?a:[now]));} static now(){return now;}}
const registry=new Map();
class Base {
  constructor(){this._today='2026-09-20';this._live={name:'Race',category:'MotoGP'};this._snapshot={day:this._today,name:'Race',category:'MotoGP',riders:[]};this._ids={race:'race'};this._hass={states:{}};this.view={innerHTML:''};this.shadowRoot={querySelector:()=>null,appendChild(){},getElementById:()=>this.view};this.hidden=false;this._filter='Total';}
  _spoiler(){return this.hidden;}
  _click(){this.legacyClicked=true;}
  _schedule(){return '<section class="panel"><div>FULL WEEKEND SCHEDULE</div><div class="cats"><button type="button" class="cat" data-category="Total" selected aria-pressed="true">Total</button><button type="button" class="cat" data-category="MotoGP" aria-pressed="false">MotoGP</button><button type="button" class="cat" data-category="Moto2" aria-pressed="false">Moto2</button><button type="button" class="cat" data-category="Moto3" aria-pressed="false">Moto3</button></div></section>';}
  _render(){this.view.innerHTML='<div class="root">OVERVIEW<div class="foot">old footer</div></div>';}
  _timing(){
    if(this.hidden)return 'HIDDEN';
    const lapEntity=this._hass.states[this._ids.laps];
    const lap=Number(lapEntity?.state),total=Number(lapEntity?.attributes?.num_laps);
    const clock=this._live&&lap>0&&total>0
      ?'<span class="nt-clock">Varv '+lap+'/'+total+' · '+Math.max(0,total-lap)+' kvar</span>':'';
    let text='<section class="nt-card"><button type="button" class="nt-head"><span class="nt-label">🏁 MotoGP · Race</span>'+clock+'</button><div class="nt-session-record"><strong>⚡ fastest</strong></div><div class="nt-scroll"><div class="nt-table">'+
      '<div class="nt-row nt-heading"><span>POS</span><span>FÖRARE / TEAM</span><span>VARV</span><span>SENASTE</span><span>Δ FRAMFÖR</span><span>Δ LEDARE</span><span>STATUS</span></div>';
    for(const r of this._snapshot.riders)text+=`<div class="nt-row"><span>${r.position}</span>`+
      `<span class="nt-person"><span class="nt-color"></span><span class="nt-person-text"><b>${r.surname}</b><small>${r.team}</small></span></span>`+
      `<span>${r.num_lap}</span><span class="nt-fast-lap">⚡ ${r.last_lap_time} <span class="nt-pb-chip">PB</span></span>`+
      `<span>+0.200</span><span>+1.100</span><span>${r.status_name}</span></div>`;
    return text+'</div></div></section>';
  }
}
class Overview extends Base{}class Timing extends Base{}
Overview.buildInfo={version:'0.2.0-split.2'};Timing.buildInfo={version:'0.2.0-split.2'};
registry.set('ha-motogp-next-overview-card',Overview);registry.set('ha-motogp-next-timing-card',Timing);
const ctx={Date:Clock,console,document:{createElement:()=>({setAttribute(){},textContent:''})},
  customElements:{get:name=>registry.get(name),whenDefined:name=>Promise.resolve(registry.get(name))}};
(async()=>{
  vm.runInNewContext(fs.readFileSync(process.argv[2]||'/mnt/data/ha-mgp-ui.js','utf8'),ctx);
  for(let i=0;i<4;i++)await Promise.resolve();
  const r={position:3,number:93,surname:'TEST',team:'TEAM',nation:'ITA',num_lap:12,
    last_lap_time:"1'30.450",best_lap_time:"1'29.980",status_name:'RUNNING'};
  const race={state:'GP',attributes:{date_start:'2026-09-18',
     records_by_category:{
       MotoGP:[{type:'recordLap',time:'01:50.028',rider:'BEZZECCHI',year:2026,speed:176},
         {type:'poleLap',time:'00:50.001',rider:'SESSION POLE NOT HISTORIC'},
         {type:'fastestLap',time:'00:49.001',rider:'SESSION FASTEST NOT HISTORIC'},
         {type:'bestLap',time:'01:52.561',rider:'MARQUEZ',year:2025,speed:172},
         {type:'FAKE',time:'00:00.001'}],
       Moto2:[{type:'recordLap',time:'01:43.111',rider:'MOTO2 RIDER',year:2026}],
       Moto3:[{type:'recordLap',time:'01:55.222',rider:'MOTO3 RIDER',year:2026}]
     },
     start_grids:{MotoGP:[{position:8,number:93,rider:'TEST',team:'TEAM'},
    {position:1,number:1,rider:'A',team:'B',time:'01:50.100'}]},sessions_all:[{category:'MotoGP',name:'Race',type:'RAC',
    date:'2026-09-20T14:00:00+00:00',status:'NOT-STARTED'}]}};
  const standing={attributes:{
    standings:[{position:1,number:93,rider:'STANDINGS',nation:'SPA',team:'Ducati Lenovo',team_color:'#CC0000',points:250}],
    standings_by_category:{
      MotoGP:[{position:1,number:93,rider:'STANDINGS',nation:'SPA',team:'Ducati Lenovo',team_color:'#CC0000',points:250}],
      Moto2:[{position:1,number:18,rider:'MOTO2 CHAMPION',nation:'ESP',team:'Speed Up Moto2',team_color:'#123ABC',points:205},
        {position:2,number:99,rider:'RUNNER UP',team:'Other Moto2 Team',team_color:'#002244',points:202.5}],
      Moto3:[{position:1,number:28,rider:'MOTO3 CHAMPION',nation:'ITA',team:'Ajo Moto3',team_color:'#012',points:190}]
    }
  }};
  const timing=new Timing();timing._snapshot.riders=[r];timing._hass.states={race};
  timing._ids.laps='laps';
  timing._hass.states.laps={state:'18',attributes:{num_laps:18}};
  timing._hass.states['input_number.motogp_tv_delay_seconds']={
    state:'0',attributes:{min:0,max:180,step:5}};
  const captureCalls=[];
  let captureActive=false;
  timing._hass.callWS=async request=>{
    captureCalls.push(request);
    if(request.action==='start')captureActive=true;
    if(request.action==='stop')captureActive=false;
    return {active:captureActive,method:captureActive?'manual':''};
  };
  assert.match(timing._timing(),/data-mgp-capture-start/);
  timing._click({target:{closest:selector=>selector==='[data-mgp-capture-start]'?{}:null}});
  await Promise.resolve();await Promise.resolve();
  assert.equal(captureCalls.some(x=>x.action==='start'),true);
  assert.match(timing._timing(),/Spelar in/);
  assert.doesNotMatch(timing._timing(),/data-mgp-capture-start/);
  timing._click({target:{closest:selector=>selector==='[data-mgp-capture-stop]'?{}:null}});
  await Promise.resolve();await Promise.resolve();
  assert.equal(captureCalls.some(x=>x.action==='stop'),true);
  assert.match(timing._timing(),/data-mgp-capture-start/);
  let delayHtml=timing._timing();
  assert.match(delayHtml,/TV-delay 0 s/,'TV-delay button shows HA helper value');
  timing._tvDelayOpen=true;
  delayHtml=timing._timing();
  assert.match(delayHtml,/data-mgp-tv-slider min="0" max="180" step="5" value="0"/,
    'slider obeys actual Home Assistant helper bounds rather than hardcoded 300');
  assert.doesNotMatch(delayHtml,/max="300"/);
  timing._tvDelayOpen=false;
  let lastLap=timing._timing();
  assert.match(lastLap,/Varv 18\/18 · Sista varvet/,'final ongoing lap is not shown as zero kvar');
  assert.doesNotMatch(lastLap,/0 kvar|Avflaggat/,'reaching configured lap does not imply a finished race');
  timing._hass.states.laps.state='16';
  assert.match(timing._timing(),/Varv 16\/18 · 3 kvar/,'ongoing lap is included in remaining count');
  delete timing._hass.states.laps;
  let h=timing._timing();
  assert.match(h,/SENASTE VARV/);assert.match(h,/FRAMFÖR/);assert.match(h,/LEDARE/);
  assert.match(h,/⏱ fastest/);assert.doesNotMatch(h,/⚡/);
  timing._live.name='Q1';timing._snapshot.name='Q1';
  let q=timing._timing();
  assert.match(q,/nt-best-main/);
  assert.ok(q.indexOf('nt-best-main')<q.indexOf('Senaste:'),'qualifying best above last');
  timing._live.name='Q2';timing._snapshot.name='Q2';
  assert.match(timing._timing(),/nt-best-main/);
  timing._live.name='Race';timing._snapshot.name='Race';
  assert.match(h,/nt-last-main[\s\S]*nt-pb-chip[\s\S]*Snabbaste: ⏱ 1&#39;29\.980/);
  assert.match(h,/class="nt-session-best"[^>]*>Snabbaste: ⏱ 1&#39;29\.980/,'only session-fastest lap highlighted in red');
  assert.equal((h.match(/Snabbaste: ⏱ /g)||[]).length,1,'clock appears only on session-fastest best lap');

  assert.match(h,/▲ \+5/);assert.match(h,/RUNNING/);
  assert.match(h,/Nation: ITA[^>]*>🇮🇹/,'live timing uses supplied nationality');
  assert.match(h,/mgp-timing-records/,'records belong inside timing header');
  const headerStart=h.indexOf('<div class="mgp-timing-header">');
  const headerEnd=h.indexOf('</div><div class="nt-session-record"',headerStart);
  assert.ok(headerStart>=0&&headerEnd>headerStart,'one unified record header before timing table');
  const headerHtml=h.slice(headerStart,headerEnd);
  assert.ok(headerHtml.indexOf('</button>')>=0,'toggle remains a separate button');
  assert.ok(headerHtml.indexOf('mgp-timing-records')>headerHtml.indexOf('</button>'),
    'circuit record chips remain outside the toggle button');
  assert.doesNotMatch(headerHtml,/nt-session-observed-best|Sessionens snabbaste observerade/,
    'legacy duplicate fastest-lap header is no longer rendered');
  assert.equal((h.match(/class="mgp-timing-header"/g)||[]).length,1,'only one unified timing header');
  assert.doesNotMatch(h,/nt-session-observed-best|Sessionens snabbaste observerade/,
    'only backend lap-stats addon may render the fastest session lap');
  assert.equal((h.match(/class="mgp-timing-record-chip"/g)||[]).length,2);
  assert.doesNotMatch(h,/01:50\.028/);assert.match(h,/01:52\.561/);
  assert.match(h,/Pole · aktuellt kval/);
  assert.match(h,/01:50\.100/,'verified P1 qualifying time from grid');
  assert.doesNotMatch(h,/Absolut varvrekord/);
  assert.match(h,/Snabbaste racevarv/);
  assert.match(h,/class="mgp-record-meta">MARQUEZ · 2025<\/span>/,
    'best race lap visibly includes rider and year');
  assert.match(h,/class="mgp-record-meta">A · 2026<\/span>/,
    'current pole visibly includes rider and current GP year');
  assert.doesNotMatch(h,/SESSION POLE NOT HISTORIC|SESSION FASTEST NOT HISTORIC|00:50\\.001|00:49\\.001/,
    'record chips must ignore session-only fastestLap and poleLap');
  assert.doesNotMatch(timing._timing(),/Preliminärt nytt banrekord/,
    'absolute record candidates belong exclusively in history panel');
  assert.doesNotMatch(h,/MOTO2 RIDER|MOTO3 RIDER|00:00\.001/);
  assert.ok(h.indexOf('mgp-timing-records')<h.indexOf('nt-scroll'),'chips above rider table');
  // Position movement must compare the exact same riders within the same session.
  const movers=new Timing();
  movers._ids.laps='laps';
  movers._hass.states={race};
  movers._activeKey='Valencia|Moto3|Race';
  movers._live={category:'Moto3',name:'Race'};
  movers._snapshot={day:movers._today,category:'Moto3',name:'Race',riders:[
    {rider_id:101,position:3,number:51,surname:'RIDER_A',num_lap:2},
    {rider_id:102,position:1,number:28,surname:'RIDER_B',num_lap:2},
    {rider_id:103,position:2,number:83,surname:'RIDER_C',num_lap:2}
  ]};
  assert.doesNotMatch(movers._timing(),/nt-race-pos-change/,'first snapshot has no synthetic movement');
  movers._snapshot.riders=movers._snapshot.riders.map(r=>({...r,
    position:r.rider_id===101?1:r.rider_id===102?2:3}));
  const moved=movers._timing();
  assert.match(moved,/nt-race-pos up/, 'position gains color the entire position cell');
  assert.match(moved,/nt-race-pos down/, 'position losses color the entire position cell');
  assert.match(moved,/nt-race-pos-change up[^>]*>▲2<\/span>/,'moving 3rd to 1st shows green up two');
  assert.match(moved,/nt-race-pos-change down[^>]*>▼1<\/span>/,'moving 1st to 2nd shows yellow down one');
  assert.match(movers._timing(),/nt-race-pos-change up[^>]*>▲2<\/span>/,
    'unchanged render retains latest movement without counting it again');
  movers._activeKey='Valencia|Moto3|NewRace';
  assert.doesNotMatch(movers._timing(),/nt-race-pos-change/,
    'a new session never inherits movement from the last session');
  movers.hidden=true;
  assert.equal(movers._timing(),'HIDDEN','spoiler remains strict');
  movers.hidden=false;
  // Finished Race/Sprint tables: use finish classification, not live position.
  const finalTable=new Timing();
  finalTable._ids={...finalTable._ids,status:'status',session:'session',race:'race'};
  finalTable._hass.states={race,status:{state:'Finished',
    attributes:{category:'Moto3',session_shortname:'RAC',session_status_id:'F'}},
    session:{state:'RAC',attributes:{category:'Moto3'}}};
  finalTable._live=null;
  finalTable._snapshot={day:finalTable._today,category:'Moto3',name:'Race',
    riders:[
      {rider_id:101,position:1,number:51,surname:'WINNER',num_lap:20,last_lap:20,status_id:'1',status_name:'CL'},
      {rider_id:102,position:2,number:28,surname:'SECOND',num_lap:20,last_lap:20,status_id:'1',status_name:'CL'},
      {rider_id:103,position:3,number:83,surname:'THIRD',num_lap:20,last_lap:20,status_id:'1',status_name:'CL'},
      {rider_id:104,position:4,number:94,surname:'RETIRED',num_lap:3,last_lap:2,status_id:'20',status_name:'NC'},
      {rider_id:105,position:16,number:1,surname:'SIXTEENTH',num_lap:20,last_lap:20,status_id:'1',status_name:'CL'}
    ]};
  const raceFinish=finalTable._timing();
  assert.match(raceFinish,/VINNARE/);
  assert.match(raceFinish,/🥇/);
  assert.match(raceFinish,/🥈/);
  assert.match(raceFinish,/🥉/);
  assert.match(raceFinish,/25 p/);
  assert.match(raceFinish,/20 p/);
  assert.match(raceFinish,/16 p/);
  assert.match(raceFinish,/0 p/,'classified P16 gets no points');
  assert.match(raceFinish,/RETIRED[\s\S]*?nt-race-points">—/,'retired rider does not get points');
  // An apparently classified P2 who has only entered, not completed, the
  // final lap must not be awarded 20 points.
  finalTable._snapshot.riders[1].last_lap=19;
  const unfinished=finalTable._timing();
  assert.match(unfinished,/SECOND[\s\S]*?nt-race-points">—/,
    'classified rider without recorded finish gets no points');
  finalTable._snapshot.riders[1].last_lap=20;
  // A lapped rider who *did* complete their own final lap remains eligible.
  finalTable._snapshot.riders[1].num_lap=19;
  finalTable._snapshot.riders[1].last_lap=19;
  assert.match(finalTable._timing(),/SECOND[\s\S]*?nt-race-points">20 p/,
    'lapped finisher gets race points');
  finalTable._snapshot.riders[1].num_lap=20;
  finalTable._snapshot.riders[1].last_lap=20;

  finalTable._snapshot.category='MotoGP';
  finalTable._snapshot.name='Sprint';
  finalTable._hass.states.status.attributes.category='MotoGP';
  finalTable._hass.states.status.attributes.session_shortname='SPR';
  finalTable._hass.states.session.state='SPR';
  const sprintFinish=finalTable._timing();
  assert.match(sprintFinish,/12 p/);
  assert.match(sprintFinish,/9 p/);
  assert.match(sprintFinish,/7 p/);
  assert.doesNotMatch(sprintFinish,/25 p/,'Sprint never awards Grand Prix points');
  finalTable._hass.states.status.state='In Progress';
  finalTable._hass.states.status.attributes.session_status_id='S';
  finalTable._snapshot.name='Race';
  finalTable._hass.states.status.attributes.session_shortname='RAC';
  finalTable._hass.states.session.state='RAC';
  assert.doesNotMatch(finalTable._timing(),/🥇|25 p|VINNARE/,
    'live standings must not award final points');
  timing._snapshot.riders=[];
  assert.match(timing._timing(),/mgp-timing-records/,'chips remain when rider rows are collapsed or absent');
  timing._snapshot.riders=[r];
  timing._live=null;
  timing._ids.status='status';timing._ids.session='session';
  timing._hass.states.status={state:'Finished',attributes:{category:'MotoGP',session_status_id:'C'}};
  timing._hass.states.session={state:'Race'};
  assert.doesNotMatch(timing._timing(),/nt-session-observed-best|Sessionens snabbaste observerade/,
    'no duplicate calculated fastest lap, including finished races');
  timing._hass.states.status.attributes.category='Moto3';
  assert.doesNotMatch(timing._timing(),/nt-session-observed-best|Sessionens snabbaste observerade/,
    'previous MotoGP lap must not leak into Moto3 pre-race header');
  timing._hass.states.status.attributes.category='MotoGP';
  timing._live={category:'MotoGP',name:'Race'};
  timing._live.category='Moto2';timing._snapshot.category='Moto2';
  h=timing._timing();assert.doesNotMatch(h,/01:50\.028/);
  assert.doesNotMatch(h,/01:50\.028|01:55\.222/,'Moto2 never inherits MotoGP records');
  timing._live.category='Moto3';timing._snapshot.category='Moto3';
  h=timing._timing();assert.doesNotMatch(h,/01:50\.028/);
  assert.doesNotMatch(h,/01:43\.111|01:50\.028/,'Moto3 class isolation');
  timing._live.category='MotoGP';timing._snapshot.category='MotoGP';
  race.attributes.records_by_category.MotoGP=[{type:'LAP_RECORD',time:'<script>x</script>',rider:'FAKE'}];
  assert.doesNotMatch(timing._timing(),/FAKE|<script>|Preliminärt nytt banrekord/,'unsafe records never become a circuit record');
  assert.match(timing._timing(),/Pole · aktuellt kval/,'verified grid P1 remains visible without any published record');
  race.attributes.records_by_category.MotoGP=[];
  assert.match(timing._timing(),/Pole · aktuellt kval/,'pole time is still verified even when records are empty');
  assert.doesNotMatch(timing._timing(),/Preliminärt nytt banrekord|Absolut varvrekord/,
    'without a historical baseline no provisional circuit record can be claimed');

  timing._snapshot.name='Q1';timing._live.name='Q1';
  assert.match(timing._timing(),/nt-position-empty/,'no progression in qualifying');
  timing._snapshot.name='Race';timing._live.name='Race';
  race.attributes.start_grids.MotoGP.push({position:9,number:93});
  assert.match(timing._timing(),/nt-position-empty/,'duplicate start number is ambiguous');
  race.attributes.start_grids.MotoGP.pop();
  timing.hidden=true;assert.equal(timing._timing(),'HIDDEN');timing.hidden=false;
  const overview=new Overview();overview._hass.states={race,'sensor.motogp_rider_standings':standing};overview._live=null;
  overview._render();h=overview.view.innerHTML;
  assert.doesNotMatch(h,/Startgrid · MotoGP Race|P8 · #93/,'overview must not render duplicate T-15 start grid');
  assert.match(h,/Visa VM-ställning/);
  assert.doesNotMatch(h,/STANDINGS/,'standings must be collapsed by default');
  overview._scheduleOpen=true;
  overview._click({target:{closest:sel=>sel==='[data-motogp-standings-toggle]'?{}:null}});
  assert.equal(overview._scheduleOpen,false,'opening standings closes schedule');
  assert.doesNotMatch(overview.view.innerHTML,/Moto3 · Moto2 · MotoGP/);
  assert.match(overview.view.innerHTML,/STANDINGS/);
  assert.match(overview.view.innerHTML,/<th class="np-standing-num">Nr<\/th>/);
  assert.match(overview.view.innerHTML,/Förare \/ team/);
  assert.match(overview.view.innerHTML,/#93/);
  assert.match(overview.view.innerHTML,/Ducati Lenovo/);
  assert.match(overview.view.innerHTML,/Nation: SPA[^>]*>🇪🇸/,'VM standings country flag');
  assert.match(overview.view.innerHTML,/mgp-class-mark/,'graphical class buttons');
  assert.match(overview.view.innerHTML,/MotoGP_logo_%282024%29\.svg/,'real MotoGP SVG must be loaded');
  assert.match(overview.view.innerHTML,/Moto2_logo_%282024%29\.svg/,'real Moto2 SVG must be loaded');
  assert.match(overview.view.innerHTML,/Moto3_logo_%282024%29\.svg/,'real Moto3 SVG must be loaded');
  assert.doesNotMatch(overview.view.innerHTML,/<svg class="mgp-class-mark"/,'no fake italic text SVGs');
  const classTabs=['Moto3','Moto2','MotoGP'];
  const classTabsHtml=overview.view.innerHTML;
  for(const label of classTabs) {
    assert.match(classTabsHtml,new RegExp('data-motogp-standing="'+label+'"[^>]*role="tab"[^>]*aria-label="'+label+'"'),
      label+' has a functioning class tab');
  }
  assert.ok(classTabsHtml.indexOf('data-motogp-standing="Moto3"')<
    classTabsHtml.indexOf('data-motogp-standing="Moto2"')&&
    classTabsHtml.indexOf('data-motogp-standing="Moto2"')<
    classTabsHtml.indexOf('data-motogp-standing="MotoGP"'),
    'class tabs retain Moto3, Moto2, MotoGP order');
  assert.match(overview.view.innerHTML,/background:#CC0000/);
  assert.match(overview.view.innerHTML,/np-standing-rank top-1/);
  assert.match(overview.view.innerHTML,/np-standing-track/);
  assert.match(overview.view.innerHTML,/width:100\.0%;background:#CC0000/);
  assert.match(overview.view.innerHTML,/LEDARE/);
  assert.match(overview.view.innerHTML,/Relativ poäng/);
  assert.match(overview.view.innerHTML,/np-standing-number/);
  assert.match(overview.view.innerHTML,/np-standing-score/);
  standing.attributes.standings_by_category.MotoGP.push(...Array.from({length:11},(_,i)=>({position:i+2,number:i+40,rider:'RIDER-'+(i+2),team:'Team',points:200-i})));
  overview._render();
  assert.match(overview.view.innerHTML,/RIDER-12/,'standings show riders beyond top ten');
  assert.doesNotMatch(overview.view.innerHTML,/Moto3 · Moto2 · MotoGP/,'no duplicate category legend above class tabs');
  overview._click({target:{closest:sel=>sel==='[data-motogp-standing]'?{getAttribute:()=> 'Moto2'}:null}});
  assert.match(overview.view.innerHTML,/MOTO2 CHAMPION/);
  assert.match(overview.view.innerHTML,/Nation: ESP[^>]*>🇪🇸/);
  assert.match(overview.view.innerHTML,/#18/);
  assert.match(overview.view.innerHTML,/Speed Up Moto2/);
  assert.match(overview.view.innerHTML,/background:#123ABC/);
  assert.match(overview.view.innerHTML,/RUNNER UP/);
  assert.equal((overview.view.innerHTML.match(/class="mgp-rider-flag"/g)||[]).length,1,'never invent flag for rider with missing nation');
  assert.match(overview.view.innerHTML,/−2,5 p/);
  assert.match(overview.view.innerHTML,/width:98\.8%;background:#002244/);
  assert.match(overview.view.innerHTML,/np-standing-rank top-2/);
  assert.doesNotMatch(overview.view.innerHTML,/STANDINGS/,'never relabel MotoGP as Moto2');
  overview._click({target:{closest:sel=>sel==='[data-motogp-standing]'?{getAttribute:()=> 'Moto3'}:null}});
  assert.match(overview.view.innerHTML,/MOTO3 CHAMPION/);
  assert.match(overview.view.innerHTML,/Nation: ITA[^>]*>🇮🇹/);
  assert.match(overview.view.innerHTML,/#28/);
  assert.match(overview.view.innerHTML,/Ajo Moto3/);
  assert.match(overview.view.innerHTML,/background:#012/);
  assert.doesNotMatch(overview.view.innerHTML,/MOTO2 CHAMPION/,'class switch must not bleed scores');
  // Invalid colors must not become executable HTML/style fragments.
  standing.attributes.standings_by_category.Moto3[0].team_color='red;position:fixed';
  overview._render();
  assert.doesNotMatch(overview.view.innerHTML,/position:fixed/);
  assert.match(overview.view.innerHTML,/background:var\(--divider-color,#b4b4b4\)/);
  // A narrow card hides the visual comparison while keeping data visible.
  const source=fs.readFileSync(process.argv[2]||'/mnt/data/ha-mgp-ui.js','utf8');
  assert.match(source,/\.nt-lap-pair>small\.nt-session-best\{color:var\(--motogp-fastest-lap-color,var\(--error-color,#b71c1c\)\)/,'only overall session-fastest style is red');
  assert.match(source,/@container \(max-width:760px\)/);
  assert.match(source,/@container \(max-width:430px\)/);
  assert.match(source,/np-standing-visual\{display:none\}/);
  assert.match(source,/np-standing-track\{height:9px;width:100%;box-sizing:border-box/);
  assert.match(source,/border:1px solid var\(--divider-color,rgba\(127,127,127,\.24\)\)/);
  assert.match(source,/overflow:hidden\}/,'thin outlined bar clips team fill');
  assert.match(source,/table-layout:fixed/);
  // Championship view: calendar-derived modes, conservative live projection,
  // and podiums only once the final weekend has passed.
  overview._standingTab='MotoGP';
  overview._standingOpen=true;
  overview._hass.states['sensor.motogp_current_season']={state:'2026',attributes:{year:2026}};
  const dates=['2026-03-01','2026-03-15','2026-04-05','2026-04-19',
    '2026-05-03','2026-05-17','2026-06-07','2026-06-21',
    '2026-09-20','2026-10-04','2026-10-18','2026-10-25'];
  race.attributes.season_calendar=dates.map((day,i)=>({id:i+1,date_start:day,date_end:day}));
  overview._snapshot={day:'2026-09-20',name:'Race',category:'MotoGP',
    riders:[{number:93,position:1,status_id:1,rider_id:93}]};
  overview._live={name:'Race',category:'MotoGP'};
  overview._standingMode='live';
  overview._render();
  assert.match(overview.view.innerHTML,/data-motogp-standing-mode="live"/,
    'late season exposes live projection selector');
  assert.match(overview.view.innerHTML,/PRELIMINÄR PROGNOS/,
    'active race projection is explicitly preliminary');
  assert.match(overview.view.innerHTML,/Prognos: \+25 p/,
    'race P1 adds 25 projected points to standing rider number');
  overview._snapshot.day='2026-09-19';
  overview._render();
  assert.match(overview.view.innerHTML,/Ingen säker liveprognos/,
    'stale snapshot must never produce projected points');
  overview._snapshot.day='2026-09-20';
  overview._snapshot.riders.push({number:22,position:1,status_id:1});
  overview._render();
  assert.match(overview.view.innerHTML,/Ingen säker liveprognos/,
    'duplicate live race positions must not award forecast points');
  overview._snapshot.riders.pop();
  overview._standingMode='title';
  overview._render();
  assert.match(overview.view.innerHTML,/4 GP-helger återstår/,
    'title maths counts remaining scheduled weekends');
  assert.match(overview.view.innerHTML,/upp till 148 poäng kvar/,
    'MotoGP conservative bound is 37 per remaining GP weekend');
  overview._live={name:'Race',category:'Moto2'};
  overview._standingMode='live';
  overview._render();
  assert.match(overview.view.innerHTML,/Ingen säker liveprognos/,
    'cross-class live must not alter MotoGP standings');
  now=Date.parse('2026-11-29T12:00:00Z');
  overview._live=null;
  overview._standingMode='official';
  overview._render();
  assert.match(overview.view.innerHTML,/🏆 1/,
    'final official standings award trophy only after the season');
  assert.match(overview.view.innerHTML,/VÄRLDSMÄSTARE/,
    'season winner is labelled world champion');
  assert.doesNotMatch(overview.view.innerHTML,/data-motogp-standing-mode="live"/,
    'no speculative live toggle when season is finished');
  now=Date.parse('2026-09-20T13:46:00+02:00');
  overview._standingOpen=false;
  overview._live={category:'MotoGP',name:'Q2'};
  assert.match(overview._schedule(race,new Clock()),/FULL WEEKEND SCHEDULE/);
  assert.doesNotMatch(overview._schedule(race,new Clock()),/data-motogp-schedule-toggle|Visa schema|Dölj schema/,
    'legacy schedule panel and its controls are never rendered during live sessions');
  overview._scheduleOpen=false;
  overview._live=null;
  assert.match(overview._schedule(race,new Clock()),/FULL WEEKEND SCHEDULE/);
  assert.match(overview._schedule(race,new Clock()),/mgp-class-mark/,'schedule filter buttons contain graphics');
  assert.match(overview._schedule(race,new Clock()),/🏁 ALL/,'schedule has graphic all-classes button');
  assert.match(overview._schedule(race,new Clock()),/data-category="Moto2"/,'original category action remains');
  now=Date.parse('2026-09-20T13:43:00+02:00');overview._render();
  assert.doesNotMatch(overview.view.innerHTML,/Startgrid · MotoGP Race/,'overview must never render a separate start grid');
  now=Date.parse('2026-09-20T13:46:00+02:00');overview._render();
  assert.doesNotMatch(overview.view.innerHTML,/Startgrid · MotoGP Race|Från 15 min före start/,
    'overview stays grid-free inside the legacy T-15 window');
  overview.hidden=true;overview._render();
  assert.doesNotMatch(overview.view.innerHTML,/Startgrid|VM-ställning/,'no spoiler bypass');
  console.log('PASS: premium leaderboard ranks, category-specific team colors, points comparison, numeric gap, compact layout, live schedule and spoiler');
})().catch(e=>{console.error(e);process.exitCode=1;});
