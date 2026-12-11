'use strict';
{
/* ================= basics ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const SH=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],FL=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const NAT=new Set([0,2,4,5,7,9,11]);
const OPEN=[64,59,55,50,45,40],SN=['high E','B','G','D','A','low E'],SNUM=['1st','2nd','3rd','4th','5th','6th'];
const pcOf=(s,f)=>(OPEN[s]+f)%12,key=c=>c.s+'-'+c.f;
const nm=(pc,as)=>NAT.has(pc)?SH[pc]:(as==='flat'?FL[pc]:SH[pc]);
const both=pc=>NAT.has(pc)?SH[pc]:SH[pc]+'/'+FL[pc];
const rnd=n=>Math.floor(Math.random()*n),pick=a=>a[rnd(a.length)];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const median=a=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const fmt=ms=>(ms/1000).toFixed(1)+'s',fmt2=ms=>(ms/1000).toFixed(2)+'s';
const money=n=>'$'+n.toLocaleString('en-US');
const today=(o=0)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const dayNo=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5)};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ALL=[0,1,2,3,4,5];

const PH=[
 {t:'Open strings',d:'Name the six open strings — the anchors for everything else.',st:ALL,f0:0,f1:0,acc:0,n:12,only:'name'},
 {t:'Low E & A, frets 0–5',d:'Natural notes in first position on the two root strings.',st:[4,5],f0:0,f1:5,acc:0},
 {t:'Low E & A, whole neck',d:'Naturals from the nut to the 12th fret on the root strings.',st:[4,5],f0:0,f1:12,acc:0},
 {t:'D & G strings',d:'Natural notes, frets 0–12.',st:[2,3],f0:0,f1:12,acc:0},
 {t:'B & high E strings',d:'Natural notes, frets 0–12 on the top two strings.',st:[0,1],f0:0,f1:12,acc:0},
 {t:'Whole-neck naturals',d:'Every natural note on all six strings, frets 0–12.',st:ALL,f0:0,f1:12,acc:0},
 {t:'Sharps & flats on E & A',d:'Add the in-between notes on the root strings.',st:[4,5],f0:0,f1:12,acc:1},
 {t:'Every note, frets 0–12',d:'The full chromatic neck up to the 12th fret.',st:ALL,f0:0,f1:12,acc:1},
 {t:'Upper neck naturals',d:'Frets 12–19 — the same notes as 0–7, an octave up.',st:ALL,f0:12,f1:19,acc:0},
 {t:'Upper neck, every note',d:'All twelve notes from fret 12 to 24.',st:ALL,f0:12,f1:24,acc:1},
 {t:'Stage ready',d:'The whole neck, frets 0–24, at 0.8 seconds.',st:ALL,f0:0,f1:24,acc:1,tgt:800}
];
const poolFor=ph=>{const P=PH[ph],o=[];for(const s of P.st)for(let f=P.f0;f<=P.f1;f++){if(P.acc||NAT.has(pcOf(s,f)))o.push({s,f})}return o};

/* ================= state ================= */
const KEY='fretreflex.v1';
const DEF={v:2,cells:{},unlocked:0,phase:0,mode:'mix',ps:{},best:{blitz:0,tempo:0,money:0,songs:{}},streak:{n:0,last:''},
 settings:{target:1200,vol:70,haptics:true,pitch:true,lefty:false,names:'both',mic:false,zoom:true,goal:200,name:'',online:false},
 xp:0,dxp:{d:'',x:0,hit:false},badges:{},ivs:{},daily:{},lessons:{},placed:false,onb:false,
 stats:{run:0,bestRun:0,sessions:0,mic:0,duels:0,perfectSong:0,shapes90:0}};
let S;
function load(){let o=null;try{o=JSON.parse(localStorage.getItem(KEY))}catch(e){}S=Object.assign(structuredClone(DEF),o||{});
 for(const k of['settings','best','stats','dxp','streak'])S[k]=Object.assign(structuredClone(DEF[k]),(o&&o[k])||{});
 S.best.songs=S.best.songs||{};S.unlocked=clamp(S.unlocked|0,0,PH.length-1);S.phase=clamp(S.phase|0,0,S.unlocked)}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
load();
const T0=()=>S.settings.target,tgtOf=ph=>PH[ph]&&PH[ph].tgt?Math.min(PH[ph].tgt,T0()):T0();
const asName=()=>S.settings.names==='both'?(Math.random()<.5?'sharp':'flat'):S.settings.names;
const INT=[0,1,2,4,7,15,30];

/* ================= sound: soft, low-passed, never clicky ================= */
let AC=null,MG=null;
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3400;const cp=AC.createDynamicsCompressor();cp.threshold.value=-20;cp.ratio.value=4;MG=AC.createGain();MG.gain.value=S.settings.vol/100*.9;MG.connect(lp);lp.connect(cp);cp.connect(AC.destination)}catch(e){AC=null}}if(AC&&AC.state==='suspended')AC.resume();return AC}
const hz=m=>440*Math.pow(2,(m-69)/12);
function tone(f,{t=0,dur=.3,type='sine',g=.2,atk=.014,lp=0,glide=0}={}){const a=ac();if(!a||!S.settings.vol)return;const t0=a.currentTime+t+.005,o=a.createOscillator(),v=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t0+dur);v.gain.setValueAtTime(0,t0);v.gain.linearRampToValueAtTime(g,t0+atk);v.gain.exponentialRampToValueAtTime(.0001,t0+dur);let n=o;if(lp){const fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.value=lp;o.connect(fl);n=fl}n.connect(v);v.connect(MG);o.start(t0);o.stop(t0+dur+.05)}
const pluck=(m,t=0,force)=>{if(!S.settings.pitch&&!force)return;const f=hz(m<52?m+12:m);tone(f,{t,dur:1.3,type:'triangle',g:.2,atk:.008,lp:Math.min(2600,f*5)});tone(f*2,{t,dur:.7,g:.05,atk:.008})};
const SFX={
 tap:()=>tone(540,{dur:.09,g:.045,atk:.01}),
 good:fast=>{tone(hz(76),{dur:.32,g:.1});tone(hz(80),{t:.06,dur:.36,g:.1});if(fast)tone(hz(83),{t:.12,dur:.5,g:.09})},
 bad:()=>{tone(220,{dur:.36,type:'triangle',g:.13,lp:650,glide:170});tone(175,{t:.09,dur:.4,type:'triangle',g:.1,lp:550,glide:140})},
 tick:acc=>tone(acc?740:560,{dur:.07,g:acc?.08:.05,atk:.006,lp:1600}),
 lock:()=>[45,52,57,61].forEach(m=>tone(hz(m),{dur:1.7,g:.06,atk:.55,type:'triangle',lp:900})),
 win:()=>[72,76,79,84].forEach((m,i)=>tone(hz(m),{t:i*.09,dur:.6,g:.09})),
 lose:()=>[57,53,50,45].forEach((m,i)=>tone(hz(m),{t:i*.17,dur:.65,type:'triangle',g:.11,lp:800})),
 fan:()=>[60,64,67,72,76,79,84,88].forEach((m,i)=>tone(hz(m),{t:i*.1,dur:1,g:.08})),
 chime:()=>{tone(hz(84),{dur:.7,g:.06});tone(hz(91),{t:.08,dur:.8,g:.05})},
 clock:()=>tone(420,{dur:.08,g:.035,atk:.01,lp:1200})
};

/* ================= haptics (Android vibrate, iOS Safari switch trick) ================= */
const hapL=document.createElement('label');hapL.setAttribute('aria-hidden','true');hapL.style.cssText='position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';
const hapI=document.createElement('input');hapI.type='checkbox';hapI.setAttribute('switch','');hapI.tabIndex=-1;hapL.appendChild(hapI);document.body.appendChild(hapL);
function buzz(p){if(!S.settings.haptics)return;try{if(navigator.vibrate&&navigator.vibrate(p))return}catch(e){}const n=Array.isArray(p)?Math.ceil(p.length/2):1;for(let k=0;k<n;k++)setTimeout(()=>{try{hapL.click()}catch(e){}},k*110)}
const HAP={tap:()=>buzz(8),good:()=>buzz(14),bad:()=>buzz([28,70,28]),big:()=>buzz([20,50,20,50,45])};

/* ================= Pip the pick ================= */
const MOUTH={happy:'<path d="M38 60Q50 72 62 60" stroke="#123a2d" stroke-width="4.5" fill="none" stroke-linecap="round"/>',wow:'<ellipse cx="50" cy="64" rx="6" ry="7.5" fill="#123a2d"/>',oops:'<path d="M37 65Q43.5 58 50 65T63 65" stroke="#123a2d" stroke-width="4.5" fill="none" stroke-linecap="round"/>',think:'<path d="M42 64h16" stroke="#123a2d" stroke-width="4.5" stroke-linecap="round"/>'};
const pip=(m='happy')=>`<svg class="pip" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 5C80 5 97 17 95 39C93 63 67 92 50 96C33 92 7 63 5 39C3 17 20 5 50 5Z" fill="#43e5b4"/><path d="M50 5C80 5 97 17 95 39C94 46 92 52 88 58C82 34 58 18 20 14C28 8 39 5 50 5Z" fill="#fff" opacity=".2"/><circle cx="35" cy="42" r="9.5" fill="#fff"/><circle cx="65" cy="42" r="9.5" fill="#fff"/><circle cx="${m==='think'?38:36}" cy="${m==='think'?40:43}" r="5" fill="#123a2d"/><circle cx="${m==='think'?68:66}" cy="${m==='think'?40:43}" r="5" fill="#123a2d"/><circle cx="37.5" cy="41" r="1.6" fill="#fff"/><circle cx="67.5" cy="41" r="1.6" fill="#fff"/><circle cx="24" cy="56" r="5.5" fill="#ff7b6e" opacity=".55"/><circle cx="76" cy="56" r="5.5" fill="#ff7b6e" opacity=".55"/>${MOUTH[m]||MOUTH.happy}</svg>`;
const ring=(p,col='#78c0ff')=>`<svg class="ring" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="24" fill="none" stroke="#ffffff14" stroke-width="4.5"/><circle cx="27" cy="27" r="24" fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="150.8" stroke-dashoffset="${150.8*(1-clamp(p,0,1))}"/></svg>`;

/* ================= fretboard ================= */
const INL=[3,5,7,9,15,17,19,21],DBL=[12,24];
function Board(host,{minF=0,maxF=12,small=false}={}){
 const open=minF===0,cols=open?maxF:maxF-minF+1,big=!small&&cols>8,k=big?1.3:1,fw=60,ow=open?46:16,rh=small?36:big?54:42,top=12,bot=small?22:big?32:26,pr=6,W=ow+cols*fw+pr,H=top+6*rh+bot,L=S.settings.lefty;
 const X=x=>L?W-x:x,span=(a,b)=>{const p=X(a),q=X(b);return[Math.min(p,q),Math.abs(q-p)]};
 const col=f=>open?f-1:f-minF,has=f=>f>=minF&&f<=maxF;
 const cx=f=>X(open&&f===0?ow/2:ow+(col(f)+.5)*fw),cy=s=>top+s*rh+rh/2,r=(small?14:17)*k;
 let h=`<svg class="board" style="--fs:${15*k}px;--nf:${13*k}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="Guitar fretboard, frets ${minF} to ${maxF}">`;
 const[bx,bw]=span(ow,ow+cols*fw);h+=`<rect x="${bx}" y="${top}" width="${bw}" height="${6*rh}" rx="6" fill="url(#wood)"/>`;
 if(open){const[ox,owd]=span(2,ow-4);h+=`<rect x="${ox}" y="${top}" width="${owd}" height="${6*rh}" rx="8" fill="#ffffff08"/>`;const[nx]=span(ow-6,ow);h+=`<rect x="${nx}" y="${top-3}" width="6" height="${6*rh+6}" rx="2" fill="#efe6d6"/>`}
 for(let c=open?1:0;c<=cols;c++){const x=X(ow+c*fw);h+=`<line class="fret" x1="${x}" x2="${x}" y1="${top}" y2="${top+6*rh}"/>`}
 for(const f of INL)if(has(f))h+=`<circle class="inlay" cx="${cx(f)}" cy="${top+3*rh}" r="7"/>`;
 for(const f of DBL)if(has(f))h+=`<circle class="inlay" cx="${cx(f)}" cy="${top+2*rh}" r="7"/><circle class="inlay" cx="${cx(f)}" cy="${top+4*rh}" r="7"/>`;
 const[sx,sw]=span(open?4:0,ow+cols*fw);
 for(let s=0;s<6;s++)h+=`<line class="str" x1="${sx}" x2="${sx+sw}" y1="${cy(s)}" y2="${cy(s)}" stroke-width="${[1.3,1.7,2.2,2.8,3.4,4][s]}"/>`;
 for(let f=minF;f<=maxF;f++)h+=`<text class="fn${INL.includes(f)||DBL.includes(f)?' m':''}" x="${cx(f)}" y="${H-5}">${f}</text>`;
 h+='<g class="hl"></g></svg>';host.innerHTML=h;
 const svg=host.querySelector('svg'),hl=svg.querySelector('.hl');
 return{svg,minF,maxF,has,set:x=>{hl.innerHTML=x},
  at(e){const m=svg.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());const x=L?W-p.x:p.x;
   const f=x<ow?minF:open?clamp(Math.floor((x-ow)/fw)+1,1,maxF):clamp(minF+Math.floor((x-ow)/fw),minF,maxF);return{f,s:clamp(Math.floor((p.y-top)/rh),0,5)}},
  dot:(s,f,cls='',t='',fill)=>has(f)?`<g class="dot ${cls}" transform="translate(${cx(f)} ${cy(s)})"><circle r="${r}"${fill?` style="fill:${fill}"`:''}/>${t?`<text dy="${5.5*k}">${t}</text>`:''}</g>`:'',
  glow:s=>`<rect class="sglow" x="${sx}" y="${cy(s)-rh/2+4}" width="${sw}" height="${rh-8}" rx="${(rh-8)/2}"/>`,
  line:(a,b,cls)=>has(a.f)&&has(b.f)?`<line class="${cls}" x1="${cx(a.f)}" y1="${cy(a.s)}" x2="${cx(b.f)}" y2="${cy(b.s)}"/>`:''};
}
const portrait=()=>innerWidth<640&&innerHeight>innerWidth;
function winFor(lo,hi,f){const mx=S.settings.zoom&&portrait()?7:12;if(hi-lo<=mx)return[lo,Math.max(hi,lo+5)];
 const a=Math.max(lo,f-mx),b=Math.min(f,hi-mx),w0=a<=b?a+rnd(b-a+1):clamp(f-3,lo,hi-mx);return[w0,w0+mx]}
