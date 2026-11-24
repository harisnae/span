'use strict';
/* ================================================================
   SPAN — a linear algebra engine
   0. refs / 1. fraction math / 2. rng+storage / 3. canvas engine
   4. render toolkit / 5. fx / 6. deck widgets / 7. exercise families
   8. world scenes / 9. game flow / 10. hud+loop / 11. dom meta
   ================================================================ */

/* ---------- 0. refs ---------- */
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
const $=id=>document.getElementById(id);
const FONT="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

/* ---------- 1. fraction math (exact — the game never computes for you,
       it only checks you) ---------- */
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){const t=a%b;a=b;b=t;}return a||1;};
const F=(n,d=1)=>{if(d<0){n=-n;d=-d;}const g=gcd(n,d);return{n:n/g,d:d/g};};
const f0=F(0),f1=F(1);
const fAdd=(a,b)=>F(a.n*b.d+b.n*a.d,a.d*b.d);
const fSub=(a,b)=>F(a.n*b.d-b.n*a.d,a.d*b.d);
const fMul=(a,b)=>F(a.n*b.n,a.d*b.d);
const fDiv=(a,b)=>b.n===0?null:F(a.n*b.d,a.d*b.n);
const fEq=(a,b)=>a.n===b.n&&a.d===b.d;
const isZ=a=>a.n===0;
const fv=a=>a.n/a.d;
const fs=a=>a.d===1?String(a.n):(a.n+'/'+a.d);
const fParse=s=>{s=(s||'').trim().replace(/−/g,'-');if(!s)return null;
 let m=s.match(/^(-?\d+)\/(-?\d+)$/);if(m){const d=+m[2];if(!d)return null;return F(+m[1],d);}
 m=s.match(/^-?\d*\.?\d+$/);if(m){const p=(s.split('.')[1]||'').length;
  return F(Math.round(parseFloat(s)*10**p),10**p);}return null;};
const vAdd=(u,v)=>u.map((x,i)=>fAdd(x,v[i]));
const vSub=(u,v)=>u.map((x,i)=>fSub(x,v[i]));
const vScale=(c,u)=>u.map(x=>fMul(c,x));
const vDot=(u,v)=>u.reduce((s,x,i)=>fAdd(s,fMul(x,v[i])),f0);
const vIsZ=u=>u.every(isZ);
const mMul=(A,B)=>A.map(row=>B[0].map((_,j)=>row.reduce((s,v,k)=>fAdd(s,fMul(v,B[k][j])),f0)));
const mMulV=(A,v)=>A.map(row=>vDot(row,v));
const mEq=(A,B)=>A.every((r,i)=>r.every((x,j)=>fEq(x,B[i][j])));
const I2=[[f1,f0],[f0,f1]];

/* ---------- 2. rng + storage ---------- */
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;
 let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;
 return((t^(t>>>14))>>>0)/4294967296;};}
const RI=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const pick=(r,arr)=>arr[Math.floor(r()*arr.length)];
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}},
 set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};
const P=store.get('span_p',{stars:{},cells:0,plays:0,seen:[]});
const seenSet=new Set(P.seen);
function markSeen(k){seenSet.add(k);P.seen.push(k);
 if(P.seen.length>1200)P.seen=P.seen.slice(-800);store.set('span_p',P);}

/* ---------- 3. canvas engine ---------- */
const G={screen:'title',run:null,rt:null,dirty:true,toast:null};
let W=0,H=0,DPR=1,BASE=14,zones={};
function resize(){DPR=Math.min(window.devicePixelRatio||1,2.5);
 W=window.innerWidth;H=window.innerHeight;
 cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
 cv.style.width=W+'px';cv.style.height=H+'px';
 BASE=Math.round(Math.max(13,Math.min(17,W/24)));
 const hud=Math.max(48,Math.min(66,H*0.08));
 if(W/H>1.05){const dw=Math.min(W*0.42,430);
  zones={hud:{x:0,y:0,w:W,h:hud},scene:{x:0,y:hud,w:W-dw,h:H-hud},deck:{x:W-dw,y:hud,w:dw,h:H-hud}};}
 else{const dh=Math.max(252,Math.min(H*0.42,380));
  zones={hud:{x:0,y:0,w:W,h:hud},scene:{x:0,y:hud,w:W,h:H-hud-dh},deck:{x:0,y:H-dh,w:W,h:dh}};}
 G.dirty=true;}
window.addEventListener('resize',resize);

const lerp=(a,b,t)=>a+(b-a)*t;
const easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function rr(x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);
 ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function txt(s,x,y,size,color,align='center',weight=''){ctx.fillStyle=color;
 ctx.font=(weight?weight+' ':'')+size+'px '+FONT;ctx.textAlign=align;ctx.textBaseline='middle';
 ctx.fillText(s,x,y);}
function wrapLines(s,w,size){ctx.font=size+'px '+FONT;const out=[];let cur='';
 for(const wd of String(s).split(' ')){const t=cur?cur+' '+wd:wd;
  if(ctx.measureText(t).width>w&&cur){out.push(cur);cur=wd;}else cur=t;}
 if(cur)out.push(cur);return out;}

/* ---------- 4. render toolkit ---------- */
class Grid{constructor(rect,half=10){this.r=rect;this.half=half;
  this.scale=Math.min(rect.w,rect.h)/2/half*0.92;
  this.cx=rect.x+rect.w/2;this.cy=rect.y+rect.h/2;}
 X(x){return this.cx+x*this.scale;}Y(y){return this.cy-y*this.scale;}
 draw(){const r=this.r;ctx.save();rr(r.x+3,r.y+3,r.w-6,r.h-6,12);ctx.clip();
  ctx.fillStyle='rgba(10,18,36,.6)';ctx.fillRect(r.x,r.y,r.w,r.h);
  ctx.lineWidth=1;ctx.strokeStyle='rgba(120,150,200,.09)';
  for(let i=-this.half;i<=this.half;i++){const X=this.X(i),Y=this.Y(i);
   ctx.beginPath();ctx.moveTo(X,r.y);ctx.lineTo(X,r.y+r.h);ctx.stroke();
   ctx.beginPath();ctx.moveTo(r.x,Y);ctx.lineTo(r.x+r.w,Y);ctx.stroke();}
  ctx.strokeStyle='rgba(140,170,220,.4)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(this.X(-this.half),this.Y(0));ctx.lineTo(this.X(this.half),this.Y(0));ctx.stroke();
  ctx.beginPath();ctx.moveTo(this.X(0),this.Y(-this.half));ctx.lineTo(this.X(0),this.Y(this.half));ctx.stroke();
  ctx.fillStyle='rgba(140,170,220,.55)';ctx.font='10px '+FONT;ctx.textAlign='center';
  for(let i=-this.half;i<=this.half;i+=5){if(i){ctx.fillText(i,this.X(i),this.Y(0)+12);
   ctx.fillText(i,this.X(0)-12,this.Y(i));}}
  ctx.restore();}}
class Iso{constructor(rect){this.r=rect;this.s=Math.min(rect.w,rect.h)/8;
  this.cx=rect.x+rect.w/2;this.cy=rect.y+rect.h*0.6;}
 P(x,y,z){return[this.cx+(x-y)*this.s*0.87,this.cy+(x+y)*this.s*0.5-z*this.s*0.95];}
 axes(){[[3.2,0,0,'x'],[0,3.2,0,'y'],[0,0,3.2,'z']].forEach(v=>{const p=this.P(v[0],v[1],v[2]);
  ctx.strokeStyle='rgba(140,170,220,.45)';ctx.lineWidth=2;ctx.beginPath();
  ctx.moveTo(this.cx,this.cy);ctx.lineTo(p[0],p[1]);ctx.stroke();txt(v[3],p[0],p[1],11,'#8fa3c8');});}}
function arrow(g,x1,y1,x2,y2,color,w=3.5,dash){const X1=g.X(x1),Y1=g.Y(y1),X2=g.X(x2),Y2=g.Y(y2);
 if(dash)ctx.setLineDash([6,5]);
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(X1,Y1);ctx.lineTo(X2,Y2);ctx.stroke();ctx.setLineDash([]);
 const a=Math.atan2(Y2-Y1,X2-X1),h=6+w*1.6;ctx.fillStyle=color;ctx.beginPath();
 ctx.moveTo(X2,Y2);ctx.lineTo(X2-h*Math.cos(a-.42),Y2-h*Math.sin(a-.42));
 ctx.lineTo(X2-h*Math.cos(a+.42),Y2-h*Math.sin(a+.42));ctx.closePath();ctx.fill();}
function star(g,x,y,color,t=1){const X=g.X(x),Y=g.Y(y),R=10+4*Math.sin(Math.min(1,t)*Math.PI);
 ctx.fillStyle=color;ctx.beginPath();
 for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?R*.45:R;
  ctx.lineTo(X+r*Math.cos(a),Y+r*Math.sin(a));}ctx.closePath();ctx.fill();}
function drawX(g,x,y){const X=g.X(x),Y=g.Y(y);ctx.strokeStyle='#ef5b6e';ctx.lineWidth=3.5;
 ctx.lineCap='round';ctx.beginPath();ctx.moveTo(X-8,Y-8);ctx.lineTo(X+8,Y+8);
 ctx.moveTo(X+8,Y-8);ctx.lineTo(X-8,Y+8);ctx.stroke();}
function drone(g,x,y){const X=g.X(x),Y=g.Y(y);ctx.save();
 ctx.shadowColor='#4fc3f7';ctx.shadowBlur=14;ctx.fillStyle='#eaf6ff';
 ctx.beginPath();ctx.moveTo(X,Y-9);ctx.lineTo(X+7,Y+7);ctx.lineTo(X,Y+3);
 ctx.lineTo(X-7,Y+7);ctx.closePath();ctx.fill();ctx.restore();}
function dot(g,x,y,color,R=7){ctx.fillStyle=color;ctx.beginPath();
 ctx.arc(g.X(x),g.Y(y),R,0,7);ctx.fill();}
function matPanel(x,y,mat,opts={}){const cs=opts.cs||Math.min(34,(zones.scene.h*0.6)/4);
 const rows=mat.length,cols=mat[0].length,w=cols*cs+16,h=rows*cs+8;
 ctx.strokeStyle=opts.color||'#5a7bb8';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(x+7,y+2);ctx.lineTo(x+1,y+2);ctx.lineTo(x+1,y+h-2);ctx.lineTo(x+7,y+h-2);ctx.stroke();
 ctx.beginPath();ctx.moveTo(x+w-7,y+2);ctx.lineTo(x+w-1,y+2);ctx.lineTo(x+w-1,y+h-2);ctx.lineTo(x+w-7,y+h-2);ctx.stroke();
 mat.forEach((row,i)=>row.forEach((v,j)=>{const cx=x+8+j*cs+cs/2,cy=y+4+i*cs+cs/2;
  if(opts.rowHl&&opts.rowHl.includes(i)){ctx.fillStyle='rgba(79,195,247,.16)';
   rr(cx-cs/2+1,cy-cs/2+1,cs-2,cs-2,5);ctx.fill();}
  if(opts.cellHl&&opts.cellHl.includes(i+','+j)){ctx.fillStyle='rgba(255,213,79,.2)';
   rr(cx-cs/2+1,cy-cs/2+1,cs-2,cs-2,5);ctx.fill();}
  txt(opts.fmt?opts.fmt(v):fs(v),cx,cy,Math.min(15,cs*.44),'#dfe9ff');}));
 if(opts.rowLabels)opts.rowLabels.forEach((L,i)=>txt(L,x-6,y+4+i*cs+cs/2,11,'#8fa3c8','right'));
 return{x,y,w,h,cs};}
function linePtsF(a,b,c,half){const pts=[];
 if(Math.abs(b)>1e-9)for(const X of[-half,half]){const Y=(c-a*X)/b;
  if(Y>=-half-1e-9&&Y<=half+1e-9)pts.push([X,Y]);}
 if(Math.abs(a)>1e-9)for(const Y of[-half,half]){const X=(c-b*Y)/a;
  if(X>=-half-1e-9&&X<=half+1e-9)pts.push([X,Y]);}
 const out=[];for(const p of pts)
  if(!out.some(q=>Math.abs(q[0]-p[0])<1e-6&&Math.abs(q[1]-p[1])<1e-6))out.push(p);
 return out.length>=2?out:null;}
function drawSysLine(g,a,b,c,color,w=3,dash){const p=linePtsF(a,b,c,g.half);if(!p)return;
 if(dash)ctx.setLineDash([7,6]);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();
 ctx.moveTo(g.X(p[0][0]),g.Y(p[0][1]));ctx.lineTo(g.X(p[1][0]),g.Y(p[1][1]));
 ctx.stroke();ctx.setLineDash([]);}
function interF(r1,r2){const[a,b,c]=r1,[d,e,f]=r2,D=a*e-b*d;
 if(Math.abs(D)<1e-9)return null;return[(c*e-b*f)/D,(a*f-c*d)/D];}
function walkPos(segs,t){let x=0,y=0;const trail=[[0,0]],u=easeIO(t)*segs.length;
 for(let i=0;i<segs.length;i++){
  if(u>=i+1){x+=segs[i][0];y+=segs[i][1];trail.push([x,y]);}
  else if(u>i){const f=u-i;x+=segs[i][0]*f;y+=segs[i][1]*f;trail.push([x,y]);break;}
  else break;}
 return{x,y,trail};}

/* ---------- 5. fx: audio, particles, toast ---------- */
let AC=null;
function snd(f,d=.08,type='sine',v=.12,when=0){try{
 if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();
 const t=AC.currentTime+when,o=AC.createOscillator(),g=AC.createGain();
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);
 g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(AC.destination);
 o.start(t);o.stop(t+d+.02);}catch(e){}}
const sClick=()=>snd(620,.04,'square',.05);
const sGood=()=>{snd(523,.09);snd(784,.13,'sine',.12,.09);};
const sBad=()=>snd(150,.2,'sawtooth',.09);
const sWin=()=>[523,659,784,1046].forEach((f,i)=>snd(f,.14,'sine',.12,i*.11));
let parts=[];
function burst(x,y,color,n=28){for(let i=0;i<n;i++){const a=Math.random()*7,s=2+Math.random()*4;
 parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,life:1,color});}}
function updParts(dt){parts=parts.filter(p=>{p.x+=p.vx*dt*.06;p.y+=p.vy*dt*.06;
 p.vy+=dt*.008;p.life-=dt/700;return p.life>0;});}
function drawParts(){parts.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);
 ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3*p.life+1,0,7);ctx.fill();});ctx.globalAlpha=1;}
function toast(t,dur=2600){G.toast={text:t,t:dur};}

