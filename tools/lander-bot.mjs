// 달 착륙 자동 조종: 단계가 풀리는지 확인할 때만 쓴다
import{Sim,R,T,DT,ROT,ROPE}from'../games/02/sim.js';
const G=25;
export function route(s,to,cl,crate){const L=s.L,[W,H]=L.size||[2000,1200],S=s.solids(),nx=Math.ceil(W/G),ny=Math.ceil(H/G),mem=new Map();
 const free=(x,y,c=cl)=>x>50&&x<W-50&&y>50&&y<H-20&&!s.hit(x,y,R+c,S)&&(!crate||!s.hit(x,y+ROPE,34+c*.4,S))&&!(L.icicles||[]).some((q,i)=>s.icic[i].s<2&&Math.abs(q[0]-x)<R+30&&y<q[1]+R+75);
 const f=(i,j)=>{const k=i*1000+j;if(!mem.has(k))mem.set(k,free(i*G,j*G));return mem.get(k)};
 const near=(x,y)=>{let b=null,m=1e9;const a=Math.round(x/G),c=Math.round(y/G);for(let i=a-7;i<=a+7;i++)for(let j=c-7;j<=c+7;j++)if(i>0&&j>0&&f(i,j)){const d=Math.hypot(i*G-x,j*G-y);if(d<m){m=d;b=[i,j]}}return b};
 const A=near(s.x,s.y),B=near(...to);if(!A||!B||Math.hypot(B[0]*G-to[0],B[1]*G-to[1])>90)return null;
 const key=p=>p[0]*1000+p[1],g=new Map([[key(A),0]]),prev=new Map(),q=[[0,A]];const done=new Set();let ok=false;
 while(q.length){let m=0;for(let i=1;i<q.length;i++)if(q[i][0]<q[m][0])m=i;const[,c]=q.splice(m,1)[0],k=key(c);if(done.has(k))continue;done.add(k);if(k===key(B)){ok=true;break}
  for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const n=[c[0]+a,c[1]+b];if(n[0]<1||n[1]<1||n[0]>nx||n[1]>ny||!f(...n))continue;const w=g.get(k)+Math.hypot(a,b),kk=key(n);if(w<(g.get(kk)??1e9)){g.set(kk,w);prev.set(kk,c);q.push([w+Math.hypot(n[0]-B[0],n[1]-B[1]),n])}}}
 if(!ok)return null;const P=[B];while(key(P[0])!==key(A))P.unshift(prev.get(key(P[0])));
 const pts=P.map(p=>[p[0]*G,p[1]*G]),out=[pts[0]];let i=0;while(i<pts.length-1){let j=pts.length-1;for(;j>i+1;j--){const d=Math.hypot(pts[j][0]-pts[i][0],pts[j][1]-pts[i][1]);let good=true;for(let t=0;t<=d;t+=20)if(!free(pts[i][0]+(pts[j][0]-pts[i][0])*t/d,pts[i][1]+(pts[j][1]-pts[i][1])*t/d,cl-6)){good=false;break}if(good)break}out.push(pts[j]);i=j}
 out.push(to);return out}