const lerp=(a,b,t)=>{const p=x=>[1,3,5].map(i=>parseInt(x.substr(i,2),16)),A=p(a),B=p(b);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const heat=ema=>{const r=ema/T0();return r<=1?'#43e5b4':r<=1.8?lerp('#43e5b4','#ffcf5c',(r-1)/.8):lerp('#ffcf5c','#ff7b6e',clamp((r-1.8)/1.2,0,1))};
function buildPad(el,acc){const nat=[0,2,4,5,7,9,11],shp={1:2,3:4,6:8,8:10,10:12};
 let h=nat.map((pc,i)=>`<button class="k" data-pc="${pc}" style="grid-column:${i*2+1}/span 2">${SH[pc]}</button>`).join('');
 if(acc)h+=Object.entries(shp).map(([pc,c])=>`<button class="k sh" data-pc="${pc}" style="grid-column:${c}/span 2">${SH[pc]}<br>${FL[pc]}</button>`).join('');
 el.innerHTML=h;el.classList.toggle('na',!acc)}

/* ================= XP, levels, badges, toasts ================= */
const lvlFrom=xp=>{let L=1;while(xp>=50*L*(L+1))L++;return L},lvlBase=L=>50*(L-1)*L;
function dayXP(){if(S.dxp.d!==today())S.dxp={d:today(),x:0,hit:false};return S.dxp}
function gainXP(n){if(n<=0)return;const L0=lvlFrom(S.xp);S.xp+=n;const d=dayXP();d.x+=n;floatXP(n);
 if(lvlFrom(S.xp)>L0)toast(`Level ${lvlFrom(S.xp)}!`,'New level reached — keep that neck warm.');
 if(!d.hit&&d.x>=S.settings.goal){d.hit=true;toast('Daily goal reached',`${S.settings.goal} XP today. Nice work.`)}}
function floatXP(n){if($('#play').hidden)return;const e=document.createElement('div');e.className='xpf';e.textContent='+'+n+' XP';document.body.appendChild(e);setTimeout(()=>e.remove(),900)}
const reflexCount=()=>Object.values(S.cells).filter(c=>c.ema<=T0()&&c.box>=2).length;
const BADGES=[
 ['first','First steps','Finish any session',()=>S.stats.sessions>=1],
 ['placed','Placed','Complete the placement test',()=>S.placed],
 ['run10','In the zone','10 reflex answers in a row',()=>S.stats.bestRun>=10],
 ['run25','Autopilot','25 reflex answers in a row',()=>S.stats.bestRun>=25],
 ['p3','Root strings','Unlock phase 4',()=>S.unlocked>=3],
 ['p6','Natural talent','Unlock phase 7',()=>S.unlocked>=6],
 ['p8','Up the neck','Unlock the upper-neck phases',()=>S.unlocked>=8],
 ['stage','Stage ready','Pass the final phase',()=>!!(S.ps[PH.length-1]&&S.ps[PH.length-1].pass)],
 ['streak7','Week warrior','7-day streak',()=>S.streak.n>=7],
 ['streak30','Habit formed','30-day streak',()=>S.streak.n>=30],
 ['blitz30','Lightning fingers','30 or more in Blitz 60',()=>S.best.blitz>=30],
 ['tempo100','Shredder','Reach 100 BPM in Tempo run',()=>S.best.tempo>=100],
 ['song','Encore','Play a song with 100% accuracy',()=>S.stats.perfectSong>=1],
 ['shapes','Shape shifter','Score 90% in a Shapes drill',()=>S.stats.shapes90>=1],
 ['mic','Plugged in','Answer with your real guitar',()=>S.stats.mic>=1],
 ['daily3','Daily regular','Finish 3 daily challenges',()=>Object.keys(S.daily).length>=3],
 ['mil32','Safe haven','Reach $32,000 in Fretionaire',()=>S.best.money>=32000],
 ['mil1m','Fretionaire','Win the million',()=>S.best.money>=1e6],
 ['map','Cartographer','Practise every spot from fret 0 to 12',()=>{for(let s=0;s<6;s++)for(let f=0;f<=12;f++)if(!S.cells[s+'-'+f])return false;return true}],
 ['fluent','Fluent','50 spots at reflex speed',()=>reflexCount()>=50],
 ['scholar','Scholar','Finish every lesson',()=>LESSONS.every(l=>S.lessons[l.id])],
 ['duel','Rivals','Finish a 2-player duel',()=>S.stats.duels>=1],
 ['lvl10','Double digits','Reach level 10',()=>lvlFrom(S.xp)>=10]
];
function checkBadges(){for(const[id,n,d,f]of BADGES){if(S.badges[id])continue;let ok=false;try{ok=f()}catch(e){}if(ok){S.badges[id]=today();toast('Badge: '+n,d)}}save()}
const TQ=[];let tBusy=false;
function toast(t,s){TQ.push([t,s]);if(!tBusy)nextToast()}
function nextToast(){const x=TQ.shift();if(!x){tBusy=false;return}tBusy=true;$('#toastT').textContent=x[0];$('#toastS').textContent=x[1]||'';const el=$('#toast');el.classList.add('show');SFX.chime();HAP.good();setTimeout(()=>{el.classList.remove('show');setTimeout(nextToast,420)},2400)}
function ask({t,p='',yes='OK',no='Cancel',danger=false,input=false,val=''}){return new Promise(res=>{const d=$('#dlg');$('#dlgT').textContent=t;$('#dlgP').textContent=p;const i=$('#dlgIn');i.hidden=!input;i.value=val;const y=$('#dlgY'),n=$('#dlgN');y.textContent=yes;y.style.cssText=danger?'background:var(--coral);color:#3c0b06':'background:var(--mint);color:#0f2b22';n.hidden=no===null;n.textContent=no||'';d.hidden=false;const done=v=>{d.hidden=true;y.onclick=n.onclick=null;res(v)};y.onclick=()=>done(input?i.value:true);n.onclick=()=>done(false)})}
function confetti(){const c=$('#conf'),cols=['#43e5b4','#ffcf5c','#ff7b6e','#78c0ff','#f7f1ff'];c.innerHTML=Array.from({length:40},()=>`<i style="left:${rnd(100)}%;background:${pick(cols)};--dx:${rnd(160)-80}px;--r:${rnd(720)}deg;animation-delay:${Math.random()*.4}s"></i>`).join('');setTimeout(()=>c.innerHTML='',2400)}
function bumpStreak(){const k=S.streak,t=today();if(k.last===t)return;k.n=k.last===today(-1)?k.n+1:1;k.last=t}

/* ================= spaced review records ================= */
function record(c,ok,t,lim,tgt){const k=key(c),st=S.cells[k]||{n:0,c:0,ema:0,box:0,due:0};st.n++;if(ok)st.c++;const tt=ok?t:lim;st.ema=st.n===1?tt:st.ema*.6+tt*.4;
 if(ok&&t<=tgt){st.box=Math.min(6,st.box+1);st.due=dayNo()+INT[st.box]}else if(ok){st.due=dayNo()+1}else{st.box=0;st.due=dayNo()}st.lw=!ok;S.cells[k]=st;
 if(ok&&t<=tgt){S.stats.run++;S.stats.bestRun=Math.max(S.stats.bestRun,S.stats.run)}else S.stats.run=0}
const dueCells=()=>Object.entries(S.cells).filter(([k,v])=>(v.due??0)<=dayNo()).map(([k,v])=>{const[s,f]=k.split('-').map(Number);return{s,f,od:dayNo()-(v.due||0),v}});

/* ================= guitar mic: YIN pitch detection ================= */
const MIC={on:false,stream:null,an:null,buf:null,sr:48000,last:-1,cnt:0,fr:0,cb:null};
async function micStart(){if(MIC.on)return true;try{const a=ac();if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw 0;
 const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
 const src=a.createMediaStreamSource(st),an=a.createAnalyser();an.fftSize=2048;src.connect(an);Object.assign(MIC,{stream:st,an,buf:new Float32Array(2048),sr:a.sampleRate,on:true,last:-1,cnt:0});requestAnimationFrame(micLoop);return true}
 catch(e){return false}}
function micStop(){if(MIC.stream)MIC.stream.getTracks().forEach(t=>t.stop());MIC.on=false;MIC.stream=null;$('#micI').hidden=true}
function yin(b,sr){let rms=0;for(let i=0;i<b.length;i++)rms+=b[i]*b[i];rms=Math.sqrt(rms/b.length);if(rms<.012)return[-1,rms];
 const W=1024,minL=Math.floor(sr/1500),maxL=Math.min(Math.floor(sr/72),b.length-W-1),d=new Float32Array(maxL+1);
 for(let t=1;t<=maxL;t++){let s=0;for(let i=0;i<W;i++){const x=b[i]-b[i+t];s+=x*x}d[t]=s}
 let run=0,best=-1,bv=1;d[0]=1;for(let t=1;t<=maxL;t++){run+=d[t];d[t]=run?d[t]*t/run:1}
 for(let t=minL;t<maxL;t++){if(d[t]<.12){while(t+1<maxL&&d[t+1]<d[t])t++;best=t;break}if(d[t]<bv){bv=d[t];if(bv<.22)best=t}}
 if(best<1)return[-1,rms];const a=d[best-1]||d[best],c=d[best+1]||d[best],den=a+c-2*d[best],sh=den?(a-c)/(2*den):0;return[sr/(best+sh),rms]}
function micLoop(){if(!MIC.on)return;MIC.fr++;if(MIC.fr%2===0){MIC.an.getFloatTimeDomainData(MIC.buf);const[f,rms]=yin(MIC.buf,MIC.sr);const l=$('#micL');if(l)l.style.width=clamp(rms*900,0,100)+'%';
  if(f>0){const m=Math.round(69+12*Math.log2(f/440));if(m===MIC.last)MIC.cnt++;else{MIC.last=m;MIC.cnt=1}if(MIC.cnt===3){$('#micN').textContent=both(((m%12)+12)%12);MIC.cb&&MIC.cb(m)}}else{MIC.cnt=0;MIC.last=-1}}
 requestAnimationFrame(micLoop)}
async function micFor(on){if(!on||!S.settings.mic){micStop();return}const ok=await micStart();if(!ok){S.settings.mic=false;save();renderMicBtn();toast('Mic not available here','Allow the microphone, or open the app from your Cloudflare site.')}else $('#micI').hidden=false}
function renderMicBtn(){const b=$('#micHome');b.classList.toggle('on',S.settings.mic);b.querySelector('span').textContent=S.settings.mic?'Guitar mic on':'Guitar mic off'}

/* ================= staff (guitar sounds an octave below written) ================= */
function staffSVG(midi,as){const w=midi+12,pc=w%12,name=nm(pc,as),L='CDEFGAB'.indexOf(name[0]),oct=Math.floor(w/12)-1,pos=oct*7+L-30;
 const base=108,y=p=>base-p*6;let h=`<svg class="staff" viewBox="0 0 220 166" role="img" aria-label="Note on a treble staff">`;
 for(let p=0;p<=8;p+=2)h+=`<line x1="4" x2="216" y1="${y(p)}" y2="${y(p)}"/>`;
 h+=`<text x="6" y="${y(-1.6)}" font-size="70" font-family="'Noto Music','Bravura','Apple Symbols','Segoe UI Symbol',serif">𝄞</text>`;
 for(let p=-2;p>=pos;p-=2)h+=`<line x1="128" x2="172" y1="${y(p)}" y2="${y(p)}"/>`;
 for(let p=10;p<=pos;p+=2)h+=`<line x1="128" x2="172" y1="${y(p)}" y2="${y(p)}"/>`;
 h+=`<ellipse class="nh" cx="150" cy="${y(pos)}" rx="9.5" ry="6.6" transform="rotate(-20 150 ${y(pos)})"/>`;
 const up=pos<4;h+=`<line x1="${up?158.6:141.4}" x2="${up?158.6:141.4}" y1="${y(pos)}" y2="${y(pos)+(up?-40:40)}" style="stroke:var(--ink);stroke-width:2"/>`;
 if(name.length>1)h+=`<text x="${118}" y="${y(pos)+8}" font-size="26" font-family="Fredoka,serif" text-anchor="middle">${name[1]}</text>`;
 return h+'</svg>'}

/* ================= session engine ================= */
let SES=null,raf=0,tmr=0;
const play=$('#play'),pad=$('#pad');
function openPlay(){play.hidden=false;document.body.style.overflow='hidden'}
function closePlay(){play.hidden=true;document.body.style.overflow='';cancelAnimationFrame(raf);clearTimeout(tmr);SES=null;MIC.cb=null;micStop()}
function setPip(m,b){$('#pPip').innerHTML=pip(m);if(b){const p=$('#pPip .pip');p&&p.classList.add('bounce')}}
const DEG=[['5',7,'perfect 5th'],['3',4,'major 3rd'],['♭3',3,'minor 3rd'],['8',12,'octave'],['4',5,'perfect 4th'],['♭7',10,'minor 7th'],['7',11,'major 7th'],['6',9,'major 6th'],['2',2,'major 2nd']];

function begin(kind,o={}){
 const ph=o.ph??S.phase,P=PH[ph],pool=o.pool||poolFor(ph),fs=pool.map(c=>c.f);
 const mode=o.mode||(kind==='blitz'?'name':kind==='shapes'?'shape':(P.only&&kind==='drill'?P.only:S.mode));
 SES={kind,ph,pool,list:o.list||null,mode,n:o.n||(kind==='blitz'?Infinity:(kind==='drill'?(P.n||20):20)),i:0,res:[],recent:[],tgt:o.tgt||tgtOf(ph),q:null,busy:true,score:0,pts:0,
  lo:Math.min(...fs),hi:Math.max(...fs),acc:o.acc??pool.some(c=>!NAT.has(pcOf(c.s,c.f))),bk:'',label:o.label||''};
 SES.limit=o.limit||(kind==='shapes'?Math.max(SES.tgt*4,2600):Math.max(SES.tgt*3,1800));
 openPlay();buildPad(pad,SES.acc);
 pad.hidden=!['mix','name'].includes(mode);$('#ticker').innerHTML='';$('#progI').style.width='0';$('#fb').textContent='';$('#pStaff').innerHTML='';
 if(kind==='blitz')SES.end=performance.now()+60000;
 $('#rot').hidden=false;setPip('happy');
 MIC.cb=onPitch;micFor(mode!=='name');next();
}
const startDrill=k=>begin(k||'drill');
function startWeak(){const all=[];for(const[k,st]of Object.entries(S.cells)){const[s,f]=k.split('-').map(Number);all.push({s,f,sc:st.ema/T0()+(st.lw?2:0)+(6-st.box)*.3})}
 if(all.length<6){ask({t:'Not yet',p:'Do a drill or two first — then I\'ll know your weak spots.',no:null});return}
 all.sort((a,b)=>b.sc-a.sc);const pool=all.slice(0,12).map(({s,f})=>({s,f}));begin('weak',{pool,ph:S.unlocked,label:'Weak spots'})}
function startReview(){let d=dueCells().sort((a,b)=>b.od-a.od||b.v.ema-a.v.ema).slice(0,20).map(({s,f})=>({s,f}));
 if(d.length<4){const ex=Object.keys(S.cells).map(k=>{const[s,f]=k.split('-').map(Number);return{s,f}}).filter(c=>!d.some(x=>x.s===c.s&&x.f===c.f));d=d.concat(shuffle(ex).slice(0,4-d.length))}
 if(d.length<2){ask({t:'Nothing due',p:'Your review queue is empty — come back tomorrow.',no:null});return}
 begin('review',{pool:d,ph:S.unlocked,n:clamp(d.length*2,8,20),label:'Spaced review'})}
function startZone(pool){begin('zone',{pool,ph:S.unlocked,n:16,label:'Zone drill'})}
function startPlace(){const list=[];for(let ph=1;ph<=7;ph++){const p=shuffle(poolFor(ph)).slice(0,3);p.forEach((c,i)=>list.push({...c,ph,type:i===2?'find':'name',as:asName()}))}
 begin('place',{pool:poolFor(7),ph:7,list,n:list.length,mode:'mix',acc:true,tgt:T0(),label:'Placement test'})}
function seeded(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);h^=h>>>16;return(h>>>0)/4294967296}}
function startDaily(){const r=seeded('fretreflex-'+today()),list=[];let prev=-1;
 for(let i=0;i<20;i++){const s=Math.floor(r()*6);let f=Math.floor(r()*13);if(!NAT.has(pcOf(s,f))&&r()<.6)f=f<12?f+1:f-1;if(pcOf(s,f)===prev)f=(f+2)%13;prev=pcOf(s,f);list.push({s,f,type:r()<.5?'name':'find',as:r()<.5?'sharp':'flat'})}
 const pool=[];for(const s of ALL)for(let f=0;f<=12;f++)pool.push({s,f});
 begin('daily',{pool,ph:7,list,n:20,mode:'mix',acc:true,tgt:1000,limit:3000,label:'Daily challenge'})}