/* ---------- 6. deck widgets ---------- */
const KEYS=['7','8','9','⌫','4','5','6','/','1','2','3','.','C','-','0','✓'];
const Deck={w:null,ui:[],
 set(spec){this.w=Object.assign({values:[],active:0},spec);
  if(spec.type==='boxes')this.w.values=spec.labels.map(()=>'');
  if(spec.type==='grid')this.w.values=Array(spec.rows*spec.cols).fill('');
  if(spec.type==='rowop'){this.w.values=Array(spec.rowLen||3).fill('');
   this.w.stage=spec.free?'op':'entry';this.w.moves=0;this.w.kStr='';
   this.w.src=-1;this.w.tgt=-1;this.w.pickA=-1;this.w.need='';}},
 draw(){this.ui=[];const w=this.w;if(!w)return;const z=zones.deck;
  ctx.fillStyle='#0b1220';ctx.fillRect(z.x,z.y,z.w,z.h);
  ctx.fillStyle=WCOL[G.run.world];ctx.globalAlpha=.5;
  ctx.fillRect(z.x,z.y,z.w,2);ctx.globalAlpha=1;
  if(w.type==='chips')this.drawChips(z);
  else if(w.type==='boxes')this.drawBoxes(z);
  else if(w.type==='grid')this.drawGridIn(z);
  else if(w.type==='rowop')this.drawRowop(z);},
 chip(x,y,w,h,label,cb,accent){ctx.fillStyle='rgba(255,255,255,.09)';rr(x,y,w,h,10);ctx.fill();
  if(accent){ctx.strokeStyle=accent;ctx.lineWidth=1.5;rr(x,y,w,h,10);ctx.stroke();}
  txt(label,x+w/2,y+h/2,BASE-1,'#e8eefc');this.ui.push({x,y,w,h,cb});},
 drawChips(z){const w=this.w,area={x:z.x+12,y:z.y+14,w:z.w-24,h:z.h-28};
  ctx.font=(BASE-1)+'px '+FONT;let x=area.x,y=area.y;const ch=Math.min(48,area.h/3),gap=8;
  w.options.forEach(op=>{const tw=ctx.measureText(op).width+30;
   if(x+tw>area.x+area.w&&x>area.x){x=area.x;y+=ch+gap;}
   this.chip(x,y,tw,ch,op,()=>{sClick();doCommit([w.options.indexOf(op)]);});x+=tw+gap;});},
 drawBoxes(z){const w=this.w,area={x:z.x+10,y:z.y+8,w:z.w-20,h:z.h*.4};
  const n=w.labels.length,perRow=n>4?Math.ceil(n/2):n;
  const bw=Math.min(76,(area.w-8*(perRow-1))/perRow),bh=Math.min(52,area.h/(n>perRow?2:1)-16);
  const rows=Math.ceil(n/perRow),rowW=perRow*bw+(perRow-1)*8;
  w.labels.forEach((lb,i)=>{const row=Math.floor(i/perRow),col=i%perRow;
   const bx=area.x+(area.w-rowW)/2+col*(bw+8),by=area.y+10+row*(bh+26);
   txt(lb,bx+bw/2,by-8,10.5,'#8fa3c8');
   const act=i===w.active;
   ctx.fillStyle=act?'rgba(79,195,247,.16)':'rgba(255,255,255,.07)';rr(bx,by,bw,bh,8);ctx.fill();
   ctx.strokeStyle=act?WCOL[G.run.world]:'rgba(255,255,255,.18)';ctx.lineWidth=act?2:1;rr(bx,by,bw,bh,8);ctx.stroke();
   const v=w.values[i];
   txt(v||(act?'|':''),bx+bw/2,by+bh/2,Math.max(15,bh*.4),'#e8eefc','center',v?'600':'400');
   this.ui.push({x:bx,y:by,w:bw,h:bh,cb:()=>{w.active=i;G.dirty=true;}});});
  this.drawKeypad(z);},
 drawGridIn(z){const w=this.w,area={x:z.x+10,y:z.y+8,w:z.w-20,h:z.h*.4};
  const rows=w.rows,cols=w.cols,cs=Math.min(58,(area.w-24)/cols,(area.h-20)/rows);
  const gw=cols*cs,gh=rows*cs,x0=area.x+(area.w-gw)/2,y0=area.y+(area.h-gh)/2+4;
  ctx.strokeStyle='#5a7bb8';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(x0-8+6,y0+2);ctx.lineTo(x0-8,y0+2);ctx.lineTo(x0-8,y0+gh-2);ctx.lineTo(x0-8+6,y0+gh-2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(x0+gw+8-6,y0+2);ctx.lineTo(x0+gw+8,y0+2);ctx.lineTo(x0+gw+8,y0+gh-2);ctx.lineTo(x0+gw+8-6,y0+gh-2);ctx.stroke();
  for(let i=0;i<rows*cols;i++){const r=Math.floor(i/cols),c=i%cols;
   const bx=x0+c*cs,by=y0+r*cs,act=i===w.active;
   ctx.fillStyle=act?'rgba(79,195,247,.16)':'rgba(255,255,255,.06)';rr(bx+1,by+1,cs-2,cs-2,6);ctx.fill();
   ctx.strokeStyle=act?WCOL[G.run.world]:'rgba(255,255,255,.16)';ctx.lineWidth=act?2:1;rr(bx+1,by+1,cs-2,cs-2,6);ctx.stroke();
   const v=w.values[i];txt(v||(act?'|':''),bx+cs/2,by+cs/2,Math.max(14,cs*.32),'#e8eefc','center',v?'600':'400');
   this.ui.push({x:bx,y:by,w:cs,h:cs,cb:()=>{w.active=i;G.dirty=true;}});}
  this.drawKeypad(z);},
 drawKeypad(z){const h=z.h*.52,r={x:z.x+10,y:z.y+z.h-h-8,w:z.w-20,h:h-12};
  const cw=r.w/4,ch=r.h/4;
  KEYS.forEach((k,i)=>{const cx=r.x+(i%4)*cw+cw/2,cy=r.y+Math.floor(i/4)*ch+ch/2;
   const bw=cw-8,bh=ch-8,isC=k==='✓';
   ctx.fillStyle=isC?'rgba(79,195,247,.28)':(k==='⌫'||k==='C')?'rgba(255,255,255,.06)':'rgba(255,255,255,.11)';
   rr(cx-bw/2,cy-bh/2,bw,bh,10);ctx.fill();
   if(isC){ctx.strokeStyle='#4fc3f7';ctx.lineWidth=1.5;rr(cx-bw/2,cy-bh/2,bw,bh,10);ctx.stroke();}
   txt(k,cx,cy,Math.max(16,bh*.42),isC?'#4fc3f7':'#dfe9ff','center','600');
   this.ui.push({x:cx-bw/2,y:cy-bh/2,w:bw,h:bh,cb:()=>{sClick();Deck.key(k);}});});},
 drawRowop(z){const w=this.w,top={x:z.x+10,y:z.y+8,w:z.w-20,h:z.h*.36};
  txt('MOVES: '+w.moves,z.x+z.w-12,z.y+16,11,'#8fa3c8','right');
  if(w.stage==='op'){
   txt('Choose an operation:',top.x,top.y+12,12.5,'#e8eefc','left');
   const names=['⇄ Swap rows','× Scale row','＋ Row combo'];
   names.forEach((nm,i)=>this.chip(top.x,top.y+26+i*0+Math.floor(i/1)*0+ (i*0),0,0,'',null)); // placeholder
   // (drawn properly below)
   names.forEach((nm,i)=>{const cyy=top.y+26+i*0;});
   const ch=44,gap=8;let y=top.y+26;
   ['⇄ Swap rows','× Scale row','＋ Row combo'].forEach((nm,i)=>{
    this.chip(top.x,y,Math.min(top.w,190),ch,nm,()=>{sClick();w.opKind=['swap','scale','combo'][i];
     w.stage='rows';w.pickA=-1;w.src=-1;w.tgt=-1;w.need=i===2?'src':'';G.dirty=true;});
    y+=ch+gap;});
  }else if(w.stage==='rows'){
   const msg=w.opKind==='swap'?'Tap the two rows to swap':
    w.opKind==='scale'?'Tap the row to scale':(w.need==='src'?'Tap the SOURCE row (k·Rsrc)':'Tap the TARGET row');
   txt(msg,top.x,top.y+12,12.5,'#e8eefc','left');
   const ch=44;w.mat.forEach((row,i)=>{
    this.chip(top.x,top.y+26+i*(ch+8),110,ch,'R'+(i+1),()=>{
     sClick();
     if(w.opKind==='swap'){if(w.pickA<0)w.pickA=i;
      else if(i!==w.pickA){const m=w.mat;[m[w.pickA],m[i]]=[m[i],m[w.pickA]];
       w.moves++;w.pickA=-1;w.stage='op';if(rrefDone(m))finishRowop();}}
     else if(w.opKind==='scale'){w.tgt=i;w.stage='k';w.kStr='';}
     else{if(w.need==='src'){w.src=i;w.need='tgt';}else if(i!==w.src){w.tgt=i;w.stage='k';w.kStr='';}}
     G.dirty=true;},w.pickA===i||w.src===i?'#ffd54f':null);});
  }else if(w.stage==='k'){
   const lbl=w.opKind==='scale'?'New R'+(w.tgt+1)+' = k · R'+(w.tgt+1):
    'New R'+(w.tgt+1)+' = R'+(w.tgt+1)+' + k · R'+(w.src+1);
   txt(lbl,top.x,top.y+12,12.5,'#e8eefc','left');
   const bx=top.x,bw2=110,by=top.y+26;
   ctx.fillStyle='rgba(79,195,247,.14)';rr(bx,by,bw2,44,8);ctx.fill();
   ctx.strokeStyle='#4fc3f7';ctx.lineWidth=2;rr(bx,by,bw2,44,8);ctx.stroke();
   txt('k = '+w.kStr+(Math.floor(Date.now()/500)%2?'|':''),bx+bw2/2,by+22,17,'#e8eefc','center','600');
   this.drawKeypad(z);
  }else if(w.stage==='entry'){
   const lbl=w.free?('Type the new R'+(w.tgt+1)):w.opText;
   txt(lbl,top.x,top.y+12,12.5,'#e8eefc','left');
   const n=w.values.length,perRow=n>3?Math.ceil(n/2):n;
   const bw=Math.min(70,(top.w-8*(perRow-1))/perRow);
   w.values.forEach((v,i)=>{const row=Math.floor(i/perRow),col=i%perRow;
    const bx=top.x+col*(bw+8),by=top.y+26+row*62;
    const act=i===w.active,bad=w.flash&&w.flash.cells[i];
    ctx.fillStyle=bad?'rgba(239,91,110,.2)':act?'rgba(79,195,247,.16)':'rgba(255,255,255,.07)';
    rr(bx,by,bw,46,8);ctx.fill();
    ctx.strokeStyle=bad?'#ef5b6e':act?WCOL[G.run.world]:'rgba(255,255,255,.18)';
    ctx.lineWidth=bad||act?2:1;rr(bx,by,bw,46,8);ctx.stroke();
    txt(v||(act?'|':''),bx+bw/2,by+23,16,'#e8eefc','center',v?'600':'400');
    this.ui.push({x:bx,y:by,w:bw,h:46,cb:()=>{w.active=i;G.dirty=true;}});});
   if(w.flash){txt('✖ some cells are wrong — recompute them',top.x,top.y+top.h-6,11,'#ef5b6e','left');
    if((w.flash.t-=16)<0)w.flash=null;}
   this.drawKeypad(z);}},
 tap(x,y){for(const b of this.ui)
  if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h){b.cb();return true;}return false;},
 key(k){const w=this.w;if(!w)return;
  const edit=(arr,i)=>{if(k==='⌫')arr[i]=arr[i].slice(0,-1);
   else if(k==='C')arr[i]='';
   else{const c=arr[i];if(c.length>=9)return;
    if((k==='.'||k==='/')&&c.includes(k))return;
    if(k==='-'&&c.length>0)return;if(k==='.'&&c.length===0)return;arr[i]+=k;}};
  if(w.type==='boxes'||w.type==='grid'){
   if(k==='✓'){commitValues();return;}edit(w.values,w.active);}
  else if(w.type==='rowop'&&w.stage==='k'){
   if(k==='✓'){const kf=fParse(w.kStr);if(!kf||isZ(kf)){toast('Enter a nonzero k');return;}
    w.k=kf;w.stage='entry';w.values=w.values.map(()=>'');w.active=0;return;}edit2(w,'kStr');}
  else if(w.type==='rowop'&&w.stage==='entry'){
   if(k==='✓'){rowopCommit();return;}edit(w.values,w.active);}
  G.dirty=true;}};
function edit2(w,fld){const k=arguments.length;}// (helper unused)
function editStr(w,k){if(k==='⌫')w.kStr=w.kStr.slice(0,-1);
 else if(k==='C')w.kStr='';
 else{const c=w.kStr;if(c.length>=9)return;
  if((k==='.'||k==='/')&&c.includes(k))return;
  if(k==='-'&&c.length>0)return;if(k==='.'&&c.length===0)return;w.kStr+=k;}}
// route k-stage keys through editStr:
const _origKey=Deck.key.bind(Deck);
Deck.key=function(k){const w=this.w;
 if(w&&w.type==='rowop'&&w.stage==='k'){
  if(k==='✓'){const kf=fParse(w.kStr);if(!kf||isZ(kf)){toast('Enter a nonzero k');return;}
   w.k=kf;w.stage='entry';w.values=w.values.map(()=>'');w.active=0;G.dirty=true;return;}
  editStr(w,k);G.dirty=true;return;}
 _origKey(k);};

function rrefDone(m){return fEq(m[0][0],f1)&&isZ(m[0][1])&&isZ(m[1][0])&&fEq(m[1][1],f1);}
function rowopCommit(){const w=Deck.w,rt=G.rt,ex=rt.ex;
 const vals=w.values.map(s=>fParse(s));
 if(vals.some(v=>v===null)){toast('Fill every cell');return;}
 let expected,row;
 if(w.free){
  if(w.opKind==='scale'){row=w.tgt;expected=w.mat[row].map(x=>fMul(w.k,x));}
  else{row=w.tgt;expected=w.mat[row].map((x,j)=>fAdd(x,fMul(w.k,w.mat[w.src][j])));}}
 else{expected=ex.input.expected;row=ex.input.applyRow;}
 if(vals.every((v,i)=>fEq(v,expected[i]))){
  w.mat[row]=expected.slice();w.moves++;sGood();
  if(!w.free||rrefDone(w.mat))finishRowop();
  else{w.stage='op';w.values=w.values.map(()=>'');w.src=-1;w.tgt=-1;w.pickA=-1;}}
 else{rt.wrongSteps=(rt.wrongSteps||0)+1;
  G.run.integrity=Math.max(0,G.run.integrity-8);G.run.streak=0;
  if(G.run.integrity<=0){toast('⚠ SYSTEM REBOOT — integrity restored');G.run.integrity=60;}
  w.flash={cells:vals.map((v,i)=>!fEq(v,expected[i])),t:2200};sBad();}
 G.dirty=true;}
function finishRowop(){const rt=G.rt;rt.ok=true;rt.phase='anim';rt.animT=0;rt.animDur=1500;G.dirty=true;}

/* ---------- 7. exercise families ----------
   Every family generates infinite clean variants (backward construction).
   ex = {title, prompt, given, input, validate, answer, hints[3], anim{kind}, concept} */
const FAMS=[];
const reg=(id,world,level,gen)=>FAMS.push({id,world,level,gen});
const WCOL=['#4fc3f7','#ffb74d','#aed581','#ce93d8','#4dd0e1','#ffe082','#f48fb1'];
const WORLDS=[
 {name:'VECTOR DOCK',tag:'Vectors · Linear Combinations'},
 {name:'THE ELIMINATOR',tag:'Systems · Row Reduction'},
 {name:'ASSEMBLY LINE',tag:'Matrices · Operations'},
 {name:'GATEKEEPER',tag:'Spaces · Subspaces'},
 {name:'HOLOGRAM LAB',tag:'Linear Transformations'},
 {name:'SHADOW CAST',tag:'Orthogonality · Projections'},
 {name:'RESONANCE CORE',tag:'Eigenvalues · Decompositions'}];
const LVLN=['Foundation','Core','Advanced','Mastery'];
const bx=labels=>({type:'boxes',labels});
const ch=(options)=>({type:'chips',options});
const rv2=(r,lim=6)=>{let u;do{u=[F(RI(r,-lim,lim)),F(RI(r,-lim,lim))];}while(vIsZ(u));return u;};
const rv2i=(r,lim=5)=>{let u,v,t=0;do{u=rv2(r,lim);v=rv2(r,lim);}
 while((fEq(fSub(fMul(u[0],v[1]),fMul(u[1],v[0])),f0))&&++t<60);return[u,v];};
const TRIP2=[[3,4],[5,12],[6,8],[8,15],[-3,4],[8,6],[0,5],[9,12]];
const TRIP3=[[1,2,2],[2,3,6],[2,-1,2],[4,4,7],[1,4,8],[0,0,5],[6,3,2]];
const vs=v=>'('+v.map(fs).join(', ')+')';

/* ===== WORLD 1 — VECTOR DOCK ===== */
reg('v_add',0,0,r=>{const u=rv2(r),v=rv2(r),s=vAdd(u,v),d=vSub(u,v);
 return{title:'THRUST MERGE',concept:'vector-addition',anim:{kind:'walk'},
  prompt:'Thrust cards u='+vs(u)+', v='+vs(v)+'. Compute u+v and u−v.',
  given:{vecs:[u,v],segs:[u,v],target:s},
  input:bx(['(u+v) x','(u+v) y','(u−v) x','(u−v) y']),
  validate:a=>fEq(a[0],s[0])&&fEq(a[1],s[1])&&fEq(a[2],d[0])&&fEq(a[3],d[1]),
  answer:'u+v = '+vs(s)+'   u−v = '+vs(d),
  hints:['Add/subtract component-wise.','u+v = (u₁+v₁, u₂+v₂) — treat each axis separately.',
   'First component of u+v is '+fs(s[0])+'.']};});
reg('v_scale',0,0,r=>{const k=F(pick(r,[-3,-2,2,3,4,-4])),v=rv2(r),kv=vScale(k,v);
 return{title:'THRUST DIAL',concept:'scalar-mult',anim:{kind:'stretch'},
  prompt:'Dial set to k = '+fs(k)+'. Thrust card v = '+vs(v)+'. Compute k·v.',
  given:{vec:v,k},input:bx(['k·v x','k·v y']),
  validate:a=>fEq(a[0],kv[0])&&fEq(a[1],kv[1]),
  answer:'k·v = '+vs(kv),
  hints:['Multiply every component by k.','k·v = ('+fs(k)+'·'+fs(v[0])+', '+fs(k)+'·'+fs(v[1])+').',
   'First component is '+fs(kv[0])+'.']};});
reg('v_norm',0,0,r=>{const t=pick(r,r()<.5?TRIP2:TRIP3),v=t.map(F),n=F(t[0]**2+t[1]**2+(t[2]||0)**2);
 return{title:'CARGO MASS',concept:'norm',anim:{kind:'measure'},
  prompt:'Cargo vector v = '+vs(v)+'. Compute ‖v‖.',
  given:{vec:v,normF:n},input:bx(['‖v‖']),
  validate:a=>fEq(a[0],n),answer:'‖v‖ = '+fs(n),
  hints:['Pythagoras: ‖v‖ = √(v₁²+v₂²…).','The components form a Pythagorean triple.',
   '√('+t[0]+'²+'+t[1]+'²'+(t[2]!==undefined?'+'+t[2]+'²':'')+') = '+fs(n)+'.']};});
reg('v_unit',0,0,r=>{const t=pick(r,[[3,4],[0,2],[-3,4],[5,12],[0,5],[8,6]]),v=t.map(F);
 const L=F(t[0]**2+t[1]**2),u=v.map(x=>fDiv(x,L));
 return{title:'DIRECTION LOCK',concept:'unit-vector',anim:{kind:'unit'},
  prompt:'Normalize v = '+vs(v)+'. Give the unit vector v/‖v‖.',
  given:{vec:v},input:bx(['x','y']),
  validate:a=>u.every((x,i)=>fEq(a[i],x)),answer:'v/‖v‖ = '+vs(u),
  hints:['Divide each component by the length.','‖v‖ = '+fs(L)+'.',
   'First component: '+fs(v[0])+'/'+fs(L)+' = '+fs(u[0])+'.']};});
reg('v_combo',0,1,r=>{const c=[RI(r,-3,3)||1,RI(r,-3,3)||-2,RI(r,-2,2)||1];
 const w=[rv2(r,4),rv2(r,4),rv2(r,4)];
 const res=vAdd(vAdd(vScale(F(c[0]),w[0]),vScale(F(c[1]),w[1])),vScale(F(c[2]),w[2]));
 return{title:'COMBO RUN',concept:'linear-combination',anim:{kind:'walk'},
  prompt:'Compute '+c[0]+'·u + ('+c[1]+')·v + '+c[2]+'·w for u='+vs(w[0])+', v='+vs(w[1])+', w='+vs(w[2])+'.',
  given:{vecs:w,target:res},input:bx(['x','y']),
  validate:a=>fEq(a[0],res[0])&&fEq(a[1],res[1]),answer:'= '+vs(res),
  hints:['Scale each card, then add component-wise.','Start with '+c[0]+'·u = '+vs(vScale(F(c[0]),w[0]))+'.',
   'The x-component is '+fs(res[0])+'.']};});
reg('v_weights',0,1,r=>{const[u,v]=rv2i(r);const c1=RI(r,-4,4),c2=RI(r,-4,4);
 const w=vAdd(vScale(F(c1),u),vScale(F(c2),v));
 return{title:'REACH THE BEACON',concept:'span-weights',anim:{kind:'walk'},
  prompt:'Beacon w = '+vs(w)+' lies in span{u, v} with u='+vs(u)+', v='+vs(v)+'. Find c₁, c₂ with c₁u+c₂v = w.',
  given:{vecs:[u,v],target:w},
  input:bx(['c₁','c₂']),
  validate:a=>{const t=vAdd(vScale(a[0],u),vScale(a[1],v));return vEq2(t,w);},
  segsFrom:a=>[vScale(a[0],u),vScale(a[1],v)],
  answer:'c₁ = '+fs(F(c1))+', c₂ = '+fs(F(c2)),
  hints:['Solve c₁u+c₂v = w as two equations in c₁, c₂.','Try expressing w using the two directions.',
   'One valid pair: c₁ = '+c1+', c₂ = '+c2+' (any correct pair counts).']};});
reg('v_span3',0,1,r=>{const inS=r()<.5;const p=inS?[RI(r,-4,4),RI(r,-4,4),0]:[RI(r,-4,4),RI(r,-4,4),RI(r,-3,3)||2];
 return{title:'FLAT SPACE',concept:'span-R3',anim:{kind:'span3'},
  prompt:'Is p = '+vs(p.map(F))+' in span{e₁, e₂} (the z=0 plane) within R³?',
  given:{p:p.map(F),inSpan:inS},input:ch(['Yes — it lies in the plane','No — it has a z-component']),
  validate:a=>inS?a[0]===0:a[0]===1,
  answer:inS?'Yes: p has z = 0, so p = p₁e₁+p₂e₂.':'No: any combination of e₁,e₂ has z = 0.',
  hints:['What z-value can c₁e₁+c₂e₂ produce?','Only vectors with third component 0 are reachable.',
   'p has z = '+p[2]+'.']};});
reg('v_spanline',0,2,r=>{const u=rv2(r,3);const k=RI(r,-3,3)||2;
 const inS=r()<.5;const p=inS?vScale(F(k),u):rv2(r,5);
 return{title:'LASER LANE',concept:'span-line',anim:{kind:'span'},
  prompt:'The laser lane is span{u}, u = '+vs(u)+'. Is p = '+vs(p)+' on the lane?',
  given:{u,p,inSpan:inS},input:ch(['Yes — p is a multiple of u','No — p is off the line']),
  validate:a=>inS?a[0]===0:a[0]===1,
  answer:inS?'Yes: p = '+k+'·u.':'No: p is not a scalar multiple of u.',
  hints:['On the lane means p = k·u for some k.','Check whether the components share the same ratio.',
   inS?'p = '+k+'·u.':'The ratios p₁/u₁ and p₂/u₂ differ.']};});
reg('v_minimal',0,2,r=>{const[u,v]=rv2i(r,3);const any=r()<.5;
 const v3=any?vAdd(u,v):vScale(F(pick(r,[2,3,-2])),u);
 const opts=['v₁ only','v₂ only','v₃ only','v₁ or v₃','Any one of them'];
 const ans=any?4:3;
 return{title:'CREW CUT',concept:'minimal-span',anim:{kind:'depr'},
  prompt:'Cards v₁='+vs(u)+', v₂='+vs(v)+', v₃='+vs(v3)+' span R². Which single card can be removed and still span R²?',
  given:{vecs:[u,v,v3],idx:2},input:ch(opts),
  validate:a=>a[0]===ans,
  answer:any?'Any one: v₃=v₁+v₂, and any two of the three still span R².':'v₁ or v₃: they are parallel, so v₂ plus either one spans R².',
  hints:['Look for a card that is a combination of the others.','Parallel cards are interchangeable.',
   any?'v₃ = v₁ + v₂.':'v₃ is a multiple of v₁.']};});
