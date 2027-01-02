/* Ladebild: Der echte Grundriss des Projekts wird gezeichnet und richtet sich dann auf.
   Läuft in einem eigenen Faden, damit es nicht stockt, während nebenan das 3D-Haus entsteht. */
'use strict';
const AUFBAU=(()=>{
function maler(){
  let c,x,W=0,H=0,q=1,S=null,t0=0,ruhig=false,schrift='600 15px sans-serif';
  const INK='#20242b',PAP='#f3f1ea',hell='#fffdf7',kl=(v,a,b)=>Math.max(a,Math.min(b,v)),
    teil=(t,a,b)=>kl((t-a)/(b-a),0,1),weich=v=>v*v*(3-2*v),aus=v=>1-Math.pow(1-v,3);
  const mix2=(a,b,k)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),u=p(a),v=p(b);return'#'+u.map((w,i)=>Math.round(w+(v[i]-w)*k).toString(16).padStart(2,'0')).join('')};
  const mix=(a,b,k)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),u=p(a),v=p(b);return'rgb('+u.map((w,i)=>Math.round(w+(v[i]-w)*k))+')'};
  // Wände an den Öffnungen teilen; hoch: Höhe des Stücks im Schnittmodell, 1 = volle Schnitthöhe
  function lesen(f,um,farbe){
    const X=um.map(p=>p[0]),Y=um.map(p=>p[1]),B={x0:Math.min(...X),x1:Math.max(...X),y0:Math.min(...Y),y1:Math.max(...Y)},st=[],of=[];
    const wd=[...f.w].sort((a,b)=>(b[6]||0)-(a[6]||0));let weg=0;const laenge=w=>Math.hypot(w[3]-w[1],w[4]-w[2]);
    const aw=wd.filter(w=>w[6]),iw=wd.filter(w=>!w[6]);let sA=0,sI=0;const LA=aw.reduce((s,w)=>s+laenge(w),0)||1,LI=iw.reduce((s,w)=>s+laenge(w),0)||1;
    // Außenwände reihum, damit der Strich wirklich ums Haus läuft
    const kette=[];{const r=[...aw];let p=r.length?[r[0][1],r[0][2]]:null;while(r.length){let b=0,d=1e9,dreh=0;r.forEach((w,i)=>{const a=Math.hypot(w[1]-p[0],w[2]-p[1]),e=Math.hypot(w[3]-p[0],w[4]-p[1]);if(a<d){d=a;b=i;dreh=0}if(e<d){d=e;b=i;dreh=1}});const w=r.splice(b,1)[0];kette.push([w,dreh]);p=dreh?[w[1],w[2]]:[w[3],w[4]]}}
    for(const[w,dreh]of[...kette,...iw.map(w=>[w,0])]){const h=w[2]===w[4],L=laenge(w),e=w[6]?w[5]/2:0,a0=(h?Math.min(w[1],w[3]):Math.min(w[2],w[4]))-e,a1=(h?Math.max(w[1],w[3]):Math.max(w[2],w[4]))+e,m=h?w[2]:w[1],t=w[5]/2;let z0,z1;
      if(w[6]){z0=.12+.62*sA/LA;sA+=L;z1=.12+.62*sA/LA}else{z0=.46+.36*sI/LI;sI+=L;z1=z0+.15}
      const um_=dreh!==((h?w[1]>w[3]:w[2]>w[4])?1:0),zeit=v=>{const k=(v-a0)/(a1-a0);return z0+(z1-z0)*(um_?1-k:k)};
      const o=f.o.filter(o=>o[1]===w[0]).map(o=>({a:o[2]-o[3]/2,b:o[2]+o[3]/2,k:o[4],d:o[5]})).sort((p,q)=>p.a-q.a),stueck=(a,b,g)=>{const n=Math.max(1,Math.round((b-a)/110));for(let i=0;i<n;i++){const p=a+(b-a)*i/n,r=a+(b-a)*(i+1)/n,u=zeit(p),v=zeit(r);st.push({x0:h?p:m-t,x1:h?r:m+t,y0:h?m-t:p,y1:h?m+t:r,g,z:Math.min(u,v),zz:Math.max(u,v),h,rueck:u>v,au:w[6]})}};
      let s=a0;for(const p of o){if(p.a>s)stueck(s,p.a,1);if(p.k==='f')stueck(p.a,p.b,.62);of.push({...p,h,m,t,z:Math.max(zeit(p.a),zeit(p.b))+.06,au:w[6]});s=Math.max(s,p.b)}if(a1>s)stueck(s,a1,1)}
    return{B,st,of,farbe,um,achsen:aw.map(w=>w[2]===w[4]?['y',w[2]]:['x',w[1]])}}
  function bild(jetzt){
    const t=(jetzt-t0)/1000;x.setTransform(q,0,0,q,0,0);x.clearRect(0,0,W,H);if(!S)return;
    const{B,st,of}=S,zei=ruhig?1:t/1.25,auf=ruhig?0:weich(teil(t,1.15,2.15)),cx=(B.x0+B.x1)/2,cy=(B.y0+B.y1)/2,br=B.x1-B.x0,ti=B.y1-B.y0;
    const th=-.62*auf-.16*Math.sin(Math.max(0,t-2.15)*.45)*(t>2.15?1:0),ph=Math.PI/2-(Math.PI/2-.68)*auf,sT=Math.sin(th),cT=Math.cos(th),sP=Math.sin(ph),cP=Math.cos(ph);
    const s=Math.min(W*.8/(br*1.12),H*.78/(ti*1.3))*(1-.06*auf),HO=130*auf,mx=W/2,my=H/2+(HO*cP*s)/2,P=(a,b,z=0)=>{const u=a-cx,v=b-cy;return[mx+(u*cT-v*sT)*s,my+((u*sT+v*cT)*sP-z*cP)*s]};
    const weg=l=>{x.beginPath();l.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]))};
    // Boden nimmt beim Aufrichten die Farbe des Projekts an
    if(auf>0){weg(S.um.map(p=>P(...p)));x.closePath();x.globalAlpha=auf;x.fillStyle=mix(PAP,S.farbe,.72);x.fill();x.globalAlpha=1}
    // Achsen und Maßketten wie im Plan, sie treten beim Aufrichten zurück
    const ma=1-teil(auf,0,.45);if(ma>0){const lz=aus(teil(zei,0,.3));x.globalAlpha=ma*.5;x.strokeStyle=INK;x.lineWidth=.8;x.setLineDash([14,4,2,4]);for(const[k,v]of S.achsen){const e=70,l=k==='x'?[P(v,B.y0-e),P(v,B.y0-e+(ti+2*e)*lz)]:[P(B.x0-e,v),P(B.x0-e+(br+2*e)*lz,v)];weg(l);x.stroke()}x.setLineDash([]);
      x.globalAlpha=ma;const mz=aus(teil(zei,.55,.95));if(mz>0){x.lineWidth=1.1;x.font=schrift;x.textAlign='center';x.fillStyle=INK;const ab=46,zahl=v=>(v/100).toFixed(2).replace('.',',');
        const lin=(a,b,n,txt,dreh)=>{const e=[a[0]+(b[0]-a[0])*mz,a[1]+(b[1]-a[1])*mz];weg([a,e]);x.stroke();for(const p of[a,e]){weg([[p[0]-5,p[1]+5],[p[0]+5,p[1]-5]]);x.stroke()}const g=teil(mz,.6,1);if(g>0){x.save();x.globalAlpha=ma*g;x.translate((a[0]+b[0])/2,(a[1]+b[1])/2);if(dreh)x.rotate(-Math.PI/2);x.fillText(txt,0,-7);x.restore()}};
        lin([P(B.x0,B.y1)[0],P(B.x0,B.y1)[1]+ab],[P(B.x1,B.y1)[0],P(B.x1,B.y1)[1]+ab],0,zahl(br));lin([P(B.x0,B.y1)[0]-ab,P(B.x0,B.y1)[1]],[P(B.x0,B.y0)[0]-ab,P(B.x0,B.y0)[1]],0,zahl(ti),1)}x.globalAlpha=1}
    // Wände: hinten zuerst
    const nah=b=>((b.x0+b.x1)/2-cx)*sT+((b.y0+b.y1)/2-cy)*cT,l=auf>0?[...st].sort((a,b)=>nah(a)-nah(b)):st;x.lineJoin='round';
    for(const b of l){const k=teil(zei,b.z,b.zz+.001);if(k<=0)continue;let{x0,x1,y0,y1}=b;if(k<1){if(b.h){b.rueck?x0=x1-(x1-x0)*k:x1=x0+(x1-x0)*k}else{b.rueck?y0=y1-(y1-y0)*k:y1=y0+(y1-y0)*k}}
      const h=HO*b.g;if(h>.5){const S1=mix(hell,S.farbe,.34),S2=mix(mix2(hell,S.farbe,.34),INK,.2),seite=(p,r,f)=>{weg([P(...p),P(...r),P(...r,h),P(...p,h)]);x.closePath();x.fillStyle=f;x.fill();x.strokeStyle=f;x.lineWidth=.6;x.stroke()};
        if(sT>0)seite([x1,y0],[x1,y1],S2);else if(sT<0)seite([x0,y0],[x0,y1],S2);if(cT>0)seite([x0,y1],[x1,y1],S1)}
      // Im Plan ist die Brüstung unter dem Fenster nur als Linie zu sehen, der Rest schwarz angelegt
      weg([P(x0,y0,h),P(x1,y0,h),P(x1,y1,h),P(x0,y1,h)]);x.closePath();x.fillStyle=b.g<1?mix(PAP,hell,1):INK;x.fill();x.strokeStyle=INK;x.lineWidth=b.g<1?1:.6;x.stroke();
      if(b.g<1){weg(b.h?[P(x0,(y0+y1)/2,h),P(x1,(y0+y1)/2,h)]:[P((x0+x1)/2,y0,h),P((x0+x1)/2,y1,h)]);x.stroke()}}
    // Türen schlagen im Plan auf
    const ta=1-teil(auf,0,.5);if(ta>0)for(const o of of){if(o.k!=='t')continue;const k=aus(teil(zei,o.z,o.z+.22));if(k<=0)continue;const r=o.b-o.a,e=o.d&1?o.b:o.a,ri=o.d&1?-1:1,se=o.d&2?-1:1,w=k*Math.PI/2,pu=v=>{const a=e+ri*Math.cos(v)*r,b=o.m+se*Math.sin(v)*r;return o.h?P(a,b):P(b,a)};x.globalAlpha=ta;x.strokeStyle=INK;x.lineWidth=1;const bo=[];for(let i=0;i<=14;i++)bo.push(pu(w*i/14));weg(bo);x.stroke();x.lineWidth=1.8;weg([o.h?P(e,o.m):P(o.m,e),pu(w)]);x.stroke();x.globalAlpha=1}
  }
  const naechst=f=>(typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(()=>f(performance.now()),16));
  let an=false;const lauf=()=>{if(!an)return;bild(performance.now());if(ruhig&&S)return;naechst(lauf)};
  return m=>{if(m.c){c=m.c;x=c.getContext('2d');if(m.schrift&&typeof FontFace!=='undefined'&&typeof self!=='undefined'&&self.fonts)new FontFace('B','url('+m.schrift+')').load().then(f=>{self.fonts.add(f);schrift='600 16px B, sans-serif'}).catch(()=>{})}
    if(m.w){W=m.w;H=m.h;q=m.q;c.width=Math.round(W*q);c.height=Math.round(H*q);if(ruhig&&S)bild(performance.now())}
    if(m.f){ruhig=!!m.ruhig;S=lesen(m.f,m.um,m.farbe);t0=performance.now();an=true;lauf()}if(m.aus)an=false};
}
return{start(cv,schrift){
  const q=Math.min(2,devicePixelRatio||1),mass=()=>{const r=cv.getBoundingClientRect();return{w:r.width,h:r.height,q}};let sende,w=null;
  try{const o=cv.transferControlToOffscreen();w=new Worker(URL.createObjectURL(new Blob(['const M=('+maler+')();onmessage=e=>M(e.data)'],{type:'text/javascript'})));w.postMessage({c:o,schrift,...mass()},[o]);sende=m=>w.postMessage(m)}
  catch(e){if(w||!cv.getContext)return{zeige(){},ende(){}};const M=maler();M({c:cv,schrift,...mass()});sende=M}
  const neu=()=>sende(mass());addEventListener('resize',neu);let seit=0;
  return{zeige(f,um,farbe){seit=performance.now();sende({f:{w:f.w,o:f.o},um,farbe,ruhig:matchMedia('(prefers-reduced-motion:reduce)').matches})},
    rest:()=>seit?Math.max(0,2250-(performance.now()-seit)):0,
    ende(){removeEventListener('resize',neu);sende({aus:1});if(w)setTimeout(()=>w.terminate(),50)}}}}})();