function startShapes(){const pool=[];for(const s of ALL)for(let f=1;f<=12;f++)pool.push({s,f});begin('shapes',{pool,ph:S.unlocked,n:20,mode:'shape',acc:false,label:'Shapes'})}

function choose(s){const T=s.tgt;let tot=0;const w=s.pool.map(c=>{const k=key(c),st=S.cells[k];let v=st?1+(6-st.box)*.6+clamp((st.ema-T)/T,0,3)*1.6+(st.lw?3:0)+((st.due??0)<=dayNo()?1:0):2.5;if(s.recent.includes(k))v=0;if(s.q&&pcOf(c.s,c.f)===s.q.pc)v*=.15;tot+=v;return v});
 if(tot<=0)return pick(s.pool);let r=Math.random()*tot;for(let i=0;i<w.length;i++){r-=w[i];if(r<=0)return s.pool[i]}return s.pool[s.pool.length-1]}
function genNote(s){let c,type,as;
 if(s.list){const L=s.list[s.i];c={s:L.s,f:L.f};type=L.type;as=L.as}
 else{c=choose(s);as=asName();type=s.mode==='mix'?(Math.random()<.5?'name':'find'):s.mode}
 s.recent.push(key(c));while(s.recent.length>Math.min(3,s.pool.length-1))s.recent.shift();
 const pc=pcOf(c.s,c.f),lo=s.list?0:s.lo,hi=s.list?12:s.hi;
 return{...c,pc,type,as,win:winFor(lo,hi,c.f)}}
function genShape(s){const W=DEG.map(([d])=>{const st=S.ivs[d];return(st?1+clamp((st.ema-s.tgt)/s.tgt,0,3)*1.5+(st.lw?2:0):2)*(s.q&&s.q.deg===d?.1:1)});
 let tot=W.reduce((a,b)=>a+b,0),r=Math.random()*tot,di=0;for(;di<W.length-1;di++){r-=W[di];if(r<=0)break}
 const[deg,semi,ivn]=DEG[di];for(let g=0;g<40;g++){const rs=rnd(6),rf=1+rnd(12),w0=Math.max(0,rf-3),win=[w0,w0+7],rp=pcOf(rs,rf),tp=(rp+semi)%12,valid=[];
  for(const x of ALL)for(let f=win[0];f<=win[1];f++)if(pcOf(x,f)===tp&&!(x===rs&&f===rf))valid.push({s:x,f});
  if(valid.length)return{type:'shape',s:rs,f:rf,pc:tp,rootPc:rp,deg,semi,ivn,as:asName(),win,valid}}
 return genShape(s)}

