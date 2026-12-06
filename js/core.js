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
const cleanBonus=o=>{const r={};if(o&&typeof o==="object")for(const k of ["pop","price","rar"])if(o[k]&&typeof o[k]==="object")r[k]={pick:Math.max(0,Math.min(3,num(o[k].pick))),ok:!!o[k].ok,ans:Math.max(0,Math.min(3,num(o[k].ans)))};return r};
const cleanD=o=>o&&typeof o==="object"?{day:num(o.day),stage:Math.min(6,Math.max(0,num(o.stage))),log:Array.isArray(o.log)?o.log.slice(0,6).map(x=>x==null?null:String(x).slice(0,80)):[],guessed:Array.isArray(o.guessed)?o.guessed.slice(0,6).map(String):[],done:!!o.done,win:!!o.win,bonus:cleanBonus(o.bonus),onDay:!!o.onDay}:null;
const readCookie=k=>{try{const m=document.cookie.split("; ").find(c=>c.startsWith(k+"="));return m?JSON.parse(decodeURIComponent(m.slice(k.length+1))):null}catch(e){return null}};
const readLocal=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}};
const cleanA=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o).slice(-500)){const d=num(k);if(d<0||String(d)!==k)continue;const v=cleanD(Object.assign({},o[k],{day:d}));if(v){delete v.day;r[d]=v}}return r};
const normCF=x=>{x=String(x||"").toUpperCase();if(x==="C")return "C";return "WUBRG".split("").filter(c=>x.includes(c)).join("")};
const newPid=()=>{try{return [...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("")}catch(e){return ""}};
const cleanBadges=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o))if(/^[a-z0-9_]{1,24}$/.test(k))r[k]=num(o[k]);return r};
const blankSurv=()=>({runs:0,best:0,last:0,solved:0,run:0});
const cleanSurv=o=>{const r=blankSurv();for(const k in r)r[k]=Math.max(0,num(o&&o[k]));return r};
const CNT_KEYS=["v","solved","noClue","quick","clutch","deep","hard"];
const cleanCnt=o=>{const r={ids:[]};for(const k of CNT_KEYS)r[k]=Math.max(0,num(o&&o[k]));
  if(o&&Array.isArray(o.ids))r.ids=[...new Set(o.ids.map(x=>x==="C"?"C":normCF(x)||"C"))].slice(0,32);
  for(const k of SECRET_KEYS)if(o&&o[k])r[k]=num(o[k]);return r};
const cleanAch=o=>{const r={};if(o&&typeof o==="object")for(const k of Object.keys(o))if(/^[a-z0-9_]{1,24}$/.test(k)&&Array.isArray(o[k]))r[k]=o[k].slice(0,4).map(x=>x==null?null:num(x));return r};
const cleanSave=b=>({inf:cleanSt(b.inf),day:cleanSt(b.day),d:cleanD(b.d),arch:cleanA(b.arch),seen:!!b.seen,diff:["easy","normal","hard"].includes(b.diff)?b.diff:"normal",cf:normCF(b.cf),
    pid:typeof b.pid==="string"&&/^[0-9a-f]{32}$/.test(b.pid)?b.pid:"",sent:Array.isArray(b.sent)?b.sent.map(num).filter(x=>x>=0).slice(-14):[],surv:cleanSurv(b.surv),badges:cleanBadges(b.badges),cols:normCF(b.cols).replace("C",""),
    cnt:cleanCnt(b.cnt),ach:cleanAch(b.ach)});
const SECRET_KEYS=["owl","photo","prism","blank","stubborn"];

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
  const cv=JSON.stringify(Object.assign({},S,{arch:ca}));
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

/* ---------- Game modes ----------
   The one list of modes. The profile page builds a stats section for each entry, by its kind:
   "classic" = solve or lose each case (played, win rate, streak, clues-used chart), stored as a blank() record;
   "run"     = keep going until you lose one (Survival), stored as a blankSurv() record.
   To add a mode: add its save record to cleanSave/S, an entry here, and the game logic in index.html. */
const MODES=[
  {id:"daily",name:"Daily",kind:"classic",href:"./",blurb:"One commander for everyone, every day.",stats:()=>S.day,cases:true},
  {id:"infinite",name:"Infinite",kind:"classic",href:"./#infinite",blurb:"Random commanders, as many as you like.",stats:()=>S.inf},
  {id:"survival",name:"Survival",kind:"run",href:"./#survival",blurb:"Solve as many as you can in a row.",stats:()=>S.surv}
];

/* ---------- Achievements ----------
   Tiered sets: each has a number that only goes up (metric) and four targets (Bronze, Silver, Gold, Platinum).
   Secrets are one-off and hidden until earned. Earned tiers are kept in S.ach[id] = [day earned per tier].
   Counters in S.cnt are recorded by noteResult() after every finished case. */
