// 달 착륙 물리. 단위: 화면 점, 초. 화면과 상관없이 같은 입력이면 늘 같은 결과가 나온다
export const R=46,T=260,DT=1/60,ROT=2.6,ROPE=135;
const inPoly=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[e,f]=p[j];if((b>y)!==(f>y)&&x<(e-a)*(y-b)/(f-b)+a)c=!c}return c};
const segD=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1];let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1);t=Math.max(0,Math.min(1,t));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)};
const polyD=(p,x,y)=>{let m=1e9;for(let i=0;i<p.length;i++)m=Math.min(m,segD(x,y,p[i],p[(i+1)%p.length]));return m};
const rectP=r=>[[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]];
export class Sim{
 constructor(L,fuel){this.L=L;this.t=0;this.x=L.start[0];this.y=L.start[1];[this.vx,this.vy]=L.v||[0,0];this.a=L.a0||0;
  this.fuel=fuel??L.fuel??99;this.used=0;this.stars=(L.stars||[]).map(()=>false);this.cans=(L.cans||[]).map(()=>false);
  this.ice=(L.ice||[]).map(()=>1.2);this.latch=(L.btn||[]).map(()=>false);this.icic=(L.icicles||[]).map(i=>({x:i[0],y:i[1],s:0,t:0,vy:0}));
  this.cr=L.crate?{x:L.crate[0],y:L.crate[1],vx:0,vy:0,s:'idle'}:null;this.pax=(L.pax||[]).map(()=>0);this.on=L.on??-1;this.offs=0;this.rest=0;this.dead='';this.win=false;this.ev=[]}
 // 먹은 별 + 별 표시가 있는 착륙장에 내리면 하나 더
 got(){return this.stars.filter(Boolean).length+(this.win&&this.L.pads[this.on]?.star?1:0)}
 // 아직 남은 일: 짐이나 손님
 todo(){return this.cr&&this.cr.s!=='done'?'crate':this.pax.some(v=>v<2)?'pax':''}
 pad(i){const p=this.L.pads[i];let x=p.x,y=p.y,n=p.n||0,vx=0,vy=0;
  if(p.mv){const w=2*Math.PI/p.mv[2],s=Math.sin(w*this.t),c=Math.cos(w*this.t)*w;x+=p.mv[0]*s;y+=p.mv[1]*s;vx=p.mv[0]*c;vy=p.mv[1]*c}
  if(p.pl!=null){const q=this.L.planets[p.pl];n=(p.n||0)+(q.w||0)*this.t;x=q.x+Math.sin(n)*(q.r+4);y=q.y-Math.cos(n)*(q.r+4);const w=q.w||0;vx=-w*(y-q.y);vy=w*(x-q.x)}
  return{x,y,n,vx,vy,w:p.w}}
 star(i){const s=this.L.stars[i];return s}
 meteor(i){const m=this.L.meteors[i],a=2*Math.PI*this.t/m.T+(m.ph||0);return m.orb?[m.x+Math.cos(a)*m.orb,m.y+Math.sin(a)*m.orb]:[m.x+(m.dx||0)*Math.sin(a),m.y+(m.dy||0)*Math.sin(a)]}
 grav(x,y){const L=this.L;let gx=0,gy=L.g||0;for(const q of L.planets||[]){const dx=q.x-x,dy=q.y-y,d=Math.hypot(dx,dy),k=q.g*(q.r/d)**2;gx+=k*dx/d;gy+=k*dy/d}
  for(const z of L.flip||[])if(x>z.x&&x<z.x+z.w&&y>z.y&&y<z.y+z.h)gy=-gy;return[gx,gy]}
 wind(x,y){let a=0,b=0;for(const z of this.L.wind||[])if(x>z.x&&x<z.x+z.w&&y>z.y&&y<z.y+z.h){a+=z.ax||0;b+=z.ay||0}return[a,b]}
 btnOn(i){const b=this.L.btn[i];const c=this.cr;const onC=c&&c.s==='done'&&this.L.drop&&Math.abs(c.x-b.x)<70;if(b.hold)return onC||(this.on<0?false:this.L.pads[this.on].btn===i);return this.latch[i]}
 solids(){const L=this.L,o=[...(L.rocks||[])];(L.doors||[]).forEach(d=>{if(!this.btnOn(d.b))o.push(rectP(d))});(L.ice||[]).forEach((d,i)=>{if(this.ice[i]>0)o.push(rectP(d))});return o}
 hit(x,y,r,S){const L=this.L;if(L.open&&(!inPoly(L.open,x,y)||polyD(L.open,x,y)<r))return true;for(const p of S||this.solids())if(inPoly(p,x,y)||polyD(p,x,y)<r)return true;
  for(const q of L.planets||[])if(Math.hypot(x-q.x,y-q.y)<q.r+r)return true;return false}
 step(rot,th){if(this.dead||this.win)return;const L=this.L;this.t+=DT;th=th&&this.fuel>0;
  if(this.on>=0){const p=this.pad(this.on),P=L.pads[this.on];this.a=p.n;
   if(P.ice){this.offs+=this.slide*DT;if(Math.abs(this.offs)>p.w/2+10){this.vx=this.slide;this.vy=0;this.on=-1;this.x+=Math.sign(this.slide)*4;this.slide=0;return}}
   this.x=p.x+Math.sin(p.n)*R+Math.cos(p.n)*this.offs;this.y=p.y-Math.cos(p.n)*R+Math.sin(p.n)*this.offs;this.vx=p.vx;this.vy=p.vy;this.rest+=DT;
   if(P.btn!=null&&!this.latch[P.btn]){this.latch[P.btn]=true;this.ev.push(['btn',p.x,p.y])}
   (L.pax||[]).forEach((q,i)=>{if(this.rest>.5){if(this.pax[i]===0&&q[0]===this.on&&!this.pax.includes(1)){this.pax[i]=1;this.ev.push(['board'])}else if(this.pax[i]===1&&(q[1]===this.on||q[1]==='goal'&&P.goal)){this.pax[i]=2;this.ev.push(['leave'])}}});
   if(P.goal&&this.rest>(P.ice?2:.7)&&this.pax.every(v=>v===2)&&(!this.cr||this.cr.s==='done')){this.win=true;this.ev.push(['win']);return}
   if(th&&this.rest>.3){this.on=-1;this.rest=0;this.ev.push(['off']);const s=Math.sin(p.n),c=Math.cos(p.n);this.x+=s*3;this.y-=c*3;this.vx+=s*25;this.vy-=c*25}else{this.crateStep();return}}
  this.a+=rot*ROT*DT;let[gx,gy]=this.grav(this.x,this.y);const[wx,wy]=this.wind(this.x,this.y);let ax=gx+wx,ay=gy+wy;
  if(th){ax+=Math.sin(this.a)*T;ay-=Math.cos(this.a)*T;this.fuel-=DT;this.used+=DT;
   (L.ice||[]).forEach((d,i)=>{if(this.ice[i]>0)for(let k=50;k<230;k+=20){const fx=this.x-Math.sin(this.a)*k,fy=this.y+Math.cos(this.a)*k;if(fx>d.x&&fx<d.x+d.w&&fy>d.y&&fy<d.y+d.h){this.ice[i]-=DT;this.ev.push(this.ice[i]>0?['drip',fx,fy]:['melt',d.x+d.w/2,d.y+d.h/2]);break}}})}
  this.vx+=ax*DT;this.vy+=ay*DT;this.x+=this.vx*DT;this.y+=this.vy*DT;
  // 화면 끝에서는 부서지지 않고 막힌다
  const W=(L.size||[2000])[0];const wide=(L.size||[0,1200])[1];if(!L.open&&this.y>wide-50){this.y=wide-50;this.vy=Math.min(0,this.vy)}if(!L.open||L.open[0][1]<0){if(this.y<50){this.y=50;this.vy=Math.max(0,this.vy)}if(this.x<50){this.x=50;this.vx=Math.max(0,this.vx)}if(this.x>W-50){this.x=W-50;this.vx=Math.min(0,this.vx)}}
  this.crateStep();
  (L.stars||[]).forEach((s,i)=>{if(Math.hypot(s[0]-this.x,s[1]-this.y)<72&&!this.stars[i]){this.stars[i]=true;this.ev.push(['star',s[0],s[1]])}});
  (L.cans||[]).forEach((s,i)=>{if(!this.cans[i]&&Math.hypot(s[0]-this.x,s[1]-this.y)<75){this.cans[i]=true;this.fuel+=s[2];this.ev.push(['can',s[0],s[1]])}});
  (L.meteors||[]).forEach((m,i)=>{const[a,b]=this.meteor(i);if(Math.hypot(a-this.x,b-this.y)<m.r+R-8)this.dead='meteor'});
  for(const i of this.icic){if(i.s===0&&Math.abs(i.x-this.x)<95&&this.y>i.y){i.s=1;i.t=.45;this.ev.push(['crack',i.x,i.y])}else if(i.s===1){i.t-=DT;if(i.t<0)i.s=2}else if(i.s===2){i.vy+=420*DT;i.y+=i.vy*DT;if(!inPoly(L.open,i.x,i.y+60)){i.s=3;this.ev.push(['shatter',i.x,i.y+50])}}
   if(i.s<3&&Math.abs(i.x-this.x)<R+14&&Math.abs(i.y+35-this.y)<R+30)this.dead='icicle'}
  for(let i=0;i<L.pads.length;i++){const p=this.pad(i),dx=this.x-p.x,dy=this.y-p.y,s=Math.sin(p.n),c=Math.cos(p.n),al=dx*c+dy*s,h=dx*s-dy*c;
   if(Math.abs(al)<p.w/2&&h<R+1&&h>0){const rx=this.vx-p.vx,ry=this.vy-p.vy,vn=rx*s-ry*c,vt=rx*c+ry*s;if(vn>5)continue;let da=Math.atan2(Math.sin(this.a-p.n),Math.cos(this.a-p.n));
    if(vn>-120&&Math.abs(vt)<65&&Math.abs(da)<.3){this.on=i;this.rest=0;this.offs=al;this.slide=L.pads[i].ice?vt:0;this.ev.push(['land',p.x,p.y,-vn]);return}this.dead=vn<=-120?'fast':Math.abs(vt)>=65?'side':'tilt';return}
   if(Math.abs(al)<p.w/2+10&&h<R+30)return}
  if(this.hit(this.x,this.y,R-6))this.dead='rock'}
 crateStep(){const c=this.cr,L=this.L;if(!c)return;const ox=c.x,oy=c.y;
  if(c.s==='idle'){if(Math.hypot(this.x-c.x,this.y-c.y)<ROPE+5&&this.y<c.y-60&&!(L.ice||[]).some((d,i)=>this.ice[i]>0&&c.x>d.x&&c.x<d.x+d.w&&c.y>d.y-5&&c.y<d.y+d.h+5)){c.s='hook';this.ev.push(['hook'])}return}
  if(c.s!=='hook')return;const[gx,gy]=this.grav(c.x,c.y),[wx,wy]=this.wind(c.x,c.y);c.vx+=(gx+wx)*DT;c.vy+=(gy+wy)*DT;c.vx*=.997;c.x+=c.vx*DT;c.y+=c.vy*DT;
  let dx=c.x-this.x,dy=c.y-this.y,d=Math.hypot(dx,dy);if(d>ROPE){const nx=dx/d,ny=dy/d,e=d-ROPE,m=.22;c.x-=nx*e*(1-m);c.y-=ny*e*(1-m);if(this.on<0){this.x+=nx*e*m;this.y+=ny*e*m}
   const rv=(c.vx-this.vx)*nx+(c.vy-this.vy)*ny;if(rv>0){c.vx-=nx*rv*(1-m);c.vy-=ny*rv*(1-m);if(this.on<0){this.vx+=nx*rv*m;this.vy+=ny*rv*m}}}
  const D=L.drop;if(Math.abs(c.x-D[0])<D[2]/2&&c.y>D[1]-34&&c.y<D[1]+20&&Math.abs(c.vy)<150){c.s='done';c.y=D[1]-32;this.ev.push(['drop',c.x,c.y]);return}
  if(this.hit(c.x,c.y,26)){c.x=ox;c.y=oy;c.vx*=-.3;c.vy*=-.3}}}