function next(){const s=SES;if(!s||s.done)return;
 if(s.kind==='blitz'&&performance.now()>=s.end)return finish();
 if(s.i>=s.n)return finish();
 const q=s.kind==='shapes'?genShape(s):genNote(s);s.q=q;
 const wk=q.win.join('-');if(wk!==s.bk){s.b=Board($('#pBoard'),{minF:q.win[0],maxF:q.win[1]});s.bk=wk}
 $('#rot').hidden=!(q.win[1]-q.win[0]<s.hi-s.lo)||!portrait();
 const big=$('#pBig');big.hidden=false;$('#pStaff').innerHTML='';
 if(q.type==='name'){$('#pSm').textContent='What note is this?';big.textContent='?';$('#pSub').textContent='Tap the name below';s.b.set(s.b.dot(q.s,q.f,'q'));pad.classList.remove('off')}
 else if(q.type==='find'){$('#pSm').textContent=S.settings.mic?'Find or play':'Find';big.textContent=nm(q.pc,q.as);$('#pSub').textContent=`on the ${SN[q.s]} string`;s.b.set(s.b.glow(q.s));pad.classList.add('off')}
 else if(q.type==='read'){$('#pSm').textContent='Read it, then find it';big.hidden=true;$('#pStaff').innerHTML=staffSVG(OPEN[q.s]+q.f,q.as);$('#pSub').textContent=`on the ${SN[q.s]} string`;s.b.set(s.b.glow(q.s));pad.classList.add('off')}
 else{$('#pSm').textContent=`From the root ${nm(q.rootPc,q.as)}, tap the`;big.textContent=q.deg;$('#pSub').textContent=q.ivn;s.b.set(s.b.dot(q.s,q.f,'root','R'))}
 pad.querySelectorAll('.k').forEach(k=>k.classList.remove('ok','no'));$('#fb').textContent='';hud();
 s.busy=false;s.t0=performance.now();s.lockUntil=s.t0+300;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
function hud(){const s=SES;if(!s)return;
 if(s.kind==='blitz'){const left=Math.max(0,s.end-performance.now());$('#progT').textContent=Math.ceil(left/1000)+'s';$('#progI').style.width=(1-left/60000)*100+'%';$('#hud').innerHTML=`Score <b>${s.score}</b>`;return}
 $('#progT').textContent=`${Math.min(s.i+1,s.n)}/${s.n}`;$('#progI').style.width=s.i/s.n*100+'%';const ok=s.res.filter(r=>r.ok).length;
 $('#hud').innerHTML=s.kind==='daily'?`Daily · <b>${s.pts}</b> pts`:s.res.length?`Accuracy <b>${Math.round(ok/s.res.length*100)}%</b> · Reflex <b>${s.res.filter(r=>r.ok&&r.t<=s.tgt).length}</b>`:esc(s.label||PH[s.ph].t)}
function loop(){const s=SES;if(!s||s.done)return;const now=performance.now();
 if(s.kind==='blitz'){hud();if(now>=s.end&&!s.busy)return finish()}
 if(s.busy){if(s.kind==='blitz')raf=requestAnimationFrame(loop);return}
 const el=now-s.t0,i=$('#rI');i.style.transform=`scaleX(${Math.max(0,1-el/s.limit)})`;i.className=el<=s.tgt?'':el<=s.tgt*2?'mid':'late';
 if(el>=s.limit)return answer(false,s.limit,null,'timeout');raf=requestAnimationFrame(loop)}
function nearest(q,f){let best=q.f,bd=99;for(let x=q.win[0];x<=q.win[1];x++)if(pcOf(q.s,x)===q.pc&&(q.type!=='read'||x===q.f)&&Math.abs(x-f)<bd){bd=Math.abs(x-f);best=x}return best}
function answer(ok,t,tap,how){const s=SES;if(!s||s.busy)return;s.busy=true;cancelAnimationFrame(raf);const q=s.q,b=s.b;
 s.res.push({s:q.s,f:q.f,pc:q.pc,as:q.as,ok,t,how,type:q.type,deg:q.deg});s.i++;if(ok)s.score++;s.prevPc=q.pc;
 if(q.type==='shape'){const st=S.ivs[q.deg]||{n:0,c:0,ema:0};st.n++;if(ok)st.c++;const tt=ok?t:s.limit;st.ema=st.n===1?tt:st.ema*.6+tt*.4;st.lw=!ok;S.ivs[q.deg]=st}
 else record(q,ok,t,s.limit,s.tgt);
 if(s.kind==='daily'){s.pts+=ok?50+Math.round(50*Math.max(0,1-t/3000)):0}
 if(ok&&how==='mic')S.stats.mic++;
 const lbl=nm(q.pc,q.as);let hl='';
 if(q.type==='shape'){hl=s.b.dot(q.s,q.f,'root','R')+q.valid.map(v=>s.b.dot(v.s,v.f,'pop',q.deg)).join('');if(!ok&&tap)hl+=s.b.dot(tap.s,tap.f,'no pop','✕')}
 else{let df=q.f;if(q.type!=='name')df=tap?(ok?tap.f:nearest(q,tap.f)):(how==='mic'&&ok?nearest(q,q.f):q.f);
  hl=(q.type!=='name'?b.glow(q.s):'')+b.dot(q.s,df,'pop',lbl);if(q.type!=='name'&&!ok&&tap&&tap.f!==df)hl+=b.dot(q.s,tap.f,'no pop','✕');q.df=df}
 b.set(hl);const fb=$('#fb');
 if(ok){const fast=t<=s.tgt;fb.className='fb '+(fast?'ok':t<=s.tgt*2?'mid':'no');fb.textContent=(fast?'Reflex! ':t<=s.tgt*2?'Got it · ':'Right, but slow · ')+fmt2(t)+(how==='mic'?' · heard it':'');SFX.good(fast);HAP.good();
  if(q.type==='shape')pluck(OPEN[q.s]+q.f,.1);else if(how!=='mic')pluck(OPEN[q.s]+(q.df??q.f),.12);setPip(fast?'wow':'happy',fast);gainXP(10+(fast?5:0))}
 else{fb.className='fb no';fb.textContent=q.type==='shape'?`The ${q.deg} is ${lbl}`:(how==='timeout'?`Too slow — it's ${lbl}`:`It's ${lbl}`);SFX.bad();HAP.bad();if(q.type!=='shape')pluck(OPEN[q.s]+(q.df??q.f),.35);setPip('oops');
  const pb=$('#pBoard');pb.classList.remove('shake');void pb.offsetWidth;pb.classList.add('shake');if(s.kind==='blitz')s.end-=2000}
 if(q.type==='name')pad.querySelectorAll('.k').forEach(k=>{if(+k.dataset.pc===q.pc)k.classList.add('ok')});
 hud();save();clearTimeout(tmr);tmr=setTimeout(next,ok?(s.kind==='blitz'?240:420):1250);
 if(s.kind==='blitz')raf=requestAnimationFrame(loop)}
function onPitch(m){const s=SES;if(!s||s.done)return;const pc=((m%12)+12)%12;
 if(s.kind==='tempo'||s.kind==='song'){if(s.cur&&!s.cur.hit&&pc===s.q.pc)beatHit({s:s.q.s,f:s.q.f},'mic');return}
 if(s.busy||!s.q||s.q.type==='name'||performance.now()<s.lockUntil||pc===s.prevPc)return;
 if(pc===s.q.pc)answer(true,performance.now()-s.t0,null,'mic');else{const fb=$('#fb');fb.className='fb mid';fb.textContent=`Heard ${both(pc)} — try again`}}
pad.addEventListener('pointerdown',e=>{const k=e.target.closest('.k');if(!k||!SES||SES.busy||!SES.q||SES.q.type!=='name')return;e.preventDefault();const t=performance.now()-SES.t0,pc=+k.dataset.pc,ok=pc===SES.q.pc;if(!ok)k.classList.add('no');answer(ok,t,null,'tap')});
$('#pBoard').addEventListener('pointerdown',e=>{const s=SES;if(!s||!s.b)return;const p=s.b.at(e);if(!p)return;e.preventDefault();
 if(s.kind==='tempo'||s.kind==='song')return beatTap(p);
 if(s.busy||!s.q||s.q.type==='name')return;const q=s.q,t=performance.now()-s.t0;
 if(q.type==='shape')return answer(q.valid.some(v=>v.s===p.s&&v.f===p.f),t,p,'tap');
 p.s=q.s;answer(q.type==='read'?p.f===q.f:pcOf(q.s,p.f)===q.pc,t,p,'tap')});
document.addEventListener('keydown',e=>{const s=SES;if(!s||s.busy||!s.q||s.q.type!=='name'||play.hidden)return;const L='cdefgab'.indexOf(e.key.toLowerCase());if(L<0)return;let pc=[0,2,4,5,7,9,11][L];if(e.shiftKey&&s.acc)pc=(pc+1)%12;const k=pad.querySelector(`[data-pc="${pc}"]`);if(k){k.classList.add('press');setTimeout(()=>k.classList.remove('press'),120);if(pc!==s.q.pc)k.classList.add('no')}answer(pc===s.q.pc,performance.now()-s.t0,null,'key')});
$('#quit').addEventListener('click',()=>{const s=SES;if(s&&!s.done&&s.res.length>=5&&!['drill','place','daily'].includes(s.kind))finish();else{closePlay();route()}});

/* ================= beat engine: tempo run + song runs ================= */
const SONGS=[
 {id:'ode',t:'Ode to Joy',by:'Beethoven',bpm:84,m:4,n:'E4:2 E4:2 F4:2 G4:2 G4:2 F4:2 E4:2 D4:2 C4:2 C4:2 D4:2 E4:2 E4:3 D4:1 D4:4 E4:2 E4:2 F4:2 G4:2 G4:2 F4:2 E4:2 D4:2 C4:2 C4:2 D4:2 E4:2 D4:3 C4:1 C4:4'},
 {id:'twinkle',t:'Twinkle, Twinkle',by:'Traditional',bpm:88,m:4,n:'C4:2 C4:2 G4:2 G4:2 A4:2 A4:2 G4:4 F4:2 F4:2 E4:2 E4:2 D4:2 D4:2 C4:4 G4:2 G4:2 F4:2 F4:2 E4:2 E4:2 D4:4 G4:2 G4:2 F4:2 F4:2 E4:2 E4:2 D4:4 C4:2 C4:2 G4:2 G4:2 A4:2 A4:2 G4:4 F4:2 F4:2 E4:2 E4:2 D4:2 D4:2 C4:4'},
 {id:'frere',t:'Frère Jacques',by:'Traditional',bpm:92,m:4,n:'C4:2 D4:2 E4:2 C4:2 C4:2 D4:2 E4:2 C4:2 E4:2 F4:2 G4:4 E4:2 F4:2 G4:4 G4:1 A4:1 G4:1 F4:1 E4:2 C4:2 G4:1 A4:1 G4:1 F4:1 E4:2 C4:2 C4:2 G3:2 C4:4 C4:2 G3:2 C4:4'},
 {id:'saints',t:'When the Saints',by:'Traditional',bpm:104,m:4,n:'C4:2 E4:2 F4:2 G4:6 C4:2 E4:2 F4:2 G4:6 C4:2 E4:2 F4:2 G4:4 E4:4 C4:4 E4:4 D4:6 E4:2 E4:2 D4:2 C4:6 C4:2 E4:4 G4:4 G4:2 F4:6 E4:2 F4:2 G4:4 E4:4 C4:4 D4:4 C4:6'},
 {id:'grace',t:'Amazing Grace',by:'Traditional',bpm:72,m:3,n:'D4:2 G4:4 B4:1 G4:1 B4:4 A4:2 G4:4 E4:2 D4:4 D4:2 G4:4 B4:1 G4:1 B4:4 A4:2 D5:6 B4:2 D5:3 B4:1 D5:1 B4:1 G4:4 D4:2 E4:3 G4:1 G4:1 E4:1 D4:4 D4:2 G4:4 B4:1 G4:1 B4:4 A4:2 G4:6'},
 {id:'green',t:'Greensleeves',by:'Traditional',bpm:72,m:3,n:'A4:2 C5:4 D5:2 E5:3 F5:1 E5:2 D5:4 B4:2 G4:3 A4:1 B4:2 C5:4 A4:2 A4:3 G#4:1 A4:2 B4:4 G#4:2 E4:4'}
];
const parseN=t=>{const m=/^([A-G])([#b]?)(-?\d)$/.exec(t);return 12*(+m[3]+1)+[0,2,4,5,7,9,11]['CDEFGAB'.indexOf(m[1])]+(m[2]==='#'?1:m[2]==='b'?-1:0)};
function mapSong(sg,p0){const lo=p0?p0-1:0,hi=p0?p0+4:5,notes=sg.n.split(' ').map(x=>{const[a,d]=x.split(':');return{m:parseN(a),d:+d}});
 const cand=(m,a,b)=>{const o=[];for(const s of ALL){const f=m-OPEN[s];if(f>=a&&f<=b)o.push({s,f})}return o};
 let sh=0,bc=-1;for(const x of[0,-12,12,24,-24]){const c=notes.filter(n=>cand(n.m+x,lo,hi).length).length;if(c>bc){bc=c;sh=x}}
 let prev=null;const out=notes.map(n=>{const m=n.m+sh;let c=cand(m,lo,hi);if(!c.length)c=cand(m,Math.max(0,lo-3),hi+3);if(!c.length)c=cand(m,0,15);if(!c.length)c=[{s:0,f:clamp(m-64,0,15)}];
  const b=c.reduce((A,B)=>!prev?(A.s<B.s?B:A):((Math.abs(A.s-prev.s)+Math.abs(A.f-prev.f)*.35)<=(Math.abs(B.s-prev.s)+Math.abs(B.f-prev.f)*.35)?A:B));prev=b;return{...b,d:n.d}});
 const mn=Math.min(...out.map(x=>x.f)),mx=Math.max(...out.map(x=>x.f));const w0=p0?Math.max(0,Math.min(mn,p0-1)):0;return{notes:out,win:[w0,Math.max(mx,w0+7)]}}
function near(c){const s=SES,o=s.pool.filter(d=>(d.s!==c.s||d.f!==c.f)&&Math.abs(d.s-c.s)<=1&&Math.abs(d.f-c.f)<=4&&pcOf(d.s,d.f)!==pcOf(c.s,c.f));const n=o.length?pick(o):pick(s.pool);return{...n,d:2}}
function startBeat(kind,o={}){
 let ph=Math.max(1,S.unlocked),pool=poolFor(ph);if(ph>=8){ph=7;pool=poolFor(7)}
 const T=tgtOf(ph);SES={kind,ph,pool,lives:3,score:0,hits:0,res:[],tgt:T,limit:T*3,queue:[],cur:null,e:0,count:8,noteEnd:0,meter:4,bk:'',label:kind==='tempo'?'Tempo run':''};
 if(kind==='tempo'){SES.bpm=56;SES.top=56;let c={...pick(pool),d:2};for(let i=0;i<5;i++){SES.queue.push(c);c=near(c)}}
 else{const sg=o.song,mp=mapSong(sg,o.pos);Object.assign(SES,{pos:o.pos,spd:o.spd,song:sg,bpm:Math.round(sg.bpm*o.spd),top:0,queue:mp.notes.map(x=>({...x})),total:mp.notes.length,win:mp.win,meter:sg.m,count:sg.m*2,label:sg.t})}
 openPlay();pad.hidden=true;$('#fb').textContent='';$('#progI').style.width='0';$('#pStaff').innerHTML='';$('#pBig').hidden=false;
 const w=kind==='song'?SES.win:[SES.pool.reduce((a,c)=>Math.min(a,c.f),99),SES.pool.reduce((a,c)=>Math.max(a,c.f),0)];
 SES.lo=w[0];SES.hi=w[1];beatBoard(SES.queue[0]);
 $('#pSm').textContent=kind==='song'?SES.song.t:'Get ready';$('#pBig').textContent='';$('#pSub').textContent='Read ahead — the next notes are below';setPip('happy');
 SES.b.set('');renderTicker();SES.nextAt=performance.now()+500;tmr=setTimeout(step,500);
 cancelAnimationFrame(raf);raf=requestAnimationFrame(tLoop);MIC.cb=onPitch;micFor(true)}
function beatBoard(c){const s=SES;const win=s.kind==='song'?s.win:winFor(s.lo,s.hi,c.f);const k=win.join('-');if(k!==s.bk){s.b=Board($('#pBoard'),{minF:win[0],maxF:win[1]});s.bk=k}$('#rot').hidden=true}
function renderTicker(){const s=SES;const items=(s.cur?[s.cur]:[]).concat(s.queue.slice(0,s.cur?4:5));
 $('#ticker').innerHTML=items.map((c,i)=>`<div class="tk ${i===0&&s.cur?(c.hit===1?'hit':c.hit===-1?'miss':'cur'):''}"><b>${nm(pcOf(c.s,c.f),c.as||(c.as=asName()))}</b><small>${SN[c.s]}</small></div>`).join('');
 if(s.kind==='tempo'){$('#hud').innerHTML=`<span class="lives">${'♥'.repeat(Math.max(0,s.lives))}${'♡'.repeat(3-Math.max(0,s.lives))}</span> · <b>${s.bpm}</b> BPM · Notes <b>${s.hits}</b>`;$('#progT').textContent=s.bpm+' BPM'}
 else{$('#hud').innerHTML=`${esc(s.song.t)} · <b>${s.hits}</b>/${s.total}`;$('#progT').textContent=s.bpm+' BPM';$('#progI').style.width=((s.total-s.queue.length-(s.cur?1:0))/s.total*100)+'%'}}
function step(){const s=SES;if(!s||s.done||(s.kind!=='tempo'&&s.kind!=='song'))return;const iv8=30000/s.bpm;
 if(s.e%2===0)SFX.tick((s.e/2)%s.meter===0);
 if(s.count>0){if(s.count%2===0){$('#pBig').textContent=s.count/2;HAP.tap()}s.count--;if(s.count===0)s.noteEnd=s.e+1}
 else if(s.e>=s.noteEnd){if(s.cur&&!s.cur.hit){s.cur.hit=-1;beatMiss(true)}
  if((s.kind==='tempo'&&s.lives<=0)||(s.kind==='song'&&!s.queue.length)){s.cur=null;tmr=setTimeout(finish,600);return}
  s.cur=s.queue.shift();s.cur.hit=0;if(s.kind==='tempo')s.queue.push(near(s.queue[s.queue.length-1]));
  const pc=pcOf(s.cur.s,s.cur.f);s.q={...s.cur,pc,type:'find',as:s.cur.as||(s.cur.as=asName())};beatBoard(s.cur);
  $('#pSm').textContent='Play';$('#pBig').textContent=nm(pc,s.q.as);$('#pSub').textContent=`on the ${SN[s.cur.s]} string`;s.b.set(s.b.glow(s.cur.s));
  s.t0=performance.now();s.iv=s.cur.d*iv8;s.noteEnd=s.e+s.cur.d;renderTicker()}
 s.e++;s.nextAt+=iv8;tmr=setTimeout(step,Math.max(0,s.nextAt-performance.now()))}
function tLoop(){const s=SES;if(!s||(s.kind!=='tempo'&&s.kind!=='song'))return;if(s.cur&&s.iv){const el=performance.now()-s.t0,i=$('#rI');i.style.transform=`scaleX(${Math.max(0,1-el/s.iv)})`;i.className=s.cur.hit===1?'':el>s.iv*.66?'late':el>s.iv*.33?'mid':''}raf=requestAnimationFrame(tLoop)}
function beatMiss(late,extra=''){const s=SES,q=s.q;if(s.kind==='tempo')s.lives--;record(q,false,0,s.limit,s.tgt);s.res.push({s:q.s,f:q.f,pc:q.pc,as:q.as,ok:false,t:s.limit});
 s.b.set(s.b.glow(q.s)+s.b.dot(q.s,q.f,'pop',nm(q.pc,q.as))+extra);$('#fb').className='fb no';$('#fb').textContent=late?'Missed the beat':'Wrong fret';SFX.bad();HAP.bad();setPip('oops');renderTicker()}
function beatHit(p,how){const s=SES,q=s.q,t=performance.now()-s.t0;s.cur.hit=1;s.hits++;s.score++;record(q,true,t,s.limit,s.tgt);s.res.push({s:q.s,f:q.f,pc:q.pc,as:q.as,ok:true,t});
 if(how==='mic')S.stats.mic++;else pluck(OPEN[q.s]+p.f,0,s.kind==='song');
 s.b.set(s.b.glow(q.s)+s.b.dot(q.s,p.f,'pop',nm(q.pc,q.as)));HAP.good();$('#fb').className='fb ok';$('#fb').textContent=t<s.iv*.5?'Right on it':'Nice';setPip('happy');gainXP(8);
 if(s.kind==='tempo'&&s.hits%8===0){s.bpm+=6;s.top=Math.max(s.top,s.bpm);$('#fb').textContent=`Tempo up — ${s.bpm} BPM`;SFX.good(true)}renderTicker();save()}
function beatTap(p){const s=SES;if(!s.cur||s.cur.hit||(s.kind==='tempo'&&s.lives<=0))return;const q=s.q;
 if(pcOf(q.s,p.f)===q.pc)beatHit(p,'tap');else{s.cur.hit=-1;beatMiss(false,p.f!==q.f?s.b.dot(q.s,p.f,'no pop','✕'):'');if(s.kind==='tempo'&&s.lives<=0){clearTimeout(tmr);tmr=setTimeout(finish,700)}}}

/* ================= Pip coach ================= */
function coach(s){const R=s.res.filter(r=>r.f!=null&&r.type!=='shape');if(R.length<6)return null;const Z=[[0,4],[5,8],[9,12],[13,17],[18,24]],g={};
 for(const r of R){const z=Z.findIndex(([a,b])=>r.f>=a&&r.f<=b),k=r.s+'|'+z;(g[k]=g[k]||[]).push(r.ok?r.t:s.limit)}
 let wk=null,wv=0;for(const[k,v]of Object.entries(g)){if(v.length<2)continue;const m=mean(v);if(m>wv){wv=m;wk=k}}
 if(!wk||wv<=s.tgt)return{txt:'Everything was under your speed goal. Try the next phase, or set a faster goal in preferences.'};
 const[st,zi]=wk.split('|').map(Number),[a,b]=Z[zi];let tip;
 if(st===1)tip='The B string is the odd one out — its notes sit one fret back from where the octave pattern expects.';
 else if(a<=5&&b>=5)tip=`Anchor on fret 5: on the ${SN[st]} string it's ${SH[pcOf(st,5)]}, and fret 7 is ${SH[pcOf(st,7)]}.`;
 else if(a>=12)tip=`Fret 12 on the ${SN[st]} string is ${SH[pcOf(st,0)]} again — everything up here mirrors the first twelve frets.`;
 else if(a>=9)tip=`Use fret 12 as home: it's ${SH[pcOf(st,0)]} on the ${SN[st]} string, then step down.`;
 else tip=`Fret 3 on the ${SN[st]} string is ${SH[pcOf(st,3)]} — a handy landmark for this zone.`;
 if(R.filter(r=>!NAT.has(r.pc)&&!r.ok).length>=3)tip+=' Sharps are one fret above their natural, flats one below.';
 const pool=[];const P=PH[s.ph]||PH[7];for(const x of[st-1,st,st+1])if(x>=0&&x<6)for(let f=a;f<=b;f++)if(P.acc||NAT.has(pcOf(x,f)))pool.push({s:x,f});
 return{txt:`Slowest zone: ${SN[st]} string, frets ${a}–${b} (about ${fmt(wv)} per note). ${tip}`,pool}}

/* ================= summary ================= */
function finish(){const s=SES;if(!s||s.done)return;s.done=true;cancelAnimationFrame(raf);clearTimeout(tmr);MIC.cb=null;micStop();
 bumpStreak();S.stats.sessions++;const R=s.res,ok=R.filter(r=>r.ok),acc=R.length?ok.length/R.length:0,med=median(ok.map(r=>r.t)),rf=ok.filter(r=>r.t<=s.tgt).length;
 let title,para,mood='happy',stats,celebrate=false,extra='',cz=null;
 const pct=x=>Math.round(x*100)+'%';
 if(s.kind==='blitz'){const nb=s.score>S.best.blitz;if(nb){S.best.blitz=s.score;lbPost('blitz',s.score)}title=`${s.score} notes`;para=nb?'New personal best!':`Your best is ${S.best.blitz}.`;celebrate=nb&&s.score>0;stats=[[s.score,'correct'],[pct(acc),'accuracy'],[med?fmt2(med):'—','median']]}
 else if(s.kind==='tempo'){const nb=s.top>S.best.tempo&&s.hits>=8;if(nb){S.best.tempo=s.top;lbPost('tempo',s.top)}title=`${s.hits} notes played`;para=nb?`New tempo record: ${s.top} BPM!`:`You reached ${s.top} BPM. Record: ${S.best.tempo||'—'} BPM.`;celebrate=nb;stats=[[s.hits,'notes'],[s.top,'top BPM'],[pct(acc),'accuracy']]}
 else if(s.kind==='song'){const p=Math.round(s.hits/s.total*100),id=s.song.id,nb=p>(S.best.songs[id]||0);if(nb)S.best.songs[id]=p;if(p===100){S.stats.perfectSong++;celebrate=true}title=p===100?'Flawless!':p>=80?'Lovely playing':'Keep at it';para=`${esc(s.song.t)}: ${s.hits} of ${s.total} notes on time.${nb&&p<100?' New best.':''}`;mood=p>=80?'wow':'think';stats=[[p+'%','on time'],[s.bpm,'BPM'],[S.best.songs[id]+'%','best']]}
 else if(s.kind==='daily'){const first=!S.daily[today()];const grid=R.map(r=>r.ok?(r.t<=1000?'🟩':'🟨'):'🟥');
  if(first){S.daily[today()]={pts:s.pts,ok:ok.length};lbPost('daily-'+today(),s.pts);gainXP(30)}
  title=`${s.pts.toLocaleString('en-US')} points`;para=first?'Today\'s official score is in. Same 20 notes for everyone — compare with friends.':'Replay done — your first try today is the one that counts.';stats=[[`${ok.length}/20`,'correct'],[med?fmt2(med):'—','median'],[rf,'under 1s']];
  const txt=`Fret Reflex daily ${today()}\n${s.pts} pts · ${ok.length}/20\n${grid.slice(0,10).join('')}\n${grid.slice(10).join('')}`;s.share=txt;
  extra=`<div class="share">${esc(txt)}</div><button class="ghost" id="shareBtn" style="width:100%;margin-bottom:14px">Copy result</button>`}
 else if(s.kind==='place'){let start=8;for(let b=0;b<7;b++){const B=R.slice(b*3,b*3+3),bo=B.filter(r=>r.ok);if(bo.length<3||median(bo.map(r=>r.t))>s.tgt*1.3){start=b===0?0:b+1;break}}
  start=Math.min(start,PH.length-1);for(let i=0;i<start;i++)if(!S.ps[i]||!S.ps[i].pass)S.ps[i]={acc:1,med:0,pass:true};S.unlocked=Math.max(S.unlocked,start);S.phase=start;S.placed=true;S.onb=true;
  title=`Start at phase ${start+1}`;para=`${PH[start].t}. ${start?`Phases 1–${start} are marked as done — you can still replay them.`:'Starting from the top is the fastest way to build reflexes.'}`;mood='wow';celebrate=start>0;stats=[[pct(acc),'accuracy'],[med?fmt2(med):'—','median'],[`${rf}/${R.length}`,'reflex']]}
 else if(s.kind==='shapes'){if(acc>=.9)S.stats.shapes90++;title=acc>=.9?'Shape master':'Shapes take time';para=acc>=.9?'You see intervals as shapes now — that\'s how soloists think.':'Remember: major 3rd = next string, one fret back; 5th = next string, two frets up.';mood=acc>=.9?'wow':'think';stats=[[pct(acc),'accuracy'],[med?fmt2(med):'—','median'],[`${rf}/${R.length}`,'reflex']]}
 else{stats=[[pct(acc),'accuracy'],[med?fmt2(med):'—','median'],[`${rf}/${R.length}`,'reflex']];
  if(s.kind==='drill'){const pass=acc>=.9&&med>0&&med<=s.tgt,prev=S.ps[s.ph]||{};S.ps[s.ph]={acc,med,pass:pass||!!prev.pass};
   if(pass&&s.ph===S.unlocked&&s.ph<PH.length-1){S.unlocked++;S.phase=S.unlocked;title='Phase unlocked!';para=`Fast and accurate. Next up: ${PH[S.unlocked].t}.`;mood='wow';celebrate=true;gainXP(50)}
   else if(pass){title='Passed!';para=s.ph===PH.length-1?'Stage-ready recall across the whole neck. That\'s the summit.':'Still fast, still accurate. Nice.';mood='wow';celebrate=true}
   else{title=acc<.9?'Keep going':'So close';para=acc<.9?`You need 90% accuracy to move on — you got ${pct(acc)}.`:`Accurate! Now get your median under ${fmt(s.tgt)} — you were at ${fmt2(med)}.`;mood='think'}}
  else{title=s.kind==='review'?'Review done':'Nice session';para=s.kind==='review'?'Fast answers are pushed further out; slow ones come back tomorrow.':'Spacing these out over a few days is what makes them stick.'}}
 if(!['tempo','song','place'].includes(s.kind))cz=coach(s);
 const slow=[...R].filter(r=>r.f!=null&&(!r.ok||r.t>s.tgt)&&r.type!=='shape').sort((a,b)=>(b.ok?b.t:1e9)-(a.ok?a.t:1e9)).slice(0,4);
 $('#sumPip').innerHTML=pip(mood);$('#sumT').textContent=title;$('#sumP').innerHTML=para;
 $('#sumStats').innerHTML=stats.map(([v,l])=>`<div class="kpi"><b>${v}</b><small>${l}</small></div>`).join('');
 $('#sumSlow').innerHTML=extra+(slow.length&&s.kind!=='daily'?slow.map(r=>`<span>${nm(r.pc,r.as)} · ${SN[r.s]} fret ${r.f} <em>${r.ok?fmt2(r.t):'miss'}</em></span>`).join(''):'');
 $('#sumCoach').innerHTML=cz?`<div class="coach">${pip('think')}<div><p>${esc(cz.txt)}</p>${cz.pool&&cz.pool.length>=4?'<button id="zoneGo">Drill this zone</button>':''}</div></div>`:'';
 if(cz&&cz.pool&&cz.pool.length>=4)$('#zoneGo').onclick=()=>{$('#sum').hidden=true;closePlay();ac();startZone(cz.pool)};
 const sb=$('#shareBtn');if(sb)sb.onclick=()=>{navigator.clipboard.writeText(s.share).then(()=>{sb.textContent='Copied!';HAP.good()},()=>{sb.textContent='Copy blocked — select the text above'})};
 $('#sum').hidden=false;S.last={kind:s.kind,song:s.song&&s.song.id,pos:s.pos,spd:s.spd};save();
 if(celebrate){SFX.fan();HAP.big();confetti()}else SFX.win();checkBadges()}
$('#sumHome').addEventListener('click',()=>{$('#sum').hidden=true;closePlay();route()});
$('#sumAgain').addEventListener('click',()=>{const L=S.last||{};$('#sum').hidden=true;closePlay();ac();
 ({blitz:()=>begin('blitz'),tempo:()=>startBeat('tempo'),song:()=>openSongs(),weak:startWeak,review:startReview,zone:startWeak,place:startPlace,daily:startDaily,shapes:startShapes}[L.kind]||(()=>begin('drill')))()});

/* ================= song picker ================= */
let songPos=0,songSpd=.85;
function openSongs(){$('#songList').innerHTML=SONGS.map(g=>`<button class="song" data-id="${g.id}"><span><b>${g.t}</b><small>${g.by} · ${g.bpm} BPM</small></span><em>${S.best.songs[g.id]!=null?'Best '+S.best.songs[g.id]+'%':'Play'}</em></button>`).join('');$('#songSheet').hidden=false}
$('#songList').addEventListener('click',e=>{const b=e.target.closest('.song');if(!b)return;$('#songSheet').hidden=true;ac();HAP.tap();startBeat('song',{song:SONGS.find(x=>x.id===b.dataset.id),pos:songPos,spd:songSpd})});
$('#songPos').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;songPos=+b.dataset.v;$$('#songPos button').forEach(x=>x.classList.toggle('on',x===b));HAP.tap()});
$('#songSpd').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;songSpd=+b.dataset.v;$$('#songSpd button').forEach(x=>x.classList.toggle('on',x===b));HAP.tap()});
$('#songX').addEventListener('click',()=>$('#songSheet').hidden=true);
$('#songSheet').addEventListener('click',e=>{if(e.target.id==='songSheet')$('#songSheet').hidden=true});

