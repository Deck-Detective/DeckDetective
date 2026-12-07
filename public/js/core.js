/* Deck Detective shared core, loaded by index.html (the game) and profile.html.
   Holds what both pages need: saved progress, dates, the list of game modes, achievements,
   and the optional account sign-in and sync. It is a plain script (no modules), so its
   top-level names (S, save, today, MODES, ...) are shared with each page's own script. */

const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- Saved progress ----------
   Kept in localStorage under KEY, with a smaller copy in a cookie as a backup.
   S.day / S.inf: classic stats { played, won, streak, best, lastWin, dist[0..5 clues, 6 = lost] }
   S.surv: Survival { runs, best, last, solved, run }
   S.d: today's daily in progress; S.arch: other daily cases by day number
   S.cnt: lifetime counters for achievements; S.ach: achievement tiers earned (day earned, per tier) */
const KEY="deck-detective-v2",LEGACY="deck-detective-stats";
const blank=()=>({played:0,won:0,streak:0,best:0,lastWin:-99,dist:[0,0,0,0,0,0,0]});
const num=v=>{v=Math.floor(Number(v));return Number.isFinite(v)?v:0};
const cleanSt=o=>{const r=blank();for(const k of ["played","won","streak","best"])r[k]=Math.max(0,num(o&&o[k]));if(o&&o.lastWin!=null)r.lastWin=num(o.lastWin);
  if(o&&Array.isArray(o.dist))r.dist=r.dist.map((_,i)=>Math.max(0,num(o.dist[i])));return r};
const cleanBonus=o=>{const r={};if(o&&typeof o==="object")for(const k of ["pop","price","rar"])if(o[k]&&typeof o[k]==="object")r[k]={pick:Math.max(0,Math.min(3,num(o[k].pick))),ok:!!o[k].ok,ans:Math.max(0,Math.min(3,num(o[k].ans))),...(num(o[k].v)===2?{v:2}:{})};return r};
const cleanD=o=>o&&typeof o==="object"?{day:num(o.day),stage:Math.min(6,Math.max(0,num(o.stage))),log:Array.isArray(o.log)?o.log.slice(0,6).map(x=>x==null?null:String(x).slice(0,80)):[],guessed:Array.isArray(o.guessed)?o.guessed.slice(0,6).map(String):[],done:!!o.done,win:!!o.win,bonus:cleanBonus(o.bonus),onDay:!!o.onDay}:null;
const readCookie=k=>{try{const m=document.cookie.split("; ").find(c=>c.startsWith(k+"="));return m?JSON.parse(decodeURIComponent(m.slice(k.length+1))):null}catch(e){return null}};
const readLocal=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}};
const cleanA=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o).slice(-500)){const d=num(k);if(d<0||String(d)!==k)continue;const v=cleanD(Object.assign({},o[k],{day:d}));if(v){delete v.day;r[d]=v}}return r};
const normCF=x=>{x=String(x||"").toUpperCase();if(x==="C")return "C";return "WUBRG".split("").filter(c=>x.includes(c)).join("")};
const newPid=()=>{try{return [...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("")}catch(e){return ""}};
const cleanBadges=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o))if(/^[a-z0-9_]{1,24}$/.test(k))r[k]=num(o[k]);return r};
const blankSurv=()=>({runs:0,best:0,last:0,solved:0,run:0});
const cleanSurv=o=>{const r=blankSurv();for(const k in r)r[k]=Math.max(0,num(o&&o[k]));return r};
/* Suspect Lineup: S.lnd (daily) and S.lne (endless) are "score" records: rounds played, suspects found out of the total,
   perfect rounds, streak of rounds with at least one find, and dist = rounds by share found [0%, <25%, <50%, <75%, <100%, 100%].
   S.lc holds daily lineups by day: { f: suspects found, m: wrong names, done, onDay } */
const blankScore=()=>({played:0,found:0,total:0,perfect:0,streak:0,best:0,lastDay:-99,dist:[0,0,0,0,0,0]});
const cleanScore=o=>{const r=blankScore();for(const k of ["played","found","total","perfect","streak","best"])r[k]=Math.max(0,num(o&&o[k]));if(o&&o.lastDay!=null)r.lastDay=num(o.lastDay);
  if(o&&Array.isArray(o.dist))r.dist=r.dist.map((_,i)=>Math.max(0,num(o.dist[i])));return r};
const cleanLCase=o=>o&&typeof o==="object"?{f:Array.isArray(o.f)?o.f.slice(0,20).map(x=>String(x).slice(0,120)):[],m:Array.isArray(o.m)?o.m.slice(0,3).map(x=>String(x).slice(0,120)):[],done:!!o.done,onDay:!!o.onDay,q:typeof o.q==="string"?o.q.replace(/[^hm]/g,"").slice(0,20):""}:null;
const cleanLC=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o).slice(-400)){const d=num(k);if(d<0||String(d)!==k)continue;const v=cleanLCase(o[k]);if(v)r[d]=v}return r};
const CNT_KEYS=["v","solved","noClue","quick","clutch","deep","hard","lbest","lbig","lprime","lbottom","cdlone","cdfinal","v2","infPlayed","infWon","survRun","survBest","survSolved","survRuns"]; /* inf…/surv…: Infinite and Survival progress for achievements, which leave out color-filtered rounds */ /* lbottom: found the last-ranked suspect; cdlone: daily picks that under 25% of players made; cdfinal: Free play finals decided */ /* l…: Suspect Lineup (most found in one lineup, largest perfect lineup, first find was the top suspect) */
const cleanCnt=o=>{const r={ids:[]};for(const k of CNT_KEYS)r[k]=Math.max(0,num(o&&o[k]));
  if(o&&Array.isArray(o.ids))r.ids=[...new Set(o.ids.map(x=>x==="C"?"C":normCF(x)||"C"))].slice(0,32);
  for(const k of SECRET_KEYS)if(o&&o[k])r[k]=num(o[k]);return r};
const cleanAch=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o))if(/^[a-z0-9_]{1,24}$/.test(k)&&Array.isArray(o[k]))r[k]=o[k].slice(0,4).map(x=>x==null?null:num(x));return r};
const cleanSave=b=>({inf:cleanSt(b.inf),day:cleanSt(b.day),d:cleanD(b.d),arch:cleanA(b.arch),seen:!!b.seen,diff:["easy","normal","hard"].includes(b.diff)?b.diff:"normal",cf:normCF(b.cf),
    pid:typeof b.pid==="string"&&/^[0-9a-f]{32}$/.test(b.pid)?b.pid:"",sent:Array.isArray(b.sent)?b.sent.map(num).filter(x=>x>=0).slice(-14):[],surv:cleanSurv(b.surv),badges:cleanBadges(b.badges),cols:normCF(b.cols).replace("C",""),
    cnt:cleanCnt(b.cnt),ach:cleanAch(b.ach),lseen:!!b.lseen,
    /* Suspect Lineup was rebuilt in v2 (commanders that play the card most, not High Lift): older lineup progress is dropped */
    lv:LINEUP_V,lnd:num(b.lv)===LINEUP_V?cleanScore(b.lnd):blankScore(),lne:num(b.lv)===LINEUP_V?cleanScore(b.lne):blankScore(),lc:num(b.lv)===LINEUP_V?cleanLC(b.lc):{},cd:cleanCD(b.cd),cdseen:!!b.cdseen});
const LINEUP_V=2;
/* Command Decision: the taste profile and daily picks. See the Command Decision section below. */
const blankCD=()=>({f:{},at:0,n:0,sk:0,pi:[],r:{},recent:[],dd:{},ds:{played:0,streak:0,best:0,last:-9,crowd:0,against:0,judged:[]},recs:[]});
const cleanCD=o=>{const r=blankCD();if(!o||typeof o!=="object")return r;
  if(o.f&&typeof o.f==="object")for(const [k,v] of Object.entries(o.f).slice(0,600))if(/^[cit]:.{1,40}$/.test(k)&&Number.isFinite(+v))r.f[k]=Math.max(-1e4,Math.min(1e4,+v));
  r.at=num(o.at);r.n=num(o.n);r.sk=num(o.sk);if(Array.isArray(o.pi))r.pi=[...new Set(o.pi.map(x=>normCF(String(x))||"C"))].slice(0,32);
  if(o.r&&typeof o.r==="object")r.r=Object.fromEntries(Object.entries(o.r).filter(([k,v])=>/^[a-z0-9-]{1,120}$/.test(k)&&Array.isArray(v)).sort((a,b)=>num(b[1][2])-num(a[1][2])).slice(0,400)
    .map(([k,v])=>[k,[num(v[0]),num(v[1]),num(v[2]),String(v[3]||"").slice(0,120)]]));
  if(Array.isArray(o.recent))r.recent=o.recent.filter(x=>typeof x==="string").slice(0,40);
  if(o.dd&&typeof o.dd==="object")for(const k of Object.keys(o.dd).slice(-60)){const d=num(k),v=o.dd[k];if(String(d)!==k||!v||!Array.isArray(v.p))continue;
    r.dd[d]={p:v.p.slice(0,10).map(x=>x===0||x===1||x===-1?x:null),on:!!v.on,done:!!v.done}}
  const ds=o.ds||{};r.ds={played:num(ds.played),streak:num(ds.streak),best:num(ds.best),last:Number.isFinite(+ds.last)?+ds.last:-9,crowd:num(ds.crowd),against:num(ds.against),judged:Array.isArray(ds.judged)?ds.judged.map(num).slice(-60):[]};
  if(Array.isArray(o.recs))r.recs=o.recs.filter(x=>Array.isArray(x)).slice(0,5).map(x=>[String(x[0]).slice(0,120),String(x[1]).slice(0,120),String(x[2]||"").slice(0,80)]);
  return r};