reg('v_spanr3',0,2,r=>{const u=[F(1),F(0),F(0)],v=[F(0),F(1),F(0)];
 const inS=r()<.5;const p=inS?[RI(r,-4,4),RI(r,-4,4),0]:[RI(r,-4,4),RI(r,-4,4),RI(r,1,3)];
 return{title:'FLOOR CHECK',concept:'span-R3-2',anim:{kind:'span3'},
  prompt:'Is p = '+vs(p.map(F))+' in span{'+vs(u)+', '+vs(v)+'}?',
  given:{p:p.map(F),inSpan:inS},input:ch(['Yes','No']),
  validate:a=>inS?a[0]===0:a[0]===1,
  answer:inS?'Yes: z must be 0, and it is.':'No: combinations of these vectors always have z = 0.',
  hints:['What third component do c₁u+c₂v produce?','Only z = 0 is reachable.','p has z = '+p[2]+'.']};});
reg('v_family',0,3,r=>{const[u,v]=rv2i(r,3);const v3=vAdd(u,v);
 const c=[RI(r,-3,3)||1,RI(r,-3,3)||2,RI(r,-2,2)||1];
 const w=vAdd(vAdd(vScale(F(c[0]),u),vScale(F(c[1]),v)),vScale(F(c[2]),v3));
 return{title:'REDUNDANT DECK',concept:'solution-family',anim:{kind:'walk'},
  prompt:'Cards v₁='+vs(u)+', v₂='+vs(v)+', v₃='+vs(v3)+' are redundant. Find ANY weights with c₁v₁+c₂v₂+c₃v₃ = w = '+vs(w)+'.',
  given:{vecs:[u,v,v3],target:w},input:bx(['c₁','c₂','c₃']),
  validate:a=>{const t=vAdd(vAdd(vScale(a[0],u),vScale(a[1],v)),vScale(a[2],v3));return vEq2(t,w);},
  segsFrom:a=>[vScale(a[0],u),vScale(a[1],v),vScale(a[2],v3)],
  answer:'One of infinitely many: ('+c[0]+', '+c[1]+', '+c[2]+')',
  hints:['There are 3 unknowns but only 2 equations — a free parameter exists.','Set c₃ = 0 and solve with v₁, v₂.',
   'One solution: ('+c[0]+', '+c[1]+', '+c[2]+').']};});
reg('v_bary',0,3,r=>{const B=pick(r,[[4,4],[6,3],[3,6],[4,6]]);
 const A=[f0,f0],Bp=[F(B[0]),f0],C=[f0,F(B[1])];
 const wt=pick(r,[[1,2,4],[2,1,4],[1,1,2],[1,3,3]]);const s=wt[0]+wt[1]+wt[2];
 const c=[F(wt[0],s),F(wt[1],s),F(wt[2],s)];
 const Pt=vAdd(vAdd(vScale(c[0],A),vScale(c[1],Bp)),vScale(c[2],C));
 return{title:'TRIANGULATION',concept:'barycentric',anim:{kind:'walk'},
  prompt:'Beacon P = '+vs(Pt)+' inside triangle A=(0,0), B='+vs(Bp)+', C='+vs(C)+'. Find weights with c₁+c₂+c₃ = 1 and c₁A+c₂B+c₃C = P.',
  given:{tri:[A,Bp,C],P:Pt},input:bx(['c₁','c₂','c₃']),
  validate:a=>{const sum=fAdd(fAdd(a[0],a[1]),a[2]);
   if(!fEq(sum,f1))return false;
   const t=vAdd(vAdd(vScale(a[0],A),vScale(a[1],Bp)),vScale(a[2],C));return vEq2(t,Pt);},
  segsFrom:a=>[vScale(a[0],A),vScale(a[1],Bp),vScale(a[2],C)],
  answer:fs(c[0])+'·A + '+fs(c[1])+'·B + '+fs(c[2])+'·C',
  hints:['Two conditions: the combination must equal P AND the weights must sum to 1.',
   'Solve c₂·B + c₃·C = P with c₁ = 1−c₂−c₃.','One answer: ('+fs(c[0])+', '+fs(c[1])+', '+fs(c[2])+').']};});
function vEq2(a,b){return a.every((x,i)=>fEq(x,b[i]));}

/* ===== WORLD 2 — THE ELIMINATOR ===== */
function mkSys2(r){let sol,M,t=0;
 do{sol=[RI(r,-5,5),RI(r,-5,5)];
  M=[0,1].map(()=>[RI(r,-4,4),RI(r,-4,4)]);}
 while((M[0][0]*M[1][1]-M[0][1]*M[1][0]===0)&&++t<60);
 const rhs=M.map(row=>row[0]*sol[0]+row[1]*sol[1]);
 return{sol,mat:M.map((row,i)=>[F(row[0]),F(row[1]),F(rhs[i])])};}
reg('s_solve2',1,0,r=>{const{sol,mat}=mkSys2(r);
 return{title:'POWER RAILS',concept:'system-2x2',anim:{kind:'sys'},
  prompt:'Rail equations: '+rowEq(mat[0])+' and '+rowEq(mat[1])+'. Solve for (x, y).',
  given:{mat,lines:true,sol:sol.map(F)},input:bx(['x','y']),
  validate:a=>fEq(a[0],F(sol[0]))&&fEq(a[1],F(sol[1])),
  answer:'(x, y) = ('+sol[0]+', '+sol[1]+')',
  hints:['Eliminate: add a multiple of one equation to the other.','Scale a row to make x-coefficients match.',
   'x = '+sol[0]+'.']};});
reg('s_classify',1,0,r=>{const type=pick(r,['none','inf','uniq']);let mat;
 if(type==='uniq'){mat=mkSys2(r).mat;}
 else{const a=RI(r,-3,3)||2,b=RI(r,-3,3)||1,c=RI(r,-6,6);
  const k=RI(r,2,3);const c2=type==='inf'?k*c:k*c+RI(r,1,3);
  mat=[[F(a),F(b),F(c)],[F(a*k),F(b*k),F(c2)]];}
 return{title:'LINE READER',concept:'classify-system',anim:{kind:'sys'},
  prompt:'Rails: '+rowEq(mat[0])+' and '+rowEq(mat[1])+'. How many solutions?',
  given:{mat,lines:true,type},input:ch(['Exactly one','None','Infinitely many']),
  validate:a=>({uniq:0,none:1,inf:2})[type]===a[0],
  answer:type==='uniq'?'Unique — the lines cross once.':type==='none'?'None — the lines are parallel.':'Infinitely many — the lines coincide.',
  hints:['Compare the ratios a₁/a₂ and b₁/b₂ with c₁/c₂.','Parallel lines never meet; identical lines meet everywhere.',
   'a₂/a₁ = b₂/b₁ here.']};});
reg('s_rowop',1,0,r=>{const mat=[0,1].map(()=>[RI(r,-5,5),RI(r,-5,5),RI(r,-6,6)]);
 let opText,expected,applyRow,op;
 if(r()<.55){const k=pick(r,[-3,-2,-1,1,2,3]);op={kind:'combo',src:0,tgt:1,k:F(k)};
  opText='R2 ← R2 '+(k<0?'− '+(-k):'+ '+k)+'·R1';applyRow=1;
  expected=mat[1].map((x,j)=>F(x+k*mat[0][j]));}
 else{const m=pick(r,[2,3]);mat[0]=mat[0].map(()=>m*RI(r,-3,3));
  op={kind:'scale',row:0,k:F(1,m)};opText='R1 ← R1 ÷ '+m;applyRow=0;
  expected=mat[0].map(x=>F(x,m));}
 return{title:'PANEL PATCH',concept:'row-op',anim:{kind:'rowop'},
  prompt:'Perform the operation '+opText+' on the panel. Type the full new row.',
  given:{mat:mat.map(row=>row.map(F)),lines:true},
  input:{type:'rowop',rowLen:3,opText,expected:expected.map(F),applyRow},
  answer:opText+' gives ['+expected.map(fs).join(' ')+']',
  hints:['Apply the op to every entry of the row, including the RHS.',
   'Compute column by column: '+opText+'.','The first entry becomes '+fs(F(expected[0]))+'.']};});
reg('s_solve3',1,1,r=>{let sol,M,t=0;
 do{sol=[RI(r,-4,4),RI(r,-4,4),RI(r,-4,4)];
  M=[0,1,2].map(()=>[RI(r,-3,3),RI(r,-3,3),RI(r,-3,3)]);}
 while(Math.abs(det3f(M))<1e-9&&++t<80);
 const rhs=M.map(row=>row[0]*sol[0]+row[1]*sol[1]+row[2]*sol[2]);
 const mat=M.map((row,i)=>[...row.map(F),F(rhs[i])]);
 return{title:'REACTOR CORE',concept:'system-3x3',anim:{kind:'sys3'},
  prompt:'Three rail equations (see panel). Solve for (x, y, z).',
  given:{mat,sol3:sol.map(F)},input:bx(['x','y','z']),
  validate:a=>a.every((v,i)=>fEq(v,F(sol[i]))),
  answer:'(x, y, z) = ('+sol.join(', ')+')',
  hints:['Eliminate x from rows 2,3 using row 1.','Then eliminate y from row 3.','x = '+sol[0]+'.']};});
reg('s_param',1,1,r=>{const a=RI(r,1,3),b=RI(r,-4,4)||3;const k=RI(r,2,3);
 const mat=[[F(1),F(a),F(b)],[F(k),F(a*k),F(b*k)]];
 return{title:'GHOST RAIL',concept:'infinite-solutions',anim:{kind:'sys'},
  prompt:'Rails: '+rowEq(mat[0])+' and '+rowEq(mat[1])+'. The system has infinitely many solutions — enter ANY one.',
  given:{mat,lines:true,type:'inf'},input:bx(['x','y']),
  validate:a=>{const t1=fAdd(a[0],fMul(F(a),a[1])),t2=fAdd(fMul(F(k),a[0]),fMul(F(a*k),a[1]));
   return fEq(t1,F(b))&&fEq(t2,F(b*k));},
  answer:'Any (x,y) with x+'+a+'y = '+b+' — e.g. ('+b+', 0)',
  hints:['Row 2 is '+k+'× row 1 — only one real equation.','Pick y = 0 and solve for x.','('+b+', 0) works.']};});
reg('s_rref',1,2,r=>{const{sol,mat}=mkSys2(r);
 return{title:'FULL PURGE',concept:'rref',anim:{kind:'rowop'},
  prompt:'Reduce the panel to RREF with row operations. Type each new row yourself — the machine only checks.',
  given:{mat,lines:true},input:{type:'rowop',free:true,rowLen:3},
  answer:'RREF gives (x, y) = ('+sol[0]+', '+sol[1]+')',
  hints:['First create a zero below the first pivot: R2 ← R2 + k·R1.','Then scale pivots to 1 and clear above them.',
   'Target: [1 0 | x ; 0 1 | y] — here ('+sol[0]+', '+sol[1]+').']};});
reg('s_paramk',1,2,r=>{const a=RI(r,1,4),b=RI(r,-6,6)||4;
 return{title:'THE K DIAL',concept:'parameter-system',anim:{kind:'sys'},
  prompt:'Rails: x + '+a+'y = '+b+' and 2x + ky = '+(2*b)+'. For which k are there infinitely many solutions?',
  given:{mat:[[f1,F(a),F(b)],[F(2),{n:2*a,d:1},F(2*b)]],lines:true,type:'paramk',a,b},
  input:bx(['k']),validate:ans=>fEq(ans[0],F(2*a)),
  answer:'k = '+(2*a)+' — then row 2 = 2× row 1',
  hints:['Infinitely many ⇔ the second equation is a multiple of the first.','Row 2 must be 2× row 1: 2·('+a+') = ?','k = '+(2*a)+'.']};});
const CHEM=[
 {eq:'C₃H₈ + O₂ → CO₂ + H₂O',sp:['C₃H₈','O₂','CO₂','H₂O'],
  at:{C:[3,0,-1,0],H:[8,0,0,-2],O:[0,2,-2,-1]}},
 {eq:'H₂ + O₂ → H₂O',sp:['H₂','O₂','H₂O'],at:{H:[2,0,-2],O:[0,2,-1]}},
 {eq:'Fe + O₂ → Fe₂O₃',sp:['Fe','O₂','Fe₂O₃'],at:{Fe:[1,0,-2],O:[0,2,-3]}},
 {eq:'C₂H₆ + O₂ → CO₂ + H₂O',sp:['C₂H₆','O₂','CO₂','H₂O'],
  at:{C:[2,0,-1,0],H:[6,0,0,-2],O:[0,2,-2,-1]}}];
reg('s_chem',1,3,r=>{const c=pick(r,CHEM);
 return{title:'FUEL MIX',concept:'chemistry-balance',anim:{kind:'chem'},
  prompt:'Balance: '+c.eq+'. Enter all coefficients (any positive multiple that balances is accepted).',
  given:{chem:c},input:bx(c.sp.map(s=>'coef '+s)),
  validate:a=>a.every(v=>fv(v)>0)&&Object.values(c.at).every(row=>
   row.reduce((s,x,i)=>s+x*fv(a[i]),0)===0),
  answer:'Balanced coefficients: '+c.sp.length+' species — smallest set works',
  hints:['Count each element on both sides; coefficients must match totals.',
   'Start with the element that appears in the fewest species.','Set the first coefficient to 1 and solve the rest.']};});
reg('s_interp',1,3,r=>{const a=RI(r,-3,3),b=RI(r,-3,3),c=RI(r,-3,3)||2;
 const pts=[[0,a],[1,a+b+c],[2,a+2*b+4*c]];
 return{title:'SIGNAL TRACE',concept:'interpolation',anim:{kind:'interp'},
  prompt:'A quadratic p(t) = a + bt + ct² passes through (0,'+pts[0][1]+'), (1,'+pts[1][1]+'), (2,'+pts[2][1]+'). Find a, b, c.',
  given:{pts,poly:[a,b,c]},input:bx(['a','b','c']),
  validate:ans=>pts.every((p,i)=>{const t=i;
   return fv(ans[0])+t*fv(ans[1])+t*t*fv(ans[2])===p[1];}),
  answer:'p(t) = '+a+' + ('+b+')t + '+c+'t²',
  hints:['p(0) = a immediately.','p(1) = a+b+c, p(2) = a+2b+4c — subtract to isolate.','a = '+a+'.']};});
reg('s_general',1,3,r=>{let a,b,c2;do{a=RI(r,-3,3);b=RI(r,-3,3);c2=RI(r,-3,3);}
 while(!a&&!b&&!c2);const d=a*RI(r,-2,2)+b*RI(r,-2,2)+c2*RI(r,-2,2);
 return{title:'FREE VARS',concept:'underdetermined',anim:{kind:'general'},
  prompt:'One equation, three unknowns: '+a+'x + '+b+'y + '+c2+'z = '+d+'. Enter ANY solution.',
  given:{eq:[a,b,c2,d]},input:bx(['x','y','z']),
  validate:ans=>fv(ans[0])*a+fv(ans[1])*b+fv(ans[2])*c2===d,
  answer:'Any point on the plane — e.g. set two variables to 0',
  hints:['Set two variables to zero and solve for the third.','Try y = z = 0.','Then x = '+(d/a)+'.'+(a===0?' (pick another variable!)':'')]};});
function rowEq(row){return fs(row[0])+'x + '+fs(row[1])+'y = '+fs(row[2]);}
function det3f(M){const[[a,b,c],[d,e,f],[g,h,i]]=M;
 return a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);}

/* ===== WORLD 3 — ASSEMBLY LINE ===== */
const m2r=(r,lim=4)=>[[F(RI(r,-lim,lim)),F(RI(r,-lim,lim))],[F(RI(r,-lim,lim)),F(RI(r,-lim,lim))]];
reg('m_add',2,0,r=>{const A=m2r(r),B=m2r(r),R=A.map((row,i)=>vAdd(row,B[i]));
 return{title:'STACK STATIONS',concept:'matrix-add',anim:{kind:'cells'},
  prompt:'Add the station matrices A and B (shown). Enter A+B.',
  given:{A,B,res:R},input:{type:'grid',rows:2,cols:2},
  validate:a=>mEq(chunk(a,2),R),answer:'A+B = '+mStr(R),
  hints:['Add entry-wise: (A+B)ᵢⱼ = aᵢⱼ + bᵢⱼ.','Add the top-left entries first.','(A+B)₁₁ = '+fs(R[0][0])+'.']};});
reg('m_matvec',2,0,r=>{const A=m2r(r),v=rv2(r,4),R=mMulV(A,v);
 return{title:'PART ROUTER',concept:'matrix-vector',anim:{kind:'cells'},
  prompt:'Route part v = '+vs(v)+' through station A (shown). Compute Av.',
  given:{A,v,res:R},input:bx(['(Av)₁','(Av)₂']),
  validate:a=>a.every((x,i)=>fEq(x,R[i])),answer:'Av = '+vs(R),
  hints:['Av = x·(col 1) + y·(col 2).','Row 1: '+fs(A[0][0])+'·'+fs(v[0])+' + '+fs(A[0][1])+'·'+fs(v[1])+'.','(Av)₁ = '+fs(R[0])+'.']};});
reg('m_trans',2,0,r=>{const A=[0,1].map(()=>[RI(r,-5,5),RI(r,-5,5),RI(r,-5,5)]).map(x=>x.map(F));
 const T=[[A[0][0],A[1][0]],[A[0][1],A[1][1]],[A[0][2],A[1][2]]];
 return{title:'MIRROR STATION',concept:'transpose',anim:{kind:'cells'},
  prompt:'Station A is 2×3 (shown). Enter Aᵀ.',
  given:{A,res:T},input:{type:'grid',rows:3,cols:2},
  validate:a=>mEq(chunk(a,2),T),answer:'Aᵀ = '+mStr(T),
  hints:['Rows become columns.','(Aᵀ)ᵢⱼ = aⱼᵢ — flip across the diagonal.','(Aᵀ)₁₁ = '+fs(T[0][0])+'.']};});
reg('m_prod',2,1,r=>{const A=m2r(r),B=m2r(r),R=mMul(A,B);
 return{title:'CHAIN STATIONS',concept:'matrix-product',anim:{kind:'cells'},
  prompt:'Parts pass station A then station B. Compute the combined matrix AB.',
  given:{A,B,res:R},input:{type:'grid',rows:2,cols:2},
  validate:a=>mEq(chunk(a,2),R),answer:'AB = '+mStr(R),
  hints:['(AB)ᵢⱼ = (row i of A)·(col j of B).','Row 1 · Col 1: '+fs(A[0][0])+'·'+fs(B[0][0])+' + '+fs(A[0][1])+'·'+fs(B[1][0])+'.','(AB)₁₁ = '+fs(R[0][0])+'.']};});
reg('m_power',2,1,r=>{const t=pick(r,[[[1,2],[0,1]],[[1,3],[0,1]],[[2,0],[0,3]],[[3,0],[0,-2]],[[2,1],[1,2]]]);
 const A=t.map(row=>row.map(F)),R=mMul(A,A);
 return{title:'DOUBLE PASS',concept:'matrix-power',anim:{kind:'power'},
  prompt:'Parts pass station A twice. Compute A² for the matrix shown.',
  given:{A,A2:R},input:{type:'grid',rows:2,cols:2},
  validate:a=>mEq(chunk(a,2),R),answer:'A² = '+mStr(R),
  hints:['A² = A·A — multiply A by itself.','Row 1 · Col 1 first.','(A²)₁₁ = '+fs(R[0][0])+'.']};});
reg('m_det2',2,2,r=>{const A=m2r(r,5),d=fSub(fMul(A[0][0],A[1][1]),fMul(A[0][1],A[1][0]));
 return{title:'AREA GAUGE',concept:'determinant',anim:{kind:'morph'},
  prompt:'Station A (shown) transforms the unit square. Compute det(A).',
  given:{A},input:bx(['det A']),
  validate:a=>fEq(a[0],d),answer:'det A = '+fs(d),
  hints:['For 2×2: det = ad − bc.','det = '+fs(A[0][0])+'·'+fs(A[1][1])+' − '+fs(A[0][1])+'·'+fs(A[1][0])+'.','The value is '+fs(d)+'.']};});