/* ================= home ================= */
function renderHome(){
 const d=dayXP();$('#ringPip').innerHTML=ring(d.x/S.settings.goal)+pip('happy');
 $('#goalTxt').textContent=d.hit?'Daily goal done!':`${d.x} / ${S.settings.goal} XP today`;
 $('#lvlChip').textContent='Lv '+lvlFrom(S.xp);
 const sk=S.streak,live=sk.last===today()||sk.last===today(-1),n=live?sk.n:0;
 $('#streak').innerHTML=`<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"/></svg>${n}`;$('#streak').setAttribute('aria-label',`${n} day streak`);
 $('#onb').hidden=S.onb||Object.keys(S.cells).length>=6;
 const due=dueCells().length;$('#dueCard').hidden=!due;$('#dueT').textContent=`${due} note${due===1?'':'s'} due today`;
 const dd=S.daily[today()];$('#dailyP').textContent=dd?`Today: ${dd.pts.toLocaleString('en-US')} pts · ${dd.ok}/20. Replays don't count.`:'Same 20 notes for everyone today. One official try.';$('#dailyGo').textContent=dd?'Replay':'Play';
 const ph=S.phase,P=PH[ph],st=S.ps[ph],T=tgtOf(ph);
 $('#phNum').textContent=`Phase ${ph+1} of ${PH.length}`;$('#phBadge').textContent=st&&st.pass?'Passed':ph===S.unlocked?'Up next':'Replay';
 $('#phT').textContent=P.t;$('#phD').textContent=P.d+` Goal: 90% accuracy, median under ${fmt(T)}.`;
 const mn=P.f1-P.f0>12?0:P.f0,mx=P.f1-P.f0>12?12:Math.max(P.f0+5,P.f1);
 const b=Board($('#phBoard'),{minF:mn,maxF:mx,small:true});
 b.set(poolFor(ph).filter(c=>c.f>=mn&&c.f<=mx).map(c=>{const k=S.cells[key(c)];return b.dot(c.s,c.f,k?'':'dim','',k?heat(k.ema):null)}).join(''));
 $('#mA').textContent=st?Math.round(st.acc*100)+'%':'—';$('#bA').style.width=st?st.acc*100+'%':'0';
 $('#mS').textContent=st&&st.med?`${fmt2(st.med)} · goal ${fmt(T)}`:`goal ${fmt(T)}`;$('#bS').style.width=st&&st.med?clamp(T/st.med,0,1)*100+'%':'0';
 $('#modeSeg').hidden=!!P.only;$$('#modeSeg button').forEach(x=>x.classList.toggle('on',x.dataset.m===S.mode));
 $('#path').innerHTML=PH.map((p,i)=>`<button data-ph="${i}" class="${i===ph?'on':''} ${S.ps[i]&&S.ps[i].pass?'done':''}" ${i>S.unlocked?'disabled':''} aria-label="Phase ${i+1}: ${p.t}">${i+1}</button>`).join('');
 $('#bBlitz').textContent=S.best.blitz?`Best: ${S.best.blitz} notes`:'Name as many as you can in 60s';
 $('#bTempo').textContent=S.best.tempo?`Best: ${S.best.tempo} BPM`:'Hit each note before the beat';
 $('#bMil').textContent=S.best.money?`Best: ${money(S.best.money)}`:'15 questions to a million';
 renderMicBtn()}
$('#modeSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.mode=b.dataset.m;save();SFX.tap();HAP.tap();renderHome()});
$('#path').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;S.phase=+b.dataset.ph;save();SFX.tap();HAP.tap();renderHome()});
$('#go').addEventListener('click',()=>{ac();HAP.tap();begin('drill')});
$('#micHome').addEventListener('click',async()=>{ac();S.settings.mic=!S.settings.mic;save();renderMicBtn();HAP.tap();if(S.settings.mic){const ok=await micStart();micStop();if(!ok){S.settings.mic=false;save();renderMicBtn();toast('Mic not available here','Allow the microphone, or open the app from your Cloudflare site.')}else toast('Guitar mic on','Play the notes on your guitar in Find, Read, Shapes and song modes.')}});
$('#onbGo').addEventListener('click',()=>{ac();S.onb=true;save();startPlace()});
$('#onbSkip').addEventListener('click',()=>{S.onb=true;save();renderHome()});
$('#dueGo').addEventListener('click',()=>{ac();startReview()});
$('#dailyGo').addEventListener('click',()=>{ac();startDaily()});
$$('.game').forEach(g=>g.addEventListener('click',()=>{ac();HAP.tap();({blitz:()=>begin('blitz'),tempo:()=>startBeat('tempo'),songs:openSongs,shapes:startShapes,weak:startWeak,duel:startDuel,mil:()=>{location.hash='fretionaire'},place:startPlace}[g.dataset.g])()}));

