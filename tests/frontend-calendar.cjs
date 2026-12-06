'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let today=Date.parse('2026-11-08T12:00:00+01:00');
class Clock extends Date {constructor(...x){super(...(x.length?x:[today]));} static now(){return today;}}
const docs=[];
class Overview{
  constructor(){
    this._ids={race:'sensor.motogp_next_race'};this.root={innerHTML:'',
      getElementById:()=>this.root,
      querySelector:()=>docs[0]||null,
      appendChild:x=>docs.push(x)};
    this.shadowRoot=this.root;
    this._hass={language:'sv-SE',states:{'sensor.motogp_next_race':{attributes:{
      season_calendar:[
        {id:'thai-id',short_name:'Thai GP',date_start:'2026-03-01',date_end:'2026-03-03',country:'Thailand',circuit:'Buriram'},
        {id:'arg-id',short_name:'Argentine GP',date_start:'2026-10-31',date_end:'2026-11-02',country:'Argentina',circuit:'Termas'},
        {id:'valencia-id',short_name:'Valencia GP',date_start:'2026-11-13',date_end:'2026-11-15',country:'Spain',circuit:'Ricardo Tormo'},
        {id:'second-id',short_name:'Second race',date_start:'2026-11-20',date_end:'2026-11-22',country:'Italy',circuit:'Misano'}
      ]}},'sensor.motogp_current_season':{state:'2026'},
      'binary_sensor.motogp_race_weekend_active':{state:'off'}}};
  }
  _mgpCalendarTrack(circuit){
    if(/buriram|chang/i.test(circuit))return {id:'buriram',d:'M10,20 L130,30 L110,120 Z',localPath:'/local/ha-mgp/circuits/buriram.svg'};
    if(/ricardo tormo/i.test(circuit))return {id:'valencia',d:'M10,20 L130,30 L110,120 Z',localPath:null};
    return null;
  }
  _spoiler(){return false;}
  _click(){}
  _render(){this.root.innerHTML='<div class="root"><section class="panel header">LIVE OVERVIEW</section><div class="foot">Version</div></div>';}
}
const src=fs.readFileSync(process.argv[2]||'frontend/ha-mgp-calendar.js','utf8');
const ctx={Date:Clock,console,document:{createElement:()=>({setAttribute(){},textContent:''})},
 customElements:{get:()=>Overview,whenDefined:()=>Promise.resolve()}};