const SECRET_KEYS=["owl","photo","prism","blank","stubborn","sweep","lucky","undecided","agree","grain","loyal"];

let S=cleanSave({});
{
  const c=[readLocal(KEY),readCookie(KEY)].filter(x=>x&&typeof x==="object"&&x.inf);
  const tot=x=>num(x.inf&&x.inf.played)+num(x.day&&x.day.played)+(x.d?num(x.d.stage)+1:0);
  if(c.length){S=cleanSave(c.sort((a,b)=>tot(b)-tot(a))[0])}
  else{const l=readLocal(LEGACY)||readCookie(LEGACY);if(l)S.inf=cleanSt(l)}
}
const save=()=>{const v=JSON.stringify(S);
  try{localStorage.setItem(KEY,v)}catch(e){}
  /* the cookie backup keeps only past-case results (no guess lists), to stay under the browser's cookie size limit */
  const ca={};for(const [d,a] of Object.entries(S.arch))ca[d]={stage:a.stage,done:a.done,win:a.win,onDay:a.onDay};
  const lc={};for(const [d,a] of Object.entries(S.lc))lc[d]={f:[],m:[],done:a.done,onDay:a.onDay,n:a.f.length};
  /* and only the core of the Command Decision profile: the 60 strongest scores and the last week of dailies */
  const cf=Object.fromEntries(Object.entries(S.cd.f).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1])).slice(0,60).map(([k,v])=>[k,Math.round(v*100)/100]));
  const cdd=Object.fromEntries(Object.entries(S.cd.dd).filter(([d])=>+d>=today-7));
  const cv=JSON.stringify(Object.assign({},S,{arch:ca,lc,cd:Object.assign({},S.cd,{f:cf,dd:cdd,r:{},recent:[],recs:[]})}));
  try{document.cookie=`${KEY}=${encodeURIComponent(cv)}; max-age=${60*60*24*400}; path=/; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`}catch(e){}
  syncSoon()};

/* ---------- Dates: daily cases follow the calendar in America/New_York ---------- */
const etParts=()=>{const p={};new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).forEach(x=>p[x.type]=x.value);return p};
const EPOCH=Date.UTC(2026,11,1); /* case #1 = day 0 = 1 December 2026 */
const dayNum=()=>{const p=etParts();return Math.round((Date.UTC(+p.year,+p.month-1,+p.day)-EPOCH)/864e5)};
const untilMidnight=()=>{const p=etParts();return Math.max(0,86400-((+p.hour%24)*3600+(+p.minute)*60+(+p.second)))};
const dateLabel=d=>new Date(EPOCH+d*864e5).toLocaleDateString("en-US",{timeZone:"UTC",month:"long",day:"numeric",year:"numeric"});
const shortDate=d=>new Date(EPOCH+d*864e5).toLocaleDateString("en-US",{timeZone:"UTC",month:"short",day:"numeric"});
let today=dayNum();
if(S.day.lastWin<today-1&&S.day.streak){S.day.streak=0}
function rollDaily(){if(S.d&&S.d.day!==today){S.arch[S.d.day]=Object.assign({},S.d);delete S.arch[S.d.day].day;S.d=null}}
const caseRec=d=>d===today?(S.d&&S.d.day===today?S.d:null):S.arch[d];
const gold=(d,a)=>!!(a&&a.done&&a.win&&(a.onDay||S.sent.includes(d))); /* solved on the case's own day */
const caseState=d=>{const a=caseRec(d);return !a?"":a.done?(a.win?(gold(d,a)?" ★":" ✓"):" ✗"):a.stage?" …":""};
const allCases=()=>{const r=Object.entries(S.arch).map(([d,a])=>[+d,a]);if(S.d)r.push([S.d.day,S.d]);return r};

/* ---------- Games and modes ----------
   GAMES: each game has its own page and its own tabs (its modes). The left-hand menu lists GAMES.
   MODES: every mode of every game. The profile page builds a stats section for each entry, by its kind:
   "classic" = solve or lose each case (played, win rate, streak, clues-used chart), stored as a blank() record;
   "run"     = keep going until you lose one (Survival), stored as a blankSurv() record;
   "score"   = find as many answers as you can (Suspect Lineup), stored as a blankScore() record;
   "pick"    = Command Decision: picks feed the taste profile in S.cd.
   To add a mode: add its save record to cleanSave/S (and mergeSaves), an entry here, and its game logic on its page.
   daily: the game's once-a-day mode, used by the menu and the "Up next" suggestions. */
const GAMES=[
  {id:"detective",name:"Deck Detective",href:"./",blurb:"Ten cards. Name the commander.",daily:"daily"},
  {id:"lineup",name:"Suspect Lineup",href:"lineup.html",blurb:"One card. Name its suspects.",daily:"lineup"},
  {id:"decision",name:"Command Decision",href:"decision.html",blurb:"Two commanders. Pick the one you'd build.",daily:"decide"}
];
const MODES=[
  {id:"daily",game:"detective",name:"Daily",kind:"classic",href:"./",blurb:"One commander for everyone, every day.",stats:()=>S.day,cases:true},
  {id:"infinite",game:"detective",name:"Infinite",kind:"classic",href:"./#infinite",blurb:"Random commanders, as many as you like.",stats:()=>S.inf},
  {id:"survival",game:"detective",name:"Survival",kind:"run",href:"./#survival",blurb:"Solve as many as you can in a row.",stats:()=>S.surv},
  {id:"lineup",game:"lineup",name:"Daily",kind:"score",href:"lineup.html",blurb:"One card for everyone, every day. Name the commanders that play it most.",stats:()=>S.lnd,lineupCases:true},
  {id:"endless",game:"lineup",name:"Endless",kind:"score",href:"lineup.html#endless",blurb:"Random cards, as many as you like.",stats:()=>S.lne},
  {id:"decide",game:"decision",name:"Daily",kind:"pick",href:"decision.html",blurb:"Ten matchups for everyone, every day. See how everyone voted.",stats:()=>S.cd.ds},
  {id:"free",game:"decision",name:"Free play",kind:"pick",href:"decision.html#free",blurb:"Endless matchups that learn your taste and recommend commanders.",stats:()=>({played:S.cd.n})}
];
const modeById=id=>MODES.find(m=>m.id===id);
const gameById=id=>GAMES.find(g=>g.id===id);
/* Has this game's daily been finished today? */
const dailyDone=gid=>gid==="detective"?!!(S.d&&S.d.day===today&&S.d.done):gid==="lineup"?!!(S.lc[today]&&S.lc[today].done):gid==="decision"?!!(S.cd.dd[today]&&S.cd.dd[today].done):false;
const modePlayed=m=>{const s=m.stats();return (m.kind==="run"?s.runs+s.run:s.played)>0};

/* ---------- Color identities ----------
   All 32, keyed the way normCF() writes them (letters in WUBRG order, "C" for colorless), grouped by number of colors. */
const CI_GROUPS=[
  {name:"Mono-colored and colorless",ids:[["W","White"],["U","Blue"],["B","Black"],["R","Red"],["G","Green"],["C","Colorless"]]},
  {name:"Two colors",ids:[["WU","Azorius"],["UB","Dimir"],["BR","Rakdos"],["RG","Gruul"],["WG","Selesnya"],["WB","Orzhov"],["UR","Izzet"],["BG","Golgari"],["WR","Boros"],["UG","Simic"]]},
  {name:"Three colors",ids:[["WUB","Esper"],["UBR","Grixis"],["BRG","Jund"],["WRG","Naya"],["WUG","Bant"],["WBG","Abzan"],["WUR","Jeskai"],["UBG","Sultai"],["WBR","Mardu"],["URG","Temur"]]},
  {name:"Four colors",ids:[["WUBR","Yore-Tiller"],["UBRG","Glint-Eye"],["WBRG","Dune-Brood"],["WURG","Ink-Treader"],["WUBG","Witch-Maw"]]},
  {name:"Five colors",ids:[["WUBRG","Five-color"]]}
];
const COLORNAMES=Object.fromEntries(CI_GROUPS.flatMap(g=>g.ids));
const CI_ALL=CI_GROUPS.flatMap(g=>g.ids.map(x=>x[0]));
const ciKey=k=>"ci_"+k.toLowerCase(); /* where a color identity achievement is stored in S.ach */
const ciPips=k=>k.split("").map(c=>`<img class="ms" src="${symUrl(c)}" alt="{${c}}">`).join("");