/* ================= lessons ================= */
const allPos=(pc,a=0,b=12)=>{const o=[];for(const s of ALL)for(let f=a;f<=b;f++)if(pcOf(s,f)===pc)o.push([s,f]);return o};
const everyA=(()=>{const P=allPos(9),l=[];for(const[s,f]of P){if(s>=2){const g=f+12-(OPEN[s-2]-OPEN[s]);if(g<=12)l.push([[s,f],[s-2,g],'oct'])}}return{d:P.map(([s,f])=>[s,f,'A']),l}})();
const LESSONS=[
 {id:'nat',t:'The musical alphabet',sub:'Naturals and the two gaps',w:[0,12],steps:[
  {c:'Notes run from A to G, then start again. Here they are on the low E string.',d:[[5,0,'E'],[5,1,'F'],[5,3,'G'],[5,5,'A'],[5,7,'B'],[5,8,'C'],[5,10,'D'],[5,12,'E']]},
  {c:'Most neighbours are two frets apart, with a sharp or flat in between.',d:[[5,0,'E'],[5,1,'F'],[5,3,'G'],[5,5,'A'],[5,7,'B'],[5,8,'C'],[5,10,'D'],[5,12,'E']],l:[[[5,1],[5,3],'oct'],[[5,3],[5,5],'oct'],[[5,5],[5,7],'oct'],[[5,8],[5,10],'oct'],[[5,10],[5,12],'oct']]},
  {c:'Except E–F and B–C. Those pairs sit right next to each other.',d:[[5,0,'E','sky'],[5,1,'F','sky'],[5,7,'B','sky'],[5,8,'C','sky']],l:[[[5,0],[5,1],'uni'],[[5,7],[5,8],'uni']]},
  {c:'Fret 12 is the open note again, an octave higher. Everything repeats from there.',d:[[5,0,'E','sky'],[5,12,'E','sky']],l:[[[5,0],[5,12],'oct']]}]},
 {id:'oct',t:'The octave shape',sub:'Two strings up, two frets higher',w:[0,12],steps:[
  {c:'Here\'s A at fret 5 on the low E string.',d:[[5,5,'A']]},
  {c:'Two strings up and two frets higher: another A, one octave up.',d:[[5,5,'A'],[3,7,'A']],l:[[[5,5],[3,7],'oct']]},
  {c:'It works from the A string too — open A, then fret 2 on the G string.',d:[[5,5,'A'],[3,7,'A'],[4,0,'A'],[2,2,'A']],l:[[[5,5],[3,7],'oct'],[[4,0],[2,2],'oct']]},
  {c:'Crossing the B string adds a fret: from the D string it\'s three frets higher.',d:[[3,7,'A'],[1,10,'A']],l:[[[3,7],[1,10],'oct']]},
  {c:'Chain the shapes and you\'ve found every A on the neck.',d:everyA.d,l:everyA.l}]},
 {id:'uni',t:'The unison shape',sub:'Same pitch, next string',w:[0,12],steps:[
  {c:'A at fret 5 on the low E string again.',d:[[5,5,'A']]},
  {c:'The same pitch is on the next string up, five frets lower — the open A string.',d:[[5,5,'A'],[4,0,'A']],l:[[[5,5],[4,0],'uni']]},
  {c:'From the D string: fret 7 is A, so fret 2 on the G string is that same A.',d:[[3,7,'A'],[2,2,'A']],l:[[[3,7],[2,2],'uni']]},
  {c:'G to B is the exception — only four frets lower.',d:[[2,9,'E'],[1,5,'E']],l:[[[2,9],[1,5],'uni']]},
  {c:'Then back to normal: B to high E is five frets again.',d:[[2,9,'E'],[1,5,'E'],[0,0,'E']],l:[[[2,9],[1,5],'uni'],[[1,5],[0,0],'uni']]}]},
 {id:'marks',t:'Landmarks: 5, 7 and 12',sub:'Jump from the dots',w:[0,12],steps:[
  {c:'Fret 5 gives you the next string\'s open note (fret 4 on the G string).',d:[[5,5,'A'],[4,0,'A'],[4,5,'D'],[3,0,'D'],[3,5,'G'],[2,0,'G'],[2,4,'B'],[1,0,'B'],[1,5,'E'],[0,0,'E']],l:[[[5,5],[4,0],'uni'],[[4,5],[3,0],'uni'],[[3,5],[2,0],'uni'],[[2,4],[1,0],'uni'],[[1,5],[0,0],'uni']]},
  {c:'Fret 7 is a fifth above the open string: B, E, A, D, F♯, B.',d:[[5,7,'B'],[4,7,'E'],[3,7,'A'],[2,7,'D'],[1,7,'F♯'],[0,7,'B']]},
  {c:'Fret 12 spells the open strings again: E A D G B E.',d:[[5,12,'E'],[4,12,'A'],[3,12,'D'],[2,12,'G'],[1,12,'B'],[0,12,'E']]}]},
 {id:'chords',t:'Major & minor chords',sub:'Root, 3rd, 5th',w:[0,7],steps:[
  {c:'Start on a root: C at fret 3 on the A string.',d:[[4,3,'R','root']]},
  {c:'The 5th is on the next string, two frets up.',d:[[4,3,'R','root'],[3,5,'5','vio']],l:[[[4,3],[3,5],'lnk']]},
  {c:'The major 3rd is on the next string, one fret back.',d:[[4,3,'R','root'],[3,5,'5','vio'],[3,2,'3']],l:[[[4,3],[3,2],'lnk']]},
  {c:'Root, 3rd and 5th make a major chord. Add the octave root for C major.',d:[[4,3,'R','root'],[3,2,'3'],[3,5,'5','vio'],[2,5,'R','root']]},
  {c:'Drop the 3rd one fret to a ♭3 and the chord turns minor — C minor.',d:[[4,3,'R','root'],[3,1,'♭3','no'],[3,5,'5','vio'],[2,5,'R','root']]},
  {c:'Add a ♭7, two frets below the octave root, for C7.',d:[[4,3,'R','root'],[3,2,'3'],[3,5,'5','vio'],[2,3,'♭7','sky']]}]},
 {id:'bshift',t:'The B-string shift',sub:'Why shapes jump a fret',w:[0,12],steps:[
  {c:'Octave shapes go two strings up and two frets higher…',d:[[5,3,'G'],[3,5,'G']],l:[[[5,3],[3,5],'oct']]},
  {c:'…until the jump lands on the B string. Then it\'s three frets higher.',d:[[3,5,'G'],[1,8,'G']],l:[[[3,5],[1,8],'oct']]},
  {c:'Same from the G string to the high E: three frets.',d:[[2,5,'C'],[0,8,'C']],l:[[[2,5],[0,8],'oct']]},
  {c:'The reason: the open strings are a 4th apart, except G to B, which is a major 3rd.',d:[[5,0,'E'],[4,0,'A'],[3,0,'D'],[2,0,'G','sky'],[1,0,'B','sky'],[0,0,'E']]}]}
];
let LS=null;
function renderLessons(){$('#lesList').innerHTML=LESSONS.map((l,i)=>`<button class="les ${S.lessons[l.id]?'done':''}" data-id="${l.id}"><span class="n">${S.lessons[l.id]?'<svg><use href="#i-check"/></svg>':i+1}</span><b>${l.t}</b><small>${l.sub}</small></button>`).join('')}
$('#lesList').addEventListener('click',e=>{const b=e.target.closest('.les');if(!b)return;ac();HAP.tap();openLesson(b.dataset.id)});
function openLesson(id){const L=LESSONS.find(x=>x.id===id);LS={L,i:0,prev:new Set()};$('#lesson').hidden=false;document.body.style.overflow='hidden';$('#lesT').textContent=L.t;LS.b=Board($('#lesB'),{minF:L.w[0],maxF:L.w[1]});showStep()}
function showStep(){const{L,i}=LS,st=L.steps[i];$('#lesC').textContent=st.c;const keys=new Set();let h='',k=0;
 for(const[a,b,c]of st.l||[])h+=LS.b.line({s:a[0],f:a[1]},{s:b[0],f:b[1]},c+' draw');
 for(const[s,f,t,c]of st.d){const kk=s+'-'+f,nw=!LS.prev.has(kk);keys.add(kk);h+=LS.b.dot(s,f,(c||'')+(nw?' pop':''),t);if(nw&&k<8){pluck(OPEN[s]+f,.06+k*.16,true);k++}}
 LS.b.set(h);LS.prev=keys;$('#lesD').innerHTML=L.steps.map((_,j)=>`<i class="${j===i?'on':''}"></i>`).join('');
 $('#lesP').disabled=i===0;$('#lesP').style.opacity=i===0?.4:1;$('#lesN').textContent=i===L.steps.length-1?'Finish':'Next';
 if(i===L.steps.length-1&&!S.lessons[L.id]){S.lessons[L.id]=today();gainXP(20);save();checkBadges()}}
const closeLesson=()=>{$('#lesson').hidden=true;document.body.style.overflow='';LS=null;renderLessons()};
$('#lesN').addEventListener('click',()=>{if(!LS)return;HAP.tap();if(LS.i<LS.L.steps.length-1){LS.i++;showStep()}else{SFX.win();closeLesson()}});
$('#lesP').addEventListener('click',()=>{if(!LS||!LS.i)return;HAP.tap();LS.i--;LS.prev=new Set();showStep()});
$('#lesX').addEventListener('click',closeLesson);
$('#lesB').addEventListener('pointerdown',e=>{if(!LS)return;const p=LS.b.at(e);if(p)pluck(OPEN[p.s]+p.f,0,true)});

/* ================= 2-player duel ================= */
let DU=null;
function startDuel(){const ph=S.unlocked>=5?(S.unlocked>=7?7:5):Math.max(1,S.unlocked),pool=poolFor(ph),acc=PH[ph].acc>0,mx=Math.max(5,...pool.map(c=>c.f));
 DU={pool,acc,sc:[0,0],lock:[false,false],q:null,busy:true,end:performance.now()+60000,iv:0,done:false};
 $('#duel').hidden=false;document.body.style.overflow='hidden';$('#duelEnd').hidden=true;
 $('#d1n').textContent=$('#p1n').value.trim()||'Player 1';$('#d2n').textContent=$('#p2n').value.trim()||'Player 2';
 DU.b=[Board($('#d1b'),{maxF:mx,small:true}),Board($('#d2b'),{maxF:mx,small:true})];
 buildPad($('#d1p'),acc);buildPad($('#d2p'),acc);$('#d1s').textContent=$('#d2s').textContent='0';
 DU.iv=setInterval(()=>{if(!DU||DU.done)return;const left=Math.max(0,DU.end-performance.now());$('#duelT').textContent=Math.ceil(left/1000)+'s';if(left<=0)endDuel()},200);nextDuel()}
function nextDuel(){if(!DU||DU.done)return;let c;do c=pick(DU.pool);while(DU.q&&pcOf(c.s,c.f)===DU.q.pc&&DU.pool.length>2);
 DU.q={...c,pc:pcOf(c.s,c.f),as:asName()};DU.lock=[false,false];['#d1','#d2'].forEach(x=>$(x).classList.remove('lock'));$('#d1m').textContent=$('#d2m').textContent='';
 DU.b.forEach(b=>b.set(b.dot(c.s,c.f,'q')));$$('#duel .k').forEach(k=>k.classList.remove('ok','no'));DU.busy=false}
function duelReveal(){const q=DU.q;DU.b.forEach(b=>b.set(b.dot(q.s,q.f,'pop',nm(q.pc,q.as))));$$('#duel .k').forEach(k=>{if(+k.dataset.pc===q.pc)k.classList.add('ok')})}
function duelTap(i,k){if(!DU||DU.busy||DU.lock[i]||DU.done)return;const pc=+k.dataset.pc,o=1-i,me=$(i?'#d2m':'#d1m'),them=$(o?'#d2m':'#d1m');
 if(pc===DU.q.pc){DU.busy=true;DU.sc[i]++;$(i?'#d2s':'#d1s').textContent=DU.sc[i];me.textContent='Point!';them.textContent='Too slow!';duelReveal();SFX.good(true);HAP.good();pluck(OPEN[DU.q.s]+DU.q.f,.1);if(DU.sc[i]>=15)return setTimeout(endDuel,600);setTimeout(nextDuel,750)}
 else{k.classList.add('no');DU.lock[i]=true;$(i?'#d2':'#d1').classList.add('lock');me.textContent='Locked out';SFX.bad();HAP.bad();if(DU.lock[o]){DU.busy=true;duelReveal();me.textContent=them.textContent=`It was ${nm(DU.q.pc,DU.q.as)}`;setTimeout(nextDuel,1200)}}}
$('#d1p').addEventListener('pointerdown',e=>{const k=e.target.closest('.k');if(k){e.preventDefault();duelTap(0,k)}});
$('#d2p').addEventListener('pointerdown',e=>{const k=e.target.closest('.k');if(k){e.preventDefault();duelTap(1,k)}});
function endDuel(){if(!DU||DU.done)return;DU.done=true;clearInterval(DU.iv);S.stats.duels++;gainXP(25);save();const[a,b]=DU.sc,n1=$('#d1n').textContent,n2=$('#d2n').textContent;
 const w=a===b?'It\'s a draw!':`${a>b?n1:n2} wins!`;const el=$('#duelEnd');el.innerHTML=`<div>${pip(a===b?'think':'wow')}<h2 style="font-size:34px;margin:12px 0 6px"></h2><p style="color:var(--mute);font-weight:800" id="duelSc"></p><div class="row" style="margin-top:16px"><button class="ghost" id="duelDone">Done</button><button class="big gold" id="duelAgain">Rematch</button></div></div>`;
 el.querySelector('h2').textContent=w;$('#duelSc').textContent=`${n1} ${a} — ${b} ${n2}`;el.querySelector('.pip').style.cssText='width:90px;margin:0 auto';el.hidden=false;SFX.fan();HAP.big();confetti();
 $('#duelDone').onclick=closeDuel;$('#duelAgain').onclick=()=>{closeDuel();startDuel()};checkBadges()}
function closeDuel(){if(DU)clearInterval(DU.iv);DU=null;$('#duel').hidden=true;document.body.style.overflow='';route()}
$('#duelX').addEventListener('click',()=>{if(DU&&!DU.done&&(DU.sc[0]||DU.sc[1]))endDuel();else closeDuel()});