(async()=>{
 vm.runInNewContext(src,ctx);
 await Promise.resolve();await Promise.resolve();
 let c=new Overview();c._render();
 assert.match(c.root.innerHTML,/Tävlingskalender 2026/);
 assert.match(c.root.innerHTML,/Försäsongstester 2027 \(7\)/,
   'winter 2026 view includes 2027 preseason tests');
 assert.match(c.root.innerHTML,/Valencia GP/);assert.match(c.root.innerHTML,/Argentina/);
 assert.match(c.root.innerHTML,/Kommande tävlingar/);
 assert.match(c.root.innerHTML,/Avverkade tävlingar \(2\)/);
 assert.ok(c.root.innerHTML.indexOf('data-mgp-season-event="arg-id"') <
    c.root.innerHTML.indexOf('data-mgp-season-event="thai-id"'),
    'completed GP tiles show most recent first');
 assert.match(c.root.innerHTML,/dagar kvar/);
 assert.match(c.root.innerHTML,/mgp-season-track--next/,'hero has a circuit picture');
 assert.match(c.root.innerHTML,/mgp-season-track--tile/,'upcoming and past races have circuit pictures');
 assert.match(c.root.innerHTML,/mgp-season-event is-past/,'completed races are visually muted');
 assert.equal((c.root.innerHTML.match(/mgp-season-event is-past/g)||[]).length,2,
   'both completed races use the muted card style');
 assert.equal((c.root.innerHTML.match(/data-mgp-season-event="(?:thai-id|arg-id|second-id)"/g)||[]).length,3,
   'two completed GP events and one later upcoming GP, with next in hero only');
 assert.equal((c.root.innerHTML.match(/data-mgp-season-event="published-test-2027-[0-9]{2}"/g)||[]).length,7,
   'seven preseason tests stay separate from the 2026 GP count');
 assert.equal((c.root.innerHTML.match(/Valencia GP/g)||[]).length,1,
   'the next event is in hero only, not repeated in upcoming list');
 assert.match(c.root.innerHTML,/Banlayout saknas/,'unknown track does not borrow a wrong circuit outline');
 assert.match(c.root.innerHTML,/data-mgp-season-event="arg-id"/,'past events are clickable');
 assert.match(c.root.innerHTML,/data-mgp-season-event="second-id"/,'future events are clickable');
 assert.doesNotMatch(c.root.innerHTML,/data-mgp-season-event="valencia-id"/,
   'next GP is only in top header, not a duplicate tile');
 let calls=0;
 c._hass.callWS=async payload=>{
   calls++;
   assert.equal(payload.type,'motogp_sensor/event_results');
   assert.equal(payload.event_id,'arg-id');
   return {event_id:'arg-id',source:'pulselive_results',categories:{
     MotoGP:{pole:{rider:'Pole Rider',time:"1:35.010",session:'Q2'},
       race:[{position:3,rider:'Third',points:16},{position:1,rider:'Winner',team:'A Team',time:'39:20.000',points:25},{position:2,rider:'Second',points:20}],fastest_lap:{rider:'Winner',time:'1:30.111'},sprint:[{position:3,rider:'Other Sprinter'},{position:1,rider:'Sprinter'}],sprint_fastest_lap:{rider:'Sprint Ace',time:'1:31.123'},analysis_documents:{sprint:'https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf'},
       theoretical_laps:{race:{available:true,theoretical_time:'1:28.400',gap_to_actual_ms:1711,sectors:[
         {sector:1,rider:'Rider A',lap:3,time:'21.200'},
         {sector:2,rider:'Rider B',lap:5,time:'21.300'},
         {sector:3,rider:'Rider C',lap:7,time:'22.200'},
         {sector:4,rider:'Rider D',lap:4,time:'23.700'}]}}},
     Moto3:{pole:{rider:'Moto3 Pole',time:'1:47.210',session:'Q2'},
       race:[{position:2,rider:'Moto3 P2',points:20},{position:3,rider:'Moto3 P3',points:16},{position:1,rider:'Moto3 Winner',points:25}],
       fastest_lap:{rider:'Moto3 Fastest',time:'1:48.012',source:'classification_best_lap'},sprint:[]}}};
 };
 const clickTarget=(attribute,value)=>({
   closest:selector=>selector==='['+attribute+']'?
     {getAttribute:()=>value}:null
 });
 c._click({target:clickTarget('data-mgp-season-event','arg-id')});
 await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 assert.equal(calls,1,'historical results fetched only when opened');
 assert.match(c.root.innerHTML,/mgp-season-dialog/);
 assert.match(c.root.innerHTML,/mgp-season-dialog-heading/,'circuit-first detail heading');
 assert.match(c.root.innerHTML,/<section class="mgp-season-dialog" role="region"/,'GP details render inline');
 assert.doesNotMatch(c.root.innerHTML,/<dialog class="mgp-season-dialog"/,'GP detail is not modal');
 assert.match(src,/height:clamp\(240px,43dvh,400px\)/,'full visual map area is a click target');
 assert.match(src,/const descriptive=candidates\.find/,'three-letter GP codes not shown as title');
 assert.match(c.root.innerHTML,/data-mgp-season-close/,'map button dismisses dialog');
 assert.match(c.root.innerHTML,/aria-label="Stäng GP-detaljer"/,'detail panel has explicit close button');
 assert.match(c.root.innerHTML,/Winner/,'correct event results displayed from Pulselive');
 assert.match(c.root.innerHTML,/Pole Rider/,'verified Q2 pole row displayed');
 assert.match(c.root.innerHTML,/Prispallen/,'podium uses explicit race result positions');
 assert.match(c.root.innerHTML,/mgp-season-timing-row/,'race uses live timing-style rows');
 assert.ok(c.root.innerHTML.indexOf('mgp-season-timing-row')<
   c.root.innerHTML.indexOf('Baninformation ·'),
   'track details are below the results and do not interrupt podium, Pole or Sprint');
 assert.match(c.root.innerHTML,/<details class="mgp-season-track-details">/,
   'track information stays collapsed while viewing completed race results');
 assert.ok(c.root.innerHTML.indexOf('mgp-season-podium')<c.root.innerHTML.indexOf('mgp-season-detail-grid'),
   'podium is displayed above Pole and Sprint');
 assert.ok(c.root.innerHTML.indexOf('mgp-season-detail-grid')<c.root.innerHTML.indexOf('mgp-season-timing'),
   'Pole and Sprint are above the race classification');
 for(const [rank,rider] of [[1,'Winner'],[2,'Second'],[3,'Third']]){
   const podiumTag=c.root.innerHTML.match(new RegExp('<div class="mgp-podium-card" data-mgp-podium-rank="'+rank+'" data-mgp-podium-rider="([^"]+)"'));
   assert.ok(podiumTag,'podium entry exists for rank '+rank);
   assert.equal(podiumTag[1],rider,'podium matches classification rank '+rank);
   assert.match(c.root.innerHTML,new RegExp('data-rank="'+rank+'"[^>]*>[^]*?'+rider),
     'timing table matches rank '+rank);
 }
 assert.ok(c.root.innerHTML.indexOf('data-rank="1"')<c.root.innerHTML.indexOf('data-rank="2"'),
   'race classification is sorted by rank even when source response is not');

 assert.match(src,/min-height:152px/,'podium winner has raised step');
 assert.match(c.root.innerHTML,/Snabbaste racevarv/,'explicit fastest race lap displayed');
 const lapGrid=c.root.innerHTML.match(/<div class="mgp-season-detail-grid mgp-race-lap-grid" data-class="MotoGP">([\s\S]*?)<h3>Raceresultat/);
 assert.ok(lapGrid,'MotoGP has a shared lap comparison grid');
 assert.ok(c.root.innerHTML.indexOf('mgp-season-podium')<c.root.innerHTML.indexOf('mgp-race-lap-grid'),'lap grid follows podium');
 assert.match(lapGrid[1],/data-mgp-lap-session="race"[\s\S]*data-mgp-lap-session="q2"[\s\S]*data-mgp-lap-session="sprint"/,'race, qualifying and sprint share one grid in order');
 assert.match(c.root.innerHTML,/Poäng/,'race classification shows point column');
 assert.match(c.root.innerHTML,/Sprint Ace/,'sprint fastest rider is rendered');
 assert.match(c.root.innerHTML,/1:31.123/,'sprint fastest time is rendered');
 assert.match(c.root.innerHTML,/data-mgp-lap-session="q2"/,'Q2 has expandable theoretical summary');
 assert.match(c.root.innerHTML,/data-mgp-lap-session="sprint"/,'Sprint has expandable theoretical summary');
 assert.match(c.root.innerHTML,/data-mgp-lap-session="race"/,'Race has expandable theoretical summary');
 assert.match(c.root.innerHTML,/1:28.400/,'verified theoretical total shown beside actual race lap');
 assert.match(c.root.innerHTML,/Rider A · varv 3/,'expanded sector details include rider identity and lap number');
 assert.match(c.root.innerHTML,/Rider D · varv 4/,'all four sector providers appear');
 assert.match(c.root.innerHTML,/−1.711 s mot faktiskt varv/,'theoretical gain appears only for source-provided data');
 assert.match(c.root.innerHTML,/Sektordata saknas/,'no fabricated theoretical values when source is absent');
 assert.match(c.root.innerHTML,/Ej tillgänglig/,'missing Q2 and Sprint theoretical times explicitly unavailable');
 assert.match(c.root.innerHTML,/Ingen verifierad sektoranalys/,'empty expander tells user why data is missing');
 assert.match(c.root.innerHTML,/<span>Sprint<b>Sprinter<\/b>/,'sprint winner selected by official rank P1');
 assert.ok(c.root.innerHTML.includes('Officiell sprintanalys (PDF)'),'verified official Analysis PDF source link is offered');
 assert.match(c.root.innerHTML,/data-status="verified" aria-label="Verifierat kval"/,'official Q2 pole gets green status');
 c._click({target:clickTarget('data-mgp-season-category','Moto2')});
 assert.match(c.root.innerHTML,/Inget verifierat raceresultat/,'missing category never borrows MotoGP');
 assert.doesNotMatch(c.root.innerHTML,/<span>Sprint<b>/,'Moto2 does not show sprint tile');
 c._click({target:clickTarget('data-mgp-season-category','Moto3')});
 assert.doesNotMatch(c.root.innerHTML,/<span>Sprint<b>/,'Moto3 does not show sprint tile');
 assert.match(c.root.innerHTML,/mgp-race-lap-grid" data-class="Moto3"/,'Moto3 uses the two-column lap grid');
 assert.doesNotMatch(c.root.innerHTML,/data-mgp-lap-session="sprint"/,'Moto3 has no sprint comparison');
 assert.match(c.root.innerHTML,/Moto3 Pole/,'Moto3 has its own qualifying rider');
 assert.match(c.root.innerHTML,/1:47.210/,'Moto3 has its own qualifying time');
 assert.match(c.root.innerHTML,/Moto3 Winner/,'Moto3 race result from Moto3 source');
 assert.match(c.root.innerHTML,/Moto3 Fastest/,'Moto3 fastest race lap rider displayed independently');
 assert.match(c.root.innerHTML,/1:48.012/,'Moto3 fastest race lap time displayed independently');
 assert.doesNotMatch(c.root.innerHTML,/Sprint Ace/,'no MotoGP sprint fastest lap leakage into Moto3');
 c._click({target:clickTarget('data-mgp-season-close','')});
 c._click({target:clickTarget('data-mgp-season-event','second-id')});
 assert.equal(calls,1,'future GP does not fetch results');
 assert.match(c.root.innerHTML,/Inga framtida värden uppskattas/);
 c._click({target:clickTarget('data-mgp-season-close','')});
 c._click({target:clickTarget('data-mgp-season-year','2027')});
 assert.match(c.root.innerHTML,/Tävlingskalender 2027/,'2027 is selectable');
 assert.match(c.root.innerHTML,/22 GP/,'FIM has 22 official 2027 rounds');
 assert.match(c.root.innerHTML,/Försäsongstester 2027 \(7\)/,'Valencia and six 2027 test dates are shown separately');
 assert.match(c.root.innerHTML,/Valencia Test/,'2026 Valencia test belongs to 2027 preseason');
 assert.match(c.root.innerHTML,/Jerez Private Test/,'Moto2 private test is differentiated');
 assert.match(c.root.innerHTML,/data-mgp-season-event="published-test-2027-01"/,'test has display-only ID');
 assert.match(c.root.innerHTML,/Moto3 · Officiellt test/,'test class is visible');
 assert.doesNotMatch(c.root.innerHTML,/mgp-season-next-layout/,
   'future season has no next-GP hero card');
 assert.match(c.root.innerHTML,/data-mgp-season-event="published-2027-01"/,
   'Thailand R1 is an ordinary clickable upcoming race');
 assert.equal((c.root.innerHTML.match(/data-mgp-season-event="published-2027-[0-9]{2}"/g)||[]).length,22,
   'all 22 upcoming 2027 GP rounds are visible independently of tests');
 assert.equal((c.root.innerHTML.match(/data-mgp-season-event="published-test-2027-[0-9]{2}"/g)||[]).length,7,
   'all seven published preseason tests are visible independently of GP rounds');

 assert.match(c.root.innerHTML,/Buenos Aires/,'Argentina 2027 location shown');
 assert.match(c.root.innerHTML,/Adelaide Street Circuit/,'Australia 2027 venue shown');
 c._click({target:clickTarget('data-mgp-season-event','published-test-2027-01')});
 assert.match(c.root.innerHTML,/Testsessioner ger inga VM-poäng/,'test details never show GP pole/race results');
 assert.equal(calls,1,'test display IDs never reach results websocket');
 c._click({target:clickTarget('data-mgp-season-close','')});
 c._click({target:clickTarget('data-mgp-season-event','published-2027-21')});
 assert.match(c.root.innerHTML,/Houseofsloth/,'Adelaide artwork credited');
 assert.match(c.root.innerHTML,/CC BY 4\.0/,'Adelaide license linked');
 assert.match(c.root.innerHTML,/Adelaide_MotoGP_Proposal\.svg/,'proposal preview separate from verified shape');
 c._click({target:clickTarget('data-mgp-season-close','')});
 c._click({target:clickTarget('data-mgp-season-event','published-2027-04')});
 assert.match(c.root.innerHTML,/Gustavo Girardelli/,'Buenos Aires artwork credited');
 assert.match(c.root.innerHTML,/CC BY-SA 4\.0/,'Buenos Aires license linked');
 assert.match(c.root.innerHTML,/OpenStreetMap-data/,'OSM provenance visible');
 c._click({target:clickTarget('data-mgp-season-close','')});

 assert.match(c.root.innerHTML,/Preliminär FIM-kalender 2027/,'provisional calendar is labeled');
 c._click({target:clickTarget('data-mgp-season-event','published-2027-04')});
 assert.match(c.root.innerHTML,/mgp-season-dialog/,'provisional race has clickable circuit detail');
 assert.equal(calls,1,'provisional IDs never sent to result API');
 c._click({target:clickTarget('data-mgp-season-close','')});
 c._click({target:clickTarget('data-mgp-season-year','2026')});
 assert.match(c.root.innerHTML,/Tävlingskalender 2026/,'switching back restores 2026');
 // In January 2027 the winter home remains the completed 2026 calendar;
 // switching to 2027 becomes the default in February.
 today=Date.parse('2027-01-02T12:00:00+01:00');
 c._mgpCalendarYear=null;
 c._hass.states['sensor.motogp_current_season'].state='2027';
 c._render();
 assert.match(c.root.innerHTML,/Tävlingskalender 2026/,'January still defaults to completed 2026 season');
 assert.match(c.root.innerHTML,/Försäsongstester 2027 \(7\)/,
   'preseason tests stay available in the winter view');
 c._mgpCalendarYear=2027;
 c._render();
 assert.match(c.root.innerHTML,/Tävlingskalender 2027/,'2027 can be selected before automatic switchover');
 assert.match(c.root.innerHTML,/22 GP/,'2027 published fallback remains visible after backend switches season');
 assert.match(c.root.innerHTML,/Preliminär FIM-kalender 2027/,'source is explicitly provisional when backend calendar has no entries');
 assert.match(c.root.innerHTML,/data-mgp-season-event="published-2027-01"/,'published event IDs remain local display-only even when backend says 2027');
 assert.match(c.root.innerHTML,/data-mgp-season-year="2026"/,'2026 remains selectable');
 c._click({target:clickTarget('data-mgp-season-year','2026')});
 assert.match(c.root.innerHTML,/Valencia GP/,
   'date-verified 2026 GP events remain visible even if season sensor advances early');
 assert.doesNotMatch(c.root.innerHTML,/Historisk kalender för 2026 är inte tillgänglig/,
   'do not discard real 2026 history solely because backend year advanced');
 c._click({target:clickTarget('data-mgp-season-year','2027')});
 today=Date.parse('2027-02-01T12:00:00+01:00');
 c._mgpCalendarYear=null;
 c._render();
 assert.match(c.root.innerHTML,/Tävlingskalender 2027/,
   'February defaults to the upcoming 2027 championship');
 today=Date.parse('2028-01-02T12:00:00+01:00');
 c._mgpCalendarYear=null;
 c._hass.states['sensor.motogp_current_season'].state='2028';
 c._render();
 assert.match(c.root.innerHTML,/data-mgp-season-year="2028"/,
   'future season selector expands rather than freezing at 2027');
 today=Date.parse('2026-11-08T12:00:00+01:00');
 c._hass.states['sensor.motogp_current_season'].state='2026';
 c._mgpCalendarYear=2026;
 c._render();

 
 assert.doesNotMatch(c.root.innerHTML,/LIVE OVERVIEW/);
 assert.ok(c.root.innerHTML.indexOf('Valencia GP')<c.root.innerHTML.indexOf('Second race'));
 c._hass.states['binary_sensor.motogp_race_weekend_active'].state='on';c._render();
 assert.match(c.root.innerHTML,/LIVE OVERVIEW/,'race weekend shows normal UI');
 c._hass.states['binary_sensor.motogp_race_weekend_active'].state='off';
 c._hass.states['sensor.motogp_next_race'].attributes.season_calendar=[];c._render();
 assert.match(c.root.innerHTML,/LIVE OVERVIEW/,'no calendar data retains ordinary overview');
 c._hass.states['sensor.motogp_next_race'].attributes.season_calendar=[
  {short_name:'<script>bad</script>',date_start:'2026-11-13',date_end:'2026-11-15',country:'Spain'}];
 c._render();assert.doesNotMatch(c.root.innerHTML,/<script>bad<\/script>/,'escape untrusted API names');
 c._hass.language='fr-FR';c._render();assert.match(c.root.innerHTML,/Calendrier de la saison/);
 c._hass.language='de-DE';c._render();assert.match(c.root.innerHTML,/Season calendar/,'English fallback');
 c._hass.states['binary_sensor.motogp_race_weekend_active'].state='unknown';today=Date.parse('2026-11-14T12:00:00+01:00');
 c._render();assert.match(c.root.innerHTML,/LIVE OVERVIEW/,'race dates protect layout without active sensor');

 // Exercise the new off-week hero using explicit season and class identities.
 const h=new Overview(),hs=h._hass.states;
 hs['sensor.motogp_current_season']={state:'2026',attributes:{season_id:'season-26',year:2026}};
 hs['sensor.motogp_next_race'].attributes.season_calendar=Array.from({length:12},(_,i)=>({
   id:'race-'+i,short_name:'Round '+i,date_start:'2026-10-'+String(i+1).padStart(2,'0'),date_end:'2026-10-'+String(i+1).padStart(2,'0')
 }));
 hs['sensor.motogp_rider_standings']={attributes:{standings_season_id:'season-26',standings_by_category:{MotoGP:[
   {position:3,rider:'Third Hero',nation:'ITA',points:100},
   {position:1,rider:'Champion Hero',nation:'ESP',points:200},
   {position:2,rider:'Second Hero',nation:'FRA',points:150}
 ]}}};
 today=Date.parse('2026-12-05T12:00:00+01:00');
 h._render();
 let hero=()=>h.root.innerHTML.match(/<section class="mgp-off-hero"[\s\S]*?<\/section>/)?.[0]||'';
 assert.match(hero(),/data-mgp-mode="championship"/);
 assert.match(hero(),/Second Hero[\s\S]*Champion Hero[\s\S]*Third Hero/);
 assert.match(hero(),/aria-label="Nation: ESP">🇪🇸<\/span>Champion Hero/);
 assert.match(hero(),/200 p/);
 hs['sensor.motogp_rider_standings'].attributes.standings_season_id='wrong-season';
 h._render();assert.doesNotMatch(hero(),/Champion Hero/,'no cross-season podium');
 hs['sensor.motogp_rider_standings'].attributes.standings_season_id='season-26';
 today=Date.parse('2026-12-01T12:00:00+01:00');
 h._render();assert.match(hero(),/data-mgp-mode="testweek"/);
 assert.match(hero(),/inga VM-poäng/);assert.doesNotMatch(hero(),/Champion Hero/);
 today=Date.parse('2026-12-05T12:00:00+01:00');
 h._spoiler=()=>true;h._render();
 assert.match(hero(),/data-mgp-mode="offweek"/);
 assert.doesNotMatch(h.root.innerHTML,/Champion Hero|Second Hero|Third Hero/);
 assert.doesNotMatch(hero(),/data-mgp-off-nav="standings"/);
 console.log('PASS: Championship Edition, season isolation, Testweek and hero spoiler protection');
 console.log('PASS: off-weekend calendar, next event, countdown, locales, safe content and race-week guard');
})().catch(e=>{console.error(e);process.exitCode=1});