/* ---------- Achievements ----------
   Tiered sets: each has a number that only goes up (metric) and four targets (Bronze, Silver, Gold, Platinum).
   Secrets are one-off and hidden until earned. Earned tiers are kept in S.ach[id] = [day earned per tier].
   Counters in S.cnt are recorded by noteResult() after every finished case. */
const TIERS=["Bronze","Silver","Gold","Platinum"];
const plural=(n,w,ws)=>`${n.toLocaleString("en-US")} ${n===1?w:(ws||w+"s")}`;
const coldSolves=()=>Object.entries(S.arch).filter(([d,a])=>a.done&&a.win&&!gold(+d,a)).length;
const perfectBonus=()=>allCases().filter(([,a])=>{const v=Object.values(a.bonus||{});return v.length===3&&v.every(x=>x.ok)}).length;
const ACH=[
  {id:"daily",d:1,name:"Detective",group:"Deck Detective: Daily",tiers:[1,10,50,200],metric:()=>S.day.won,goal:n=>`Solve ${plural(n,"daily case")} on the day.`},
  {id:"streak",d:2,name:"On the case",group:"Deck Detective: Daily",tiers:[3,7,30,100],metric:()=>S.day.best,goal:n=>`Reach a daily streak of ${n}.`},
  {id:"cold",d:1,name:"Reopened cases",group:"Deck Detective: Daily",tiers:[5,25,100,250],metric:coldSolves,goal:n=>`Solve ${plural(n,"past daily case")}.`},
  {id:"bonus",d:2,name:"Extra credit",group:"Deck Detective: Daily",tiers:[1,10,50,150],metric:perfectBonus,goal:n=>`Get a perfect bonus round ${n===1?"once":plural(n,"time")}.`},
  {id:"infinite",d:1,name:"Regular",group:"Deck Detective: Infinite",tiers:[10,50,250,1000],metric:()=>S.cnt.infWon,goal:n=>`Solve ${plural(n,"Infinite case")}.`},
  {id:"hard",d:2,name:"Hard-boiled",group:"Deck Detective: Infinite",tiers:[5,25,100,500],metric:()=>S.cnt.hard,goal:n=>`Solve ${plural(n,"case")} on Hard.`},
  {id:"marathon",d:1,name:"Marathon",group:"Deck Detective: Infinite",tiers:[25,100,500,2000],metric:()=>S.cnt.infPlayed,goal:n=>`Play ${plural(n,"Infinite case")}.`},
  {id:"survival",d:3,name:"Survivor",group:"Deck Detective: Survival",tiers:[5,15,30,50],metric:()=>S.cnt.survBest,goal:n=>`Solve ${n} in a row in one Survival run.`},
  {id:"endure",d:2,name:"Endurance",group:"Deck Detective: Survival",tiers:[25,100,500,1000],metric:()=>S.cnt.survSolved,goal:n=>`Solve ${plural(n,"case")} in Survival.`},
  {id:"seasoned",d:1,name:"Seasoned",group:"Deck Detective: Survival",tiers:[5,25,100,250],metric:()=>S.cnt.survRuns,goal:n=>`Finish ${plural(n,"Survival run")}.`},
  {id:"solved",d:1,name:"Case closed",group:"Deck Detective: any mode",tiers:[25,100,500,1000],metric:()=>S.cnt.solved,goal:n=>`Solve ${plural(n,"case")} in any mode.`},
  {id:"sharp",d:3,name:"Sharp eye",group:"Deck Detective: any mode",tiers:[1,10,50,200],metric:()=>S.cnt.noClue,goal:n=>`Solve ${plural(n,"case")} with no clues open.`},
  {id:"quick",d:2,name:"Quick study",group:"Deck Detective: any mode",tiers:[10,50,200,500],metric:()=>S.cnt.quick,goal:n=>`Solve ${plural(n,"case")} with one clue or fewer.`},
  {id:"clutch",d:1,name:"Down to the wire",group:"Deck Detective: any mode",tiers:[1,10,25,100],metric:()=>S.cnt.clutch,goal:n=>`Solve ${plural(n,"case")} on the last clue.`},
  {id:"deep",d:2,name:"Deep cuts",group:"Deck Detective: any mode",tiers:[1,10,50,200],metric:()=>S.cnt.deep,goal:n=>`Solve ${plural(n,"commander")} ranked below #1,000.`},
  {id:"colors",d:2,name:"Color wheel",group:"Deck Detective: any mode",tiers:[5,10,20,32],metric:()=>S.cnt.ids.length,goal:n=>n>=32?"Solve a commander of every color identity (all 32).":`Solve commanders of ${n} different color identities in Deck Detective.`},
  {id:"eyewitness",d:1,name:"Eyewitness",group:"Suspect Lineup",tiers:[10,50,250,1000],metric:()=>S.lnd.found+S.lne.found,goal:n=>`Find ${plural(n,"suspect")} in Suspect Lineup.`},
  {id:"fullhouse",d:3,name:"Full house",group:"Suspect Lineup",tiers:[1,5,25,100],metric:()=>S.lnd.perfect+S.lne.perfect,goal:n=>`Find every suspect in ${n===1?"a lineup":plural(n,"lineup")}.`},
  {id:"lineupdaily",d:1,name:"Usual suspects",group:"Suspect Lineup",tiers:[7,30,100,365],metric:()=>S.lnd.played,goal:n=>`Play ${plural(n,"daily lineup")}.`},
  {id:"stakeout",d:2,name:"Stakeout",group:"Suspect Lineup",tiers:[3,7,30,100],metric:()=>S.lnd.best,goal:n=>`Find at least one suspect in ${n} daily lineups in a row.`},
  {id:"memory",d:2,name:"Photographic memory",group:"Suspect Lineup",tiers:[3,5,8,12],metric:()=>S.cnt.lbest,goal:n=>`Find ${n} suspects in a single lineup.`},
  {id:"airtight",d:3,name:"Airtight case",group:"Suspect Lineup",tiers:[4,6,8,10],metric:()=>S.cnt.lbig,goal:n=>`Find every suspect in a lineup of ${n} or more.`},
  {id:"prime",d:2,name:"Prime suspect",group:"Suspect Lineup",tiers:[1,10,50,150],metric:()=>S.cnt.lprime,goal:n=>`Make the top suspect your first find ${n===1?"once":plural(n,"time")}.`},
  {id:"bench",d:2,name:"Deep bench",group:"Suspect Lineup",tiers:[1,10,50,150],metric:()=>S.cnt.lbottom,goal:n=>`Find the lowest-ranked suspect in ${n===1?"a lineup":plural(n,"lineup")}.`},
  {id:"nightshift",d:1,name:"Night shift",group:"Suspect Lineup",tiers:[10,50,250,1000],metric:()=>S.lne.played,goal:n=>`Play ${plural(n,"Endless lineup")}.`},
  {id:"decisive",d:1,name:"Decisive",group:"Command Decision",tiers:[50,250,1000,5000],metric:()=>S.cd.n,goal:n=>`Make ${plural(n,"pick")} in Command Decision.`},
  {id:"docket",d:1,name:"On the docket",group:"Command Decision",tiers:[1,10,50,150],metric:()=>S.cd.ds.played,goal:n=>`Finish ${plural(n,"daily Command Decision")} on the day.`},
  {id:"crowd",d:1,name:"Voice of the people",group:"Command Decision",tiers:[10,50,200,500],metric:()=>S.cd.ds.crowd,goal:n=>`Side with the majority in ${plural(n,"daily matchup")}.`},
  {id:"contrarian",d:2,name:"Contrarian",group:"Command Decision",tiers:[10,50,200,500],metric:()=>S.cd.ds.against,goal:n=>`Go against the majority in ${plural(n,"daily matchup")}.`},
  {id:"standing",d:2,name:"Standing order",group:"Command Decision",tiers:[3,7,30,100],metric:()=>S.cd.ds.best,goal:n=>`Finish the daily Command Decision ${n} days in a row.`},
  {id:"lonewolf",d:2,name:"Lone wolf",group:"Command Decision",tiers:[1,10,25,100],metric:()=>S.cnt.cdlone,goal:n=>`Pick the commander fewer than 1 in 4 players chose, in ${plural(n,"daily matchup")}.`},
  {id:"finalsay",d:1,name:"Final say",group:"Command Decision",tiers:[1,10,50,150],metric:()=>S.cnt.cdfinal,goal:n=>`Decide ${plural(n,"Free play final")}.`},
  {id:"traveled",d:1,name:"Well traveled",group:"Command Decision",tiers:[25,100,200,400],metric:()=>Object.keys(S.cd.r).length,goal:n=>`See ${plural(n,"different commander")} in Command Decision.`},
  {id:"palette",d:2,name:"Color theory",group:"Command Decision",tiers:[5,10,20,32],metric:()=>S.cd.pi.length,goal:n=>n>=32?"Pick a commander of every color identity (all 32) in Command Decision.":`Pick commanders of ${n} different color identities in Command Decision.`},
];
const SECRETS=[
  {id:"owl",pts:25,name:"Night owl",desc:"Solved the daily within an hour after it changed at midnight."},
  {id:"photo",pts:50,name:"Photo finish",desc:"Solved the daily in the last five minutes before midnight."},
  {id:"prism",pts:25,name:"Prismatic",desc:"Solved a five-color commander."},
  {id:"blank",pts:25,name:"Blank slate",desc:"Solved a colorless commander."},
  {id:"stubborn",pts:25,name:"Stubborn",desc:"Solved a case after four wrong guesses."},
  {id:"sweep",pts:50,name:"Clean sweep",desc:"Found every suspect in a lineup without a single wrong name."},
  {id:"lucky",pts:25,name:"Lucky streak",desc:"Named three suspects in a row, right from the start of a lineup."},
  {id:"undecided",pts:10,name:"Undecided",desc:"Skipped five Command Decision matchups in a row."},
  {id:"agree",pts:50,name:"Hive mind",desc:"Sided with the majority on all ten daily Command Decision matchups."},
  {id:"grain",pts:75,name:"Against the grain",desc:"Went against the majority on all ten daily Command Decision matchups."},
  {id:"loyal",pts:25,name:"Loyalist",desc:"Picked the same commander ten times in Command Decision."}
];
/* ---- Achievement score ----
   Each tier is worth TIER_PTS points (Bronze, Silver, Gold, Platinum), times its set's difficulty d (1 standard,
   2 hard, 3 very hard: DIFF_MULT, so 10 / 25 / 50 / 100 becomes 20 / 50 / 100 / 200 or 30 / 75 / 150 / 300). Secrets carry their own pts. A color identity is worth more the more colors it has. */