/* ================= Fretionaire ================= */
const LAD=[100,200,300,500,1000,2000,4000,8000,16000,32000,64000,125000,250000,500000,1000000],SAFE=new Set([4,9]);
const LET='CDEFGAB',LPC=[0,2,4,5,7,9,11];
const spell=(l,a)=>LET[l]+(a===1?'♯':a===-1?'♭':'');
const ROOTS=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[6,-1],[2,-1],[5,-1],[3,1]];
function above([l,a],steps,semi){const L=(l+steps)%7,pc=(LPC[l]+a+semi+120)%12;let d=(pc-LPC[L]+12)%12;d=d===11?-1:d===10?-2:d;return(d<-1||d>1||(d===1&&(L===2||L===6))||(d===-1&&(L===3||L===0)))?null:[L,d,pc]}
function mk(q,opts,ans,board,ex){const o=shuffle([...new Set(opts)]).slice(0,4);if(!o.includes(ans))o[rnd(4)]=ans;return{q,opts:o,a:o.indexOf(ans),board,ex}}
function noteOpts(pc,as,natOnly){const c=new Set([pc]);const cand=natOnly?shuffle([...NAT].filter(x=>x!==pc).sort((a,b)=>Math.min((a-pc+12)%12,(pc-a+12)%12)-Math.min((b-pc+12)%12,(pc-b+12)%12)).slice(0,4)):shuffle([1,2,10,11,5,7].map(d=>(pc+d)%12));for(const x of cand){if(c.size>=4)break;c.add(x)}return[...c].map(x=>nm(x,as))}
const fretOpts=g=>{const c=new Set([g]);for(const d of shuffle([1,-1,2,-2,3,-3,5])){if(c.size>=4)break;const x=g+d;if(x>=0&&x<=24)c.add(x)}return[...c].map(x=>x?`Fret ${x}`:'Open')};
const fl=x=>x?`Fret ${x}`:'Open';
const G={
 open(){const s=rnd(6),pc=pcOf(s,0);return mk(`What note is the open ${SNUM[s]} string?`,noteOpts(pc,'sharp',1),SH[pc],{maxF:4,dots:[[s,0,'q','?']]},'From low to high: E A D G B E.')},
 lowNat(){const s=4+rnd(2);let f;do f=rnd(6);while(!NAT.has(pcOf(s,f)));const pc=pcOf(s,f);return mk('Name the note at the glowing dot.',noteOpts(pc,'sharp',1),SH[pc],{maxF:5,dots:[[s,f,'q','?']]},`Fret ${f} on the ${SN[s]} string is ${SH[pc]}.`)},
 fretOf(){const s=4+rnd(2);let f;do f=1+rnd(10);while(!NAT.has(pcOf(s,f)));const pc=pcOf(s,f);return mk(`On the ${SN[s]} string, which fret is ${SH[pc]}?`,fretOpts(f),fl(f),null,`${SH[pc]} sits at fret ${f} on the ${SN[s]} string.`)},
 anyNat(){const s=rnd(6);let f;do f=rnd(13);while(!NAT.has(pcOf(s,f)));const pc=pcOf(s,f);return mk('Name the note at the glowing dot.',noteOpts(pc,'sharp',1),SH[pc],{maxF:12,dots:[[s,f,'q','?']]},`${SN[s]} string, fret ${f}: ${SH[pc]}.`)},
 accLow(){const s=4+rnd(2);let f;do f=rnd(13);while(NAT.has(pcOf(s,f)));const pc=pcOf(s,f),as=asName();return mk('Name the note at the glowing dot.',noteOpts(pc,as),nm(pc,as),{maxF:12,dots:[[s,f,'q','?']]},`That's ${SH[pc]}, also called ${FL[pc]}.`)},
 unison(){const s=1+rnd(5),gap=OPEN[s-1]-OPEN[s],f=gap+rnd(13-gap),g=f-gap,pc=pcOf(s,f);return mk(`${SH[pc]} is at fret ${f} on the ${SN[s]} string. Which fret plays the same pitch on the ${SN[s-1]} string?`,fretOpts(g),fl(g),{maxF:12,dots:[[s,f,'',SH[pc]]]},`Next string up, ${gap} frets lower${gap===4?' — the G-to-B jump is one fret shorter':''}.`)},
 octave(){const s=2+rnd(4),gap=OPEN[s-2]-OPEN[s],up=12-gap,f=rnd(13-up),g=f+up,pc=pcOf(s,f);return mk(`${SH[pc]} sits at fret ${f} on the ${SN[s]} string. Where is its octave on the ${SN[s-2]} string?`,fretOpts(g),fl(g),{maxF:12,dots:[[s,f,'',SH[pc]]]},`Two strings up, ${up} frets higher${up===3?' — add one when you cross the B string':''}.`)},
 upper(){const s=rnd(6);let f;do f=12+rnd(13);while(!NAT.has(pcOf(s,f)));const pc=pcOf(s,f);return mk(`What note is at fret ${f} on the ${SN[s]} string?`,noteOpts(pc,'sharp',1),SH[pc],null,`Fret ${f} is fret ${f-12} plus an octave: ${SH[pc]}.`)},
 anyChrom(){const s=rnd(6),f=rnd(13),pc=pcOf(s,f),as=asName();return mk('Name the note at the glowing dot.',noteOpts(pc,as),nm(pc,as),{maxF:12,dots:[[s,f,'q','?']]},`${SN[s]} string, fret ${f}: ${both(pc)}.`)},
 fretChrom(){const s=rnd(6),f=1+rnd(11),pc=pcOf(s,f),as=asName();return mk(`Which fret on the ${SN[s]} string gives ${nm(pc,as)}?`,fretOpts(f),fl(f),null,`${nm(pc,as)} is at fret ${f} on the ${SN[s]} string.`)},
 interval(){const I=[[2,3,'minor 3rd'],[2,4,'major 3rd'],[3,5,'perfect 4th'],[4,7,'perfect 5th'],[6,10,'minor 7th'],[6,11,'major 7th']];let r,iv,x;do{r=pick(ROOTS);iv=pick(I);x=above(r,iv[0],iv[1])}while(!x);const ans=spell(x[0],x[1]),as=x[1]===-1?'flat':'sharp';const o=new Set([ans]);for(const d of shuffle([1,-1,2,-2])){if(o.size>=4)break;const n=nm((x[2]+d+12)%12,as);if(n!==ans)o.add(n)}return mk(`What note is a ${iv[2]} above ${spell(...r)}?`,[...o],ans,null,`A ${iv[2]} is ${iv[1]} frets (semitones) up: ${spell(...r)} → ${ans}.`)},
 chord(){const C=[['major','3rd',2,4],['major','5th',4,7],['minor','♭3',2,3],['minor','5th',4,7],['7','♭7',6,10],['maj7','7th',6,11]];let r,c,x;do{r=pick(ROOTS);c=pick(C);x=above(r,c[2],c[3])}while(!x);const ans=spell(x[0],x[1]),as=x[1]===-1?'flat':'sharp';const o=new Set([ans]);for(const d of shuffle([1,-1,2,3,-2])){if(o.size>=4)break;const n=nm((x[2]+d+12)%12,as);if(n!==ans)o.add(n)}const name=c[0]==='major'||c[0]==='minor'?`${spell(...r)} ${c[0]}`:`${spell(...r)}${c[0]}`;return mk(`What's the ${c[1]} of ${name}?`,[...o],ans,null,`${name}: the ${c[1]} is ${c[3]} semitones above the root, so ${ans}.`)}
};
const TIER=[['open','lowNat','fretOf','lowNat'],['anyNat','accLow','unison','octave','anyNat'],['anyChrom','fretChrom','interval','chord','octave','unison','upper','anyChrom']];
let M=null,mT=0,milPlayers=1;
function milShow(w){$('#milIntro').hidden=w!=='intro';$('#milGame').hidden=w!=='game';$('#milEnd').hidden=w!=='end'}
function milIntro(){milShow('intro');$('#milBest').textContent=S.best.money?`Best on this device: ${money(S.best.money)}`:'';renderLadder(-1)}
function renderLadder(q){$('#ladL').innerHTML=LAD.map((v,i)=>`<li class="${i===q?'cur':i<q?'past':''} ${SAFE.has(i)?'safe':''}"><span>${i+1}</span>${money(v)}</li>`).join('')}
$('#milPl').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;milPlayers=+b.dataset.p;$$('#milPl button').forEach(x=>x.classList.toggle('on',x===b));$('#milNames').hidden=milPlayers<2;HAP.tap()});
function milStart(){ac();HAP.tap();const P=[{name:$('#p1n').value.trim()||'Player 1'}];if(milPlayers===2)P.push({name:$('#p2n').value.trim()||'Player 2'});M={players:P,turn:0};milRun()}
function milRun(){Object.assign(M,{q:0,life:{f:1,a:1,p:1}});$$('.life').forEach(b=>b.disabled=false);$('#mTurn').textContent=M.players.length>1?`${M.players[M.turn].name}'s turn`:'';$('#mTurn').hidden=M.players.length<2;milShow('game');milNext()}
function milNext(){const tier=M.q<5?0:M.q<10?1:2;let Q,g=0;do{Q=G[pick(TIER[tier])]()}while((Q.opts.length<4||Q.a<0)&&g++<20);
 Object.assign(M,{cur:Q,sel:-1,locked:false,gone:new Set(),time:[15,20,30][tier],tier});M.left=M.time;
 $('#mQ').textContent=`Question ${M.q+1}`;$('#mFor').textContent=`for ${money(LAD[M.q])}`;$('#mQt').textContent=Q.q;$('#mHelp').innerHTML='';$('#mEx').textContent='';
 if(Q.board){const b=Board($('#mBoard'),{maxF:Q.board.maxF,small:true});b.set(Q.board.dots.map(d=>b.dot(...d)).join(''))}else $('#mBoard').innerHTML='';
 renderAns();$('#mAct').innerHTML=`<button class="ghost" id="mWalk">Walk away with ${money(M.q?LAD[M.q-1]:0)}</button>`;$('#mWalk').onclick=walk;
 renderLadder(M.q);clearInterval(mT);setClock();mT=setInterval(()=>{if(M.locked)return;M.left--;setClock();if(M.left<=5&&M.left>0)SFX.clock();if(M.left<=0){clearInterval(mT);reveal(true)}},1000)}
function setClock(){$('#mT').textContent=Math.max(0,M.left);$('#mRing').style.strokeDashoffset=131.9*(1-Math.max(0,M.left)/M.time);$('#mRing').style.stroke=M.left<=5?'var(--coral)':'var(--butter)'}
function renderAns(){$('#mAns').innerHTML=M.cur.opts.map((o,i)=>`<button class="loz ${M.gone.has(i)?'gone':''} ${M.sel===i?'sel':''}" data-i="${i}"><span><b>${'ABCD'[i]}:</b>${o}</span></button>`).join('')}
$('#mAns').addEventListener('click',e=>{const b=e.target.closest('.loz');if(!b||!M||M.locked)return;const i=+b.dataset.i;if(M.gone.has(i))return;SFX.tap();HAP.tap();M.sel=i;renderAns();$('#mAct').innerHTML=`<button class="ghost" id="mWalk">Walk away</button><button class="big gold" id="mLock">Final answer</button>`;$('#mWalk').onclick=walk;$('#mLock').onclick=()=>reveal(false)});
function reveal(timeout){if(M.locked)return;M.locked=true;clearInterval(mT);$('#mAct').innerHTML='';if(!timeout){SFX.lock();HAP.tap()}
 setTimeout(()=>{const ok=!timeout&&M.sel===M.cur.a,btn=i=>$(`#mAns [data-i="${i}"]`);
  if(!ok&&M.sel>=0)btn(M.sel).classList.replace('sel','no');btn(M.cur.a).classList.add('ok','blink');$('#mEx').textContent=M.cur.ex;
  if(ok){SFX.win();HAP.good();gainXP(10+M.tier*10);
   if(M.q===14)return setTimeout(()=>milEnd(1e6,'You\'re a Fretionaire!','A million on the neck. Fifteen in a row — that\'s real recall.',true),1400);
   const won=LAD[M.q];M.q++;renderLadder(M.q);
   $('#mAct').innerHTML=`<button class="ghost" id="mWalk">Take ${money(won)}</button><button class="big gold" id="mNext">Play for ${money(LAD[M.q])}</button>`;$('#mWalk').onclick=walk;$('#mNext').onclick=()=>{HAP.tap();milNext()}}
  else{SFX.lose();HAP.bad();let k=-1;for(const i of SAFE)if(i<M.q)k=i;const amt=k>=0?LAD[k]:0;
   setTimeout(()=>milEnd(amt,timeout?'Time\'s up!':'Oh no!',amt?`You fall back to your safe haven of ${money(amt)}.`:'You leave with nothing this time — but now you know that one.'),2200)}},timeout?100:1700)}
function walk(){if(!M)return;clearInterval(mT);M.locked=true;const amt=M.q?LAD[M.q-1]:0;$(`#mAns [data-i="${M.cur.a}"]`).classList.add('ok');$('#mEx').textContent=M.cur.ex;HAP.tap();setTimeout(()=>milEnd(amt,'You walked away',amt?'A smart, safe exit.':'Nothing ventured, nothing lost.'),1600)}
function milEnd(amt,t,p,win){clearInterval(mT);M.players[M.turn].amt=amt;if(amt>S.best.money){S.best.money=amt;lbPost('money',amt)}save();checkBadges();milShow('end');const el=$('#milEnd');
 const two=M.players.length>1;
 if(two&&M.turn===0){el.innerHTML=`${pip(amt?'happy':'oops')}<h2 style="font-size:30px;margin-top:10px"></h2><div class="amt">${money(amt)}</div><p></p><button class="big gold" id="milNextP"></button>`;
  el.querySelector('h2').textContent=`${M.players[0].name}: ${t}`;el.querySelector('p').textContent=`Now pass the phone to ${M.players[1].name}.`;$('#milNextP').textContent=`${M.players[1].name}, start`;$('#milNextP').onclick=()=>{M.turn=1;milRun()};if(win){SFX.fan();confetti()}return}
 if(two){const[a,b]=M.players,w=a.amt===b.amt?null:(a.amt>b.amt?a:b);el.innerHTML=`${pip('wow')}<h2 style="font-size:32px;margin-top:10px"></h2><div class="vs"><div class="${w===a?'win':''}"><span></span><b>${money(a.amt)}</b></div><div class="${w===b?'win':''}"><span></span><b>${money(b.amt)}</b></div></div><button class="big gold" id="milAgain">Play again</button>`;
  el.querySelector('h2').textContent=w?`${w.name} wins!`:'Dead heat!';const sp=el.querySelectorAll('.vs span');sp[0].textContent=a.name;sp[1].textContent=b.name;SFX.fan();HAP.big();confetti()}
 else{el.innerHTML=`${pip(win||amt>=32000?'wow':amt?'happy':'oops')}<h2 style="font-size:32px;margin-top:10px">${t}</h2><div class="amt">${money(amt)}</div><p>${p}</p><p>Best ever: ${money(S.best.money)}</p><button class="big gold" id="milAgain">Play again</button>`;if(win){SFX.fan();HAP.big();confetti()}}
 $('#milAgain').onclick=milStart}