reg('m_inv2',2,2,r=>{const d=pick(r,[-2,-1,1,2]);const a=RI(r,1,3),e=RI(r,-3,3)||2;
 const c=a*e-d;const A=[[F(a),f1],[F(c),F(e)]];
 return{title:'REVERSE STATION',concept:'inverse',anim:{kind:'inv'},
  prompt:'Program the reverse station: enter A⁻¹ for the matrix shown (checked as A·A⁻¹ = I).',
  given:{A},input:{type:'grid',rows:2,cols:2},
  validate:ans=>mEq(mMul(A,chunk(ans,2)),I2),
  answer:'A⁻¹ = '+mStr(mMul(A,I2))==='x'?'':'A⁻¹ exists since det = '+fs(F(d)),
  hints:['2×2 inverse: swap diagonal, negate off-diagonal, divide by det.','det A = '+fs(F(d))+'.','Divide every entry of ['+fs(A[1][1])+' '+fs(fNeg(A[0][1]))+'; '+fs(fNeg(A[1][0]))+' '+fs(A[0][0])+'] by '+fs(F(d))+'.']};});
reg('m_sing',2,3,r=>{const b=RI(r,-4,4),c=RI(r,-4,4);
 return{title:'COLLAPSE POINT',concept:'singular',anim:{kind:'sing'},
  prompt:'Find k so that the station [[1, '+b+'], ['+c+', k]] is singular (det = 0).',
  given:{b,c},input:bx(['k']),
  validate:a=>fEq(a[0],F(b*c)),answer:'k = '+(b*c)+' — the square collapses to a line',
  hints:['det = 1·k − '+b+'·'+c+' = 0.','Solve k = '+b+'·'+c+'.','k = '+(b*c)+'.']};});
reg('m_area',2,3,r=>{const A=m2r(r,4);
 const d=fSub(fMul(A[0][0],A[1][1]),fMul(A[0][1],A[1][0]));
 return{title:'MATERIAL SPREAD',concept:'det-area',anim:{kind:'morph'},
  prompt:'Station A (shown) maps the unit square to a parallelogram. What is its area?',
  given:{A},input:bx(['area']),
  validate:a=>fEq(a[0],fAbs(d)),answer:'area = |det A| = '+fs(fAbs(d)),
  hints:['Area scales by |det|.','Compute ad − bc, take absolute value.','|det| = '+fs(fAbs(d))+'.']};});
reg('m_detprop',2,3,r=>{const p=pick(r,[2,3,4,5,-2,-3]),q=pick(r,[2,3,-2,-4]);
 return{title:'GAUGE LAWS',concept:'det-properties',anim:{kind:'detprop'},
  prompt:'2×2 matrices with det A = '+p+' and det B = '+q+'. Compute det(AB), det(2A), det(A⁻¹).',
  given:{p,q},input:bx(['det(AB)','det(2A)','det(A⁻¹)']),
  validate:a=>fEq(a[0],F(p*q))&&fEq(a[1],F(4*p))&&fEq(a[2],fDiv(f1,F(p))),
  answer:'det(AB) = '+(p*q)+', det(2A) = '+(4*p)+', det(A⁻¹) = 1/'+p,
  hints:['det(AB) = det(A)·det(B).','Scaling a 2×2 matrix by c multiplies det by c².','det(A⁻¹) = 1/det(A).']};});
function chunk(a,cols){const out=[];for(let i=0;i<a.length;i+=cols)out.push(a.slice(i,i+cols));return out;}
function mStr(M){return '['+M.map(r=>r.map(fs).join(' ')).join(' ; ')+']';}

/* ===== WORLD 4 — GATEKEEPER ===== */
const SETS=[
 ['S = {(x,y) : y = 0}',0,'axis'],['S = {(x,y) : x + y = 1}',1,'off'],
 ['S = {(x,y) : xy = 0}',2,'axes'],['S = {(x,y) : x = y}',0,'diag'],
 ['S = {(x,y) : x² + y² = 1}',2,'circ'],['S = {(x,y) : y ≥ 0}',3,'half'],
 ['S = {(x,y) : 2x + y = 0}',0,'diag'],['S = {(x,y) : x = y + 1}',1,'off']];
reg('sp_test',3,0,r=>{const s=pick(r,SETS);
 const opts=['✔ Subspace','✖ No — zero vector missing','✖ No — not closed under +','✖ No — not closed under scaling'];
 return{title:'GATE CHECK',concept:'subspace-test',anim:{kind:'probe'},
  prompt:'Traveler set '+s[0]+' arrives. Is it a subspace of R²?',
  given:{setIdx:SETS.indexOf(s),draw:s[2],fail:s[1]},input:ch(opts),
  validate:a=>a[0]===s[1],
  answer:s[1]===0?'Yes — contains 0 and closed under + and scaling.':
   s[1]===1?'No — (0,0) is not in the set.':s[1]===2?'No — sums can escape the set.':'No — negative scalars escape the set.',
  hints:['Test: is 0 in S? Is u+v in S? Is cu in S?','Check the origin first.','The failing test is: '+['all pass','zero vector','closure under +','closure under scaling'][s[1]]+'.']};});
reg('sp_indep',3,1,r=>{const dep=r()<.5;let u,v,k=0;
 if(dep){u=rv2(r,3);k=pick(r,[2,3,-2,-3]);v=vScale(F(k),u);}
 else[u,v]=rv2i(r,3);
 return{title:'CREW CHECK',concept:'independence',anim:{kind:'indep'},
  prompt:'Guards u = '+vs(u)+', v = '+vs(v)+'. If v = k·u enter k; if they are independent enter 0.',
  given:{u,v,dep,k},input:bx(['k']),
  validate:a=>dep?fEq(a[0],F(k)):fEq(a[0],f0),
  answer:dep?'v = '+k+'·u — dependent':'independent — no k exists',
  hints:['Dependent ⇔ parallel (one is a multiple of the other).','Compare component ratios.',''+(dep?'v = '+k+'·u.':'The ratios differ — enter 0.')]};});
reg('sp_null',3,2,r=>{let a,b;do{a=RI(r,-3,3);b=RI(r,-3,3);}while(!a&&!b);
 const k=RI(r,1,3);const A=[[F(a),F(b)],[F(a*k),F(b*k)]];
 return{title:'BLIND SPOT',concept:'null-space',anim:{kind:'null'},
  prompt:'Scanner A = '+mStr(A)+' sees nothing in its null space. Enter any nonzero v with Av = 0.',
  given:{A},input:bx(['v₁','v₂']),
  validate:ans=>{const v=[ans[0],ans[1]];if(vIsZ(v))return false;
   const Av=mMulV(A,v);return vIsZ(Av);},
  answer:'N(A) = span{('+(-b)+', '+a+')} — any nonzero multiple',
  hints:['Solve a·v₁ + b·v₂ = 0.','Try v = (−b, a).','('+(-b)+', '+a+') works.']};});
reg('sp_rank',3,2,r=>{const rk=r()<.5?1:2;let M;
 if(rk===1){const a=RI(r,-3,3)||2,b=RI(r,-3,3)||1,k=RI(r,2,3);
  M=[[F(a),F(b)],[F(a*k),F(b*k)]];}
 else{[M]=[rv2i(r,3).map(([u,v])=>[[u[0],v[0]],[u[1],v[1]]])];
  M=[[[F(fv(u[0])),F(fv(v[0]))],[F(fv(u[1])),F(fv(v[1]))]]][0];
  const p=rv2i(r,3);M=[[p[0][0],p[1][0]],[p[0][1],p[1][1]]];}
 return{title:'PIVOT COUNT',concept:'rank',anim:{kind:'rank'},
  prompt:'Count the rank of A = '+mStr(M)+'.',
  given:{mat:M,rank:rk},input:bx(['rank']),
  validate:a=>fEq(a[0],F(rk)),answer:'rank = '+rk,
  hints:['Row reduce; count pivot columns.','Are the rows multiples of each other?','rank = '+rk+'.']};});
reg('sp_ranknull',3,3,r=>{const m=RI(r,3,6),n=RI(r,3,7),rk=RI(r,1,Math.min(m,n));
 return{title:'DIMENSION SPLIT',concept:'rank-nullity',anim:{kind:'bars'},
  prompt:'A is '+m+'×'+n+' with rank '+rk+'. Compute nullity(A) and nullity(Aᵀ).',
  given:{m,n,r:rk},input:bx(['nullity(A)','nullity(Aᵀ)']),
  validate:a=>fEq(a[0],F(n-rk))&&fEq(a[1],F(m-rk)),
  answer:'nullity(A) = '+(n-rk)+', nullity(Aᵀ) = '+(m-rk),
  hints:['Rank-nullity: nullity(A) = n − rank.','Aᵀ is '+n+'×'+m+' with the same rank.','nullity(Aᵀ) = '+m+' − '+rk+' = '+(m-rk)+'.']};});
reg('sp_planebasis',3,3,r=>{const a=RI(r,-3,3)||2,b=RI(r,-3,3)||-1;
 return{title:'SLANTED WING',concept:'plane-basis',anim:{kind:'plane'},
  prompt:'Secure the plane x + ('+a+')y + ('+b+')z = 0: enter two independent vectors lying in it.',
  given:{a,b},input:bx(['v₁ x','v₁ y','v₁ z','v₂ x','v₂ y','v₂ z']),
  validate:ans=>{const v1=[ans[0],ans[1],ans[2]],v2=[ans[3],ans[4],ans[5]];
   const inP=v=>fEq(fAdd(fAdd(v[0],fMul(F(a),v[1])),fMul(F(b),v[2])),f0);
   if(!inP(v1)||!inP(v2))return false;
   const cx=fSub(fMul(v1[1],v2[2]),fMul(v1[2],v2[1])),
    cy=fSub(fMul(v1[2],v2[0]),fMul(v1[0],v2[2])),
    cz=fSub(fMul(v1[0],v2[1]),fMul(v1[1],v2[0]));
   return!(isZ(cx)&&isZ(cy)&&isZ(cz));},
  answer:'e.g. ('+(-a)+', 1, 0) and ('+(-b)+', 0, 1)',
  hints:['Each vector must satisfy x + ('+a+')y + ('+b+')z = 0.','Set one component to 0 and solve.',
   '('+(-a)+', 1, 0) lies in the plane.']};});

/* ===== WORLD 5 — HOLOGRAM LAB ===== */
const LINS=[['T(x,y) = (2x, 3y)',1,[[2,0],[0,3]]],['T(x,y) = (x+1, y)',0,null],
 ['T(x,y) = (x², y)',0,null],['T(x,y) = (x, x−y)',1,[[1,0],[1,-1]]],
 ['T(x,y) = (xy, 0)',0,null],['T(x,y) = (−y, x)',1,[[0,-1],[1,0]]],
 ['T(x,y) = (x+y, x−y)',1,[[1,1],[1,-1]]],['T(x,y) = (3x, 3y)',1,[[3,0],[0,3]]],
 ['T(x,y) = (x, y+2)',0,null],['T(x,y) = (x, 0)',1,[[1,0],[0,0]]]];
reg('t_linear',4,0,r=>{const L=pick(r,LINS);
 return{title:'PROJECTOR TEST',concept:'linearity',anim:{kind:'morph'},
  prompt:'Projector spec: '+L[0]+'. Is T linear?',
  given:{linear:L[1]===1,M:L[2]},input:ch(['Linear','Not linear']),
  validate:a=>(L[1]===1?0:1)===a[0],
  answer:L[1]===1?'Linear — preserves addition and scaling.':'Not linear — it breaks T(u+v)=T(u)+T(v) or T(cu)=cT(u).',
  hints:['Check T(u+v) = T(u)+T(v) and T(cu) = cT(u).','Constants added or products/squares break linearity.',
   L[1]===1?'Both rules hold.':'A rule fails here.']};});
reg('t_image',4,0,r=>{const A=m2r(r,3),v=rv2(r,3),R=mMulV(A,v);
 return{title:'HOLO SHIFT',concept:'transform-image',anim:{kind:'point'},
  prompt:'T(x,y) = ('+fs(A[0][0])+'x+'+fs(A[0][1])+'y, '+fs(A[1][0])+'x+'+fs(A[1][1])+'y). Compute T'+vs(v)+'.',
  given:{A,p:v},input:bx(['T₁','T₂']),
  validate:a=>a.every((x,i)=>fEq(x,R[i])),answer:'T'+vs(v)+' = '+vs(R),
  hints:['Substitute the components into the formula.','First: '+fs(A[0][0])+'·'+fs(v[0])+' + '+fs(A[0][1])+'·'+fs(v[1])+'.','T₁ = '+fs(R[0])+'.']};});
const GEOM=[['rotate 90° CCW',[[0,-1],[1,0]]],['rotate 180°',[[-1,0],[0,-1]]],
 ['rotate 270° CCW',[[0,1],[-1,0]]],['reflect over the x-axis',[[1,0],[0,-1]]],
 ['reflect over the y-axis',[[-1,0],[0,1]]],['reflect over y = x',[[0,1],[1,0]]],
 ['shear (x,y)→(x+y, y)',[[1,1],[0,1]]],['scale ×2',[[2,0],[0,2]]]];
reg('t_geom',4,1,r=>{const g=pick(r,GEOM),M=g[1].map(row=>row.map(F));
 const p=[RI(r,-4,4)||2,RI(r,-4,4)||1];const q=[M[0][0].n*p[0]+M[0][1].n*p[1],M[1][0].n*p[0]+M[1][1].n*p[1]];
 return{title:'STAGE MOVE',concept:'geometry-transform',anim:{kind:'point'},
  prompt:'The hologram '+g[0]+'. Where does the marked point ('+p[0]+', '+p[1]+') land?',
  given:{M,p:p.map(F)},input:bx(['x′','y′']),
  validate:a=>a.every((x,i)=>fEq(x,F(q[i]))),answer:'('+p[0]+', '+p[1]+') → ('+q[0]+', '+q[1]+')',
  hints:['Apply the matrix to the point.','x′ = '+M[0][0].n+'·'+p[0]+' + '+M[0][1].n+'·'+p[1]+'.','x′ = '+q[0]+'.']};});
reg('t_matrix',4,1,r=>{const A=m2r(r,3);
 return{title:'PROJECTOR CODE',concept:'standard-matrix',anim:{kind:'morph'},
  prompt:'T(e₁) = '+vs(A[0])+', T(e₂) = '+vs(A[1])+' (columns shown). Enter the standard matrix A.',
  given:{A},input:{type:'grid',rows:2,cols:2},
  validate:a=>mEq(chunk(a,2),A),answer:'A = '+mStr(A),
  hints:['Images of e₁, e₂ become the columns.','Column 1 is T(e₁) = '+vs(A[0])+'.','A₁₁ = '+fs(A[0][0])+'.']};});
reg('t_coords',4,2,r=>{const B=pick(r,[[[1,1],[1,-1]],[[1,0],[1,1]],[[2,0],[0,2]],[[1,2],[0,1]]]);
 const b=B.map(v=>v.map(F));const c1=RI(r,-3,3)||2,c2=RI(r,-3,3)||1;
 const P=vAdd(vScale(F(c1),b[0]),vScale(F(c2),b[1]));
 return{title:'RETUNE THE GRID',concept:'change-of-basis',anim:{kind:'coords'},
  prompt:'Basis B = {'+vs(b[0])+', '+vs(b[1])+'}. Point P = '+vs(P)+'. Find [P]B = (c₁, c₂) with c₁b₁+c₂b₂ = P.',
  given:{B:b,P},input:bx(['c₁','c₂']),
  validate:a=>{const t=vAdd(vScale(a[0],b[0]),vScale(a[1],b[1]));return vEq2(t,P);},
  segsFrom:a=>[vScale(a[0],b[0]),vScale(a[1],b[1])],
  answer:'[P]B = ('+c1+', '+c2+')',
  hints:['Solve c₁b₁ + c₂b₂ = P as two equations.','Walk along b₁ first, then b₂.','c₁ = '+c1+'.']};});
reg('t_kernel',4,2,r=>{let a,b;do{a=RI(r,-3,3);b=RI(r,-3,3);}while(!a&&!b);
 const k=RI(r,1,3);const A=[[F(a),F(b)],[F(a*k),F(b*k)]];
 return{title:'DEAD PIXELS',concept:'kernel',anim:{kind:'collapse'},
  prompt:'Projector A = '+mStr(A)+'. Enter any nonzero v that maps to the origin (Av = 0).',
  given:{A},input:bx(['v₁','v₂']),
  validate:ans=>{const v=[ans[0],ans[1]];if(vIsZ(v))return false;return vIsZ(mMulV(A,v));},
  answer:'ker(T) = span{('+(-b)+', '+a+')}',
  hints:['Solve the homogeneous system Av = 0.','Try v = (−b, a).','('+(-b)+', '+a+') collapses to (0,0).']};});
reg('t_compose',4,3,r=>{let i1=RI(r,0,GEOM.length-1),i2=RI(r,0,GEOM.length-1);
 if(i1===i2)i2=(i2+1)%GEOM.length;
 const M1=GEOM[i1][1],M2=GEOM[i2][1];
 const C=mMul(M2.map(rw=>rw.map(F)),M1.map(rw=>rw.map(F)));
 return{title:'DOUBLE FEATURE',concept:'composition',anim:{kind:'morph'},
  prompt:'The hologram first '+GEOM[i1][0]+', then '+GEOM[i2][0]+'. Enter the single combined matrix.',
  given:{M1:M1.map(rw=>rw.map(F)),M2:M2.map(rw=>rw.map(F))},
  input:{type:'grid',rows:2,cols:2},
  validate:a=>mEq(chunk(a,2),C),answer:'Combined = '+mStr(C),
  hints:['Composition = matrix product, second op on the left.','Compute ('+GEOM[i2][0]+')·('+GEOM[i1][0]+').','C₁₁ = '+fs(C[0][0])+'.']};});

/* ===== WORLD 6 — SHADOW CAST ===== */
reg('o_dot',5,0,r=>{const u=rv2(r,5),v=rv2(r,5),d=vDot(u,v);
 return{title:'BEAM CROSS',concept:'dot-product',anim:{kind:'arc'},
  prompt:'Rods u = '+vs(u)+', v = '+vs(v)+'. Compute u·v.',
  given:{u,v},input:bx(['u·v']),
  validate:a=>fEq(a[0],d),answer:'u·v = '+fs(d),
  hints:['u·v = u₁v₁ + u₂v₂.','Multiply matching components, then add.','u·v = '+fs(d)+'.']};});
reg('o_orth',5,0,r=>{const orth=r()<.5;let u,v;
 if(orth){u=rv2(r,3);v=[fNeg(u[1]),u[0]];}
 else[u,v]=rv2i(r,4);
 return{title:'RIGHT ANGLE?',concept:'orthogonality',anim:{kind:'arc'},
  prompt:'Rods u = '+vs(u)+', v = '+vs(v)+'. Are they orthogonal?',
  given:{u,v,orth},input:ch(['Orthogonal','Not orthogonal']),
  validate:a=>(orth?0:1)===a[0],
  answer:orth?'Yes — u·v = 0.':'No — u·v = '+fs(vDot(u,v))+' ≠ 0.',
  hints:['Orthogonal ⇔ dot product zero.','Compute u₁v₁ + u₂v₂.','u·v = '+fs(vDot(u,v))+'.']};});
reg('o_norm',5,0,r=>{const t=pick(r,r()<.5?TRIP2:TRIP3),v=t.map(F);
 const n=F(t[0]**2+t[1]**2+(t[2]||0)**2);
 return{title:'ROD LENGTH',concept:'norm-2',anim:{kind:'arc'},
  prompt:'Rod v = '+vs(v)+'. Compute ‖v‖.',
  given:{u:v,v:v,normF:n},input:bx(['‖v‖']),
  validate:a=>fEq(a[0],n),answer:'‖v‖ = '+fs(n),
  hints:['‖v‖ = √(v·v).','Pythagorean triple.','‖v‖ = '+fs(n)+'.']};});
const ANGS=[['(1, 0)',0],['(1, 1)',45],['(1, √3)',60],['(0, 1)',90],['(−1, 1)',135],['(−1, 0)',180]];
reg('o_angle',5,1,r=>{const a=pick(r,ANGS);
 return{title:'SWEEP GAUGE',concept:'angle',anim:{kind:'arc'},
  prompt:'Rod u = (1, 0), rod v = '+a[0]+'. What is the angle between them?',
  given:{u:[f1,f0],v:a[0],ang:a[1]},input:ch(['0°','45°','60°','90°','135°','180°']),
  validate:ans=>['0°','45°','60°','90°','135°','180°'].indexOf(a[0]===undefined?'':a[0]+'')>=0&&ans[0]===a[1],
  answer:'θ = '+a[1]+' — cos θ = (u·v)/(‖u‖‖v‖)',
  hints:['cos θ = (u·v)/(‖u‖‖v‖).','Compute the dot product and lengths.','θ = '+a[1]+'°.']};});