const TIER_PTS=[10,25,50,100],DIFF_MULT={1:1,2:2,3:3},DIFF_NAME={1:"Standard",2:"Hard",3:"Very hard"};
const tierPts=(a,k)=>Math.round(TIER_PTS[k]*(DIFF_MULT[a.d]||1));
const ciPts=k=>k==="C"||k.length<=2?10:k.length===3?15:25;
const achMax=()=>ACH.reduce((n,a)=>n+[0,1,2,3].reduce((m,k)=>m+tierPts(a,k),0),0)+SECRETS.reduce((n,x)=>n+x.pts,0)+CI_ALL.reduce((n,k)=>n+ciPts(k),0);
const achScore=()=>ACH.reduce((n,a)=>n+(S.ach[a.id]||[]).reduce((m,x,k)=>m+(x!=null?tierPts(a,k):0),0),0)+SECRETS.reduce((n,x)=>n+(S.cnt[x.id]?x.pts:0),0)+CI_ALL.reduce((n,k)=>n+(S.ach[ciKey(k)]?ciPts(k):0),0);
const achTier=a=>{const v=a.metric();let t=0;while(t<a.tiers.length&&v>=a.tiers[t])t++;return t}; /* tiers reached, 0–4 */
const achTotal=()=>ACH.length*TIERS.length+SECRETS.length+CI_ALL.length;
const ciEarned=()=>CI_ALL.filter(k=>S.ach[ciKey(k)]).length;
const achEarned=()=>ACH.reduce((n,a)=>n+(S.ach[a.id]||[]).filter(x=>x!=null).length,0)+SECRETS.filter(x=>S.cnt[x.id]).length+ciEarned();
/* One-time: build the new counters from the stats saved before achievements existed (December 2026) */
function seedCounters(){
  if(S.cnt.v)return;const c=S.cnt,d=S.day.dist,i=S.inf.dist,b=S.badges||{};
  c.solved=Math.max(c.solved,S.day.won+S.inf.won+S.surv.solved+coldSolves());
  c.noClue=Math.max(c.noClue,d[0]+i[0],b.sharp?1:0);c.quick=Math.max(c.quick,d[0]+d[1]+i[0]+i[1]);c.clutch=Math.max(c.clutch,d[5]+i[5]);
  c.deep=Math.max(c.deep,b.deep?1:0);c.v=1}
/* One-time (December 2026): Infinite and Survival achievements moved to their own counters, which leave out
   color-filtered rounds. Progress made before that carries over from the stats. */
function seedModeCounters(){
  const c=S.cnt;if(c.v2)return;
  c.infPlayed=Math.max(c.infPlayed,S.inf.played);c.infWon=Math.max(c.infWon,S.inf.won);
  c.survRun=Math.max(c.survRun,S.surv.run);c.survBest=Math.max(c.survBest,S.surv.best);c.survSolved=Math.max(c.survSolved,S.surv.solved);c.survRuns=Math.max(c.survRuns,S.surv.runs);c.v2=1}
/* Record a finished case. r: {mode, win, stage (clues open), ci (color identity letters), pos (popularity rank), diff, cf (color filter), daily: solved today's daily}
   Achievement rules for Infinite and Survival: rounds with a color filter are practice and earn nothing (a filtered
   round also ends the Survival run counted for achievements). Easy counts toward the mode's own achievements
   (Infinite, Survival) but not the "any mode" ones, color identities or secrets. The Daily always counts. */
function noteResult(r){
  seedModeCounters();const c=S.cnt,daily=r.mode==="daily";
  if(!daily&&r.cf){if(r.mode==="survival")c.survRun=0;return}
  if(r.mode==="infinite"){c.infPlayed++;if(r.win)c.infWon++}
  if(r.mode==="survival"){if(r.win){c.survRun++;c.survSolved++;c.survBest=Math.max(c.survBest,c.survRun)}else{c.survRuns++;c.survRun=0}}
  if(!r.win||!daily&&r.diff==="easy")return;c.solved++;
  if(r.stage===0)c.noClue++;if(r.stage<=1)c.quick++;if(r.stage>=5)c.clutch++;
  if(r.pos>1000)c.deep++;if(r.mode!=="daily"&&r.diff==="hard")c.hard++;
  const ci=normCF((r.ci||[]).join(""))||"C";if(!c.ids.includes(ci))c.ids.push(ci);
  const now=Date.now();
  if(ci.length===5&&!c.prism)c.prism=today+1;if(ci==="C"&&!c.blank)c.blank=today+1;
  if(r.wrong>=4&&!c.stubborn)c.stubborn=today+1;
  if(r.daily){const sec=86400-untilMidnight();if(sec<3600&&!c.owl)c.owl=today+1;if(untilMidnight()<300&&!c.photo)c.photo=today+1}
  return now}
/* Record a finished Suspect Lineup round. r: {found, total, firstTop: first find was the top suspect, foundLast: found the lowest-ranked one, seq: "h"/"m" in guess order} */
function noteLineup(r){
  const c=S.cnt;c.lbest=Math.max(c.lbest,r.found);if(r.found&&r.found===r.total)c.lbig=Math.max(c.lbig,r.total);
  if(r.firstTop)c.lprime++;if(r.foundLast)c.lbottom++;
  if(r.found===r.total&&r.seq&&!r.seq.includes("m")&&!c.sweep)c.sweep=today+1;
  if(r.seq&&r.seq.startsWith("hhh")&&!c.lucky)c.lucky=today+1}
/* Award any tiers reached. Returns the new ones as [{name, tier label, goal}] for the page to announce. */
function checkAchievements(){
  seedCounters();seedModeCounters();const fresh=[];
  for(const a of ACH){const got=S.ach[a.id]||[null,null,null,null],t=achTier(a);
    for(let k=0;k<t;k++)if(got[k]==null){got[k]=today+1;fresh.push({name:a.name,tier:TIERS[k],goal:a.goal(a.tiers[k]),pts:tierPts(a,k)})}
    if(t)S.ach[a.id]=got}
  for(const x of SECRETS)if(S.cnt[x.id]&&!S.ach[x.id]){S.ach[x.id]=[S.cnt[x.id]];fresh.push({name:x.name,tier:"Secret",goal:x.desc,pts:x.pts})}
  for(const k of S.cnt.ids)if(COLORNAMES[k]&&!S.ach[ciKey(k)]){S.ach[ciKey(k)]=[today+1];fresh.push({name:COLORNAMES[k],tier:"Color identity",pts:ciPts(k),goal:`Solved a ${COLORNAMES[k]==="Five-color"?"five-color":COLORNAMES[k]} commander in Deck Detective.`})}
  if(fresh.length)save();
  return fresh}
function announce(fresh){
  if(!fresh.length)return;
  const pts=fresh.reduce((n,f)=>n+(f.pts||0),0);
  if(fresh.length>2){toast(`${fresh.length} achievements unlocked · +${pts} points`,"See them all on your profile.");return}
  fresh.forEach((f,i)=>setTimeout(()=>toast(`Achievement: ${f.name} · ${f.tier}${f.pts?` · +${f.pts}`:""}`,f.goal),i*3800))}