$('#milGo').addEventListener('click',milStart);
$('#milLad').addEventListener('click',()=>$('#ladder').classList.add('open'));$('#ladX').addEventListener('click',()=>$('#ladder').classList.remove('open'));
$$('.life').forEach(b=>b.addEventListener('click',()=>{if(!M||M.locked||b.disabled)return;const l=b.dataset.l,Q=M.cur;b.disabled=true;HAP.tap();SFX.tap();
 if(l==='f'){const w=shuffle([0,1,2,3].filter(i=>i!==Q.a)).slice(0,2);w.forEach(i=>M.gone.add(i));if(w.includes(M.sel))M.sel=-1;renderAns()}
 else if(l==='a'){const vis=[0,1,2,3].filter(i=>!M.gone.has(i)),pc=[72,58,44][M.tier]+rnd(14),p={};p[Q.a]=pc;let rest=100-pc;const others=vis.filter(i=>i!==Q.a);others.forEach((i,k)=>{const v=k===others.length-1?rest:rnd(rest+1);p[i]=v;rest-=v});
  $('#mHelp').innerHTML=`<div class="help"><div class="aud">${[0,1,2,3].map(i=>`<div><span>${p[i]||0}%</span><i style="height:0"></i><span>${'ABCD'[i]}</span></div>`).join('')}</div></div>`;requestAnimationFrame(()=>requestAnimationFrame(()=>$$('.aud i').forEach((x,i)=>x.style.height=((p[i]||0)*.7)+'%')))}
 else{const right=Math.random()<[.95,.8,.62][M.tier],vis=[0,1,2,3].filter(i=>!M.gone.has(i)&&i!==Q.a),g=right||!vis.length?Q.a:pick(vis),a=`${'ABCD'[g]}: ${Q.opts[g]}`;
  const line=[`Easy one! It's ${a}. Lock it in.`,`Pretty sure it's ${a}… yeah, go with that.`,`Ooh, tricky. My gut says ${a}, but don't bet the house on me.`][M.tier];
  $('#mHelp').innerHTML=`<div class="help phone">${pip(M.tier===2?'think':'happy')}<p style="margin:0"><b>Pip:</b> ${esc(line)}</p></div>`}}));

/* ================= explorer ================= */
let exPc=9,exOpt={oct:true,uni:false},exR=0,eb=null;
function renderEx(){$('#exChips').innerHTML=SH.map((n,i)=>`<button class="${i===exPc?'on':''}" data-pc="${i}">${both(i)}</button>`).join('');
 const[a,b]=exR?[12,24]:[0,12];eb=Board($('#exBoard'),{minF:a,maxF:b});const pos=allPos(exPc,a,b).map(([s,f])=>({s,f}));let l='';
 for(const p of pos){if(exOpt.oct&&p.s>=2){const g=p.f+12-(OPEN[p.s-2]-OPEN[p.s]);if(g<=b)l+=eb.line(p,{s:p.s-2,f:g},'oct')}if(exOpt.uni&&p.s>=1){const g=p.f-(OPEN[p.s-1]-OPEN[p.s]);if(g>=a)l+=eb.line(p,{s:p.s-1,f:g},'uni')}}
 eb.set(l+pos.map(p=>eb.dot(p.s,p.f,'',nm(exPc,'sharp'))).join(''))}
$('#exChips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;ac();exPc=+b.dataset.pc;HAP.tap();renderEx();pluck(52+((exPc-4+12)%12),0,true)});
$('#exRange').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;exR=+b.dataset.r;$$('#exRange button').forEach(x=>x.classList.toggle('on',x===b));HAP.tap();renderEx()});
$$('.tg').forEach(b=>b.addEventListener('click',()=>{exOpt[b.dataset.t]=!exOpt[b.dataset.t];b.classList.toggle('on',exOpt[b.dataset.t]);HAP.tap();renderEx()}));
$('#exBoard').addEventListener('pointerdown',e=>{if(!eb)return;const p=eb.at(e);if(!p)return;ac();pluck(OPEN[p.s]+p.f,0,true);HAP.tap()});

/* ================= progress ================= */
let hb=null,hR=0,lbB='blitz';
function renderProgress(){const L=lvlFrom(S.xp),b0=lvlBase(L),b1=lvlBase(L+1),d=dayXP();
 $('#ringPip2').innerHTML=ring(d.x/S.settings.goal)+pip(d.hit?'wow':'happy');$('#ringPip2 .pip').style.cssText='inset:11px;width:50px;height:50px';
 $('#lvlT').textContent=`Level ${L}`;$('#xpT').textContent=`${S.xp-b0} / ${b1-b0} XP`;$('#xpB').style.width=((S.xp-b0)/(b1-b0)*100)+'%';
 $('#goalP').textContent=`Today: ${d.x} / ${S.settings.goal} XP${d.hit?' — goal reached':''} · ${S.xp.toLocaleString('en-US')} XP all-time`;
 renderHeat();
 const got=BADGES.filter(([id])=>S.badges[id]).length;$('#bdgN').textContent=`${got} of ${BADGES.length}`;
 $('#badges').innerHTML=BADGES.map(([id,n,d])=>`<div class="bdg ${S.badges[id]?'got':''}"><svg><use href="#i-medal"/></svg><div><b>${n}</b><small>${d}</small></div></div>`).join('');
 renderLB();renderInstall()}
function renderHeat(){const[a,b]=hR?[12,24]:[0,12];hb=Board($('#heatBoard'),{minF:a,maxF:b});let d='',n=0,c=0;const em=[];
 for(const[k,st]of Object.entries(S.cells)){n+=st.n;c+=st.c;em.push(st.ema)}
 for(let s=0;s<6;s++)for(let f=a;f<=b;f++){const st=S.cells[s+'-'+f];d+=st?hb.dot(s,f,'','',heat(st.ema)):hb.dot(s,f,'dim')}
 hb.set(d);$('#kR').textContent=reflexCount();$('#kM').textContent=em.length?fmt2(median(em)):'—';$('#kA').textContent=n?Math.round(c/n*100)+'%':'—';
 $('#heatDet').textContent=em.length?'Tap a dot to see its numbers.':'Nothing yet — finish a drill and your map fills in.'}
$('#heatRange').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;hR=+b.dataset.r;$$('#heatRange button').forEach(x=>x.classList.toggle('on',x===b));HAP.tap();renderHeat()});
$('#heatBoard').addEventListener('pointerdown',e=>{if(!hb)return;const p=hb.at(e);if(!p)return;ac();const st=S.cells[p.s+'-'+p.f],pc=pcOf(p.s,p.f);pluck(OPEN[p.s]+p.f,0,true);
 const due=st&&st.due!=null?(st.due<=dayNo()?' · due now':` · next review in ${st.due-dayNo()} day${st.due-dayNo()===1?'':'s'}`):'';
 $('#heatDet').textContent=`${both(pc)} · ${SN[p.s]} string, fret ${p.f} — `+(st?`${fmt2(st.ema)} typical, ${Math.round(st.c/st.n*100)}% of ${st.n}${due}`:'not practised yet')});
$('#heatGo').addEventListener('click',()=>{ac();startWeak()});

/* ================= leaderboards (Cloudflare Pages Function + KV) ================= */
const API='/api/scores';
function lbPost(b,score){const n=S.settings.name.trim();if(!S.settings.online||!n||!score)return;try{fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({board:b,name:n,score})}).catch(()=>{})}catch(e){}}
async function renderLB(){const ul=$('#lbList'),note=$('#lbNote'),b=lbB==='daily'?'daily-'+today():lbB;ul.innerHTML='<li><em>Loading…</em></li>';
 note.textContent=S.settings.online&&S.settings.name?`Posting as ${S.settings.name}.`:'To appear here, add a leaderboard name and turn on "Share my scores online" in preferences.';
 try{const r=await fetch(`${API}?board=${encodeURIComponent(b)}`,{cache:'no-store'});if(!r.ok)throw 0;const j=await r.json();ul.innerHTML='';
  if(!j.top||!j.top.length){ul.innerHTML='<li><em>No scores yet — be the first.</em></li>';return}
  j.top.forEach((x,i)=>{const li=document.createElement('li');if(x.name===S.settings.name)li.className='me';const a=document.createElement('span');a.textContent=i+1;const nmEl=document.createElement('em');nmEl.textContent=x.name;const sc=document.createElement('b');sc.textContent=lbB==='money'?money(x.score):lbB==='tempo'?x.score+' BPM':x.score.toLocaleString('en-US');li.append(a,nmEl,sc);ul.appendChild(li)})}
 catch(e){ul.innerHTML='<li><em>Leaderboards go live on your Cloudflare site.</em></li>'}}
$('#lbSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;lbB=b.dataset.b;$$('#lbSeg button').forEach(x=>x.classList.toggle('on',x===b));HAP.tap();renderLB()});

/* ================= backup & restore ================= */
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))),dec=t=>JSON.parse(decodeURIComponent(escape(atob(t.trim()))));
function restore(o){if(!o||typeof o!=='object'||!o.cells)throw 0;localStorage.setItem(KEY,JSON.stringify(o));load();save();route();toast('Progress restored',`Level ${lvlFrom(S.xp)} · ${Object.keys(S.cells).length} spots`)}
$('#bkFile').addEventListener('click',()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download=`fret-reflex-backup-${today()}.json`;document.body.appendChild(a);a.click();a.remove();$('#bkNote').textContent='Backup file saved.'}catch(e){$('#bkNote').textContent='Downloads are blocked here — use "Copy backup code" instead.'}});
$('#bkCopy').addEventListener('click',()=>{const t=enc(S);navigator.clipboard.writeText(t).then(()=>{$('#bkNote').textContent='Backup code copied. Paste it somewhere safe, or into the app on your other device.';HAP.good()},()=>{ask({t:'Your backup code',p:'Copy this text and keep it somewhere safe.',input:true,val:t,no:null,yes:'Done'})})});
$('#bkImp').addEventListener('click',async()=>{const v=await ask({t:'Restore from code',p:'Paste a backup code. This replaces the progress on this device.',input:true,yes:'Restore',danger:true});if(!v)return;try{restore(dec(v))}catch(e){ask({t:'That code didn\'t work',p:'Check you copied the whole thing and try again.',no:null})}});
$('#bkFileIn').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const ok=await ask({t:'Restore this backup?',p:'This replaces the progress on this device.',yes:'Restore',danger:true});if(!ok)return;try{restore(JSON.parse(await f.text()))}catch(x){ask({t:'That file didn\'t work',p:'Choose a Fret Reflex backup (.json) file.',no:null})}});

/* ================= install (PWA) ================= */
let instEvt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEvt=e;renderInstall()});
function renderInstall(){const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone,ios=/iP(hone|ad|od)/.test(navigator.userAgent);
 $('#instCard').hidden=!!standalone;$('#instGo').hidden=!instEvt;
 $('#instP').textContent=instEvt?'Add Fret Reflex to your home screen. It opens full-screen and works offline.':ios?'In Safari, tap Share, then "Add to Home Screen". It opens full-screen and works offline.':'Open your Cloudflare site in Chrome or Safari and choose "Install" or "Add to Home Screen".'}
$('#instGo').addEventListener('click',async()=>{if(!instEvt)return;instEvt.prompt();await instEvt.userChoice.catch(()=>{});instEvt=null;renderInstall()});

/* ================= preferences ================= */
function renderSheet(){const st=S.settings;$$('#sTgt button').forEach(b=>b.classList.toggle('on',+b.dataset.v===st.target));$$('#sGoal button').forEach(b=>b.classList.toggle('on',+b.dataset.v===st.goal));$$('#sNames button').forEach(b=>b.classList.toggle('on',b.dataset.v===st.names));$('#sVol').value=st.vol;$('#sName').value=st.name;$$('.tog').forEach(b=>{b.classList.toggle('on',!!st[b.dataset.k]);b.setAttribute('aria-pressed',!!st[b.dataset.k])})}
const closeSheet=()=>{$('#sheet').hidden=true;route()};
$('#gear').addEventListener('click',()=>{renderSheet();$('#sheet').hidden=false;HAP.tap()});
$('#sheetX').addEventListener('click',closeSheet);$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
for(const[id,k,num]of[['#sTgt','target',1],['#sGoal','goal',1],['#sNames','names',0]])$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.settings[k]=num?+b.dataset.v:b.dataset.v;save();renderSheet();SFX.tap();HAP.tap()});
$('#sVol').addEventListener('input',e=>{S.settings.vol=+e.target.value;if(MG)MG.gain.value=S.settings.vol/100*.9;save()});
$('#sVol').addEventListener('change',()=>{ac();SFX.good(true)});
$('#sName').addEventListener('input',e=>{S.settings.name=e.target.value.replace(/[^\p{L}\p{N} _.\-']/gu,'').slice(0,16);save()});
$$('.tog').forEach(b=>b.addEventListener('click',async()=>{const k=b.dataset.k;S.settings[k]=!S.settings[k];save();renderSheet();HAP.good();SFX.tap();
 if(k==='mic'&&S.settings.mic){const ok=await micStart();micStop();if(!ok){S.settings.mic=false;save();renderSheet();toast('Mic not available here','Allow the microphone, or open the app from your Cloudflare site.')}}}));
$('#reset').addEventListener('click',async()=>{const ok=await ask({t:'Reset everything?',p:'This clears phases, speed map, XP, badges, streak and best scores on this device. Preferences stay.',yes:'Reset',danger:true});if(!ok)return;const keep=S.settings;S=structuredClone(DEF);S.settings=keep;save();$('#sheet').hidden=true;HAP.bad();route()});

/* ================= routing & start ================= */
const VIEWS=['train','fretionaire','learn','progress'],ALIAS={heatmap:'progress',explore:'learn'};
function route(){let v=location.hash.slice(1);v=ALIAS[v]||v;if(!VIEWS.includes(v))v='train';VIEWS.forEach(x=>$('#v-'+x).hidden=x!==v);$$('.tabs a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
 if(v==='train')renderHome();else if(v==='progress')renderProgress();else if(v==='learn'){renderLessons();renderEx()}else if(!M||$('#milGame').hidden)milIntro()}
$$('.tabs a').forEach(a=>a.addEventListener('click',()=>{HAP.tap();SFX.tap();setTimeout(()=>scrollTo(0,0),0)}));
window.addEventListener('hashchange',route);
document.addEventListener('pointerdown',()=>ac(),{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&MIC.on&&(!SES||SES.done))micStop()});
dayXP();route();setTimeout(checkBadges,800);
if('serviceWorker' in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