const TIERS=["Bronze","Silver","Gold","Platinum"];
const plural=(n,w,ws)=>`${n.toLocaleString("en-US")} ${n===1?w:(ws||w+"s")}`;
const coldSolves=()=>Object.entries(S.arch).filter(([d,a])=>a.done&&a.win&&!gold(+d,a)).length;
const perfectBonus=()=>allCases().filter(([,a])=>{const v=Object.values(a.bonus||{});return v.length===3&&v.every(x=>x.ok)}).length;
const ACH=[
  {id:"daily",name:"Detective",group:"Daily",tiers:[1,10,50,200],metric:()=>S.day.won,goal:n=>`Solve ${plural(n,"daily case")} on the day.`},
  {id:"streak",name:"On the case",group:"Daily",tiers:[3,7,30,100],metric:()=>S.day.best,goal:n=>`Reach a daily streak of ${n}.`},
  {id:"cold",name:"Cold cases",group:"Daily",tiers:[5,25,100,250],metric:coldSolves,goal:n=>`Solve ${plural(n,"past daily case")}.`},
  {id:"bonus",name:"Extra credit",group:"Daily",tiers:[1,10,50,150],metric:perfectBonus,goal:n=>`Get a perfect bonus round ${n===1?"once":plural(n,"time")}.`},
  {id:"infinite",name:"Regular",group:"Infinite",tiers:[10,50,250,1000],metric:()=>S.inf.won,goal:n=>`Solve ${plural(n,"Infinite case")}.`},
  {id:"hard",name:"Hard-boiled",group:"Infinite",tiers:[5,25,100,500],metric:()=>S.cnt.hard,goal:n=>`Solve ${plural(n,"case")} on Hard.`},
  {id:"survival",name:"Survivor",group:"Survival",tiers:[5,15,30,50],metric:()=>S.surv.best,goal:n=>`Solve ${n} in a row in one Survival run.`},
  {id:"endure",name:"Endurance",group:"Survival",tiers:[25,100,500,1000],metric:()=>S.surv.solved,goal:n=>`Solve ${plural(n,"case")} in Survival.`},
  {id:"solved",name:"Case closed",group:"Any mode",tiers:[25,100,500,1000],metric:()=>S.cnt.solved,goal:n=>`Solve ${plural(n,"case")} in any mode.`},
  {id:"sharp",name:"Sharp eye",group:"Any mode",tiers:[1,10,50,200],metric:()=>S.cnt.noClue,goal:n=>`Solve ${plural(n,"case")} with no clues open.`},
  {id:"quick",name:"Quick study",group:"Any mode",tiers:[10,50,200,500],metric:()=>S.cnt.quick,goal:n=>`Solve ${plural(n,"case")} with one clue or fewer.`},
  {id:"clutch",name:"Down to the wire",group:"Any mode",tiers:[1,10,25,100],metric:()=>S.cnt.clutch,goal:n=>`Solve ${plural(n,"case")} on the last clue.`},
  {id:"deep",name:"Deep cuts",group:"Any mode",tiers:[1,10,50,200],metric:()=>S.cnt.deep,goal:n=>`Solve ${plural(n,"commander")} ranked below #1,000.`},
  {id:"colors",name:"Color wheel",group:"Any mode",tiers:[5,10,20,32],metric:()=>S.cnt.ids.length,goal:n=>n>=32?"Solve a commander of every color identity (all 32).":`Solve commanders of ${n} different color identities.`}
];
const SECRETS=[
  {id:"owl",name:"Night owl",desc:"Solved the daily within an hour after it changed at midnight."},
  {id:"photo",name:"Photo finish",desc:"Solved the daily in the last five minutes before midnight."},
  {id:"prism",name:"Prismatic",desc:"Solved a five-color commander."},
  {id:"blank",name:"Blank slate",desc:"Solved a colorless commander."},
  {id:"stubborn",name:"Stubborn",desc:"Solved a case after four wrong guesses."}
];
const achTier=a=>{const v=a.metric();let t=0;while(t<a.tiers.length&&v>=a.tiers[t])t++;return t}; /* tiers reached, 0–4 */
const achTotal=()=>ACH.length*TIERS.length+SECRETS.length;
const achEarned=()=>ACH.reduce((n,a)=>n+(S.ach[a.id]||[]).filter(x=>x!=null).length,0)+SECRETS.filter(x=>S.cnt[x.id]).length;
/* One-time: build the new counters from the stats saved before achievements existed (December 2026) */
function seedCounters(){
  if(S.cnt.v)return;const c=S.cnt,d=S.day.dist,i=S.inf.dist,b=S.badges||{};
  c.solved=Math.max(c.solved,S.day.won+S.inf.won+S.surv.solved+coldSolves());
  c.noClue=Math.max(c.noClue,d[0]+i[0],b.sharp?1:0);c.quick=Math.max(c.quick,d[0]+d[1]+i[0]+i[1]);c.clutch=Math.max(c.clutch,d[5]+i[5]);
  c.deep=Math.max(c.deep,b.deep?1:0);c.v=1}