reg('o_proj',5,1,r=>{const u=pick(r,[[1,1],[1,0],[0,1],[2,0],[1,2],[2,1],[3,0],[0,3]]).map(F);
 const t=RI(r,-3,3)||2;const p=vScale(F(t),u);
 const w=[fNeg(u[1]),u[0]];const v=vAdd(p,vScale(F(RI(r,-2,2)||1),w));
 return{title:'CAST THE SHADOW',concept:'projection',anim:{kind:'shadow'},
  prompt:'Light rod v = '+vs(v)+', wall along u = '+vs(u)+'. Compute proj_u(v).',
  given:{u,v},input:bx(['p x','p y']),
  validate:a=>a.every((x,i)=>fEq(x,p[i])),answer:'proj_u(v) = '+vs(p),
  hints:['proj = (v·u / u·u)·u.','v·u = '+fs(vDot(v,u))+', u·u = '+fs(vDot(u,u))+'.','proj = '+vs(p)+'.']};});
reg('o_gs2',5,2,r=>{const v1=rv2(r,3);const q=[fNeg(v1[1]),v1[0]];
 const v2=vAdd(vScale(F(RI(r,-2,2)||1),v1),vScale(F(RI(r,1,3)),q));
 return{title:'STRAIGHTEN THE BEAM',concept:'gram-schmidt',anim:{kind:'gs2'},
  prompt:'Beams v₁ = '+vs(v1)+', v₂ = '+vs(v2)+'. Gram-Schmidt: enter any nonzero w ⊥ v₁ built from v₂.',
  given:{v1,v2},input:bx(['w x','w y']),
  validate:a=>{const w=[a[0],a[1]];if(vIsZ(w))return false;
   return isZ(vDot(w,v1));},
  answer:'w = v₂ − proj = '+vs(vSub(v2,vScale(fDiv(vDot(v2,v1),vDot(v1,v1)),v1))),
  hints:['Subtract the projection of v₂ onto v₁.','w = v₂ − (v₂·v₁/v₁·v₁)v₁.','Any nonzero multiple of that works.']};});
reg('o_dist',5,2,r=>{const kind=pick(r,['x','y','o']);
 let p,d,line;
 if(kind==='x'){p=[RI(r,-6,6),RI(r,-7,7)||5];d=Math.abs(p[1]);line=[1,0,0];}
 else if(kind==='y'){p=[RI(r,-7,7)||5,RI(r,-6,6)];d=Math.abs(p[0]);line=[0,1,0];}
 else{const t=pick(r,TRIP2);p=[t[0],t[1]];d=Math.hypot(t[0],t[1]);line=null;}
 return{title:'GAP MEASURE',concept:'distance',anim:{kind:'dist'},
  prompt:'Point ('+p[0]+', '+p[1]+')'+(kind==='x'?' to the x-axis':kind==='y'?' to the y-axis':' to the origin')+'. Compute the distance.',
  given:{p:p.map(F),line,d:F(Math.round(d*100),100)},input:bx(['distance']),
  validate:a=>Math.abs(fv(a[0])-d)<1e-6,answer:'distance = '+d,
  hints:[kind==='o'?'Distance to origin = ‖p‖.':'Drop a perpendicular to the line.',
   kind==='x'?'It is simply |y|.':kind==='y'?'It is simply |x|.':'Pythagoras on the components.','distance = '+d+'.']};});
reg('o_ls',5,3,r=>{const c0=RI(r,-4,4),c1=RI(r,-4,4),t=RI(r,-2,2);
 const b=[c0+t,c0+c1-2*t,c0+2*c1+t];
 return{title:'BEST LANDING',concept:'least-squares',anim:{kind:'ls'},
  prompt:'Data (0,'+b[0]+'), (1,'+b[1]+'), (2,'+b[2]+') with design A=[1 0;1 1;1 2]. Solve AᵀAx̂ = Aᵀb for x̂ = (c, d) of the line ŷ = c+dt.',
  given:{pts:[[0,b[0]],[1,b[1]],[2,b[2]]],xh:[c0,c1]},input:bx(['c','d']),
  validate:a=>fEq(a[0],F(c0))&&fEq(a[1],F(c1)),
  answer:'x̂ = ('+c0+', '+c1+') — line ŷ = '+c0+' + '+c1+'t',
  hints:['AᵀA = [3 3; 3 5], Aᵀb = ('+(b[0]+b[1]+b[2])+', '+(b[1]+2*b[2])+').',
   'Solve 3c+3d = '+(b[0]+b[1]+b[2])+' and 3c+5d = '+(b[1]+2*b[2])+'.','c = '+c0+'.']};});
reg('o_wperp3',5,3,r=>{let u;do{u=[RI(r,-3,3),RI(r,-3,3),RI(r,-3,3)];}while(u.every(x=>x===0));
 return{title:'PERP WALL',concept:'orthogonal-complement',anim:{kind:'perp3'},
  prompt:'Rod u = '+vs(u.map(F))+' in R³. Enter any nonzero vector w ⊥ u.',
  given:{u:u.map(F)},input:bx(['w₁','w₂','w₃']),
  validate:a=>{const w=[a[0],a[1],a[2]];if(vIsZ(w))return false;return isZ(vDot(w,u.map(F)));},
  answer:'W⊥ is the plane u·w = 0 — e.g. ('+(-u[1])+', '+u[0]+', 0)',
  hints:['Need u·w = 0: '+u[0]+'w₁ + '+u[1]+'w₂ + '+u[2]+'w₃ = 0.','Set one component to 0.','('+(-u[1])+', '+u[0]+', 0) works.']};});

/* ===== WORLD 7 — RESONANCE CORE ===== */
function mkEig(r){const l1=RI(r,-5,5),l2=RI(r,-5,5);
 const tr=l1+l2,det=l1*l2,p=RI(r,-3,3),cc=p*(tr-p)-det;
 return{l1,l2,tr,det,A:[[F(p),f1],[F(cc),F(tr-p)]]};}
reg('e_verify',6,0,r=>{const e=mkEig(r);const v=pick(r,[[1,1],[1,-1],[1,2],[2,1],[1,0],[0,1]]);
 const Av=[fv(e.A[0][0])*v[0]+fv(e.A[0][1])*v[1],fv(e.A[1][0])*v[0]+fv(e.A[1][1])*v[1]];
 const lam=pick(r,[e.l1,e.l2]);
 const isE=Math.abs(Av[0]-lam*v[0])<1e-9&&Math.abs(Av[1]-lam*v[1])<1e-9;
 const shown=isE?{A:e.A,v:v.map(F),lam:F(lam)}:
  {A:e.A,v:v.map(F),lam:F(lam+ (r()<.5?1:-1))};
 return{title:'RESONANCE TEST',concept:'eigenpair-verify',anim:{kind:'warp'},
  prompt:'Core A = '+mStr(e.A)+'. Is (v, λ) = ('+vs(shown.v)+', '+fs(shown.lam)+') an eigenpair?',
  given:{A:e.A,v:shown.v,lam:shown.lam,mode:'verify'},
  input:ch(['Yes — Av = λv','No']),
  validate:a=>(isE?0:1)===a[0],
  answer:isE?'Yes: Av = '+fs(shown.lam)+'·v.':'No: Av is not a multiple of v.',
  hints:['Compute Av and compare with λv.','Multiply A by v component-wise.','Av = ('+Math.round(Av[0])+', '+Math.round(Av[1])+').']};});
reg('e_tracedet',6,0,r=>{const e=mkEig(r);
 return{title:'GAUGE READ',concept:'trace-det-eigen',anim:{kind:'curve'},
  prompt:'Core A = '+mStr(e.A)+' with trace '+e.tr+' and det '+e.det+'. Find both eigenvalues.',
  given:{tr:e.tr,det:e.det,A:e.A},input:bx(['λ₁','λ₂']),
  validate:a=>(fEq(a[0],F(e.l1))&&fEq(a[1],F(e.l2)))||(fEq(a[0],F(e.l2))&&fEq(a[1],F(e.l1))),
  answer:'λ = '+e.l1+' and '+e.l2+' (any order)',
  hints:['λ² − (trace)λ + det = 0.','Find two numbers summing to '+e.tr+' and multiplying to '+e.det+'.','λ = '+e.l1+', '+e.l2+'.']};});
reg('e_char',6,1,r=>{const e=mkEig(r);
 return{title:'FREQUENCY SOLVE',concept:'char-poly',anim:{kind:'curve'},
  prompt:'Core A = '+mStr(e.A)+'. Solve det(A − λI) = 0 to find both eigenvalues.',
  given:{tr:e.tr,det:e.det,A:e.A},input:bx(['λ₁','λ₂']),
  validate:a=>(fEq(a[0],F(e.l1))&&fEq(a[1],F(e.l2)))||(fEq(a[0],F(e.l2))&&fEq(a[1],F(e.l1))),
  answer:'λ = '+e.l1+' and '+e.l2,
  hints:['det(A−λI) = λ² − (tr A)λ + det A.','tr = '+e.tr+', det = '+e.det+'.','λ = '+e.l1+', '+e.l2+'.']};});
reg('e_evec',6,1,r=>{const e=mkEig(r);const lam=pick(r,[e.l1,e.l2]);
 return{title:'FIXED DIRECTION',concept:'eigenvector',anim:{kind:'warp'},
  prompt:'Core A = '+mStr(e.A)+' has eigenvalue λ = '+lam+'. Enter any nonzero eigenvector v (checked: (A−λI)v = 0).',
  given:{A:e.A,lam:F(lam),mode:'evec'},input:bx(['v₁','v₂']),
  validate:a=>{const v=[a[0],a[1]];if(vIsZ(v))return false;
   const M=[[fSub(e.A[0][0],F(lam)),e.A[0][1]],[e.A[1][0],fSub(e.A[1][1],F(lam))]];
   return vIsZ(mMulV(M,v));},
  answer:'Solve (A−λI)v = 0 — any nonzero solution counts',
  hints:['Solve (A − '+lam+'I)v = 0.','One equation is a multiple of the other — set v₁ = 1.','v = (1, y) with the right y works.']};});
reg('e_diag',6,2,r=>{const a=RI(r,1,4),b=RI(r,1,3);
 const A=[[F(a),F(b)],[F(b),F(a)]];
 return{title:'CRACK THE CODE',concept:'diagonalization',anim:{kind:'warp'},
  prompt:'Core A = '+mStr(A)+' (symmetric). Enter eigenvector columns P = [p₁ p₂] and eigenvalues λ₁, λ₂ (checked: AP = PD).',
  given:{A,mode:'diag'},input:bx(['p₁ x','p₁ y','p₂ x','p₂ y','λ₁','λ₂']),
  validate:ans=>{const P=[[ans[0],ans[2]],[ans[1],ans[3]]];
   const det=fSub(fMul(ans[0],ans[3]),fMul(ans[1],ans[2]));if(isZ(det))return false;
   const AP=mMul(A,P),PD=[[fMul(ans[4],ans[0]),fMul(ans[5],ans[2])],[fMul(ans[4],ans[1]),fMul(ans[5],ans[3])]];
   return mEq(AP,PD);},
  answer:'Eigen: '+(a+b)+' for (1,1), '+(a-b)+' for (1,−1)',
  hints:['Try directions (1,1) and (1,−1).','A(1,1) = ('+(a+b)+', '+(a+b)+') so λ = '+(a+b)+'.','λ₁ = '+(a+b)+', λ₂ = '+(a-b)+'.']};});
reg('e_power',6,2,r=>{const[a,b,k]=pick(r,[[2,1,RI(r,4,9)],[3,1,RI(r,3,6)],[3,2,RI(r,3,5)]]);
 const A=[[F(a),F(b)],[F(b),F(a)]];
 const s1=Math.pow(a+b,k),s2=Math.pow(a-b,k);
 const R=[[F(Math.round((s1+s2)/2)),F(Math.round((s1-s2)/2))],[F(Math.round((s1-s2)/2)),F(Math.round((s1+s2)/2))]];
 return{title:'POWER SURGE',concept:'matrix-power',anim:{kind:'warp'},
  prompt:'Core A = '+mStr(A)+'. Compute A^'+k+' (diagonalize first: eigenvalues '+(a+b)+' and '+(a-b)+').',
  given:{A,mode:'power',k},input:{type:'grid',rows:2,cols:2},
  validate:ans=>mEq(chunk(ans,2),R),
  answer:'A^'+k+' = '+mStr(R),
  hints:['A = PDP⁻¹ with D = diag('+(a+b)+', '+(a-b)+'), so A^'+k+' = PD^'+k+'P⁻¹.',
   'D^'+k+' = diag('+Math.pow(a+b,k)+', '+Math.pow(a-b,k)+').','Diagonal entries: ('+Math.pow(a+b,k)+'+'+Math.pow(a-b,k)+')/2.']};});
reg('e_lu',6,3,r=>{const l=RI(r,-3,3)||2,p=RI(r,1,3),q=RI(r,-3,3),s=RI(r,-3,3)||2;
 const A=[[F(p),F(q)],[F(l*p),F(l*q+s)]];
 return{title:'SPLIT THE CORE',concept:'lu',anim:{kind:'cells'},
  prompt:'Factor A = LU with L = [[1,0],[l,1]], U = [[u₁₁,u₁₂],[0,u₂₂]]. A = '+mStr(A)+'. Enter l, u₁₁, u₁₂, u₂₂.',
  given:{L:[[f1,f0],[F(l),f1]],U:[[F(p),F(q)],[f0,F(s)]],A},
  input:bx(['l','u₁₁','u₁₂','u₂₂']),
  validate:ans=>{const L=[[f1,f0],[ans[0],f1]],U=[[ans[1],ans[2]],[f0,ans[3]]];
   return mEq(mMul(L,U),A);},
  answer:'l = '+l+', U = '+mStr([[F(p),F(q)],[f0,F(s)]]),
  hints:['U is the row-echelon form of A; L records the multipliers.','Row 2 of A = l·(row 1 of U) + (0, u₂₂).','l = '+l+'.']};});
reg('e_svd',6,3,r=>{const u=pick(r,[[1,1],[1,2],[2,1],[3,1],[2,3],[1,3]]);
 const c=RI(r,1,3);const A=[[F(c*u[0]*u[0]),F(c*u[0]*u[1])],[F(c*u[0]*u[1]),F(c*u[1]*u[1])]];
 const sig=c*(u[0]**2+u[1]**2);
 return{title:'TRUE SHAPE',concept:'svd',anim:{kind:'ellipse'},
  prompt:'A = '+mStr(A)+' is rank 1: A = '+c+'·uuᵀ with u = ('+u[0]+', '+u[1]+'). Compute the singular value σ₁.',
  given:{A,sig},input:bx(['σ₁']),
  validate:a=>fEq(a[0],F(sig)),answer:'σ₁ = '+sig,
  hints:['σ₁ = √(largest eigenvalue of AᵀA).','For A = c·uuᵀ: σ₁ = c·‖u‖².','σ₁ = '+c+'·'+(u[0]**2+u[1]**2)+' = '+sig+'.']};});

/* ---------- 8. world scenes ---------- */
function sceneT(sr,ex,rt){const t=(rt.phase==='anim'||rt.phase==='verdict')?rt.animT:0;return t;}
function drawPromptAndScene(){
 const z=zones.scene,ex=G.rt.ex;
 ctx.fillStyle='#0a1120';ctx.fillRect(z.x,z.y,z.w,z.h);
 const psize=Math.max(12,Math.min(14,BASE-1));
 const lines=wrapLines(ex.prompt,z.w-70,psize);
 const chipH=psize+12;
 const ph=Math.min(8+chipH+14+lines.length*(psize*1.5+4)+6,z.h*0.42);
 ctx.font='700 '+(psize-1)+'px '+FONT;
 const tw=ctx.measureText(ex.title).width+26;
 ctx.fillStyle=WCOL[G.run.world];rr(z.x+10,z.y+8,tw,chipH,7);ctx.fill();
 txt(ex.title,z.x+10+tw/2,z.y+8+chipH/2,psize-1,'#06121f','center','700');
 lines.forEach((L,i)=>txt(L,z.x+18,z.y+8+chipH+14+(psize*1.5+4)*i,psize,'#cdd9f2','left'));
 const sr={x:z.x+6,y:z.y+ph+8,w:z.w-12,h:z.h-ph-14};
 ctx.save();rr(sr.x,sr.y,sr.w,sr.h,12);ctx.clip();
 SCENES[G.run.world](sr,ex,G.rt);
 ctx.restore();}
const SCENES=[sceneVec,sceneSys,sceneMat,sceneSpace,sceneHolo,sceneOrth,sceneEigen];