export function run(L,o={}){const s=new Sim(L,o.fuel),tr=[[s.x,s.y]],log=[];if(o.rec){const f=s.step.bind(s);s.step=(a,b)=>{o.rec.push([a,b]);f(a,b)}}const V=o.v||170,cl=o.cl??22;const Q=[];let slip=0,n=0,fire=false,acc=0,bias=0;
 const tick=(des,ang)=>{ // des: 원하는 속도
  const[gx,gy]=s.grav(s.x,s.y),[wx,wy]=s.wind(s.x,s.y),hk=s.cr&&s.cr.s==='hook',tau=hk?.9:.5;let ax=(des[0]-s.vx)/tau,ay=(des[1]-s.vy)/tau;const am=T*.55,m=Math.hypot(ax,ay);if(m>am){ax*=am/m;ay*=am/m}
  let qx=ax-gx-wx,qy=ay-gy-wy;if(hk){qx-=gx*.25;qy-=gy*.25}const gm=Math.hypot(gx+wx,gy+wy);let want=Math.hypot(qx,qy)<25&&gm<20?s.a:Math.atan2(qx,-qy);
  if(gm>30){const up=Math.atan2(-gx,gy);let d=Math.atan2(Math.sin(want-up),Math.cos(want-up)),lim=hk?.45:.95;if(Math.hypot(wx,wy)>1)lim=3.2;want=up+Math.max(-lim,Math.min(lim,d))}
  if(ang!=null)want=ang+Math.max(-.2,Math.min(.2,Math.atan2(Math.sin(want-ang),Math.cos(want-ang))));
  const d=Math.atan2(Math.sin(want-s.a),Math.cos(want-s.a)),rot=Math.abs(d)<.03?0:Math.sign(d);
  if(n%6===0){const p=(qx*Math.sin(s.a)-qy*Math.cos(s.a))/T;acc=Math.min(1.5,acc+Math.max(0,p));fire=acc>=.5&&p>.02;if(fire)acc-=1;if(p<=.02)acc=0}
  Q.push([rot,fire]);const u=o.lag&&Q.length>o.lag?Q.shift():(o.lag?[0,false]:Q.shift());if(o.err&&Math.random()<o.err)slip=8;if(slip>0){slip--;u[0]=0;u[1]=!u[1]}s.step(u[0],u[1]);n++;if(n%6===0)tr.push([s.x,s.y])};
 const lim=o.lim||150;
 const goto=(to,vmax=V,tol=45,stop=true)=>{const P=route(s,to,cl,s.cr&&s.cr.s==='hook')||route(s,to,8,s.cr&&s.cr.s==='hook');if(!P){log.push('noroute '+to);return false}
  let i=1;const t0=s.t;while(!s.dead&&!s.win&&s.t-t0<60&&s.t<lim){const last=i>=P.length-1,p=P[i],dx=p[0]-s.x,dy=p[1]-s.y,d=Math.hypot(dx,dy);if(last?d<tol&&(!stop||Math.hypot(s.vx,s.vy)<70):d<40){if(last)return true;i++;continue}
   let e=stop?15:70;if(!last){const q=P[i+1],a=q[0]-p[0],b=q[1]-p[1];e=25+130*Math.max(0,(a*dx+b*dy)/(Math.hypot(a,b)*d||1))**2}const v=Math.min(vmax,Math.sqrt(2*45*d+e*e));tick([dx/d*v,dy/d*v])}return false};
 const land=(i,dir)=>{let p=s.pad(i);if(!dir&&!L.pads[i].mv&&!(L.planets||[]).some(q=>q.w)){if(!goto([p.x+Math.sin(p.n)*150,p.y-Math.cos(p.n)*150],V,40))return false}
  const t0=s.t;while(!s.dead&&!s.win&&s.on!==i&&s.t-t0<50){p=s.pad(i);const sn=Math.sin(p.n),c=Math.cos(p.n),dx=s.x-p.x,dy=s.y-p.y,al=dx*c+dy*sn,h=dx*sn-dy*c;const ok=Math.abs(al)<p.w/2-25;let vn=ok?-Math.min(80,30+(h-R)*.5):Math.max(-90,Math.min(90,(150-h)*1)),vt=Math.max(-110,Math.min(110,-al*1));
   tick([p.vx+c*vt+sn*vn,p.vy+sn*vt-c*vn],h<R+70&&ok?p.n:null)}return s.on===i||s.win};
 const wait=t=>{const e=s.t+t;while(s.t<e&&!s.dead&&!s.win){if(s.on>=0){s.step(0,false);if(n++%6===0)tr.push([s.x,s.y])}else tick([0,0])}return !s.dead};
 const steps=(o.plan||L.plan);let k=0;for(const st of steps){let ok=true;const[c,a,b,e]=st;
  if(c==='s')ok=goto(L.stars[a],b||V,55,!!o.stop)&&s.stars[a];else if(c==='g')ok=goto([a,b],e||V,45,!!o.stop);else if(c==='c')ok=goto(L.cans[a],b||V,55,false);
  else if(c==='l'){ok=land(a);if(ok&&!s.win)wait(.9)}else if(c==='ride'){const x0=s.x,e=s.t+1.2;while(!s.dead&&s.t<e)tick([(x0-s.x),0]);const t0=s.t;while(!s.dead&&s.y>a&&s.t-t0<20){s.step(Math.abs(s.a)<.05?0:-Math.sign(s.a),false);if(n++%6===0)tr.push([s.x,s.y])}ok=!s.dead}else if(c==='land2')ok=land(a,1);else if(c==='w')ok=wait(a+(b?Math.random()*b:0));
  else if(c==='hook')ok=goto([s.cr.x,s.cr.y-ROPE+8],90,30)||s.cr.s==='hook';
  else if(c==='drop'){ok=goto([L.drop[0],L.drop[1]-ROPE-60],100,30);const t0=s.t;while(ok&&!s.dead&&s.cr.s!=='done'&&s.t-t0<25){const dx=L.drop[0]-s.x;tick([Math.max(-50,Math.min(50,dx-(s.cr.x-s.x)*.5)),Math.abs(s.cr.x-L.drop[0])<L.drop[2]/2-8?35:-(s.y-(L.drop[1]-ROPE-60))])}ok=s.cr.s==='done'}
  else if(c==='melt'){const d=L.ice[a],t0=s.t;ok=goto([b??d.x+d.w/2,e??d.y-110],V,35);while(ok&&!s.dead&&s.ice[a]>0&&s.t-t0<40)tick([((b??d.x+d.w/2)-s.x),((e??d.y-110)-s.y)]);ok=s.ice[a]<=0}
  else if(c==='bait'){const q=L.icicles[a],y=q[1]+(b||190);ok=goto([q[0]-86,y],80,20);const t0=s.t;while(s.icic[a].s===0&&!s.dead&&s.t-t0<5)tick([25,(y-s.y)]);ok=goto([q[0]-185,y],150,40);while(ok&&!s.dead&&s.icic[a].s<3&&s.t-t0<15)tick([(q[0]-185-s.x),(y-s.y)]);ok=s.icic[a].s===3}
  else if(c==='coast'){const e=s.t+a;while(s.t<e&&!s.dead&&!s.win){s.step(Math.abs(s.a)<.05?0:-Math.sign(s.a),false);if(n++%6===0)tr.push([s.x,s.y])}}
  else if(c==='side'){const d=L.ice[a],y=d.y+d.h/2,t0=s.t;while(ok&&!s.dead&&s.ice[a]>0&&s.t-t0<60){ok=goto([d.x-170,y-40],110,45);while(ok&&!s.dead&&s.x<d.x-120)tick([95,(y-40-s.y)*.6]);const e=s.t+1.6;while(!s.dead&&s.t<e&&s.vx>-70){const k=Math.atan2(Math.sin(-1.25-s.a),Math.cos(-1.25-s.a));s.step(Math.abs(k)<.05?0:Math.sign(k),Math.abs(k)<.25);if(n++%6===0)tr.push([s.x,s.y])}}ok=s.ice[a]<=0}
  else if(c==='burn'){const e2=s.t+b;while(s.t<e2&&!s.dead){const d=Math.atan2(Math.sin(a-s.a),Math.cos(a-s.a));s.step(Math.abs(d)<.05?0:Math.sign(d),true);if(n++%6===0)tr.push([s.x,s.y])}}
  k++;if(!ok||s.dead){log.push('fail@'+k+' '+st);break}}
 if(!s.dead&&s.on>=0&&!s.win)wait(3);
 return{win:s.win,dead:s.dead,t:s.t,used:s.used,left:s.fuel,stars:s.got(),tr,log,s}}

// 운석처럼 때를 기다려야 하는 단계: 기다릴 시간을 차례로 찾는다
export function greedy(l,o){const plan=l.plan.map(s=>s[0]==='w'?['w',0]:s),W=plan.map((s,i)=>s[0]==='w'?i:-1).filter(i=>i>=0);
for(let k=0;k<W.length;k++){const end=k+1<W.length?W[k+1]:plan.length;let ok=false;for(let v=0;v<16;v+=.5){plan[W[k]]=['w',v];const r=run(l,{...o,plan:plan.slice(0,end)});if(!r.dead&&!r.log.length&&(end<plan.length||r.win)){ok=true;break}}if(!ok)return{win:false,k}}
return{...run(l,{...o,plan}),plan}}