/* ---------- Scryfall: card data, images and mana symbols ---------- */
const API="https://api.scryfall.com";
/* EDHREC page slug for a card name, the way EDHREC writes them: front face only, lower case, accents and punctuation dropped */
const edhrecSlug=n=>String(n||"").split(" // ")[0].replace(/Æ/g,"Ae").replace(/æ/g,"ae").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/['’`".,:!?()]/g,"").replace(/&/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const symUrl=t=>"https://svgs.scryfall.io/card-symbols/"+encodeURIComponent(t.replace(/\//g,""))+".svg";
const syms=s=>esc(s).replace(/\{([^}]+)\}/g,(m,t)=>`<img class="ms" src="${symUrl(t)}" alt="{${esc(t)}}">`);
const face=c=>c&&c.card_faces&&!c.image_uris?c.card_faces[0]:c;
const img=(c,size)=>{if(!c)return "";const f=c.image_uris?c:(c.card_faces&&c.card_faces[0]);return f&&f.image_uris?f.image_uris[size]:""};
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,"");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let sfLast=0;
/* Scryfall asks for a short pause between requests */
async function sf(path,opt){const w=110-(Date.now()-sfLast);if(w>0)await sleep(w);sfLast=Date.now();const r=await fetch(API+path,opt);if(r.status===404)return null;if(!r.ok)throw new Error("Scryfall "+r.status);return r.json()}
/* Card data for up to 75 names at once, keyed by norm(name) (and by front-face name for two-sided cards) */
async function sfCollection(names){
  const out={};
  for(let i=0;i<names.length;i+=75){const j=await sf("/cards/collection",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({identifiers:names.slice(i,i+75).map(name=>({name}))})});
    if(j&&j.data)for(const c of j.data){out[norm(c.name)]=c;if(c.name.includes(" // "))out[norm(c.name.split(" // ")[0])]=c}}
  return out}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const hms=s=>`${Math.floor(s/3600)}h ${String(Math.floor(s%3600/60)).padStart(2,"0")}m ${String(s%60).padStart(2,"0")}s`;
/* Same commander? Names from EDHREC and Scryfall can differ for two-sided cards, so the front face also counts */
const sameCard=(a,b)=>{const x=norm(a),y=norm(b);if(x===y)return true;const fa=norm(String(a).split(" // ")[0]),fb=norm(String(b).split(" // ")[0]);return fa===fb};

/* ---------- Card viewer: tap a card to see it large (needs the #ov markup on the page) ---------- */
const faces=c=>c&&!c.image_uris&&Array.isArray(c.card_faces)&&c.card_faces.length>1&&c.card_faces.every(f=>f.image_uris)?c.card_faces:null;
const sfLink=(c,name)=>c&&typeof c.scryfall_uri==="string"&&c.scryfall_uri.startsWith("https://scryfall.com/")?c.scryfall_uri:"https://scryfall.com/search?q="+encodeURIComponent(`!"${name||(c&&c.name)||""}"`);
let view=null,viewFrom=null;
function showFace(anim){const fs=faces(view.c),f=fs?fs[view.side]:view.c,im=$("ovImg");
  im.src=fs?f.image_uris.normal:img(view.c,"normal");im.alt=f.name||view.c.name||"";
  if(anim){im.classList.remove("flipin");void im.offsetWidth;im.classList.add("flipin")}
  const fb=$("ovFlip");fb.hidden=!fs;if(fs)fb.textContent=view.side?"Show front":"Show back"}
function openCard(c,name){
  if(!c&&!name)return;viewFrom=document.activeElement;
  if(!c||!img(c,"normal")){window.open(sfLink(null,name),"_blank","noopener");return}
  view={c,side:0};showFace(false);$("ovLink").href=sfLink(c,name);
  $("ov").classList.add("on");$("ovClose").focus({preventScroll:true})}
function closeCard(){$("ov").classList.remove("on");view=null;if(viewFrom&&viewFrom.focus)viewFrom.focus({preventScroll:true})}
const cardOpen=()=>!!($("ov")&&$("ov").classList.contains("on"));
function initCardViewer(){
  $("ov").addEventListener("click",e=>{if(e.target===$("ov")||e.target===$("ovImg")&&!faces(view&&view.c))closeCard()});
  $("ovImg").addEventListener("click",()=>{if(view&&faces(view.c)){view.side^=1;showFace(true)}});
  $("ovFlip").addEventListener("click",()=>{if(view){view.side^=1;showFace(true)}});
  $("ovClose").addEventListener("click",closeCard)}
/* Make an element open the viewer on click, Enter or Space */
function zoomable(el,getCard){if(!el)return;el.onclick=()=>openCard(getCard());el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openCard(getCard())}}}

/* ---------- Commander search box: Scryfall's commander search, with a keyboard-friendly dropdown ----------
   attachSearch(input, list, onChoose) wires up the box and returns {close()}. onChoose gets the Scryfall card. */