/* --- world 1: vector dock --- */
function sceneVec(sr,ex,rt){const g=new Grid(sr,10);g.draw();const gv=ex.given,t=sceneT(sr,ex,rt);
 const ACC=WCOL[0],BAD='#ef5b6e';
 if(gv.tri){ctx.beginPath();gv.tri.forEach((v,i)=>{const X=g.X(fv(v[0])),Y=g.Y(fv(v[1]));
   i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.closePath();
  ctx.fillStyle='rgba(79,195,247,.09)';ctx.fill();
  gv.tri.forEach((v,i)=>arrow(g,0,0,fv(v[0]),fv(v[1]),['#4fc3f7','#ffb74d','#aed581'][i],2.5));
  star(g,fv(gv.P[0]),fv(gv.P[1]),'#ffd54f',t);}
 if(gv.vecs)gv.vecs.forEach((v,i)=>{const c=['#4fc3f7','#ffb74d','#aed581'][i%3];
  arrow(g,0,0,fv(v[0]),fv(v[1]),c,3.5);
  txt('v'+'₁₂₃'[i]||'',g.X(fv(v[0]))+8,g.Y(fv(v[1]))-10,12,c,'left');});
 switch(ex.anim.kind){
 case 'walk':{const segs=(rt.segs||gv.segs||gv.vecs||[]).map(s=>[fv(s[0]),fv(s[1])]);
  const wp=walkPos(segs,t);
  ctx.strokeStyle=(rt.phase!=='input'&&!rt.ok)?BAD:ACC;ctx.lineWidth=3.5;
  ctx.beginPath();wp.trail.forEach((p,i)=>{const X=g.X(p[0]),Y=g.Y(p[1]);
   i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.stroke();
  if(gv.target)star(g,fv(gv.target[0]),fv(gv.target[1]),'#ffd54f',t);
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns){
   if(ex.segsFrom)drawX(g,wp.x,wp.y);
   else if(rt.playerAns.length>=2)drawX(g,fv(rt.playerAns[0]),fv(rt.playerAns[1]));}
  drone(g,wp.x,wp.y);break;}
 case 'stretch':{const v=gv.vec,k=fv(gv.k),tt=easeIO(t);
  arrow(g,0,0,fv(v[0]),fv(v[1]),'rgba(255,255,255,.25)',2);
  const cx=fv(v[0])*lerp(1,k,tt),cy=fv(v[1])*lerp(1,k,tt);
  arrow(g,0,0,cx,cy,ACC,4.5);
  txt('k·v',g.X(cx)+10,g.Y(cy),12,ACC,'left');
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns)drawX(g,fv(rt.playerAns[0]),fv(rt.playerAns[1]));break;}
 case 'measure':{const v=gv.vec,tt=easeIO(t);
  arrow(g,0,0,fv(v[0]),fv(v[1]),ACC,4.5);
  ctx.setLineDash([5,5]);ctx.strokeStyle='rgba(255,255,255,.3)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(g.X(0),g.Y(0));ctx.lineTo(g.X(fv(v[0])),g.Y(0));
  ctx.lineTo(g.X(fv(v[0])),g.Y(fv(v[1])));ctx.stroke();ctx.setLineDash([]);
  ctx.globalAlpha=tt;txt('‖v‖ = '+fs(gv.normF),g.X(fv(v[0])/2),g.Y(fv(v[1])/2)-16,14,'#ffd54f');ctx.globalAlpha=1;
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns){ctx.strokeStyle=BAD;ctx.setLineDash([5,5]);
   ctx.beginPath();ctx.arc(g.X(0),g.Y(0),Math.abs(fv(rt.playerAns[0]))*g.scale,0,7);ctx.stroke();ctx.setLineDash([]);}
  break;}
 case 'unit':{ctx.strokeStyle='rgba(255,255,255,.3)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(g.X(0),g.Y(0),g.scale,0,7);ctx.stroke();
  const v=gv.vec,tt=easeIO(t),L=Math.hypot(fv(v[0]),fv(v[1]))||1,s=lerp(1,1/L,tt);
  arrow(g,0,0,fv(v[0]),fv(v[1]),'rgba(255,255,255,.25)',2);
  arrow(g,0,0,fv(v[0])*s,fv(v[1])*s,ACC,4.5);
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns)
   arrow(g,0,0,fv(rt.playerAns[0]),fv(rt.playerAns[1]),BAD,3,true);break;}
 case 'span':{const u=gv.u,L=10/Math.max(Math.hypot(fv(u[0]),fv(u[1])),.01);
  ctx.strokeStyle='rgba(79,195,247,.85)';ctx.lineWidth=3.5;ctx.setLineDash([9,7]);
  ctx.beginPath();ctx.moveTo(g.X(-fv(u[0])*L),g.Y(-fv(u[1])*L));
  ctx.lineTo(g.X(fv(u[0])*L),g.Y(fv(u[1])*L));ctx.stroke();ctx.setLineDash([]);
  arrow(g,0,0,fv(u[0]),fv(u[1]),'#4fc3f7',3);
  const p=gv.p,tt=easeIO(t);
  const un=Math.hypot(fv(u[0]),fv(u[1]))**2||1;
  const k=(fv(p[0])*fv(u[0])+fv(p[1])*fv(u[1]))/un;
  const tx=fv(u[0])*k,ty=fv(u[1])*k;
  if(gv.inSpan){const qx=lerp(fv(p[0]),tx,tt),qy=lerp(fv(p[1]),ty,tt);
   dot(g,qx,qy,tt>=1?'#7ee2a8':'#ffd54f',8);}
  else{dot(g,fv(p[0]),fv(p[1]),'#ef5b6e',8);if(tt>.4)drawX(g,fv(p[0]),fv(p[1]));}
  txt('p',g.X(fv(p[0]))+10,g.Y(fv(p[1]))-10,12,'#ffd54f','left');break;}
 case 'depr':{const tt=easeIO(t);gv.vecs.forEach((v,i)=>{
   const dead=i===gv.idx;
   ctx.globalAlpha=dead?1-.7*tt:1;
   arrow(g,0,0,fv(v[0]),fv(v[1]),dead?'rgba(255,255,255,.25)':['#4fc3f7','#ffb74d','#aed581'][i],dead?2:3.5,dead);
   ctx.globalAlpha=1;});
  if(tt>.5){const a=gv.vecs[0],b=gv.vecs[1];
   ctx.fillStyle='rgba(126,226,168,'+(0.14*tt)+')';
   ctx.beginPath();ctx.moveTo(g.X(0),g.Y(0));
   ctx.lineTo(g.X(fv(a[0])),g.Y(fv(a[1])));
   ctx.lineTo(g.X(fv(a[0])+fv(b[0])),g.Y(fv(a[1])+fv(b[1])));
   ctx.lineTo(g.X(fv(b[0])),g.Y(fv(b[1])));ctx.closePath();ctx.fill();}
  break;}
 case 'span3':{const iso=new Iso(sr);iso.axes();
  const q=[iso.P(-3,-3,0),iso.P(3,-3,0),iso.P(3,3,0),iso.P(-3,3,0)];
  ctx.fillStyle='rgba(79,195,247,.13)';ctx.beginPath();
  q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill();
  txt('z = 0 plane',iso.P(0,0,0)[0],iso.P(0,0,0)[1]+26,11,'#8fa3c8');
  const p=gv.p,tt=easeIO(t);
  const z=gv.inSpan?fv(p[2])*(1-tt):fv(p[2]);
  const sp=iso.P(fv(p[0]),fv(p[1]),z);
  ctx.fillStyle=gv.inSpan?(tt>=1?'#7ee2a8':'#ffd54f'):'#ef5b6e';
  ctx.beginPath();ctx.arc(sp[0],sp[1],7,0,7);ctx.fill();
  if(!gv.inSpan&&tt>.4){ctx.strokeStyle='#ef5b6e';ctx.lineWidth=3;
   ctx.beginPath();ctx.moveTo(sp[0]-7,sp[1]-7);ctx.lineTo(sp[0]+7,sp[1]+7);
   ctx.moveTo(sp[0]+7,sp[1]-7);ctx.lineTo(sp[0]-7,sp[1]+7);ctx.stroke();}
  break;}}}

/* --- world 2: the eliminator --- */
function sceneSys(sr,ex,rt){const gv=ex.given,t=sceneT(sr,ex,rt);
 const hasLines=gv.lines;const pw=hasLines?Math.min(sr.w*.42,170):sr.w*.5;
 const panel=matPanel(sr.x+12,sr.y+14,rt.mat||gv.mat,
  {cs:Math.min(30,(sr.h-30)/4),rowLabels:['R1','R2','R3'].slice(0,(rt.mat||gv.mat).length)});
 if(!hasLines){ // 3x3 / chem / interp / general visuals
  const rest={x:sr.x+12+panel.w+16,y:sr.y+10,w:sr.w-panel.w-40,h:sr.h-20};
  if(ex.anim.kind==='sys3'||ex.anim.kind==='general'){
   const iso=new Iso(rest);iso.axes();
   let pt=null;
   if(ex.anim.kind==='sys3')pt=gv.sol3;
   else if(rt.playerAns&&rt.playerAns.length===3)pt=rt.playerAns;
   if(ex.anim.kind==='general'&&rt.phase!=='input'&&rt.playerAns)pt=rt.playerAns;
   if(pt){const sp=iso.P(fv(pt[0]),fv(pt[1]),fv(pt[2]));
    ctx.fillStyle=rt.ok?'#7ee2a8':'#ef5b6e';
    ctx.beginPath();ctx.arc(sp[0],sp[1],8*(1+.3*Math.sin(t*Math.PI)),0,7);ctx.fill();
    txt('('+pt.map(fs).join(',')+')',sp[0],sp[1]-18,11,rt.ok?'#7ee2a8':'#ef5b6e');}
   if(ex.anim.kind==='sys3'&&rt.phase!=='input'&&!rt.ok&&rt.playerAns){
    const sp=iso.P(fv(gv.sol3[0]),fv(gv.sol3[1]),fv(gv.sol3[2]));star2(sp[0],sp[1]);}}
  else if(ex.anim.kind==='chem'){
   txt(gv.chem.eq,sr.x+sr.w/2,sr.y+sr.h*0.12,Math.min(16,sr.w*0.05),'#ffd54f','center','700');
   const els=Object.keys(gv.chem.at);
   els.forEach((el,i)=>{const y=sr.y+sr.h*0.3+i*34;
    txt(el+' balance:',rest.x,y,12,'#8fa3c8','left');
    const row=gv.chem.at[el];
    const co=(rt.phase==='input')?gv.chem.sp.map(()=>1):rt.playerAns.map(fv);
    const bal=Math.abs(row.reduce((s,x,j)=>s+x*co[j],0))<1e-9;
    txt(bal?'BALANCED ✓':'…',rest.x+110,y,12,bal?'#7ee2a8':'#ffd54f','left');});}
  else if(ex.anim.kind==='interp'){
   const g2=new Grid(rest,4);g2.draw();
   const tt=easeIO(t);
   gv.pts.forEach(p=>dot(g2,p[0],p[1],'#ffd54f',6));
   ctx.strokeStyle='#7ee2a8';ctx.lineWidth=3;ctx.beginPath();
   const N=24;for(let i=0;i<=N*tt;i++){const x=-1+4*i/N;
    const y=gv.poly[0]+gv.poly[1]*x+gv.poly[2]*x*x;
    const X=g2.X(x),Y=g2.Y(y);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}ctx.stroke();}
  return;}
 // line plot
 const plot={x:sr.x+12+pw+10,y:sr.y+10,w:sr.w-pw-34,h:sr.h-20};
 const g=new Grid(plot,10);g.draw();
 const rows=(rt.mat||gv.mat).map(r=>r.map(fv));
 let k2=null;
 if(gv.type==='paramk'){const kNow=(rt.phase==='input')?2*gv.a+3:
   (rt.playerAns?fv(rt.playerAns[0]):2*gv.a+3);
  rows[1]=[2,kNow,2*gv.b];}
 drawSysLine(g,rows[0][0],rows[0][1],rows[0][2],'#4fc3f7',3.5);
 drawSysLine(g,rows[1][0],rows[1][1],rows[1][2],'#ffb74d',3.5);
 const ip=interF(rows[0],rows[1]);
 if(gv.type==='inf'&&t>0){ctx.globalAlpha=t;
  drawSysLine(g,rows[0][0],rows[0][1],rows[0][2],'#7ee2a8',5);ctx.globalAlpha=1;
  txt('same line — infinitely many solutions',plot.x+plot.w/2,plot.y+26,11,'#7ee2a8');}
 else if(gv.type==='none'&&t>0){txt('parallel — no solution',plot.x+plot.w/2,plot.y+26,11,'#ef5b6e');}
 if(ip&&Math.abs(ip[0])<=10&&Math.abs(ip[1])<=10){
  const pulse=1+.35*Math.sin(t*Math.PI);
  ctx.fillStyle='#7ee2a8';ctx.beginPath();ctx.arc(g.X(ip[0]),g.Y(ip[1]),7*pulse,0,7);ctx.fill();
  if(t>.3)txt('('+Math.round(ip[0]*100)/100+', '+Math.round(ip[1]*100)/100+')',
   g.X(ip[0]),g.Y(ip[1])-18,11,'#7ee2a8');}
 if(rt.phase!=='input'&&!rt.ok&&rt.playerAns&&rt.playerAns.length>=2)
  drawX(g,fv(rt.playerAns[0]),fv(rt.playerAns[1]));}
function star2(x,y){ctx.fillStyle='#ffd54f';ctx.beginPath();
 for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?5:11;
  ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));}ctx.closePath();ctx.fill();}

/* --- world 3: assembly line --- */
function sceneMat(sr,ex,rt){const gv=ex.given,t=sceneT(sr,ex,rt);
 const cs=Math.min(30,sr.h*.09);
 if(ex.anim.kind==='cells'||ex.anim.kind==='detprop'){
  const n=gv.A?1+(gv.B?1:0):0;let x=sr.x+14;
  let pA=null,pB=null;
  if(gv.A){pA=matPanel(x,sr.y+16,gv.A,{cs});txt('A',x+pA.w/2,sr.y+sr.h-8,12,'#8fa3c8');x+=pA.w+26;}
  if(gv.B){pB=matPanel(x,sr.y+16,gv.B,{cs});txt('B',x+pB.w/2,sr.y+sr.h-8,12,'#8fa3c8');x+=pB.w+26;}
  if(gv.v){matPanel(x,sr.y+16,[gv.v],{cs});txt('v',x+cs/2+8,sr.y+sr.h-8,12,'#8fa3c8');x+=cs+26;}
  if(gv.res){const R=matPanel(x,sr.y+16,gv.res,{cs,color:'#7ee2a8'});
   txt('result',x+R.w/2,sr.y+sr.h-8,12,'#7ee2a8');
   const nC=gv.res.length*gv.res[0].length;
   ctx.save();ctx.beginPath();ctx.rect(R.x,R.y,R.w,R.h);ctx.clip();
   ctx.fillStyle='rgba(10,17,32,.92)';
   const reveal=easeIO(t)*nC;
   ctx.fillRect(R.x+R.w/nC*Math.ceil(reveal)-2,R.y,Math.max(0,R.w-(R.w/nC)*Math.ceil(reveal)+4),R.h);
   ctx.restore();
   if(rt.phase!=='input'&&!rt.ok&&rt.playerAns){
    const pm=chunk(rt.playerAns,gv.res[0].length);
    const p2=matPanel(x,sr.y+16+R.h+14,pm,{cs,color:'#ef5b6e'});
    txt('your answer',x+p2.w/2,p2.y+p2.h+14,11,'#ef5b6e');}}
  if(ex.anim.kind==='detprop'){
   txt('det A = '+gv.p+'   det B = '+gv.q,sr.x+sr.w/2,sr.y+sr.h-30,13,'#ffd54f');
   const labels=['det(AB) = '+(gv.p*gv.q),'det(2A) = '+(4*gv.p),'det(A⁻¹) = 1/'+gv.p];
   labels.forEach((L,i)=>{ctx.globalAlpha=t;
    txt(L,sr.x+sr.w/2,sr.y+sr.h*0.32+i*26,13,'#7ee2a8');ctx.globalAlpha=1;});}
  return;}
 // square morph family
 const g=new Grid(sr,6);g.draw();
 const sq=(M,alpha,color)=>{const c=[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>
   [lerp(x,M[0][0]*x+M[0][1]*y,alpha),lerp(y,M[1][0]*x+M[1][1]*y,alpha)]);
  ctx.beginPath();c.forEach((p,i)=>{const X=g.X(p[0]),Y=g.Y(p[1]);
   i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.closePath();
  ctx.fillStyle='rgba(79,195,247,.18)';ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();};
 const Af=ex.given.A?ex.given.A.map(r=>r.map(fv)):null;
 const tt=easeIO(t);
 if(ex.anim.kind==='morph'){sq([[1,0],[0,1]],0,'rgba(255,255,255,.3)');
  sq(Af,tt,'#4fc3f7');
  const det=(lerp(1,Af[0][0],tt)*lerp(1,Af[1][1],tt)-lerp(0,Af[0][1],tt)*lerp(0,Af[1][0],tt));
  txt('area = '+Math.abs(det).toFixed(2),sr.x+sr.w/2,sr.y+sr.h-24,14,'#ffd54f');}
 else if(ex.anim.kind==='inv'){sq(Af,1,'rgba(255,255,255,.35)');
  if(rt.playerAns&&rt.phase!=='input'){const X=chunk(rt.playerAns,2).map(r=>r.map(fv));
   const AX=mMulF(Af,X);sq(AX,tt,rt.ok?'#7ee2a8':'#ef5b6e');
   txt(rt.ok?'A·A⁻¹ = I — the square returns!':'your A⁻¹ does not restore the square',
    sr.x+sr.w/2,sr.y+sr.h-24,13,rt.ok?'#7ee2a8':'#ef5b6e');}
  else txt('A applied — now undo it',sr.x+sr.w/2,sr.y+sr.h-24,13,'#8fa3c8');}
 else if(ex.anim.kind==='sing'){const B=[[1,gv.b],[gv.c,rt.playerAns&&rt.phase!=='input'?fv(rt.playerAns[0]):gv.b*gv.c]];
  sq(B,tt,'#4fc3f7');
  const det=B[0][0]*B[1][1]-B[0][1]*B[1][0];
  txt('det = '+det.toFixed(2)+(Math.abs(det)<1e-9?'  COLLAPSE!':''),sr.x+sr.w/2,sr.y+sr.h-24,14,
   Math.abs(det)<1e-9?'#7ee2a8':'#ffd54f');}
 else if(ex.anim.kind==='power'){sq([[1,0],[0,1]],0,'rgba(255,255,255,.3)');
  const A2=gv.A2.map(r=>r.map(fv));
  if(tt<.5)sq(Af,tt*2,'#4fc3f7');else sq(A2,(tt-.5)*2,'#7ee2a8');
  txt(tt<.5?'applying A…':'A²',sr.x+sr.w/2,sr.y+sr.h-24,14,'#ffd54f');}}
function mMulF(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,v,k)=>s+v*B[k][j],0)));}