/* Record a finished case. r: {mode, win, stage (clues open), ci (color identity letters), pos (popularity rank), diff, daily: solved today's daily} */
function noteResult(r){
  if(!r.win)return;const c=S.cnt;c.solved++;
  if(r.stage===0)c.noClue++;if(r.stage<=1)c.quick++;if(r.stage>=5)c.clutch++;
  if(r.pos>1000)c.deep++;if(r.mode!=="daily"&&r.diff==="hard")c.hard++;
  const ci=normCF((r.ci||[]).join(""))||"C";if(!c.ids.includes(ci))c.ids.push(ci);
  const now=Date.now();
  if(ci.length===5&&!c.prism)c.prism=today+1;if(ci==="C"&&!c.blank)c.blank=today+1;
  if(r.wrong>=4&&!c.stubborn)c.stubborn=today+1;
  if(r.daily){const sec=86400-untilMidnight();if(sec<3600&&!c.owl)c.owl=today+1;if(untilMidnight()<300&&!c.photo)c.photo=today+1}
  return now}
/* Award any tiers reached. Returns the new ones as [{name, tier label, goal}] for the page to announce. */
function checkAchievements(){
  seedCounters();const fresh=[];
  for(const a of ACH){const got=S.ach[a.id]||[null,null,null,null],t=achTier(a);
    for(let k=0;k<t;k++)if(got[k]==null){got[k]=today+1;fresh.push({name:a.name,tier:TIERS[k],goal:a.goal(a.tiers[k])})}
    if(t)S.ach[a.id]=got}
  for(const x of SECRETS)if(S.cnt[x.id]&&!S.ach[x.id]){S.ach[x.id]=[S.cnt[x.id]];fresh.push({name:x.name,tier:"Secret",goal:x.desc})}
  if(fresh.length)save();
  return fresh}
function announce(fresh){
  if(!fresh.length)return;
  if(fresh.length>2){toast(`${fresh.length} achievements unlocked`,"See them all on your profile.");return}
  fresh.forEach((f,i)=>setTimeout(()=>toast(`Achievement: ${f.name} · ${f.tier}`,f.goal),i*3800))}

/* ---------- Shared bits of UI ---------- */
function toast(title,sub){let t=$("toast");if(!t){t=document.createElement("div");t.id="toast";t.className="toast";t.setAttribute("role","status");t.setAttribute("aria-live","polite");t.hidden=true;document.body.appendChild(t)}
  t.innerHTML=`<b>${esc(title)}</b><span>${esc(sub)}</span>`;t.hidden=false;t.classList.remove("show");void t.offsetWidth;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>{t.classList.remove("show");setTimeout(()=>{t.hidden=true},300)},3500)}
/* Vertical column chart for 0–5 clues and Lost. cols: [{n, label, pct (0–1), me}] */
function vchart(cols,axis="Hints used"){
  return `<div class="vchart" role="img" aria-label="${esc(axis)}: ${cols.map((c,i)=>`${i===6?"lost":i} ${c.label}`).join(", ")}">${cols.map((c,i)=>`<div class="vcol"><b>${esc(c.label)}</b><div class="vtrack"><div class="vbar${i===6?" lost":""}${c.n?"":" zero"}${c.me?" me":""}" style="height:${c.n?Math.max(6,Math.round(c.pct*100)):3}%"></div></div><span>${i===6?"✗":i}</span></div>`).join("")}</div><p class="vaxis">${esc(axis)} <span>(✗ = lost)</span></p>`;
}

/* ---------- Accounts (optional): sign in with Discord or Google through Supabase ----------
   SB_URL and SB_KEY (Supabase > Project Settings: the project URL and the publishable key) turn accounts on.
   Both are meant to be public. Never put the secret / service_role key here. With them empty, there is no
   sign-in at all. The Supabase library is only downloaded for people who use accounts.
   Pages react through DD hooks: auth() when the signed-in state changes, sync() when the sync state changes,
   merged() when progress from the account changed this device's copy, named() after the first sync if no name is set. */