function attachSearch(q,drop,onChoose){
  let res=[],sel=-1,timer=0,ctrl=null;
  const close=()=>{drop.hidden=true;q.setAttribute("aria-expanded","false");res=[];sel=-1};
  const draw=msg=>{drop.hidden=false;q.setAttribute("aria-expanded","true");
    if(msg){drop.innerHTML=`<li class="msg">${esc(msg)}</li>`;return}
    drop.innerHTML=res.map((c,i)=>{const f=face(c),th=img(c,"art_crop");return `<li role="option" id="${drop.id}-o${i}" data-i="${i}" aria-selected="${i===sel}"><span class="th">${th?`<img src="${esc(th)}" alt="" loading="lazy">`:""}</span><div class="dn"><b>${esc(c.name)}</b><small>${esc(c.type_line)}</small></div><span class="cost">${syms(f.mana_cost||c.mana_cost||"")}</span></li>`}).join("");
    if(sel>=0){q.setAttribute("aria-activedescendant",drop.id+"-o"+sel);const el=$(drop.id+"-o"+sel);el&&el.scrollIntoView({block:"nearest"})}};
  async function search(text){
    const t=text.replace(/["():<>=!]/g," ").trim();
    if(t.length<2){close();return}
    if(ctrl)ctrl.abort();ctrl=new AbortController();
    draw("Searching…");
    try{
      const r=await fetch(API+"/cards/search?order=edhrec&unique=cards&q="+encodeURIComponent("is:commander game:paper "+t),{signal:ctrl.signal});
      if(r.status===404){res=[];draw("No commanders match that");return}
      if(!r.ok)throw new Error(r.status);
      const j=await r.json();res=j.data.slice(0,8);sel=res.length?0:-1;draw();
    }catch(e){if(e.name!=="AbortError")draw("Search failed. Check your connection.")}}
  q.addEventListener("input",e=>{clearTimeout(timer);timer=setTimeout(()=>search(e.target.value),260)});
  q.addEventListener("keydown",e=>{
    if(e.key==="ArrowDown"&&res.length){e.preventDefault();sel=(sel+1)%res.length;draw()}
    else if(e.key==="ArrowUp"&&res.length){e.preventDefault();sel=(sel-1+res.length)%res.length;draw()}
    else if(e.key==="Enter"){e.preventDefault();if(sel>=0&&res[sel])onChoose(res[sel])}
    else if(e.key==="Escape")close()});
  drop.addEventListener("mousedown",e=>{const li=e.target.closest("li[data-i]");if(li){e.preventDefault();onChoose(res[+li.dataset.i])}});
  q.addEventListener("blur",()=>setTimeout(close,150));
  return {close}}

/* ---------- Shared bits of UI ---------- */
function toast(title,sub){let t=$("toast");if(!t){t=document.createElement("div");t.id="toast";t.className="toast";t.setAttribute("role","status");t.setAttribute("aria-live","polite");t.hidden=true;document.body.appendChild(t)}
  t.innerHTML=`<b>${esc(title)}</b><span>${esc(sub)}</span>`;t.hidden=false;t.classList.remove("show");void t.offsetWidth;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>{t.classList.remove("show");setTimeout(()=>{t.hidden=true},300)},3500)}
/* Vertical column chart. Default: 0–5 clues and ✗ = lost. cols: [{n, label, pct (0–1), me}]; xs: custom labels under the columns */
function vchart(cols,axis="Hints used",xs){
  const lost=!xs,x=i=>xs?xs[i]:i===6?"✗":String(i),say=i=>xs?xs[i]:i===6?"lost":String(i);
  const bars=cols.map((c,i)=>`<div class="vcol"><b>${esc(c.label)}</b><div class="vtrack"><div class="vbar${lost&&i===6?" lost":""}${c.n?"":" zero"}${c.me?" me":""}" style="height:${c.n?Math.max(6,Math.round(c.pct*100)):3}%"></div></div><span>${esc(x(i))}</span></div>`).join("");
  return `<div class="vchart${xs?" custom":""}" role="img" aria-label="${esc(axis)}: ${esc(cols.map((c,i)=>say(i)+" "+c.label).join(", "))}">${bars}</div><p class="vaxis">${esc(axis)}${lost?" <span>(✗ = lost)</span>":""}</p>`;
}

/* ---------- Left-hand menu: the games, with today's daily status ----------
   Pages put <nav id="side"></nav> next to <main>; drawNav(current game id) fills it. On phones it becomes a row of buttons. */
/* Games menu: on pages with <body class="t">, the games list lives in a drawer that slides in from the left,
   opened by a menu button added before the page title. It also holds links to the profile and to How to play. */
function initMenu(){
  const side=$("side"),body=document.body,ttl=document.querySelector(".ttl");
  if(!side||!ttl||$("drawer")||!body.classList.contains("t"))return;
  const btn=document.createElement("button");btn.type="button";btn.className="menubtn";btn.id="menuBtn";
  btn.setAttribute("aria-label","Games menu");btn.setAttribute("aria-expanded","false");btn.setAttribute("aria-controls","drawer");
  btn.innerHTML='<span></span><i id="menuDot" hidden></i>';ttl.prepend(btn);
  const drawer=document.createElement("div");drawer.className="drawer";drawer.id="drawer";side.before(drawer);drawer.append(side);
  const onProfile=/profile\.html$/.test(location.pathname);
  drawer.insertAdjacentHTML("beforeend",`<nav class="drawlinks" aria-label="More">${onProfile?'<a href="./">Back to the game</a>':'<a href="profile.html">Your profile</a>'}${$("helpBtn")?'<button type="button" id="helpBtn2">How to play</button>':""}<a href="privacy.html">Privacy</a></nav>`);
  const scrim=document.createElement("div");scrim.className="scrim";scrim.id="scrim";scrim.hidden=true;drawer.after(scrim);
  const isOpen=()=>body.classList.contains("menu");
  function setMenu(on){if(on===isOpen())return;body.classList.toggle("menu",on);btn.setAttribute("aria-expanded",on);scrim.hidden=!on;
    if(on){const f=drawer.querySelector(".sg.on")||drawer.querySelector("a");f&&setTimeout(()=>f.focus(),60)}else btn.focus()}
  btn.onclick=()=>setMenu(!isOpen());scrim.onclick=()=>setMenu(false);
  document.addEventListener("keydown",e=>{if(!isOpen())return;
    if(e.key==="Escape"){e.stopImmediatePropagation();setMenu(false)}
    else if(e.key==="Tab"){const a=[...drawer.querySelectorAll("a,button")];if(!a.length)return;const i=a.indexOf(document.activeElement);
      if(e.shiftKey&&i<=0){e.preventDefault();a[a.length-1].focus()}else if(!e.shiftKey&&i===a.length-1){e.preventDefault();a[0].focus()}}},true);
  drawer.addEventListener("click",e=>{if(e.target.closest("a.sg.on")){e.preventDefault();setMenu(false)}
    if(e.target.id==="helpBtn2"){setMenu(false);$("helpBtn").click()}});
  /* a dot on the button when another game's daily is still waiting */
  const dot=()=>{$("menuDot").hidden=!side.querySelector(".sg:not(.on) .st.todo")};
  new MutationObserver(dot).observe(side,{childList:true});
}
function menuOpen(){return document.body.classList.contains("menu")}
function drawNav(current){
  const el=$("side");if(!el)return;initMenu();
  el.innerHTML=`<p class="sidecap">Games</p>${GAMES.map(g=>{const done=dailyDone(g.id),on=g.id===current;
    return `<a class="sg${on?" on":""}" href="${esc(g.href)}"${on?' aria-current="page"':""}><b>${esc(g.name)}</b><small>${esc(g.blurb)}</small><span class="st ${done?"done":"todo"}">${done?"✓ Today's daily done":"● New daily today"}</span></a>`}).join("")}`}

/* ---------- Command Decision: the taste profile ----------
   A commander c = {n, s, ci, t: [[tag, % of decks], ...]} is described by features: its colors ("c:G", weight 1/number of
   colors, "c:C" for colorless), its exact identity ("i:BG") and its top tags ("t:Tokens", weighted against its top tag).
   S.cd.f holds a score per feature. A pick raises the winner's features and lowers the loser's; features both share
   cancel out. Scores fade, halving every CD_HALF days, so recent picks lead. S.cd.r: per commander [picked, passed,
   pick number when last seen, name]. */
const CD_HALF=45;
function cdFeatures(c){const f={},ci=c.ci||"";
  if(ci)for(const x of ci)f["c:"+x]=1/ci.length;else f["c:C"]=1;f["i:"+(ci||"C")]=1;
  const t=(c.t||[]).slice(0,5),mx=Math.max(1e-9,...t.map(x=>+x[1]||0));for(const [k,v] of t)f["t:"+k]=(+v||0)/mx||0.5;return f}
function cdDecay(){const cd=S.cd,now=Date.now();if(cd.at){const k=Math.pow(.5,(now-cd.at)/(CD_HALF*864e5));if(k<.999)for(const x in cd.f){cd.f[x]*=k;if(Math.abs(cd.f[x])<.01)delete cd.f[x]}}cd.at=now}
function cdSeen(c,dp,dn){const r=S.cd.r[c.s]||[0,0,0,c.n];r[0]+=dp;r[1]+=dn;r[2]=S.cd.n;r[3]=c.n;S.cd.r[c.s]=r;
  S.cd.recent=[c.s,...S.cd.recent.filter(x=>x!==c.s)].slice(0,40)}
function cdPick(w,l){cdDecay();const f=cdFeatures(w),g=cdFeatures(l);
  for(const k of new Set([...Object.keys(f),...Object.keys(g)])){const d=(f[k]||0)-(g[k]||0);if(d)S.cd.f[k]=(S.cd.f[k]||0)+d}
  S.cd.n++;S.cd.sk=0;cdSeen(w,1,0);cdSeen(l,0,1);
  const ci=normCF(w.ci||"")||"C";if(!S.cd.pi.includes(ci))S.cd.pi.push(ci);
  if(S.cd.r[w.s][0]>=10&&!S.cnt.loyal)S.cnt.loyal=today+1}
function cdSkip(a,b){S.cd.sk++;cdSeen(a,0,0);cdSeen(b,0,0);if(S.cd.sk>=5&&!S.cnt.undecided)S.cnt.undecided=today+1}
const cdMatch=c=>{const f=cdFeatures(c);let s=0;for(const k in f)s+=(S.cd.f[k]||0)*f[k];return s};
const cdPassed=s=>(S.cd.r[s]||[0,0])[1]>=3;
function cdChampion(){let best=null;for(const [s,v] of Object.entries(S.cd.r))if(v[0]>0&&(!best||v[0]>best.v[0]||v[0]===best.v[0]&&v[1]<best.v[1]))best={s,v};return best?{s:best.s,n:best.v[3],picked:best.v[0]}:null}
const CD_COLOR={W:"white",U:"blue",B:"black",R:"red",G:"green",C:"colorless"};
function cdSummary(){
  const f=S.cd.f,by=p=>Object.entries(f).filter(([k])=>k.startsWith(p)).sort((a,b)=>b[1]-a[1]);
  const ids=by("i:").filter(x=>x[1]>.3),cols=by("c:").filter(x=>x[1]>.3),tags=by("t:").filter(x=>x[1]>.3).slice(0,3).map(x=>x[0].slice(2));
  const avoid=by("t:").filter(x=>x[1]<-.75).pop();
  const idName=ids.length?COLORNAMES[ids[0][0].slice(2)]:"",colName=cols.slice(0,2).map(x=>CD_COLOR[x[0].slice(2)]).join(" and ");
  const short=[idName||cols.slice(0,2).map(x=>CD_COLOR[x[0].slice(2)]).join("-"),...tags].filter(Boolean);
  if(!S.cd.n)return {sentence:"No picks yet. Pick a few commanders to start your profile.",short:[],early:true};
  const list=tags.length>1?tags.slice(0,-1).join(", ")+" and "+tags.at(-1):tags[0]||"";
  let s=idName?`You lean towards ${idName} decks`:colName?`You lean towards ${colName} decks`:"";
  s=s?s+(list?` built around ${list}.`:"."):list?`Any colors will do, as long as the deck is built around ${list}.`:"No clear favorites yet: keep picking.";if(avoid)s+=` You usually pass on ${avoid[0].slice(2)}.`;
  const early=S.cd.n<20;return {sentence:(early?"Early read: ":"")+s,short,early}}
/* Best matches from a pool of commanders: never ones passed on 3+ times, and at least two not yet shown. */
function cdRecommend(pool,k=5){
  const scored=pool.filter(c=>c.t&&c.t.length&&!cdPassed(c.s)).map(c=>({c,v:cdMatch(c)})).sort((a,b)=>b.v-a.v);
  const out=scored.slice(0,k),unseen=scored.filter(x=>!S.cd.r[x.c.s]);
  for(const u of unseen){if(out.filter(x=>!S.cd.r[x.c.s]).length>=2)break;if(out.includes(u))continue;const i=out.map((x,j)=>[x,j]).filter(([x])=>S.cd.r[x.c.s]).pop();if(!i)break;out[i[1]]=u}
  return out.sort((a,b)=>b.v-a.v).map(x=>x.c)}

/* ---------- "Up next": after a finished round, suggest something else to play ----------
   Order: today's unfinished dailies, then modes never tried, then the other game's endless mode. Returns HTML (or ""). */
function nextUps(current,limit=2){
  const cur=modeById(current),out=[];
  const add=(m,why)=>{if(m&&m.id!==current&&!out.some(x=>x.m.id===m.id))out.push({m,why})};
  for(const g of GAMES)if(!dailyDone(g.id))add(modeById(g.daily),"Today's daily is waiting");
  for(const m of MODES)if(!modePlayed(m))add(m,"You haven't tried this yet");
  for(const m of MODES)if(cur&&m.game!==cur.game&&m.id!==gameById(m.game).daily)add(m,"Keep playing");
  for(const m of MODES)add(m,"Keep playing");
  return out.slice(0,limit)}
function nextUpHTML(current){
  const list=nextUps(current);if(!list.length)return "";
  return `<div class="nextup"><h4>Up next</h4><div class="nus">${list.map(({m,why})=>{const g=gameById(m.game);
    return `<a class="nu" href="${esc(m.href)}"><small>${esc(why)}</small><b>${esc(g.name)} · ${esc(m.name)}</b><span>${esc(m.blurb)}</span><i aria-hidden="true">Play ›</i></a>`}).join("")}</div></div>`}

/* ---------- Accounts (optional): sign in with Discord, Google or Twitch through Supabase ----------
   SB_URL and SB_KEY (Supabase > Project Settings: the project URL and the publishable key) turn accounts on.
   Both are meant to be public. Never put the secret / service_role key here. With them empty, there is no
   sign-in at all. The Supabase library is only downloaded for people who use accounts.
   Pages react through DD hooks: auth() when the signed-in state changes, sync() when the sync state changes,
   merged() when progress from the account changed this device's copy, named() after the first sync if no name is set. */
const SB_URL="https://ldxkiiyyebajsybvdemr.supabase.co",SB_KEY="sb_publishable_IYfniBCqLmW_q3SyAAU7gA_Dm871irY";
const SB_ON=!!(SB_URL&&SB_KEY),SB_STORE="dd-auth",SB_LIB="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
const PROVIDERS=[["discord","Discord"],["google","Google"],["twitch","Twitch"]];
/* "A, B and C" / "A, B or C" */
/* Footer: ", updated <date>" after "refreshed weekly", from daily.json / commanders.json */
function footUpdated(d){const el=document.getElementById("upd");if(el&&typeof d==="string"&&d)el.textContent=`, updated ${d.slice(0,10)}`}
const listOf=(a,w)=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+` ${w} `+a[a.length-1];
const NAME_RE=/^[A-Za-z0-9_.-][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9_.-]$/;
const DD={auth(){},sync(){},merged(){},named(){}};
let sb=null,me=null,prof=null,syncing=false,syncT=0,syncState="",syncErr="";
function sbClient(){
  return sbClient.p||(sbClient.p=new Promise((ok,no)=>{
    if(window.supabase)return ok();const sc=document.createElement("script");sc.src=SB_LIB;sc.onload=ok;sc.onerror=()=>{sbClient.p=null;no(new Error("lib"))};document.head.appendChild(sc)
  }).then(()=>sb||(sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{flowType:"pkce",storageKey:SB_STORE,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}))))}