/* --- world 4: gatekeeper --- */
function sceneSpace(sr,ex,rt){const gv=ex.given,t=sceneT(sr,ex,rt),tt=easeIO(t);
 switch(ex.anim.kind){
 case 'probe':{const g=new Grid(sr,8);g.draw();
  const draw=gv.draw;
  ctx.fillStyle='rgba(206,147,216,.25)';ctx.strokeStyle='#ce93d8';ctx.lineWidth=2;
  if(draw==='axis'||draw==='diag'||draw==='off'){
   const pts=linePtsF(...(draw==='axis'?[0,1,0]:draw==='diag'?[1,-1,0]:[1,-1,1]),8);
   if(pts){ctx.beginPath();pts.forEach((p,i)=>{const X=g.X(p[0]),Y=g.Y(p[1]);
    i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.stroke();
    for(let s=-8;s<=8;s+=1){const on=draw==='axis'?[s,0]:draw==='diag'?[s,s]:[s,1-s];
     if(Math.abs(on[0])<=8&&Math.abs(on[1])<=8)dot(g,on[0],on[1],'#ce93d8',3.5);}}}
  else if(draw==='axes'){for(let s=-8;s<=8;s+=1){dot(g,s,0,'#ce93d8',3.5);dot(g,0,s,'#ce93d8',3.5);}}
  else if(draw==='circ'){for(let a=0;a<64;a++){const th=a/64*7;
   dot(g,Math.cos(th)*4,Math.sin(th)*4,'#ce93d8',3);}}
  else if(draw==='half'){ctx.fillStyle='rgba(206,147,216,.15)';
   ctx.fillRect(g.X(-8),g.Y(8),g.scale*16,g.scale*8);}
  dot(g,0,0,'#ffd54f',6);txt('0',g.X(0)+12,g.Y(0)+12,11,'#ffd54f');
  const probes=[[0,0,'#ffd54f','0'],[2,3,'#4fc3f7','u+v'],[4,1,'#aed581','2u']];
  probes.forEach((p,i)=>{const on=tt>i/3?1:0;if(!on)return;
   const fails=(gv.fail===1&&i===0)||(gv.fail===2&&i===1)||(gv.fail===3&&i===2);
   const px=p[0]*(draw==='off'?0.7:1),py=p[1]*(draw==='half'?1:0.8);
   dot(g,px,py,fails?'#ef5b6e':'#7ee2a8',7);
   txt(p[3],g.X(px)+12,g.Y(py)-10,11,fails?'#ef5b6e':'#7ee2a8','left');});
  break;}
 case 'indep':{const g=new Grid(sr,8);g.draw();
  arrow(g,0,0,fv(gv.u[0]),fv(gv.u[1]),'#4fc3f7',4);
  if(gv.dep){const ang=Math.atan2(fv(gv.v[1]),fv(gv.v[0])),angU=Math.atan2(fv(gv.u[1]),fv(gv.u[0]));
   const L=Math.hypot(fv(gv.v[0]),fv(gv.v[1])),a=lerp(ang,angU,tt);
   arrow(g,0,0,Math.cos(a)*L,Math.sin(a)*L,'#ffb74d',4);
   if(tt>.6)txt('v = '+gv.k+'·u — dependent',sr.x+sr.w/2,sr.y+sr.h-22,13,'#ef5b6e');}
  else{arrow(g,0,0,fv(gv.v[0]),fv(gv.v[1]),'#ffb74d',4);
   ctx.fillStyle='rgba(126,226,168,'+(0.15*tt)+')';
   ctx.beginPath();ctx.moveTo(g.X(0),g.Y(0));
   ctx.lineTo(g.X(fv(gv.u[0])),g.Y(fv(gv.u[1])));
   ctx.lineTo(g.X(fv(gv.u[0])+fv(gv.v[0])),g.Y(fv(gv.u[1])+fv(gv.v[1])));
   ctx.lineTo(g.X(fv(gv.v[0])),g.Y(fv(gv.v[1])));ctx.closePath();ctx.fill();
   if(tt>.6)txt('independent — they span R²',sr.x+sr.w/2,sr.y+sr.h-22,13,'#7ee2a8');}
  break;}
 case 'null':{const panel=matPanel(sr.x+14,sr.y+16,gv.A,{cs:Math.min(28,sr.h*.08)});
  txt('A',sr.x+14+panel.w/2,sr.y+sr.h-10,12,'#8fa3c8');
  const g=new Grid({x:sr.x+panel.w+34,y:sr.y+10,w:sr.w-panel.w-56,h:sr.h-20},6);g.draw();
  const v=rt.playerAns&&rt.phase!=='input'?rt.playerAns:[F(2),F(1)];
  const Av=mMulV(gv.A,v).map(fv);
  const cx=lerp(fv(v[0]),Av[0],tt),cy=lerp(fv(v[1]),Av[1],tt);
  arrow(g,0,0,fv(v[0]),fv(v[1]),'rgba(255,255,255,.3)',2);
  arrow(g,0,0,cx,cy,rt.ok&&tt>=1?'#7ee2a8':'#4dd0e1',4);
  if(Math.abs(Av[0])<1e-9&&Math.abs(Av[1])<1e-9&&tt>=1){
   dot(g,0,0,'#7ee2a8',10);txt('Av = 0 — blind spot!',g.X(0),g.Y(0)-20,12,'#7ee2a8');}
  break;}
 case 'rank':{const panel=matPanel(sr.x+14,sr.y+16,gv.mat,{cs:Math.min(30,sr.h*.09)});
  const piv=gv.rank===1?['0,0']:['0,0','1,1'];
  ctx.globalAlpha=tt;ctx.fillStyle='rgba(255,213,79,.25)';
  piv.forEach(p=>{const[i,j]=p.split(',').map(Number);
   const cx=panel.x+8+j*panel.cs+panel.cs/2,cy=panel.y+4+i*panel.cs+panel.cs/2;
   rr(cx-panel.cs/2+1,cy-panel.cs/2+1,panel.cs-2,panel.cs-2,5);ctx.fill();});
  ctx.globalAlpha=1;
  txt('rank = '+Math.round(tt*gv.rank)||'',sr.x+sr.w/2,sr.y+sr.h-24,15,'#ffd54f');
  break;}
 case 'bars':{const labels=[['n = '+gv.n,gv.r,gv.n-gv.r,'rank','nullity'],
   ['m = '+gv.m,gv.r,gv.m-gv.r,'rank','nullity(Aᵀ)']];
  labels.forEach((L,i)=>{const y=sr.y+30+i*80,w2=sr.w*.7,x0=sr.x+(sr.w-w2)/2;
   txt(L[0],sr.x+sr.w/2,y-16,12,'#8fa3c8');
   ctx.fillStyle='rgba(255,255,255,.08)';rr(x0,y,w2,26,8);ctx.fill();
   ctx.fillStyle='#4fc3f7';rr(x0,y,w2*L[1]/L[0]*tt,26,8);ctx.fill();
   ctx.fillStyle='#ef5b6e';rr(x0+w2*L[1]/L[0],y,w2*L[2]/L[0]*tt,26,8);ctx.fill();
   txt(L[3]+' '+L[1],x0+w2*L[1]/2,y+13,11,'#06121f','center','700');
   txt(L[4]+' '+L[2],x0+w2*L[1]/L[0]+w2*L[2]/2,y+13,11,'#fff','center','700');});
  break;}
 case 'plane':{const iso=new Iso(sr);iso.axes();
  const a=gv.a,b=gv.b;
  const d1=[-a,1,0],d2=[-b,0,1];
  const q=[iso.P(-2*d1[0]-2*d2[0],-2*d1[1]-2*d2[1],-2*d1[2]-2*d2[2]),
   iso.P(2*d1[0]-2*d2[0],2*d1[1]-2*d2[1],2*d1[2]-2*d2[2]),
   iso.P(2*d1[0]+2*d2[0],2*d1[1]+2*d2[1],2*d1[2]+2*d2[2]),
   iso.P(-2*d1[0]+2*d2[0],-2*d1[1]+2*d2[1],-2*d1[2]+2*d2[2])];
  ctx.fillStyle='rgba(206,147,216,'+(0.1+0.15*tt)+')';ctx.beginPath();
  q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(206,147,216,.6)';ctx.lineWidth=1.5;ctx.stroke();
  if(rt.playerAns&&rt.phase!=='input'){
   const v1=[fv(rt.playerAns[0]),fv(rt.playerAns[1]),fv(rt.playerAns[2])],
    v2=[fv(rt.playerAns[3]),fv(rt.playerAns[4]),fv(rt.playerAns[5])];
   [v1,v2].forEach(v=>{const p=iso.P(v[0],v[1],v[2]);
    ctx.strokeStyle=rt.ok?'#7ee2a8':'#ef5b6e';ctx.lineWidth=3.5;
    ctx.beginPath();ctx.moveTo(iso.cx,iso.cy);ctx.lineTo(p[0],p[1]);ctx.stroke();
    ctx.fillStyle=rt.ok?'#7ee2a8':'#ef5b6e';
    ctx.beginPath();ctx.arc(p[0],p[1],5,0,7);ctx.fill();});
   txt(rt.ok?'guards lie in the plane ✓':'vectors must satisfy the plane equation',
    sr.x+sr.w/2,sr.y+sr.h-18,12,rt.ok?'#7ee2a8':'#ef5b6e');}
  break;}}}

/* --- world 5: hologram lab --- */
function sceneHolo(sr,ex,rt){const gv=ex.given,t=sceneT(sr,ex,rt),tt=easeIO(t);
 const g=new Grid(sr,6);g.draw();
 const applyM=(p,M)=>[M[0][0]*p[0]+M[0][1]*p[1],M[1][0]*p[0]+M[1][1]*p[1]];
 const morphGrid=(M,color,glitch)=>{ctx.strokeStyle=color;ctx.lineWidth=1.5;
  for(let i=-6;i<=6;i++){
   [[i,-6,i,6],[-6,i,6,i]].forEach(seg=>{ctx.beginPath();
    for(let s=0;s<=12;s++){const u=s/12;
     let p=[lerp(seg[0],seg[2],u),lerp(seg[1],seg[3],u)];
     if(glitch){p[0]+=Math.sin(p[1]*3+tt*20)*.3*tt;p[1]+=Math.cos(p[0]*3+tt*20)*.3*tt;}
     else p=applyM(p,M);
     const X=g.X(p[0]),Y=g.Y(p[1]);s?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}
    ctx.stroke();});}};
 switch(ex.anim.kind){
 case 'morph':{
  if(gv.linear!==undefined&&!gv.linear){morphGrid([[1,0],[0,1]],'rgba(244,143,177,.7)',true);
   if(tt>.5)txt('non-linear — the grid breaks',sr.x+sr.w/2,sr.y+sr.h-22,13,'#f48fb1');}
  else{let M=[[1,0],[0,1]];
   if(gv.M)M=gv.M.map(r=>r.map(fv));
   else if(gv.M1&&gv.M2){const M1=gv.M1.map(r=>r.map(fv)),M2=gv.M2.map(r=>r.map(fv));
    M=tt<.5?lerpM(I2f(),M1,tt*2):lerpM(M1,mMulF(M2,M1),(tt-.5)*2);}
   else M=lerpM(I2f(),M.map(r=>r.map(fv)),tt);
   morphGrid(M,'rgba(77,208,225,.75)');
   if(gv.M1&&gv.M2&&tt>.5)morphGrid(mMulF(gv.M2.map(r=>r.map(fv)),gv.M1.map(r=>r.map(fv))),'rgba(126,226,168,.9)');
   if(gv.M&&rt.phase!=='input'&&!rt.ok&&rt.playerAns)
    morphGrid(chunk(rt.playerAns,2).map(r=>r.map(fv)),'rgba(239,91,110,.8)');}
  break;}
 case 'point':{const M=lerpM(I2f(),gv.M.map(r=>r.map(fv)),tt);
  morphGrid(M,'rgba(77,208,225,.35)');
  const poly=[[1,1],[-2,1],[-1,3]];
  ctx.beginPath();poly.forEach((p,i)=>{const q=applyM(p,M);
   const X=g.X(q[0]),Y=g.Y(q[1]);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});
  ctx.closePath();ctx.fillStyle='rgba(77,208,225,.15)';ctx.fill();
  ctx.strokeStyle='#4dd0e1';ctx.lineWidth=2.5;ctx.stroke();
  const p=applyM([fv(gv.p[0]),fv(gv.p[1])],M);
  dot(g,p[0],p[1],'#ffd54f',8);
  txt('('+Math.round(p[0]*100)/100+', '+Math.round(p[1]*100)/100+')',g.X(p[0]),g.Y(p[1])-18,12,'#ffd54f');
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns)drawX(g,fv(rt.playerAns[0]),fv(rt.playerAns[1]));
  break;}
 case 'coords':{morphGrid(I2f(),'rgba(255,255,255,.12)');
  const b=gv.B;
  // B-grid
  ctx.strokeStyle='rgba(77,208,225,.55)';ctx.lineWidth=1.5;
  for(let k=-4;k<=4;k++){
   [[k,0,0,1],[0,k,1,0]].forEach(()=>{});
   const d1=[fv(b[0][0]),fv(b[0][1])],d2=[fv(b[1][0]),fv(b[1][1])];
   [[d1,d2,k],[d2,d1,k]].forEach(([da,db])=>{
    ctx.beginPath();
    for(let s=0;s<=10;s++){const u=s/10;
     const p=[(u-0.5)*4*da[0]+k*db[0],(u-0.5)*4*da[1]+k*db[1]];
     const X=g.X(p[0]),Y=g.Y(p[1]);s?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}
    ctx.stroke();});}
  arrow(g,0,0,fv(b[0][0]),fv(b[0][1]),'#4dd0e1',3.5);
  arrow(g,0,0,fv(b[1][0]),fv(b[1][1]),'#7ee2a8',3.5);
  star(g,fv(gv.P[0]),fv(gv.P[1]),'#ffd54f',t);
  const segs=(rt.segs||[]).map(s=>[fv(s[0]),fv(s[1])]);
  if(segs.length){const wp=walkPos(segs,t);
   ctx.strokeStyle=rt.ok?'#7ee2a8':'#ef5b6e';ctx.lineWidth=3;
   ctx.beginPath();wp.trail.forEach((p,i)=>{const X=g.X(p[0]),Y=g.Y(p[1]);
    i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.stroke();drone(g,wp.x,wp.y);}
  break;}
 case 'collapse':{const panel=matPanel(sr.x+14,sr.y+16,gv.A,{cs:Math.min(28,sr.h*.08)});
  const g2=new Grid({x:sr.x+panel.w+34,y:sr.y+10,w:sr.w-panel.w-56,h:sr.h-20},6);g2.draw();
  const v=rt.playerAns&&rt.phase!=='input'?rt.playerAns:[F(2),F(1)];
  const Av=mMulV(gv.A,v).map(fv);
  const cx=lerp(fv(v[0]),Av[0],tt),cy=lerp(fv(v[1]),Av[1],tt);
  arrow(g2,0,0,fv(v[0]),fv(v[1]),'rgba(255,255,255,.3)',2);
  arrow(g2,0,0,cx,cy,rt.ok&&tt>=1?'#7ee2a8':'#4dd0e1',4);
  if(Math.abs(Av[0])<1e-9&&Math.abs(Av[1])<1e-9&&tt>=1){
   dot(g2,0,0,'#7ee2a8',10);txt('dead pixel: Av = 0',g2.X(0),g2.Y(0)-20,12,'#7ee2a8');}
  break;}}}
function lerpM(A,B,t){return A.map((r,i)=>r.map((v,j)=>lerp(v,B[i][j],t)));}
function I2f(){return[[1,0],[0,1]];}

/* --- world 6: shadow cast --- */
function sceneOrth(sr,ex,rt){const gv=ex.given,t=sceneT(sr,ex,rt),tt=easeIO(t);
 const g=new Grid(sr,8);g.draw();
 switch(ex.anim.kind){
 case 'arc':{const u=gv.u,v=gv.v;
  arrow(g,0,0,fv(u[0]),fv(u[1]),'#4fc3f7',4);
  arrow(g,0,0,fv(v[0]),fv(v[1]),'#ffe082',4);
  const a1=Math.atan2(-fv(u[1]),fv(u[0])),a2=Math.atan2(-fv(v[1]),fv(v[0]));
  ctx.strokeStyle='#ffd54f';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.arc(g.X(0),g.Y(0),34,Math.min(a1,a2),Math.min(a1,a2)+Math.abs(a2-a1)*tt);ctx.stroke();
  if(ex.concept==='dot-product'||ex.concept==='norm-2'){
   ctx.globalAlpha=tt;txt('u·v = '+fs(vDot(u,v)),sr.x+sr.w/2,sr.y+sr.h-24,15,'#ffd54f');ctx.globalAlpha=1;}
  else if(gv.orth!==undefined){
   if(gv.orth&&tt>=1){ctx.strokeStyle='#7ee2a8';ctx.lineWidth=3;
    const mx=g.X(fv(u[0])*.5),my=g.Y(fv(u[1])*.5);
    ctx.strokeRect(mx-7,my-7,14,14);
    txt('u·v = 0 ✓',sr.x+sr.w/2,sr.y+sr.h-24,14,'#7ee2a8');}
   else txt('u·v = '+fs(vDot(u,v))+(gv.orth?'':' ≠ 0'),sr.x+sr.w/2,sr.y+sr.h-24,14,gv.orth?'#7ee2a8':'#ef5b6e');}
  else if(gv.ang!==undefined){
   ctx.globalAlpha=tt;txt('θ = '+gv.ang+'°',sr.x+sr.w/2,sr.y+sr.h-24,15,'#ffd54f');ctx.globalAlpha=1;}
  break;}
 case 'shadow':{const u=gv.u,v=gv.v;
  const L=10/Math.max(Math.hypot(fv(u[0]),fv(u[1])),.01);
  ctx.strokeStyle='rgba(255,224,130,.5)';ctx.lineWidth=5;
  ctx.beginPath();ctx.moveTo(g.X(-fv(u[0])*L),g.Y(-fv(u[1])*L));
  ctx.lineTo(g.X(fv(u[0])*L),g.Y(fv(u[1])*L));ctx.stroke();
  arrow(g,0,0,fv(u[0]),fv(u[1]),'#ffe082',2.5);
  arrow(g,0,0,fv(v[0]),fv(v[1]),'#4fc3f7',4);
  const un=fv(u[0])**2+fv(u[1])**2;
  const k=(fv(v[0])*fv(u[0])+fv(v[1])*fv(u[1]))/un;
  const px=fv(u[0])*k,py=fv(u[1])*k;
  if(tt>0){ctx.setLineDash([5,5]);ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(g.X(fv(v[0])),g.Y(fv(v[1])));
   ctx.lineTo(g.X(lerp(fv(v[0]),px,tt)),g.Y(lerp(fv(v[1]),py,tt)));ctx.stroke();ctx.setLineDash([]);}
  dot(g,px*tt,py*tt,'#ffd54f',9);
  if(tt>=1){ctx.strokeStyle='#7ee2a8';ctx.lineWidth=3;
   const mx=g.X(px*.55),my=g.Y(py*.55);ctx.strokeRect(mx-6,my-6,12,12);
   txt('proj = ('+Math.round(px*100)/100+', '+Math.round(py*100)/100+')',sr.x+sr.w/2,sr.y+sr.h-24,14,'#7ee2a8');}
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns)drawX(g,fv(rt.playerAns[0]),fv(rt.playerAns[1]));
  break;}
 case 'gs2':{const v1=gv.v1,v2=gv.v2;
  arrow(g,0,0,fv(v1[0]),fv(v1[1]),'#4fc3f7',4);
  arrow(g,0,0,fv(v2[0]),fv(v2[1]),'#ffe082',4);
  const d1=[fv(v1[0]),fv(v1[1])],n1=Math.hypot(...d1);
  const k=(fv(v2[0])*d1[0]+fv(v2[1])*d1[1])/(n1**2);
  const proj=[d1[0]*k,d1[1]*k];
  const rem=[fv(v2[0])-proj[0],fv(v2[1])-proj[1]];
  ctx.setLineDash([6,5]);ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(g.X(fv(v2[0])),g.Y(fv(v2[1])));
  ctx.lineTo(g.X(proj[0]),g.Y(proj[1]));ctx.stroke();ctx.setLineDash([]);
  const off=tt*1.2;
  arrow(g,proj[0]+proj[0]*off*.3,proj[1]+proj[1]*off*.3,rem[0]+proj[0]*off*.3,rem[1]+proj[1]*off*.3,'#7ee2a8',4);
  if(tt>=1){ctx.strokeStyle='#7ee2a8';ctx.lineWidth=3;
   const mx=g.X(rem[0]*.5),my=g.Y(rem[1]*.5);ctx.strokeRect(mx-6,my-6,12,12);
   txt('w ⊥ v₁ ✓',sr.x+sr.w/2,sr.y+sr.h-24,14,'#7ee2a8');}
  break;}
 case 'dist':{const p=gv.p;
  if(gv.line)drawSysLine(g,gv.line[0],gv.line[1],gv.line[2],'#ffe082',4);
  else{ctx.strokeStyle='#ffe082';ctx.lineWidth=4;ctx.beginPath();
   ctx.moveTo(g.X(-8),g.Y(-8));ctx.lineTo(g.X(8),g.Y(8));ctx.stroke();}
  dot(g,fv(p[0]),fv(p[1]),'#4fc3f7',8);
  let tx=0,ty=0;
  if(gv.line&&gv.line[0]===1&&gv.line[1]===0){tx=fv(p[0]);ty=0;}
  else if(gv.line){tx=0;ty=fv(p[1]);}
  else{tx=0;ty=0;}
  ctx.setLineDash([5,5]);ctx.strokeStyle='#7ee2a8';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(g.X(fv(p[0])),g.Y(fv(p[1])));
  ctx.lineTo(g.X(lerp(fv(p[0]),tx,tt)),g.Y(lerp(fv(p[1]),ty,tt)));ctx.stroke();ctx.setLineDash([]);
  ctx.globalAlpha=tt;txt('d = '+fs(gv.d),sr.x+sr.w/2,sr.y+sr.h-24,15,'#7ee2a8');ctx.globalAlpha=1;
  break;}
 case 'ls':{const g2=new Grid(sr,8);g2.draw();
  gv.pts.forEach(p=>dot(g2,p[0],p[1],'#4fc3f7',7));
  const[c0,c1]=gv.xh;
  ctx.strokeStyle='#7ee2a8';ctx.lineWidth=3;ctx.beginPath();
  for(let s=0;s<=20;s++){const x=-1+3*s/20,y=c0+c1*x;
   const X=g2.X(x),Y=g2.Y(y);s?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}
  ctx.globalAlpha=tt;ctx.stroke();ctx.globalAlpha=1;
  if(tt>.5){gv.pts.forEach(p=>{const y=c0+c1*p[0];
   ctx.setLineDash([4,4]);ctx.strokeStyle='#ef5b6e';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(g2.X(p[0]),g2.Y(p[1]));
   ctx.lineTo(g2.X(p[0]),g2.Y(y));ctx.stroke();ctx.setLineDash([]);});}
  ctx.globalAlpha=tt;txt('residuals ⊥ fit ✓',sr.x+sr.w/2,sr.y+sr.h-22,13,'#7ee2a8');ctx.globalAlpha=1;
  break;}
 case 'perp3':{const iso=new Iso(sr);iso.axes();
  const u=gv.u.map(fv);
  let d1,d2;
  if(Math.abs(u[0])>1e-9){d1=[-u[1],u[0],0];}else{d1=[1,0,0];}
  d2=[u[1]*d1[2]-u[2]*d1[1],u[2]*d1[0]-u[0]*d1[2],u[0]*d1[1]-u[1]*d1[0]];
  const n2=Math.hypot(...d2)||1;d2=d2.map(x=>x/n2*2.5);
  const n1=Math.hypot(...d1)||1;d1=d1.map(x=>x/n1*2.5);
  const q=[iso.P(-d1[0]-d2[0],-d1[1]-d2[1],-d1[2]-d2[2]),
   iso.P(d1[0]-d2[0],d1[1]-d2[1],d1[2]-d2[2]),
   iso.P(d1[0]+d2[0],d1[1]+d2[1],d1[2]+d2[2]),
   iso.P(-d1[0]+d2[0],-d1[1]+d2[1],-d1[2]+d2[2])];
  ctx.fillStyle='rgba(255,224,130,'+(0.1+0.15*tt)+')';ctx.beginPath();
  q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill();
  const up=iso.P(u[0]*1.5,u[1]*1.5,u[2]*1.5);
  ctx.strokeStyle='#ffe082';ctx.lineWidth=3.5;
  ctx.beginPath();ctx.moveTo(iso.cx,iso.cy);ctx.lineTo(up[0],up[1]);ctx.stroke();
  if(rt.playerAns&&rt.phase!=='input'){
   const w=rt.playerAns.map(fv),wp=iso.P(w[0],w[1],w[2]);
   ctx.strokeStyle=rt.ok?'#7ee2a8':'#ef5b6e';ctx.lineWidth=3.5;
   ctx.beginPath();ctx.moveTo(iso.cx,iso.cy);ctx.lineTo(wp[0],wp[1]);ctx.stroke();
   txt(rt.ok?'w ⊥ u ✓':'u·w ≠ 0',sr.x+sr.w/2,sr.y+sr.h-20,13,rt.ok?'#7ee2a8':'#ef5b6e');}
  break;}}}

/* --- world 7: resonance core --- */
function sceneEigen(sr,ex,rt){const gv=ex.given,t=sceneT(sr,ex,rt),tt=easeIO(t);
 switch(ex.anim.kind){
 case 'warp':{const g=new Grid(sr,6);g.draw();
  const A=gv.A.map(r=>r.map(fv));
  const M=lerpM(I2f(),A,tt);
  ctx.strokeStyle='rgba(244,143,177,.65)';ctx.lineWidth=1.5;
  for(let i=-6;i<=6;i++)[[-6,i,6,i],[i,-6,i,6]].forEach(seg=>{ctx.beginPath();
   for(let s=0;s<=12;s++){const u=s/12;
    let p=[lerp(seg[0],seg[2],u),lerp(seg[1],seg[3],u)];
    p=[M[0][0]*p[0]+M[0][1]*p[1],M[1][0]*p[0]+M[1][1]*p[1]];
    const X=g.X(p[0]),Y=g.Y(p[1]);s?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}
   ctx.stroke();});
  let v=null;
  if(gv.mode==='verify')v=gv.v.map(fv);
  else if(gv.mode==='evec'&&rt.playerAns)v=rt.playerAns.map(fv);
  if(v){const L=Math.hypot(v[0],v[1])||1;v=v.map(x=>x/L*2.2);
   arrow(g,0,0,v[0],v[1],'#e8eefc',4);
   const Av=[A[0][0]*v[0]+A[0][1]*v[1],A[1][0]*v[0]+A[1][1]*v[1]];
   const cx=lerp(v[0],Av[0],tt),cy=lerp(v[1],Av[1],tt);
   arrow(g,0,0,cx,cy,'#f48fb1',4);
   const coll=Math.abs(Av[0]*v[1]-Av[1]*v[0])<1e-9;
   if(tt>=1){if(coll){txt('Av ∥ v — eigen! λ = '+fs(gv.lam||F(0)),sr.x+sr.w/2,sr.y+sr.h-22,13,'#7ee2a8');
     dot(g,v[0],v[1],'#7ee2a8',9);}
    else{txt('Av is NOT a multiple of v',sr.x+sr.w/2,sr.y+sr.h-22,13,'#ef5b6e');
     drawX(g,v[0],v[1]);}}}
  if(gv.mode==='diag'&&tt>.5){
   arrow(g,0,0,1.6,1.6,'#7ee2a8',3.5);arrow(g,0,0,1.6,-1.6,'#ffd54f',3.5);
   txt('eigen-directions stay fixed',sr.x+sr.w/2,sr.y+sr.h-22,12,'#7ee2a8');}
  if(gv.mode==='power')txt('A^'+gv.k,sr.x+sr.w/2,sr.y+24,15,'#f48fb1','center','700');
  break;}
 case 'curve':{const m={x:sr.x+20,y:sr.y+16,w:sr.w-40,h:sr.h-56};
  const tr=gv.tr,det=gv.det;
  const lo=Math.min(gv.det>0?tr/2-Math.sqrt(tr*tr/4-det)-1:-6,-6),hi=Math.max(tr/2+Math.sqrt(Math.max(tr*tr/4-det,0))+1,6);
  const X=l=>m.x+(l-lo)/(hi-lo)*m.w;
  const Y=y=>m.y+m.h/2-y/m.h*22;
  ctx.strokeStyle='rgba(140,170,220,.4)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(m.x,Y(0));ctx.lineTo(m.x+m.w,Y(0));ctx.stroke();
  ctx.beginPath();ctx.moveTo(X(0),m.y);ctx.lineTo(X(0),m.y+m.h);ctx.stroke();
  ctx.strokeStyle='#f48fb1';ctx.lineWidth=3;ctx.beginPath();
  const N=40;for(let i=0;i<=N*tt;i++){const l=lo+(hi-lo)*i/N;
   const y=l*l-tr*l+det;const px=X(l),py=Y(y);
   i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.stroke();
  txt('det(A−λI)',m.x+m.w/2,m.y-6,11,'#8fa3c8');
  const disc=tr*tr/4-det;
  if(disc>=0){const r1=tr/2-Math.sqrt(disc),r2=tr/2+Math.sqrt(disc);
   [[r1],[r2]].forEach(([rr2])=>{if(tt>=1){
    ctx.fillStyle='#ffd54f';ctx.beginPath();ctx.arc(X(rr2),Y(0),7,0,7);ctx.fill();
    txt('λ='+Math.round(rr2*10)/10,X(rr2),Y(0)-18,11,'#ffd54f');}});}
  if(rt.phase!=='input'&&!rt.ok&&rt.playerAns){
   rt.playerAns.forEach(a=>{ctx.strokeStyle='#ef5b6e';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.arc(X(fv(a)),Y(0),9,0,7);ctx.stroke();});}
  break;}
 case 'cells':{const cs=Math.min(28,sr.h*.08);
  const pL=matPanel(sr.x+14,sr.y+16,gv.L,{cs});txt('L',sr.x+14+pL.w/2,sr.y+sr.h-8,12,'#8fa3c8');
  const pU=matPanel(sr.x+14,sr.y+16+pL.h+26,gv.U,{cs});txt('U',sr.x+14+pU.w/2,sr.y+sr.h-8,12,'#8fa3c8');
  const pA=matPanel(sr.x+14+pL.w+40,sr.y+16,gv.A,{cs,color:'#7ee2a8'});
  txt('L·U = A ✓',pA.x+pA.w/2,sr.y+sr.h-8,12,'#7ee2a8');
  ctx.globalAlpha=tt;txt('=',sr.x+14+pL.w+18,sr.y+16+pL.h/2,20,'#8fa3c8');ctx.globalAlpha=1;
  break;}
 case 'ellipse':{const g=new Grid(sr,6);g.draw();
  const A=gv.A.map(r=>r.map(fv));
  ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(g.X(0),g.Y(0),g.scale*2,0,7);ctx.stroke();
  ctx.strokeStyle='#f48fb1';ctx.lineWidth=3;ctx.beginPath();
  for(let i=0;i<=48;i++){const th=i/48*7;
   const p=[Math.cos(th),Math.sin(th)];
   const q=[lerp(p[0],A[0][0]*p[0]+A[0][1]*p[1],tt),lerp(p[1],A[1][0]*p[0]+A[1][1]*p[1],tt)];
   const X=g.X(q[0]),Y=g.Y(q[1]);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}
  ctx.closePath();ctx.stroke();
  ctx.globalAlpha=tt;txt('σ₁ = '+gv.sig,sr.x+sr.w/2,sr.y+sr.h-24,15,'#ffd54f');ctx.globalAlpha=1;
  break;}}}

/* ---------- 9. game flow ---------- */
function startRun(w,l,maint){
 const pool=FAMS.filter(f=>maint?f.world===w:(f.world===w&&f.level===l));
 const exs=[],used={};
 for(let i=0;i<8;i++){let ex=null;
  for(let tr=0;tr<50&&!ex;tr++){
   const f=pool[Math.floor(Math.random()*pool.length)];
   if((used[f.id]||0)>=(pool.length<=4?3:2))continue;
   const seed=Math.floor(Math.random()*1e9),key=f.id+':'+seed;
   if(seenSet.has(key))continue;
   ex=f.gen(rng(seed));ex.fam=f.id;ex.key=key;ex.world=f.world;ex.level=f.level;}
  if(!ex){const f=pool[Math.floor(Math.random()*pool.length)];
   const seed=Math.floor(Math.random()*1e9);
   ex=f.gen(rng(seed));ex.fam=f.id;ex.key=f.id+':'+seed;ex.world=f.world;ex.level=f.level;}
  used[ex.fam]=(used[ex.fam]||0)+1;markSeen(ex.key);exs.push(ex);}
 G.run={world:w,level:l,maint:!!maint,exs,idx:0,correct:0,firstTry:0,hints:0,
  integrity:100,streak:0,best:0};
 hideMeta();nextEx();}
function nextEx(){const r=G.run,ex=r.exs[r.idx];
 G.rt={ex,phase:'input',attempts:0,wrongSteps:0,hintsUsed:0,animT:0,animDur:1600,
  playerAns:null,ok:false,verdictT:0,segs:null,
  mat:ex.given&&ex.given.mat?ex.given.mat.map(row=>row.slice()):null};
 Deck.set(ex.input);
 if(ex.input.type==='rowop')Deck.w.mat=G.rt.mat;
 G.dirty=true;}
function commitValues(){const w=Deck.w;
 const vals=w.values.map(s=>fParse(s));
 if(vals.some(v=>v===null)){toast('Fill every cell — fractions as 3/4');return;}
 doCommit(vals);}
function doCommit(ans){const rt=G.rt,ex=rt.ex,r=G.run;
 rt.playerAns=ans;
 if(ex.segsFrom&&ans.every(a=>a!==null))rt.segs=ex.segsFrom(ans);
 rt.ok=!!ex.validate(ans);
 rt.phase='anim';rt.animT=0;rt.animDur=rt.ok?1600:2400;
 if(rt.ok)sGood();
 else{sBad();rt.attempts++;
  r.integrity=Math.max(0,r.integrity-15);r.streak=0;
  if(r.integrity<=0){toast('⚠ SYSTEM REBOOT — integrity restored');r.integrity=60;
   burst(zones.scene.x+zones.scene.w/2,zones.scene.y+zones.scene.h/2,'#ef5b6e',40);}}
 G.dirty=true;}
function settleVerdict(){const rt=G.rt,r=G.run;
 if(rt.ok){r.correct++;
  if(rt.attempts===0&&!rt.wrongSteps)r.firstTry++;
  r.streak++;r.best=Math.max(r.best,r.streak);
  if(r.streak%3===0)r.integrity=Math.min(100,r.integrity+10);
  burst(zones.scene.x+zones.scene.w/2,zones.scene.y+zones.scene.h/2,WCOL[r.world],30);}
 else r.streak=0;}
function advance(){const r=G.run;r.idx++;
 if(r.idx>=r.exs.length)endRun();else nextEx();}
function endRun(){const r=G.run;sWin();
 let stars=1;if(r.firstTry>=7)stars=2;if(r.firstTry===8&&r.hints===0)stars=3;
 if(!r.maint){const k='w'+r.world+'l'+r.level;
  P.stars[k]=Math.max(P.stars[k]||0,stars);}
 P.cells+=r.correct;P.plays++;store.set('span_p',P);
 $('r-title').textContent=r.maint?'SERVICE RUN COMPLETE':WORLDS[r.world].name+' — L'+(r.level+1)+' COMPLETE';
 $('r-stars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
 $('r-stats').innerHTML=
  '<div>Power cells<b>'+r.correct+' / 8</b></div>'+
  '<div>First-try<b>'+r.firstTry+' / 8</b></div>'+
  '<div>Best streak<b>🔥 '+r.best+'</b></div>'+
  '<div>Hints used<b>'+r.hints+'</b></div>'+
  (r.maint?'<div style="grid-column:1/3;font-size:11.5px;color:#8fa3c8">Service runs refresh skills — stars not awarded, cells earned.</div>':'');
 $('btn-replay').onclick=()=>{sClick();startRun(r.world,r.level,r.maint);};
 show('screen-results');}

/* ---------- 10. hud + main loop ---------- */
function exitRect(){return{x:zones.hud.x+10,y:zones.hud.y+8,w:34,h:zones.hud.h-16};}
function hintRect(){return{x:zones.hud.x+zones.hud.w-44,y:zones.hud.y+8,w:34,h:zones.hud.h-16};}
function drawHUD(){const z=zones.hud,r=G.run;
 ctx.fillStyle='#0a0f1e';ctx.fillRect(z.x,z.y,z.w,z.h);
 const e=exitRect(),h=hintRect();
 ctx.fillStyle='rgba(255,255,255,.08)';rr(e.x,e.y,e.w,e.h,8);ctx.fill();
 txt('✕',e.x+e.w/2,e.y+e.h/2,16,'#8fa3c8');
 ctx.fillStyle='rgba(255,255,255,.08)';rr(h.x,h.y,h.w,h.h,8);ctx.fill();
 txt('💡',h.x+h.w/2,h.y+h.h/2,15,'#ffd54f');
 txt(WORLDS[r.world].name+' · L'+(r.level+1)+' '+LVLN[r.level],
  z.x+z.w/2,z.y+z.h*0.36,BASE-2,'#e8eefc','center','600');
 const bw=z.w*0.3,bx=z.x+14,by=z.y+z.h-13;
 ctx.fillStyle='rgba(255,255,255,.1)';rr(bx,by-7,bw,9,4);ctx.fill();
 ctx.fillStyle=r.integrity>50?'#4caf7d':r.integrity>25?'#ffd54f':'#ef5b6e';
 if(r.integrity>0){rr(bx,by-7,Math.max(6,bw*r.integrity/100),9,4);ctx.fill();}
 txt('INTEGRITY',bx+bw+8,by-3,9.5,'#8fa3c8','left');
 if(r.streak>1)txt('🔥'+r.streak,z.x+z.w-56,by-3,12,'#ffd54f','left');
 const n=r.exs.length;
 for(let i=0;i<n;i++){const px=z.x+z.w/2-(n*14)/2+i*14;
  ctx.beginPath();ctx.arc(px,by-3,4,0,7);
  ctx.fillStyle=i<r.idx?'#4fc3f7':i===r.idx?'#ffffff':'rgba(255,255,255,.18)';ctx.fill();}}
function drawVerdict(){const rt=G.rt,z=zones.scene;
 const a=Math.min(1,rt.verdictT/250);
 ctx.globalAlpha=a;
 const cw=Math.min(z.w-40,430),ch=rt.ok?84:118;
 const cx=z.x+z.w/2,cy=z.y+z.h*0.4;
 ctx.fillStyle=rt.ok?'rgba(16,58,38,.95)':'rgba(66,18,28,.95)';
 rr(cx-cw/2,cy-ch/2,cw,ch,16);ctx.fill();
 ctx.strokeStyle=rt.ok?'#4caf7d':'#ef5b6e';ctx.lineWidth=2;rr(cx-cw/2,cy-ch/2,cw,ch,16);ctx.stroke();
 txt(rt.ok?'✔ POWER CELL +1':'✖ INTEGRITY −15',cx,cy-ch/2+26,17,rt.ok?'#7ee2a8':'#ff9aa6','center','700');
 if(!rt.ok)wrapLines('Answer: '+rt.ex.answer,cw-30,12.5)
  .forEach((L,i)=>txt(L,cx,cy-8+i*17,12.5,'#e8eefc'));
 txt('tap to continue',cx,cy+ch/2-14,10.5,'#8fa3c8');
 ctx.globalAlpha=1;}
function draw(){ctx.setTransform(DPR,0,0,DPR,0,0);
 ctx.clearRect(0,0,W,H);
 if(G.screen!=='run'||!G.rt)return;
 drawHUD();drawPromptAndScene();Deck.draw();drawParts();
 if(G.toast){const z=zones.scene,a=Math.min(1,G.toast.t/300);
  ctx.globalAlpha=a;const lines=wrapLines(G.toast.text,z.w-60,12.5);
  const th=lines.length*18+20,tw=Math.min(z.w-40,440);
  ctx.fillStyle='rgba(13,20,36,.96)';rr(z.x+z.w/2-tw/2,z.y+z.h-th-14,tw,th,12);ctx.fill();
  ctx.strokeStyle='rgba(79,195,247,.4)';ctx.lineWidth=1.5;rr(z.x+z.w/2-tw/2,z.y+z.h-th-14,tw,th,12);ctx.stroke();
  lines.forEach((L,i)=>txt(L,z.x+z.w/2,z.y+z.h-th-14+14+i*18,12.5,'#cdd9f2'));
  ctx.globalAlpha=1;}
 if(G.rt.phase==='verdict')drawVerdict();}
let last=0;
function loop(ts){const dt=Math.min(50,ts-last||16);last=ts;
 if(G.screen==='run'&&G.rt){const rt=G.rt;
  if(rt.phase==='anim'){rt.animT=Math.min(1,rt.animT+dt/rt.animDur);
   if(rt.animT>=1){rt.phase='verdict';rt.verdictT=0;settleVerdict();}}
  else if(rt.phase==='verdict'){rt.verdictT+=dt;if(rt.verdictT>3200)advance();}
  updParts(dt);
  if(G.toast){G.toast.t-=dt;if(G.toast.t<=0)G.toast=null;}
  draw();G.dirty=false;}
 requestAnimationFrame(loop);}
cv.addEventListener('pointerdown',e=>{const x=e.clientX,y=e.clientY;
 if(G.screen!=='run'||!G.rt)return;
 if(G.rt.phase==='verdict'){sClick();advance();return;}
 const h=zones.hud;
 if(y<=h.y+h.h){const er=exitRect(),hr=hintRect();
  if(x>=er.x&&x<=er.x+er.w&&y>=er.y&&y<=er.y+er.h){sClick();show('screen-map');return;}
  if(x>=hr.x&&x<=hr.x+hr.w&&y>=hr.y&&y<=hr.y+hr.h){doHint();return;}
  return;}
 if(y>=zones.deck.y){Deck.tap(x,y);return;}
 if(G.rt.phase==='anim')G.rt.animT=1;});
function doHint(){const rt=G.rt;if(!rt)return;
 if(rt.hintsUsed>=rt.ex.hints.length){toast('No more hints for this one');return;}
 G.run.hints++;rt.hintsUsed++;sClick();
 toast('💡 '+rt.ex.hints[rt.hintsUsed-1],5200);}

/* ---------- 11. dom meta ---------- */
function show(id){['screen-title','screen-map','screen-results'].forEach(s=>
  $(s).classList.toggle('hidden',s!==id));
 G.screen=id.replace('screen-','');
 if(G.screen==='map')buildMap();
 G.run=null;G.rt=null;Deck.w=null;}
function hideMeta(){['screen-title','screen-map','screen-results'].forEach(s=>
  $(s).classList.add('hidden'));G.screen='run';}
function buildMap(){const el=$('worlds');el.innerHTML='';
 WORLDS.forEach((w,i)=>{const card=document.createElement('div');
  card.className='wcard';card.style.setProperty('--wc',WCOL[i]);
  card.innerHTML='<div class="wname"></div><div class="wtag"></div><div class="lvls"></div>';
  card.querySelector('.wname').textContent=w.name;
  card.querySelector('.wtag').textContent=w.tag;
  const lv=card.querySelector('.lvls');
  LVLN.forEach((ln,li)=>{const b=document.createElement('button');b.className='lvl';
   const st=P.stars['w'+i+'l'+li]||0;
   b.innerHTML='<span class="ln">L'+(li+1)+'</span><span class="lnm">'+ln+
    '</span><span class="stars">'+'★'.repeat(st)+'☆'.repeat(3-st)+'</span>';
   b.onclick=()=>{sClick();startRun(i,li);};lv.appendChild(b);});
  const sv=document.createElement('button');sv.className='svc';
  sv.textContent='⚙ Service run — mixed levels, all depths open';
  sv.onclick=()=>{sClick();startRun(i,0,true);};
  card.appendChild(sv);el.appendChild(card);});
 $('cellcount').textContent=P.cells;}
$('btn-enter').onclick=()=>{sClick();show('screen-map');};
$('btn-title').onclick=()=>{sClick();show('screen-title');};
$('btn-map').onclick=()=>{sClick();show('screen-map');};
$('btn-reset').onclick=()=>{if(confirm('Erase all progress?')){
 localStorage.removeItem('span_p');location.reload();}};
resize();requestAnimationFrame(loop);
