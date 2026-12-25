/* Felles for spillene i hytteboka: farger, lyd, toppliste (Supabase, med lokal reserve) */
(function(){
const P = (()=>{ try{ return window.parent && window.parent!==window ? window.parent : null; }catch(_){ return null; } })();
const CFG = (()=>{ try{ return (P && P.HB_CFG) || window.HB_CFG || {}; }catch(_){ return window.HB_CFG || {}; } })();
const HB = window.HB = {};
HB.cfg = CFG;
HB.C = { navy:"#002e5a", coral:"#f15d57", gold:"#b8934a", paper:"#fbf8f1", ink:"#1f2a3d", sea:"#2c5f84", sea2:"#4a89b0", sky:"#cfe4f2", red:"#c0362c", green:"#5f8a3a" };
HB.lang = (()=>{ const q=new URLSearchParams(location.search).get("lang"); if(q) return q; try{ return (P && P.document.documentElement.lang) || "nb"; }catch(_){ return "nb"; } })();

/* ---------- engelsk (når hytteboka er satt til English) ----------
   Spillene skrives på norsk. Tekst som vises, oversettes her: eksakte tekster i DICT, mønstre i RX. */
HB.EN = HB.lang==="en";
const DICT={}, RX=[];
HB.addTr=(d,rx)=>{ Object.assign(DICT,d||{}); if(rx) RX.push(...rx); };
HB.t=s=>{ if(!HB.EN||s==null) return s; s=String(s); const k=s.trim(); if(!k) return s; if(DICT[k]!=null) return s.replace(k,DICT[k]);
  for(const [r,f] of RX){ if(r.test(k)) return s.replace(k,k.replace(r,f)); } return s; };
const ATTR=["placeholder","aria-label","title"];
const trNode=n=>{ const v=HB.t(n.data); if(v!==n.data) n.data=v; };
const walk=root=>{ if(root.nodeType===3) return trNode(root); const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let n; while((n=tw.nextNode())) trNode(n);
  const els=root.querySelectorAll?[root,...root.querySelectorAll("[placeholder],[aria-label],[title]")]:[]; els.forEach(el=>ATTR.forEach(a=>{ const v=el.getAttribute&&el.getAttribute(a); if(v){ const t=HB.t(v); if(t!==v) el.setAttribute(a,t); } })); };
if(HB.EN){ document.documentElement.lang="en";
  const go=()=>{ walk(document.body); new MutationObserver(ms=>{ for(const m of ms){ if(m.type==="characterData") trNode(m.target); else m.addedNodes.forEach(walk); } }).observe(document.body,{childList:true,subtree:true,characterData:true}); };
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",go):setTimeout(go,0); }
HB.addTr({
  "Sjømannskirkens spill":"A Seamen's Church game","Toppliste":"Leaderboard","Ditt kallenavn":"Your nickname","F.eks. Ola fra Bergen":"E.g. Sam from Oakland",
  "Henter …":"Loading …","Ingen har spilt ennå. Bli den første!":"Nobody has played yet. Be the first!","Lagret på denne enheten.":"Saved on this device.","Lagrer …":"Saving …",
  "Start":"Start","Spill igjen":"Play again","Tilbake til boka":"Back to the book","Tilbake":"Back","Prøv igjen":"Try again","Anonym":"Anonymous","Lukk spillet":"Close the game"
},[[/^Lagre (.+) poeng$/,"Save $1 points"],[/^([\d\s\u00a0\u202f,.]+) poeng$/,"$1 points"]]);

/* ---------- lyd (Web Audio, ingen filer) ---------- */
let AC=null;
/* Lyd på iPhone: uten «playback» demper telefonen all lyd herfra når den står på lydløs. Etter låst skjerm, anrop eller bytte av app
   kan lyden også stå som «interrupted», så den vekkes på nytt ved neste trykk. touchend og click er med fordi pointerdown ikke teller som trykk på iPhone. */
const lydPaa=hent=>{ const vekk=()=>{ try{ if(navigator.audioSession&&navigator.audioSession.type!=="playback") navigator.audioSession.type="playback"; }catch(_){} const a=hent(); if(a&&a.state!=="running"&&a.state!=="closed"){ const l=a.resume(); l&&l.catch&&l.catch(()=>{}); } };
  ["pointerdown","touchend","click","keydown"].forEach(n=>addEventListener(n,vekk,{capture:true,passive:true}));
  document.addEventListener("visibilitychange",()=>{ const a=hent(); if(!a||a.state==="closed") return; const l=document.hidden?a.suspend():a.resume(); l&&l.catch&&l.catch(()=>{}); }); };
lydPaa(()=>AC);
HB.audio = ()=>{ if(!AC){ try{ AC=new (window.AudioContext||window.webkitAudioContext)(); }catch(_){ AC=null; } } if(AC && AC.state!=="running" && !document.hidden){ const l=AC.resume(); l&&l.catch&&l.catch(()=>{}); } return AC; };
/* felles utgang: litt romklang og en myk begrenser, så alt høres ut som det er i samme rom */
HB.ut = ()=>{ const a=HB.audio(); if(!a) return null; if(!a._ut){ const inn=a.createGain(), k=a.createDynamicsCompressor(), rom=a.createConvolver(), rg=a.createGain(), n=Math.floor(a.sampleRate*1.5), b=a.createBuffer(2,n,a.sampleRate); for(let c=0;c<2;c++){ const d=b.getChannelData(c); let l=0; for(let i=0;i<n;i++){ const t=i/n, w=Math.random()*2-1; l+=(w-l)*(.55-.42*t); d[i]=l*Math.pow(1-t,3.2)*(i<600?i/600:1); } } rom.buffer=b; rg.gain.value=.55; k.threshold.value=-14; k.ratio.value=5; k.attack.value=.004; k.release.value=.18; inn.connect(k); inn.connect(rom); rom.connect(rg).connect(k); k.connect(a.destination); a._ut=inn; } return a._ut; };
HB.muted = localStorage.getItem("hb-mute")==="1";
HB.setMute = m=>{ HB.muted=m; localStorage.setItem("hb-mute",m?"1":"0"); };
HB.tone = (f, d=.15, type="sine", vol=.18, when=0, glide=0)=>{
  const a=HB.audio(); if(!a||HB.muted) return; const t=a.currentTime+when;
  const o=a.createOscillator(), g=a.createGain(); o.type=type; o.frequency.setValueAtTime(f,t); if(glide) o.frequency.exponentialRampToValueAtTime(Math.max(30,f*glide),t+d);
  g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+.012); g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  o.connect(g).connect(HB.ut()); o.start(t); o.stop(t+d+.05);
};
HB.noise = (d=.12, vol=.15, when=0, hp=800)=>{
  const a=HB.audio(); if(!a||HB.muted) return; const t=a.currentTime+when;
  const b=a.createBuffer(1, Math.max(1,a.sampleRate*d|0), a.sampleRate), ch=b.getChannelData(0); for(let i=0;i<ch.length;i++) ch[i]=(Math.random()*2-1)*(1-i/ch.length);
  const s=a.createBufferSource(); s.buffer=b; const f=a.createBiquadFilter(); f.type="highpass"; f.frequency.value=hp; const g=a.createGain(); g.gain.value=vol;
  s.connect(f).connect(g).connect(HB.ut()); s.start(t);
};
HB.sfx = {
  click:()=>HB.tone(880,.06,"triangle",.1),
  good:()=>{ HB.tone(660,.1,"triangle",.14); HB.tone(990,.14,"triangle",.14,.08); },
  great:()=>{ [523,659,784,1047].forEach((f,i)=>HB.tone(f,.16,"triangle",.14,i*.07)); },
  bad:()=>{ HB.tone(220,.22,"sawtooth",.08,0,.6); },
  pop:()=>HB.tone(500,.08,"sine",.16,0,1.8),
  coin:()=>{ HB.tone(1320,.06,"square",.06); HB.tone(1760,.12,"square",.06,.05); },
};

/* kort vibrasjon på mobil (virker på Android, iPhone ignorerer den) */
HB.buzz = ms=>{ try{ if(!HB.muted && navigator.vibrate) navigator.vibrate(ms); }catch(_){} };

/* ---------- toppliste ---------- */
const LKEY = g=>"hb-top-"+g;
const local = g=>{ try{ return JSON.parse(localStorage.getItem(LKEY(g))||"[]"); }catch(_){ return []; } };
const H = extra=>{ const b={apikey:CFG.supabaseKey}; if(CFG.supabaseKey && !String(CFG.supabaseKey).startsWith("sb_")) b.Authorization="Bearer "+CFG.supabaseKey; return Object.assign(b,extra||{}); };
HB.top = {
  online: !!(CFG.supabaseUrl && CFG.supabaseKey),
  async list(game, n=10){
    if(this.online){ try{ const r=await fetch(`${CFG.supabaseUrl}/rest/v1/scores?select=name,score,created_at&game=eq.${encodeURIComponent(game)}&order=score.desc,created_at.asc&limit=${n}`,{headers:H()}); if(r.ok) return {rows:await r.json(), online:true}; }catch(_){} }
    return {rows: local(game).sort((a,b)=>b.score-a.score).slice(0,n), online:false};
  },
  async add(game, name, score){
    name=String(name||"").trim().slice(0,20)||(HB.EN?"Anonymous":"Anonym"); score=Math.max(0,Math.round(score));
    const L=local(game); L.push({name,score,created_at:new Date().toISOString()}); L.sort((a,b)=>b.score-a.score); localStorage.setItem(LKEY(game),JSON.stringify(L.slice(0,50)));
    if(this.online){ try{ const r=await fetch(`${CFG.supabaseUrl}/rest/v1/scores`,{method:"POST",headers:H({"Content-Type":"application/json",Prefer:"return=minimal"}),body:JSON.stringify({game,name,score})}); return r.ok; }catch(_){ return false; } }
    return false;
  }
};
HB.name = ()=>localStorage.getItem("hb-nick")||"";
HB.setName = n=>localStorage.setItem("hb-nick",String(n).slice(0,20));

/* topplistepanel: viser lista og lar spilleren legge inn kallenavn */
HB.showTop = async (game, score, el, opts={})=>{
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  el.innerHTML = `<div class="hb-top"><h3>${opts.title||"Toppliste"}</h3>
    ${score!=null?`<form class="hb-nick"><label>Ditt kallenavn</label><div><input maxlength="20" required value="${esc(HB.name())}" placeholder="F.eks. Ola fra Bergen"><button>Lagre ${esc(score)} poeng</button></div></form>`:""}
    <ol class="hb-list"><li class="muted">Henter …</li></ol></div>`;
  const fill=async(hl)=>{ const {rows,online}=await HB.top.list(game,10);
    el.querySelector(".hb-list").innerHTML = rows.length ? rows.map((r,i)=>`<li class="${hl&&r.name===hl.name&&r.score===hl.score?"me":""}"><span class="n">${i+1}</span><span class="w">${esc(r.name)}</span><b>${esc(r.score)}</b></li>`).join("") : `<li class="muted">Ingen har spilt ennå. Bli den første!</li>`;
    if(!online) el.querySelector(".hb-list").insertAdjacentHTML("afterend",`<p class="muted small">Lagret på denne enheten.</p>`); };
  fill();
  const f=el.querySelector(".hb-nick"); if(f) f.addEventListener("submit",async e=>{ e.preventDefault(); const n=f.querySelector("input").value; HB.setName(n); f.querySelector("button").disabled=true; f.querySelector("button").textContent="Lagrer …"; await HB.top.add(game,n,score); f.remove(); fill({name:n.trim().slice(0,20),score:Math.round(score)}); });
};

/* lydknapp øverst til høyre i alle spill */
(()=>{ const ico=m=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${m?'<path d="M17 9l5 6M22 9l-5 6"/>':'<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`;
  const add=()=>{ const h=document.querySelector(".hud"); if(!h||h.querySelector(".mute")) return; const b=document.createElement("button"); b.className="pill mute"; b.style.cssText="border:0;display:grid;place-items:center;padding:7px 9px";
    const upd=()=>{ b.innerHTML=ico(HB.muted); b.setAttribute("aria-label",HB.EN?(HB.muted?"Sound on":"Sound off"):(HB.muted?"Slå på lyden":"Slå av lyden")); }; upd();
    b.onclick=e=>{ e.stopPropagation(); HB.setMute(!HB.muted); upd(); if(!HB.muted) HB.sfx.click(); }; h.appendChild(b); };
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",add):add(); })();

/* lukk spillet (forelder lytter) */
HB.close = ()=>{ try{ P && P.postMessage({hbGame:"close"},"*"); }catch(_){} };

/* liten hjelper for skarpe lerreter */
/* linja øverst (poeng, tid …) skal alltid få plass, også med store tall på smale skjermer */
HB.hudPass = ()=>{ const h=document.querySelector(".hud"); if(!h||h._pass) return; h._pass=1; let v=0, nk=""; const pass=()=>{ v=0; const k=innerWidth+"|"+[...h.children].map(e=>e.textContent.length+(e.hidden?"h":"")).join(); if(k===nk) return; nk=k; const bredt=()=>{ const P=[...h.children].filter(e=>e.offsetWidth&&!e.classList.contains("grow")); const s=P[P.length-1]; return s&&s.getBoundingClientRect().right>h.getBoundingClientRect().right-2; }; h.removeAttribute("data-t"); for(let t=1;t<4&&bredt();t++) h.dataset.t=t; }, snart=()=>{ if(!v) v=requestAnimationFrame(pass); };
  addEventListener("resize",snart); new MutationObserver(snart).observe(h,{childList:true,characterData:true,subtree:true}); document.fonts&&document.fonts.ready&&document.fonts.ready.then(()=>{ nk=""; snart(); }); pass(); };
document.readyState==="loading"?document.addEventListener("DOMContentLoaded",HB.hudPass):HB.hudPass();
HB.canvas = (cv, onResize)=>{ const ctx=cv.getContext("2d"); const fit=()=>{ const r=cv.getBoundingClientRect(), d=Math.min(2,window.devicePixelRatio||1); cv.width=Math.round(r.width*d); cv.height=Math.round(r.height*d); ctx.setTransform(d,0,0,d,0,0); onResize&&onResize(r.width,r.height); }; addEventListener("resize",fit); fit(); return ctx; };
HB.rr = (ctx,x,y,w,h,r)=>{ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); };

/* ---------- lasting av 3D-spillene: en liten scene teller ned ---------- */
HB.webgl = ()=>{ try{ return !!document.createElement("canvas").getContext("webgl2"); }catch(_){ return false; } };
HB.addTr({"Laster …":"Loading …","Klar!":"Ready!","Noe gikk galt under lastingen.":"Something went wrong while loading."});
/* All bevegelse er transform/opacity i CSS, så den går jevnt på skjermkortet selv om siden jobber tungt.
   Scenen (HB.maskot) har: html, css, ikon (svg som kjører på linja), fl/en (tekst med {n}), takt (sekunder per slag) og start(el) som gir {tall(n,første), fart(x), slutt(), vent()}. vent() = true holder igjen de tre siste tallene.
   Valgfritt: est (antatt lastetid i sekunder), rest (høyeste tall når alt er lastet), slutt (ms fra «Klar!» til scenen toner ut) klokke(f) (kall f når tellingen skal regnes fra nå), og hopp (trykk hopper over når alt er lastet).
   styr(sett,ferdig,klar) = scenen teller selv (for eksempel etter en film): sett(k) viser tallet k, ferdig() avslutter så snart alt er lastet, og klar() sier om alt er lastet. hoppover() kalles før trykk avslutter.
   Elementer med klassen «takt» gir slagene: hver gang animasjonen deres begynner på nytt, kan tallet gå ned. */
HB.laster = (tittel,mk)=>{ mk=mk||HB.maskot; const ro=matchMedia("(prefers-reduced-motion: reduce)").matches, d=document.createElement("div"); d.className="laster mk mk-"+mk.navn+(ro?" ro":"");
  const st=document.createElement("style"); st.textContent=mk.css; d.innerHTML=`<div class="mk-s" aria-hidden="true">${mk.html}</div><h1></h1><div class="mk-u"><p class="mk-p" role="status"></p><div class="mk-l" aria-hidden="true"><div class="mk-b"><i></i></div><div class="mk-i"><span>${mk.ikon}</span></div></div></div>`; d.prepend(st); d.querySelector("h1").textContent=tittel; document.body.appendChild(d);
  const V=mk.start(d.querySelector(".mk-s"),ro), p=d.querySelector(".mk-p"), T=mk.takt, nok="hb-last-"+(location.pathname.split("/").pop()||"spill"), na=()=>performance.now()/1000, t0=na(); let v=0,n=0,klar=0,husk=0,sist=t0,ute=0,lofte=null,ferdigF=null; try{ husk=+localStorage.getItem(nok)||0; }catch(_){}
  /* linja går av seg selv mot 94 % på den tiden lastingen pleier å ta, og justerer farten etter det som faktisk er lastet */
  const est=Math.max(1.6,Math.min(20,husk||mk.est||6)), KF=(a,b)=>[[{transform:`scaleX(${a})`},{transform:`scaleX(${b})`}],[{transform:`translateX(${a*100}%)`},{transform:`translateX(${b*100}%)`}]], bi=d.querySelector(".mk-b i"), ii=d.querySelector(".mk-i"); let P0=.02, AN=[bi,ii].map((e,i)=>e.animate(KF(P0,.94)[i],{duration:est*1000,easing:"cubic-bezier(.3,.35,.55,1)",fill:"both"}));
  const der=()=>{ const f=AN[0].effect.getComputedTiming().progress; return f==null?P0:P0+(.94-P0)*f; };
  const vis=k=>{ p.textContent=k>0?HB.t(k===1?mk.en:mk.fl).replace("{n}",k):HB.t("Klar!"); };
  V.klokke&&V.klokke(()=>{ sist=na(); }); n=Math.max(3,Math.min(9,Math.round(est/T))); V.tall(n,true); vis(n); const N=n;
  const slutt=()=>{ if(ute) return; ute=1; clearInterval(ur); V.tall(0); vis(0); d.classList.add("klar"); setTimeout(()=>{ d.classList.add("av"); setTimeout(()=>{ d.remove(); V.slutt&&V.slutt(); },mk.slutt?850:700); ferdigF&&ferdigF(); },ro?150:mk.slutt||420); };
  let filmslutt=0; if(V.styr) V.styr(k=>{ if(!ute&&k!==n){ n=k; V.tall(k); vis(k); } },()=>{ filmslutt=1; if(klar) slutt(); },()=>klar);
  const slag=()=>{ if(V.styr) return; if(ute||(mk.rest&&na()-sist<T*.62)) return; sist=na(); if(V.vent&&n<=3&&V.vent()) return; if(klar){ n--; if(n<=0) return slutt(); V.tall(n); vis(n); return; } const m=Math.max(1,Math.ceil(N*(1-der()/.96))); if(m<n){ n--; V.tall(n); vis(n); } };
  d.addEventListener("animationiteration",e=>{ if(e.target.classList.contains("takt")) slag(); });
  const ur=setInterval(()=>{ const t=na(); if(t-sist>T*1.7/(klar?2.4:1)) slag(); if(!klar&&v>.05){ const r=Math.max(.35,Math.min(2.2,1+(v-der())*2.2)); AN.forEach(a=>{ if(a.updatePlaybackRate) a.updatePlaybackRate(r); }); } },200);
  return { sett(f){ v=Math.max(v,f); }, feil(){ clearInterval(ur); p.textContent=HB.t("Noe gikk galt under lastingen."); }, ferdig(){ if(klar) return lofte; klar=1; try{ localStorage.setItem(nok,Math.min(20,na()-t0).toFixed(1)); }catch(_){} const a=der(); AN.forEach((x,i)=>{ x.cancel(); }); [bi,ii].forEach((e,i)=>e.animate(KF(a,1)[i],{duration:650,easing:"cubic-bezier(.3,.7,.3,1)",fill:"both"})); if(!V.styr&&n>(mk.rest||2)){ n=mk.rest||2; } if(mk.hopp) d.addEventListener("click",()=>{ if(!ute) V.hoppover?V.hoppover(slutt):slutt(); }); if(filmslutt) setTimeout(slutt,0); d.classList.add("lastet"); V.fart(2.4); return lofte=new Promise(j=>{ ferdigF=j; if(ro) slutt(); }); } }; };
/* Modellpakkene er store. De hentes og pakkes ut i en egen tråd, så verken lasteskjermen eller spillet hakker imens.
   Går ikke det (for eksempel når siden er åpnet rett fra en mappe), hentes de som vanlige skript. */
const traad=(()=>{ let W=null, nr=0; const V={};
  const kode=()=>{ const b64=s=>{ if(Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b=atob(s),n=b.length,a=new Uint8Array(n); for(let i=0;i<n;i++) a[i]=b.charCodeAt(i); return a; };
    onmessage=async e=>{ const {id,u}=e.data; try{ const r=await fetch(u); if(!r.ok) throw new Error("status "+r.status); const s=await r.text(), i=s.indexOf(']='), k=JSON.parse(s.slice(s.lastIndexOf('[',i)+1,i)), P=JSON.parse(s.slice(i+2).trim().replace(/;$/,"")), flytt=[];
      if(P.b){ P.b=b64(P.b).buffer; flytt.push(P.b); } for(const n in P.tex||{}){ const t=P.tex[n], c=t.u.indexOf(","); t.u=await createImageBitmap(new Blob([b64(t.u.slice(c+1))],{type:t.u.slice(5,c).split(";")[0]}),{premultiplyAlpha:"none",colorSpaceConversion:"none"}); flytt.push(t.u); }
      postMessage({id,k,P},flytt); }catch(f){ postMessage({id,feil:String(f)}); } }; };
  const av=()=>{ W=false; for(const i in V){ V[i][1](new Error("tråd")); delete V[i]; } };
  return f=>new Promise((ja,nei)=>{ if(W===null) try{ if(!/^http/.test(location.protocol)||typeof createImageBitmap!=="function") throw 0; W=new Worker(URL.createObjectURL(new Blob(["("+kode+")()"],{type:"text/javascript"}))); W.onerror=av; W.onmessage=e=>{ const d=e.data, v=V[d.id]; if(!v) return; delete V[d.id]; d.feil?v[1](new Error(d.feil)):v[0](d); }; }catch(_){ W=false; }
    if(!W) return nei(new Error("uten tråd")); V[++nr]=[ja,nei]; W.postMessage({id:nr,u:new URL(f,location.href).href}); }); })();
const iTraad=f=>/^lib\/(?!motor|himmel)/.test(f);
HB.hent = async(filer,fr)=>{ let n=0; const ett=()=>{ n++; fr&&fr(n/filer.length); }; const M3=window.M3D=window.M3D||{};
  await Promise.all([...filer.filter(iTraad).map(f=>traad(f).then(d=>{ if(!M3[d.k]) M3[d.k]=d.P; ett(); },()=>skript([f]).then(ett))),...(filer.some(f=>!iTraad(f))?[skript(filer.filter(f=>!iTraad(f)),ett)]:[])]); };
const skript = (filer,fr)=>new Promise((ja,nei)=>{ let n=0; if(!filer.length) return ja(); filer.forEach(f=>{ const s=document.createElement("script"); s.src=f; s.async=false; s.onload=()=>{ n++; fr&&fr(); if(n===filer.length) ja(); }; s.onerror=()=>nei(new Error("fikk ikke "+f)); document.head.appendChild(s); }); });
})();