const hasAuthStore=()=>{try{return Object.keys(localStorage).some(k=>k.startsWith(SB_STORE))}catch(e){return false}};
/* Coming back from Discord, Google or Twitch: the address has ?code=… (or ?error=…). Tidy it up; return where the player started. */
function cleanUrl(){const q=new URLSearchParams(location.search);if(!q.has("code")&&!q.has("error"))return null;
  const err=q.get("error_description")||q.get("error");let back="";try{back=sessionStorage.getItem("dd-return")||"";sessionStorage.removeItem("dd-return")}catch(e){}
  const page=back.startsWith("profile")?back:"";history.replaceState(null,"",location.pathname+(page?"":back||location.hash));return {err,page}}
const siteRoot=()=>location.origin+location.pathname.replace(/[^/]*$/,"");
async function initAuth(){
  if(!SB_ON)return;
  const back=/[?&](code|error)=/.test(location.search);
  if(!back&&!hasAuthStore()){DD.auth();return}
  try{const c=await sbClient();const {data}=await c.auth.getSession();const r=cleanUrl()||{};
    let linking="";try{linking=sessionStorage.getItem("dd-linking")||"";sessionStorage.removeItem("dd-linking")}catch(e){}
    if(r.err&&!data.session)toast("Sign-in didn't finish",String(r.err).slice(0,120));
    /* Back from adding a sign-in option: the message is shown on the profile page after the redirect below */
    if(back&&linking&&data.session)stashNote(r.err?[`Couldn't add ${provLabel(linking)}`,linkErr(r.err)]:[`${provLabel(linking)} added`,`You can now sign in with ${provLabel(linking)} too. Every way you sign in opens this same account.`]);
    if(r.page&&data.session){location.replace(r.page);return} /* signed in from the profile page: go back there */
    c.auth.onAuthStateChange((ev,ses)=>{if(ev==="SIGNED_OUT"){me=null;prof=null;myProvs=null;DD.auth()}else if(ses&&ses.user)me=ses.user});
    if(data.session){me=data.session.user;DD.auth();await pullAndMerge(true);const n=takeNote();
      if(n)toast(n[0],n[1]);else if(back)toast("Signed in",prof&&prof.name?`Welcome back, ${prof.name}.`:"Your progress now syncs to your account.")}
  }catch(e){cleanUrl()}
  DD.auth()}
/* Sign-in always returns to the game's address (the one allowed in Supabase); from there it forwards to the profile if that's where it started */
async function signIn(provider,from){
  try{sessionStorage.setItem("dd-return",from||location.hash)}catch(e){}
  try{const c=await sbClient();const {error}=await c.auth.signInWithOAuth({provider,options:{redirectTo:siteRoot()}});if(error)throw error}
  catch(e){toast("Couldn't start sign-in","Check your connection and try again.")}}
async function signOut(){try{await (await sbClient()).auth.signOut()}catch(e){}me=null;prof=null;myProvs=null;DD.auth();toast("Signed out","Your progress stays on this device.")}

/* ---------- Sign-in options: more than one way into the same account ----------
   Supabase links a second provider to the signed-in account ("manual linking", switched on in the Supabase dashboard).
   It needs at least two sign-in options before one can be removed. */
let myProvs=null; /* providers linked to this account, from getUserIdentities; null until loaded */
const provLabel=id=>(PROVIDERS.find(p=>p[0]===id)||[0,id])[1];
const myProviders=()=>myProvs||(me&&me.app_metadata?[...new Set(me.app_metadata.providers||[me.app_metadata.provider])].filter(Boolean):[]);
const providerName=()=>{const h=myProviders(),l=[...PROVIDERS.filter(p=>h.includes(p[0])).map(p=>p[1]),...h.filter(x=>!PROVIDERS.some(p=>p[0]===x))];return l.length?listOf(l,"and"):"your account"};
function stashNote(n){try{sessionStorage.setItem("dd-note",JSON.stringify(n))}catch(e){}}
function takeNote(){try{const n=JSON.parse(sessionStorage.getItem("dd-note")||"null");sessionStorage.removeItem("dd-note");return Array.isArray(n)?n:null}catch(e){return null}}
function linkErr(m){m=String(m||"");
  if(/already|exists|another user/i.test(m))return "That account already belongs to a different Deck Detective account. Sign in with it and delete that account from its profile first, or keep using it separately.";
  if(/manual linking|not enabled|disabled/i.test(m))return "Adding sign-in options isn't switched on yet. Try again later.";
  if(/unverified/i.test(m))return "That account's email isn't verified. Verify it with the provider, then try again.";
  return "Something went wrong. Try again in a moment."+(m?` (${m.slice(0,100)})`:"")}
async function loadIdentities(){
  try{const c=await sbClient();const {data,error}=await c.auth.getUserIdentities();if(!error&&data&&Array.isArray(data.identities))myProvs=[...new Set(data.identities.map(i=>i.provider))]}catch(e){}
  return myProviders()}
async function linkProvider(provider){
  try{sessionStorage.setItem("dd-return","profile.html#account");sessionStorage.setItem("dd-linking",provider)}catch(e){}
  try{const c=await sbClient();const {error}=await c.auth.linkIdentity({provider,options:{redirectTo:siteRoot()}});if(error)throw error;return true}
  catch(e){try{sessionStorage.removeItem("dd-linking");sessionStorage.removeItem("dd-return")}catch(x){}
    toast(`Couldn't add ${provLabel(provider)}`,linkErr(e&&e.message));return false}}
async function unlinkProvider(provider){
  const c=await sbClient();const {data,error}=await c.auth.getUserIdentities();if(error)throw error;
  const ids=(data&&data.identities)||[];if(ids.length<2)throw new Error("You need at least one other way to sign in first.");
  const id=ids.find(i=>i.provider===provider);if(!id)throw new Error("That sign-in option isn't on this account.");
  const {error:e2}=await c.auth.unlinkIdentity(id);if(e2)throw e2;
  try{const {data:s}=await c.auth.refreshSession();if(s&&s.user)me=s.user}catch(e){}
  myProvs=null;return loadIdentities()}

/* Merging two saves (this device + the account): nothing gets lost.
   Cases: the finished one wins, then the one played on its own day, then the one further along.
   Stats: the copy with more games played. Counters: the higher number. Achievements, colors and sent results: everything from both. */
function pickCase(a,b){if(!a)return b;if(!b)return a;if(a.done!==b.done)return a.done?a:b;if(a.done)return b.onDay&&!a.onDay?b:a;
  const n=x=>x.stage+(x.log||[]).length;return n(b)>n(a)?b:a}
