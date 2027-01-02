/* Ladebild: Das ganze Haus entsteht erst mit dem Stift, dann als digitaler Plan, dann als Modell, aus genau dem Blick,
   mit dem das 3D-Haus gleich beginnt. Läuft in einem eigenen Faden, damit es beim Laden nicht stockt. */
'use strict';
const AUFBAU=(()=>{
function maler(){
  let c,x,W=0,H=0,q=1,S=null,t0=0,ruhig=false,schrift='600 16px sans-serif',L=null;
  const PAP='#f3f1ea',INK='#20242b',kl=(v,a,b)=>Math.max(a,Math.min(b,v)),teil=(t,a,b)=>kl((t-a)/(b-a),0,1),weich=v=>v*v*(3-2*v);
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,k)=>{const u=rgb(a),v=rgb(b);return'#'+u.map((w,i)=>Math.round(w+(v[i]-w)*k).toString(16).padStart(2,'0')).join('')},hell=h=>{const[r,g,b]=rgb(h);return(r*.3+g*.59+b*.11)/255};
  const zz=s=>{let a=s*7919+13;return()=>{a=(a*16807+11)%2147483647;return a/2147483647}};
  // Alles einmal auf die Bildfläche rechnen: Flächen in Malreihenfolge und alle Kanten als Striche
  function rechnen(){if(!S||!W)return;const k=S.kam,z=S.ziel,sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)},kr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const v=norm(sub(z,k)),r=norm(kr(v,[0,1,0])),o=kr(r,v),f=H/2/Math.tan((W<H?62:48)*Math.PI/360),P=a=>{const d=sub(a,k),t=Math.max(.3,dot(d,v));return[W/2+dot(d,r)/t*f,H/2-dot(d,o)/t*f]};
    const sonne=norm([.45,.9,.75]),l=[];
    for(const e of S.F){const d=dot(e.n,sub(k,e.p[0]));if(d<=0&&e.art!=='gel'&&e.art!=='glas')continue;const m=e.m||e.p[0];let rang={wand:10,giebel:10,dach:30,kamin:31}[e.art];if(rang===undefined)rang=S.F.some(w=>w.art==='wand'&&dot(w.n,sub(m,w.p[0]))>-.05&&dot(w.n,sub(k,w.p[0]))>0)?20:5;
      l.push({art:e.art,rang,d:Math.hypot(...sub(m,k)),tief:Math.min(...e.p.map(a=>a[1])),hoch:Math.max(...e.p.map(a=>a[1])),li:kl(.5+.5*dot(e.n,sonne),0,1),p:e.p.map(P),o:(e.o||[]).map(w=>({t:w.t,p:w.p.map(P)}))})}
    l.sort((a,b)=>a.rang-b.rang||b.d-a.d);
    // Striche: erst Boden, dann Wände von unten, Dach, zuletzt Öffnungen und Kleinkram
    const st=[],zeit={wand:[.16,.42],giebel:[.34,.5],dach:[.42,.6],kamin:[.58,.64],anb:[.6,.78],glas:[.72,.8],gel:[.66,.82]};let nr=0;
    for(const e of l){const[a,b]=zeit[e.art],n=e.p.length,g=a+(b-a)*(.55*zz(nr+3)()+.1);e.p.forEach((p,i)=>{const u=e.p[(i+1)%n];if(Math.hypot(p[0]-u[0],p[1]-u[1])>3)st.push({a:p,b:u,z:g+i*.03,s:++nr,w:e.art==='anb'||e.art==='gel'||e.art==='glas'?.8:1.35,e})});e.o.forEach((w,j)=>w.p.forEach((p,i)=>st.push({a:p,b:w.p[(i+1)%4],z:.62+.02*((j*5+i)%9)+.006*i,s:++nr,w:.95,e})))}
    L={l,st,P,hz:H/2-Math.tan(Math.asin(-v[1]))*f,ring:S.ring.map(P),eck:S.eck.map(P),eck3:S.eck,f,k};
  }
  const weg=(l,zu)=>{x.beginPath();l.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));if(zu)x.closePath()};
  // Ein Bleistiftstrich: leicht bauchig, zittrig, läuft über die Ecke hinaus
  function strich(a,b,k,s,dick,al,ueber=7){if(k<=0)return;const r=zz(s),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l,v=ueber*(.3+r()),n=ueber*(.3+r()),ba=(r()-.5)*Math.min(5,l*.02),am=Math.min(1.3,.3+l*.004),f1=r()*6,f2=r()*6,N=Math.max(3,Math.ceil(l/16)),Lg=l+v+n;
    x.lineWidth=dick;x.globalAlpha=al;x.beginPath();for(let i=0;i<=N;i++){const t=Math.min(i/N,k),e=-v+Lg*t,w=ba*Math.sin(Math.PI*t)+am*Math.sin(f1+t*9)*.6+am*Math.sin(f2+t*21)*.35,X=a[0]+dx*e-dy*w,Y=a[1]+dy*e+dx*w;i?x.lineTo(X,Y):x.moveTo(X,Y);if(i/N>=k)break}x.stroke()}
  const mi=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  function skizze(zei){const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f6f4ed');g.addColorStop(1,'#ece8dc');x.fillStyle=g;x.fillRect(0,0,W,H);x.strokeStyle='#3b3f46';x.lineCap='round';
    // Hilfslinien: erst die großen Fluchten, blass und lang
    for(const e of L.l)if(e.art==='wand'||e.art==='dach')for(const i of[0,2]){const a=e.p[i],b=e.p[(i+1)%e.p.length];strich(a,b,teil(zei,.02+.05*(e.rang/30),.2),e.rang+i*17+Math.round(a[0]),.7,.2,Math.min(W*.09,110))}
    // Gelände und Bäume, locker hingeworfen
    for(let i=0;i<L.ring.length;i++){const a=L.ring[i],b=L.ring[(i+1)%L.ring.length];if((i*7)%5<3)strich(a,b,teil(zei,.05+i*.004,.14+i*.004),i+400,.9,.38,9)}
    S.baum.forEach((m,i)=>{const fu=L.P(m),ko=L.P([m[0],m[1]+2.1+.5*(i%3),m[2]]),R=Math.abs(fu[1]-ko[1])*.62,k=teil(zei,.55+i*.07,.8+i*.06);if(k<=0||R>H*.4)return;strich(fu,ko,Math.min(1,k*3),i+70,1.1,.55,3);const r=zz(i+5);x.lineWidth=1;x.globalAlpha=.5;x.beginPath();const N=230,f0=r()*6;for(let j=0;j<=N*k;j++){const w=f0+j/N*Math.PI*4.3,q=R*(.66+.13*Math.sin(w*1.7+i*2)+.07*Math.sin(w*4.1)-.22*(j/N)),u=j*.62+Math.sin(j*.13)*1.5,X=ko[0]+Math.cos(w)*q*.9+Math.cos(u)*R*(.11+.05*r()),Y=ko[1]+Math.sin(w)*q*.82+Math.sin(u)*R*.12;j?x.lineTo(X,Y):x.moveTo(X,Y)}x.stroke()});
    // Flächen decken, was dahinter liegt
    for(const e of L.l){const ab={wand:.16,giebel:.34,dach:.42,kamin:.58,anb:.6}[e.art];if(ab!==undefined&&zei>ab){x.globalAlpha=teil(zei,ab,ab+.16)*(e.art==='anb'?.8:.93);x.fillStyle='#f3f0e7';weg(e.p,1);x.fill()}
      // Schraffur: Dachreihen und die Seite im Schatten
      const sf=e.art==='dach',sw=(e.art==='wand'||e.art==='giebel')&&e.li<.62;if((sf||sw)&&e.p.length===4){const n=sf?17:Math.max(8,Math.round(Math.hypot(e.p[1][0]-e.p[0][0],e.p[1][1]-e.p[0][1])/13));for(let i=1;i<n;i++){const r=zz(i*31+e.rang),t=i/n,z0=sf?.6+.24*t:.62+.3*t,k=teil(zei,z0,z0+.05);if(k<=0)continue;if(sf){const a=mi(e.p[0],e.p[3],t),b=mi(e.p[1],e.p[2],t),u=r()*.3;strich(mi(a,b,u),mi(a,b,Math.min(1,u+.35+r()*.5)),k,i*3+90,.8,.34,2)}else{const a=mi(e.p[0],e.p[1],t),b=mi(e.p[3],e.p[2],Math.min(1,t+.05)),u=r()*.16;strich(mi(a,b,u),mi(a,b,.72+r()*.24),k,i*3+190,.7,.26,1)}}}
      for(const w of e.o){const k=teil(zei,.74,.95);if(k<=0)continue;x.globalAlpha=k*.9;x.fillStyle=w.t==='t'?'#cfc8b8':'#d5d9d8';weg(w.p,1);x.fill();for(let i=1;i<5;i++)strich(mi(w.p[3],w.p[2],i/5),mi(w.p[0],w.p[1],Math.max(0,i/5-.25)),k,i+w.p[0][0]|0,.7,.4,0)}
      for(const s of L.st)if(s.e===e){const k=teil(zei,s.z,s.z+.1);strich(s.a,s.b,k,s.s,s.w,.82);strich(s.a,s.b,teil(zei,s.z+.05,s.z+.17),s.s+5000,s.w*.75,.42,10)}}
    x.globalAlpha=1;x.lineCap='butt'}
  function plan(t,F,LI){x.fillStyle=F;x.fillRect(0,0,W,H);x.strokeStyle=LI;const a=34;x.lineWidth=.6;x.globalAlpha=.16;x.beginPath();for(let i=W/2%a;i<W;i+=a){x.moveTo(i,0);x.lineTo(i,H)}for(let j=H/2%a;j<H;j+=a){x.moveTo(0,j);x.lineTo(W,j)}x.stroke();x.globalAlpha=.45;x.lineWidth=.9;weg(L.ring,1);x.setLineDash([9,6]);x.stroke();x.setLineDash([]);x.globalAlpha=1;
    for(const e of L.l){if(e.art!=='gel'&&e.art!=='glas'){x.fillStyle=mix(F,LI,e.art==='dach'?.12:.05);weg(e.p,1);x.fill()}x.lineWidth=e.art==='anb'||e.art==='gel'||e.art==='glas'?.8:1.5;if(e.art==='dach'){x.save();x.globalAlpha=.35;x.lineWidth=.7;x.beginPath();for(let i=1;i<14;i++){const u=mi(e.p[0],e.p[3],i/14),v=mi(e.p[1],e.p[2],i/14);x.moveTo(...u);x.lineTo(...v)}x.stroke();x.restore()}weg(e.p,1);x.stroke();for(const w of e.o){x.fillStyle=mix(F,LI,.22);weg(w.p,1);x.fill();x.lineWidth=1.1;x.stroke()}}
    x.fillStyle=LI;for(const e of L.l)if(e.art==='wand'||e.art==='dach')for(const p of e.p)x.fillRect(p[0]-2.5,p[1]-2.5,5,5);
    // Maße an den beiden sichtbaren Seiten und die Höhe
    const E=S.eck,d=E.map(p=>Math.hypot(p[0]-S.kam[0],p[2]-S.kam[2])),n=d.indexOf(Math.min(...d)),ab=1.5,mz=[0,1,2].map(i=>(E[0][i]+E[2][i])/2),aus=(p,w)=>{const o=[...p];o[w]+=Math.sign(p[w]-mz[w])*ab;return o};x.font=schrift;x.textAlign='center';x.lineWidth=1.1;const zahl=v=>(v/100).toFixed(2).replace('.',',')+' m';
    const lin=(a,b,txt)=>{let A=L.P(a),B=L.P(b);if(A[0]>B[0])[A,B]=[B,A];const k=weich(teil(t,0,1)),C=mi(A,B,k);weg([A,C]);x.stroke();for(const p of[A,C]){weg([[p[0]-5,p[1]+5],[p[0]+5,p[1]-5]]);x.stroke()}if(k>.9){const w=Math.atan2(B[1]-A[1],B[0]-A[0]),m=mi(A,B,.5);x.save();x.translate(...m);x.rotate(w);const br=x.measureText(txt).width+12;x.fillStyle=F;x.fillRect(-br/2,-10,br,20);x.fillStyle=LI;x.fillText(txt,0,5.5);x.restore()}};
    const ge=(i,j)=>{const w=E[i][0]===E[j][0]?0:2;return[aus(E[i],w),aus(E[j],w),w]};for(const j of[(n+1)%4,(n+3)%4]){const[a,b,w]=ge(n,j);lin(a,b,zahl(S.mass[w===0?1:0]))}
    const u=E[(n+1)%4][0]===E[n][0]?(n+1)%4:(n+3)%4,hp=aus(aus(E[u],2),0);lin(hp,[hp[0],S.oben,hp[2]],zahl((S.oben-hp[1])*100))}
  function modell(){const g=x.createLinearGradient(0,0,0,Math.max(40,L.hz));g.addColorStop(0,'#a9c6de');g.addColorStop(1,'#dfe8ec');x.fillStyle=g;x.fillRect(0,0,W,H);const b=x.createLinearGradient(0,Math.max(0,L.hz),0,H);b.addColorStop(0,'#c3cba2');b.addColorStop(.35,'#a5b56b');b.addColorStop(1,'#93a558');x.fillStyle=b;x.fillRect(0,Math.max(0,L.hz),W,H);x.save();x.filter='blur(7px)';x.globalAlpha=.25;x.fillStyle='#2c3a1a';const m=[L.eck.reduce((s,p)=>s+p[0],0)/4,L.eck.reduce((s,p)=>s+p[1],0)/4];weg(L.eck.map(p=>[m[0]+(p[0]-m[0])*1.06-12,m[1]+(p[1]-m[1])*1.1+4]),1);x.fill();x.restore();
    for(const e of L.l){const gr={wand:mix('#fbf8f1',S.farbe,.14),giebel:mix('#fbf8f1',S.farbe,.14),dach:mix(S.farbe,'#3a3632',.45),kamin:'#a5694c',anb:'#c9c6bd',glas:'#cfe0e2',gel:'#8d8f88'}[e.art];x.globalAlpha=e.art==='glas'?.5:e.art==='gel'?.28:1;x.fillStyle=mix('#1d2026',gr,.5+.5*e.li);weg(e.p,1);x.fill();x.strokeStyle=x.fillStyle;x.lineWidth=.8;x.stroke();x.globalAlpha=1;for(const w of e.o){x.fillStyle=w.t==='t'?'#6b5a4d':'#8ea5b3';weg(w.p,1);x.fill();x.strokeStyle='#f4f2ec';x.lineWidth=1.6;x.stroke()}}}
  function bild(jetzt){x.setTransform(q,0,0,q,0,0);if(!S||!L){x.clearRect(0,0,W,H);return}const t=ruhig?9:(jetzt-t0)/1000,F=S.farbe,LI=hell(F)>.58?INK:'#fffdf7',a=weich(teil(t,1.55,2.25)),b=weich(teil(t,2.75,3.35));
    if(b>=1){modell();return}if(a<1)skizze(t/1.45);
    if(a>0){const k=W*a*1.02;x.save();x.beginPath();x.rect(0,0,k,H);x.clip();plan(teil(t,2,2.6),F,LI);x.restore();if(a<1){x.fillStyle=INK;x.fillRect(k-1.5,0,3,H)}}
    if(b>0){const h=H*(1-b);x.save();x.beginPath();x.rect(0,h,W,H-h);x.clip();modell();x.restore();x.fillStyle=LI;x.fillRect(0,h-1,W,2)}}
  const naechst=f=>(typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(()=>f(performance.now()),16));
  let an=false;const lauf=()=>{if(!an)return;const n=performance.now();bild(n);if(ruhig||n-t0>3500){an=false;return}naechst(lauf)};
  return m=>{if(m.c){c=m.c;x=c.getContext('2d');if(m.schrift&&typeof FontFace!=='undefined'&&typeof self!=='undefined'&&self.fonts)new FontFace('B','url('+m.schrift+')').load().then(f=>{self.fonts.add(f);schrift='600 16px B, sans-serif'}).catch(()=>{})}
    if(m.w){W=m.w;H=m.h;q=m.q;c.width=Math.round(W*q);c.height=Math.round(H*q);rechnen();if(S&&!an)bild(performance.now())}
    if(m.S){ruhig=!!m.ruhig;S=m.S;rechnen();t0=performance.now();an=true;lauf()}if(m.aus)an=false};
}
return{start(cv,schrift){
  const q=Math.min(2,devicePixelRatio||1),mass=()=>{const r=cv.getBoundingClientRect();return{w:r.width,h:r.height,q}};let sende,w=null;
  try{const o=cv.transferControlToOffscreen();w=new Worker(URL.createObjectURL(new Blob(['const M=('+maler+')();onmessage=e=>M(e.data)'],{type:'text/javascript'})));w.postMessage({c:o,schrift,...mass()},[o]);sende=m=>w.postMessage(m)}
  catch(e){if(w||!cv.getContext)return{zeige(){},rest:()=>0,ende(){}};const M=maler();M({c:cv,schrift,...mass()});sende=M}
  const neu=()=>sende(mass());addEventListener('resize',neu);let seit=0,ruhig=false;
  return{zeige(S,farbe){seit=performance.now();ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches;sende({S:{...S,farbe},ruhig})},
    rest:()=>seit?Math.max(0,(ruhig?600:3450)-(performance.now()-seit)):0,
    ende(){removeEventListener('resize',neu);sende({aus:1});if(w)setTimeout(()=>w.terminate(),50)}}}}})();