const SB_URL="https://ldxkiiyyebajsybvdemr.supabase.co",SB_KEY="sb_publishable_IYfniBCqLmW_q3SyAAU7gA_Dm871irY";
const SB_ON=!!(SB_URL&&SB_KEY),SB_STORE="dd-auth",SB_LIB="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
const PROVIDERS=[["discord","Discord"]]; /* add ["google","Google"] once Google sign-in is set up in Supabase */
const NAME_RE=/^[A-Za-z0-9_.-][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9_.-]$/;
const DD={auth(){},sync(){},merged(){},named(){}};
let sb=null,me=null,prof=null,syncing=false,syncT=0,syncState="",syncErr="";
function sbClient(){
  return sbClient.p||(sbClient.p=new Promise((ok,no)=>{
    if(window.supabase)return ok();const sc=document.createElement("script");sc.src=SB_LIB;sc.onload=ok;sc.onerror=()=>{sbClient.p=null;no(new Error("lib"))};document.head.appendChild(sc)
  }).then(()=>sb||(sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{flowType:"pkce",storageKey:SB_STORE,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}))))}
const hasAuthStore=()=>{try{return Object.keys(localStorage).some(k=>k.startsWith(SB_STORE))}catch(e){return false}};
/* Coming back from Discord/Google: the address has ?code=… (or ?error=…). Tidy it up; return where the player started. */
function cleanUrl(){const q=new URLSearchParams(location.search);if(!q.has("code")&&!q.has("error"))return null;
  const err=q.get("error_description")||q.get("error");let back="";try{back=sessionStorage.getItem("dd-return")||"";sessionStorage.removeItem("dd-return")}catch(e){}
  const page=back.startsWith("profile")?back:"";history.replaceState(null,"",location.pathname+(page?"":back||location.hash));return {err,page}}
const siteRoot=()=>location.origin+location.pathname.replace(/[^/]*$/,"");
async function initAuth(){
  if(!SB_ON)return;
  const back=/[?&](code|error)=/.test(location.search);
  if(!back&&!hasAuthStore()){DD.auth();return}
  try{const c=await sbClient();const {data}=await c.auth.getSession();const r=cleanUrl()||{};
    if(r.err&&!data.session)toast("Sign-in didn't finish",String(r.err).slice(0,120));
    if(r.page&&data.session){location.replace(r.page);return} /* signed in from the profile page: go back there */
    c.auth.onAuthStateChange((ev,ses)=>{if(ev==="SIGNED_OUT"){me=null;prof=null;DD.auth()}else if(ses&&ses.user)me=ses.user});
    if(data.session){me=data.session.user;DD.auth();await pullAndMerge(true);if(back)toast("Signed in",prof&&prof.name?`Welcome back, ${prof.name}.`:"Your progress now syncs to your account.")}
  }catch(e){cleanUrl()}
  DD.auth()}
/* Sign-in always returns to the game's address (the one allowed in Supabase); from there it forwards to the profile if that's where it started */
async function signIn(provider,from){
  try{sessionStorage.setItem("dd-return",from||location.hash)}catch(e){}
  try{const c=await sbClient();const {error}=await c.auth.signInWithOAuth({provider,options:{redirectTo:siteRoot()}});if(error)throw error}
  catch(e){toast("Couldn't start sign-in","Check your connection and try again.")}}
async function signOut(){try{await (await sbClient()).auth.signOut()}catch(e){}me=null;prof=null;DD.auth();toast("Signed out","Your progress stays on this device.")}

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
  for(const k of CNT_KEYS)r.cnt[k]=Math.max(a.cnt[k],b.cnt[k]);
  r.cnt.ids=[...new Set([...a.cnt.ids,...b.cnt.ids])];
  for(const k of SECRET_KEYS){const x=[a.cnt[k],b.cnt[k]].filter(Boolean);if(x.length)r.cnt[k]=Math.min(...x)}
  for(const [k,v] of Object.entries(b.ach)){const m=r.ach[k]||[];r.ach[k]=[0,1,2,3].slice(0,Math.max(m.length,v.length)).map(i=>m[i]!=null&&v[i]!=null?Math.min(m[i],v[i]):m[i]!=null?m[i]:v[i]!=null?v[i]:null)}
  r.cols=normCF(a.cols+b.cols).replace("C","");r.sent=[...new Set([...a.sent,...b.sent])].sort((x,y)=>x-y).slice(-14);
  r.seen=a.seen||b.seen;if(b.pid)r.pid=b.pid; /* one player ID per account, so "How everyone did" counts you once */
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
const providerName=()=>{const pv=(me&&me.app_metadata&&me.app_metadata.provider)||"";return (PROVIDERS.find(p=>p[0]===pv)||[0,pv])[1]||"your account"};

/* Start-up shared by both pages */
rollDaily();
if(!S.pid)S.pid=newPid();
seedCounters();
save();