function mergeSaves(a,b){
  const cases={};
  for(const x of [a,b]){for(const [k,v] of Object.entries(x.arch))cases[k]=pickCase(cases[k],v);if(x.d){const v=Object.assign({},x.d);delete v.day;cases[x.d.day]=pickCase(cases[x.d.day],v)}}
  const r=cleanSave(JSON.parse(JSON.stringify(a)));r.arch={};r.d=null;
  for(const [k,v] of Object.entries(cases)){if(+k===today)r.d=Object.assign({day:today},v);else r.arch[k]=v}
  const more=(x,y)=>y.played>x.played||(y.played===x.played&&y.won>x.won)?y:x;
  r.day=cleanSt(more(a.day,b.day));r.inf=cleanSt(more(a.inf,b.inf));
  const sv=b.surv.runs>a.surv.runs||(b.surv.runs===a.surv.runs&&b.surv.solved>a.surv.solved)?b.surv:a.surv;r.surv=Object.assign(cleanSurv(sv),{best:Math.max(a.surv.best,b.surv.best)});
  for(const [k,v] of Object.entries(b.badges))r.badges[k]=r.badges[k]?Math.min(r.badges[k],v):v;
  const moreS=(x,y)=>y.played>x.played||(y.played===x.played&&y.found>x.found)?y:x;
  r.lnd=cleanScore(moreS(a.lnd,b.lnd));r.lne=cleanScore(moreS(a.lne,b.lne));
  r.lc={};for(const x of [a,b])for(const [k,v] of Object.entries(x.lc)){const o=r.lc[k];r.lc[k]=!o?v:o.done!==v.done?(o.done?o:v):(v.f.length+v.m.length>o.f.length+o.m.length?v:o)}
  for(const k of CNT_KEYS)r.cnt[k]=Math.max(a.cnt[k],b.cnt[k]);
  r.cnt.ids=[...new Set([...a.cnt.ids,...b.cnt.ids])];
  for(const k of SECRET_KEYS){const x=[a.cnt[k],b.cnt[k]].filter(Boolean);if(x.length)r.cnt[k]=Math.min(...x)}
  for(const [k,v] of Object.entries(b.ach)){const m=r.ach[k]||[];r.ach[k]=[0,1,2,3].slice(0,Math.max(m.length,v.length)).map(i=>m[i]!=null&&v[i]!=null?Math.min(m[i],v[i]):m[i]!=null?m[i]:v[i]!=null?v[i]:null)}
  r.cols=normCF(a.cols+b.cols).replace("C","");r.sent=[...new Set([...a.sent,...b.sent])].sort((x,y)=>x-y).slice(-14);
  /* Command Decision: the profile with more picks wins; daily picks from both are kept */
  {const x=b.cd.n>a.cd.n?b.cd:a.cd,y=x===a.cd?b.cd:a.cd;r.cd=cleanCD(JSON.parse(JSON.stringify(x)));
    for(const [k,v] of Object.entries(y.dd)){const o=r.cd.dd[k];const cnt=e=>e.p.filter(q=>q!=null).length;if(!o||(!o.done&&v.done)||(o.done===v.done&&cnt(v)>cnt(o)))r.cd.dd[k]=v}
    for(const k of ["played","best","crowd","against"])r.cd.ds[k]=Math.max(a.cd.ds[k],b.cd.ds[k]);r.cd.pi=[...new Set([...a.cd.pi,...b.cd.pi])];r.cd.ds.judged=[...new Set([...a.cd.ds.judged,...b.cd.ds.judged])].slice(-60)}
  r.cdseen=a.cdseen||b.cdseen;
  r.seen=a.seen||b.seen;r.lseen=a.lseen||b.lseen;if(b.pid)r.pid=b.pid; /* one player ID per account, so "How everyone did" counts you once */
  if(r.day.lastWin<today-1)r.day.streak=0;
  return r}
/* Pull the account copy, merge it with this device, save both. Runs at sign-in, on page load, and after each finished case. */
async function pullAndMerge(first){
  if(!me||syncing)return;syncing=true;syncState="syncing";DD.sync();
  try{const c=await sbClient();
    const {data,error}=await c.from("profiles").select("name,save").eq("id",me.id).maybeSingle();if(error)throw error;
    prof={name:data&&data.name||""};
    if(data&&data.save&&data.save.inf){const before=JSON.stringify(S);S=mergeSaves(S,cleanSave(data.save));
      if(JSON.stringify(S)!==before){save();DD.merged()}}
    const {error:e2}=await c.from("profiles").upsert({id:me.id,save:S,updated_at:new Date().toISOString()});if(e2)throw e2;
    syncState="ok";syncErr="";
    if(first&&!prof.name)setTimeout(()=>DD.named(),400);
  }catch(e){syncState="err";syncErr=String(e&&(e.message||e.code)||"").slice(0,140);console.warn("Deck Detective sync failed:",e)}
  syncing=false;DD.sync();DD.auth()}
function syncSoon(){if(!me||syncing)return;clearTimeout(syncT);syncT=setTimeout(()=>pullAndMerge(false),1500)}
const syncText=()=>syncState==="syncing"?"Syncing…":syncState==="err"?`Couldn't sync. It'll try again after your next game.${syncErr?` (${syncErr})`:""}`:"Progress synced to your account.";
const syncCls=()=>"sync"+(syncState==="err"?" err":syncState==="syncing"?" busy":"");
/* Save the profile name. Returns {ok, msg}. An empty name clears it. */
async function saveProfileName(raw){
  const v=String(raw||"").trim().replace(/\s+/g," ");
  if(v&&!NAME_RE.test(v))return {ok:false,msg:"Use 3–20 letters, numbers, spaces, dots, dashes or underscores."};
  try{const c=await sbClient();const {error}=await c.from("profiles").upsert({id:me.id,name:v||null});
    if(error){console.warn("Deck Detective name save failed:",error);return {ok:false,msg:error.code==="23505"?"That name is taken. Try another.":error.code==="23514"?"Use 3–20 letters, numbers, spaces, dots, dashes or underscores.":`Couldn't save that name. (${String(error.message||error.code||"unknown error").slice(0,140)})`}}
    prof=prof||{};prof.name=v;DD.auth();return {ok:true,msg:v?`Saved. Your profile name is ${v}.`:"Name cleared."}}
  catch(e){return {ok:false,msg:"Couldn't reach the server. Try again."}}}
async function deleteAccount(){
  const c=await sbClient();const {error}=await c.rpc("delete_account");if(error)throw error;
  await c.auth.signOut().catch(()=>{});me=null;prof=null;DD.auth();
  toast("Account deleted","Your account and its synced copy are gone. Progress on this device stays.")}
const PERSON=`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>`;
const initial=()=>((prof&&prof.name)||(me&&me.email)||"?").trim().charAt(0).toUpperCase();

/* ---------- Header account button and sign-in panel on the game pages ----------
   Needs #acctBtn, #profBtn and the #acctModal markup. Signed out, the button opens the sign-in panel;
   signed in, it shows the player's name and opens their profile. */
let modalFrom=null;
function openModal(id,focusSel){modalFrom=document.activeElement;$(id).hidden=false;document.body.style.overflow="hidden";$(id).scrollTop=0;const f=$(id).querySelector(focusSel);if(f)f.focus({preventScroll:true})}
function closeModal(id){if($(id).hidden)return;$(id).hidden=true;document.body.style.overflow="";if(modalFrom&&modalFrom.focus&&modalFrom.isConnected)modalFrom.focus({preventScroll:true})}
function drawAcct(){if(!SB_ON)return;const b=$("acctBtn");b.hidden=false;if($("profBtn"))$("profBtn").hidden=!!me;
  if(me){const n=prof&&prof.name||"Profile";b.innerHTML=`<span class="av" aria-hidden="true">${esc(initial())}</span><span class="an">${esc(n)}</span>`;b.setAttribute("aria-label","Your profile: "+n)}
  else{b.innerHTML=PERSON+"Sign in";b.removeAttribute("aria-label")}
  b.classList.toggle("on",!!me)}
function drawSignIn(){
  $("acctBody").innerHTML=`<p class="lead">Sign in to keep your stats, achievements and past cases in sync across devices.</p>
    <div class="provs">${PROVIDERS.map(([id,l])=>`<button type="button" class="btn prov ${id}" data-prov="${id}">Continue with ${l}</button>`).join("")}</div>
    <p class="snote">No passwords: you sign in with your ${listOf(PROVIDERS.map(p=>p[1]),"or")} account, and Deck Detective never sees your password. Playing without an account works just like before. See the <a href="privacy.html">privacy page</a>.</p>`}
function initGameAccount(){
  $("acctBtn").addEventListener("click",()=>{if(me){location.href="profile.html";return}drawSignIn();openModal("acctModal",".prov")});
  $("acctClose").addEventListener("click",()=>closeModal("acctModal"));
  $("acctModal").addEventListener("click",e=>{if(e.target===$("acctModal"))return closeModal("acctModal");const p=e.target.closest("[data-prov]");
    if(p){p.disabled=true;p.textContent="Opening "+p.textContent.replace("Continue with ","")+"…";signIn(p.dataset.prov)}});
  DD.auth=drawAcct}

/* Start-up shared by both pages */
rollDaily();
if(!S.pid)S.pid=newPid();
seedCounters();
save();
