/* Oberflächen für das 3D-Haus: Materialien in wählbarer Farbe, im Browser gezeichnet und in echter Größe aufgelegt. */
'use strict';
const H3F=(()=>{
const T=THREE,rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(23),rgb=f=>{const n=parseInt(f.slice(1),16);return[n>>16,n>>8&255,n&255]},ton=(f,d)=>'rgb('+rgb(f).map(v=>Math.max(0,Math.min(255,Math.round(v*(1+d))))).join()+')';
const korn=(x,b,h,f,n,s,g=2)=>{x.fillStyle=f;x.fillRect(0,0,b,h);for(let i=0;i<n;i++){x.fillStyle=ton(f,(rnd()-.5)*s);x.fillRect(rnd()*b,rnd()*h,g,g)}};
const fuge=f=>{const[r,g,b]=rgb(f);return r+g+b>600?ton(f,-.17):r+g+b<200?ton(f,1.1):ton(f,.3)};
// [Name, Breite m, Höhe m, Zeichnung]
const A={
 putz:['Putz und Farbe',2,2,(x,b,h,f)=>korn(x,b,h,f,900,.05)],
 klinker:['Klinker',1,.5,(x,b,h,f)=>{x.fillStyle='#cbbfae';x.fillRect(0,0,b,h);for(let r=0;r<8;r++)for(let k=-1;k<4;k++){const c=ton(f,(rnd()-.5)*.35);for(const q of[0,b])if(k<0||!q){x.fillStyle=c;x.fillRect(k*64+(r%2)*32+2+q*(k<0?1:0),r*16+2,60,12)}}}],
 holz:['Holzschalung',.6,1.2,(x,b,h,f)=>{for(let i=0;i<4;i++){const w=b/4;x.fillStyle=ton(f,(rnd()-.5)*.14);x.fillRect(i*w,0,w,h);for(let k=0;k<7;k++){x.fillStyle=ton(f,-.12);x.fillRect(i*w+rnd()*w,0,1,h)}x.fillStyle=ton(f,-.45);x.fillRect(i*w,0,3,h)}}],
 quer:['Holz quer',1.2,.6,(x,b,h,f)=>{for(let i=0;i<4;i++){const w=h/4;x.fillStyle=ton(f,(rnd()-.5)*.14);x.fillRect(0,i*w,b,w);for(let k=0;k<7;k++){x.fillStyle=ton(f,-.12);x.fillRect(0,i*w+rnd()*w,b,1)}x.fillStyle=ton(f,-.45);x.fillRect(0,i*w,b,3)}}],
 dielen:['Holzdielen',1.8,.64,(x,b,h,f)=>{for(let r=0;r<4;r++){const w=h/4;x.fillStyle=ton(f,(rnd()-.5)*.12);x.fillRect(0,r*w,b,w);for(let k=0;k<6;k++){x.fillStyle=ton(f,-.07);x.fillRect(0,r*w+rnd()*w,b,1)}x.fillStyle=ton(f,-.3);x.fillRect(0,r*w,b,1.5);x.fillRect((r*97)%b,r*w,1.5,w)}}],
 fliesen:['Fliesen',.6,.6,(x,b,h,f)=>{korn(x,b,h,f,250,.04);x.strokeStyle=fuge(f);x.lineWidth=4;x.strokeRect(0,0,b,h)}],
 kfliesen:['Kleine Fliesen',.6,.6,(x,b,h,f)=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=ton(f,(rnd()-.5)*.08);x.fillRect(i*b/4,j*h/4,b/4,h/4);x.strokeStyle=fuge(f);x.lineWidth=3;x.strokeRect(i*b/4,j*h/4,b/4,h/4)}}],
 teppich:['Teppich',.5,.5,(x,b,h,f)=>korn(x,b,h,f,9000,.3)],
 beton:['Sichtbeton',2.4,1.2,(x,b,h,f)=>{korn(x,b,h,f,2500,.08,3);x.strokeStyle=ton(f,-.18);x.lineWidth=2;x.strokeRect(0,0,b,h)}],
 stein:['Naturstein',1.2,.8,(x,b,h,f)=>{x.fillStyle=ton(f,-.35);x.fillRect(0,0,b,h);const H=[.24,.3,.2,.26];let y=0;for(const q of H){let u=0;while(u<b-2){let w=Math.min(b-u,40+rnd()*60);if(b-u-w<26)w=b-u;x.fillStyle=ton(f,(rnd()-.5)*.3);x.beginPath();x.roundRect(u+2,y+2,w-4,q*h-4,7);x.fill();u+=w}y+=q*h}}],
 ziegel:['Dachziegel',1.2,1.4,(x,b,h,f)=>{x.fillStyle=ton(f,-.5);x.fillRect(0,0,b,h);for(let r=0;r<4;r++)for(let k=0;k<4;k++){x.fillStyle=ton(f,(rnd()-.5)*.14);x.beginPath();x.roundRect(k*b/4+2,r*h/4,b/4-5,h/4-3,[0,0,b/14,b/14]);x.fill()}}],
 schiefer:['Schiefer',.8,.6,(x,b,h,f)=>{for(let r=0;r<4;r++)for(let k=-1;k<4;k++){const u=k*b/4+(r%2)*b/8;x.fillStyle=ton(f,(rnd()-.5)*.22);x.fillRect(u,r*h/4,b/4,h/4);x.strokeStyle=ton(f,-.4);x.lineWidth=2;x.strokeRect(u,r*h/4,b/4,h/4)}}],
 blech:['Stehfalzblech',1,1,(x,b,h,f)=>{x.fillStyle=f;x.fillRect(0,0,b,h);for(const u of[0,b/2]){x.fillStyle=ton(f,.25);x.fillRect(u,0,4,h);x.fillStyle=ton(f,-.35);x.fillRect(u+4,0,4,h)}}],
 platten:['Platten 60 × 60',.6,.6,(x,b,h,f)=>{korn(x,b,h,f,900,.12);x.strokeStyle=ton(f,-.42);x.lineWidth=5;x.strokeRect(0,0,b,h)}],
 pflaster:['Pflastersteine',.8,.8,(x,b,h,f)=>{x.fillStyle=ton(f,-.45);x.fillRect(0,0,b,h);for(let r=0;r<8;r++)for(let k=-1;k<4;k++){const u=k*b/4+(r%2)*b/8;x.fillStyle=ton(f,(rnd()-.5)*.24);x.fillRect(u+1.5,r*h/8+1.5,b/4-3,h/8-3)}}],
 kies:['Kies',.8,.8,(x,b,h,f)=>{x.fillStyle=ton(f,-.25);x.fillRect(0,0,b,h);for(let i=0;i<1500;i++){x.fillStyle=ton(f,(rnd()-.5)*.5);x.beginPath();x.arc(rnd()*b,rnd()*h,1.5+rnd()*2,0,7);x.fill()}}],
 rasen:['Rasen',1.5,1.5,(x,b,h,f)=>{x.fillStyle=f;x.fillRect(0,0,b,h);for(let i=0;i<6000;i++){x.fillStyle=ton(f,(rnd()-.5)*.45);x.fillRect(rnd()*b,rnd()*h,1,3)}}],
 deck:['Holzdeck',1.2,.58,(x,b,h,f)=>{for(let r=0;r<4;r++){const w=h/4;x.fillStyle=ton(f,(rnd()-.5)*.12);x.fillRect(0,r*w,b,w);x.fillStyle=ton(f,-.1);for(let k=1;k<6;k++)x.fillRect(0,r*w+k*w/6,b,1);x.fillStyle=ton(f,-.6);x.fillRect(0,r*w,b,4)}}],
 metall:['Metall',1,1,(x,b,h,f)=>{x.fillStyle=f;x.fillRect(0,0,b,h)}],stab:['Metallstäbe',1,1,(x,b,h,f)=>{x.fillStyle=ton(f,.9);x.fillRect(0,0,b,h);x.fillStyle=f;for(let i=0;i<5;i++)x.fillRect(i*b/5+6,0,6,h);x.fillRect(0,4,b,8);x.fillRect(0,h-14,b,8)}],glas:['Glas',1,1,(x,b,h,f)=>{const g=x.createLinearGradient(0,0,b,h);g.addColorStop(0,'#eef6f8');g.addColorStop(1,'#a9c4d3');x.fillStyle=g;x.fillRect(0,0,b,h);x.strokeStyle=f;x.lineWidth=7;x.strokeRect(0,0,b,h)}]};
const WEISS=['#ffffff','#f4f1ea','#e8dfcd','#d9cdb8','#dfe1e2','#b9bcbf'],BUNT=['#c9d6c3','#8fa58a','#b9cdd8','#6f8fa6','#e6c9b8','#c77f5f','#e9cf85','#3f5a66'],HOLZ=['#e3c79b','#c8a77c','#a98058','#7b5638','#4b3527','#b7b0a4','#6b4034'],STEIN=['#dddad2','#b9b6ae','#8f8c86','#5f6064','#c9b79a','#a3603c'],ZIEG=['#9c4a33','#7a3b2c','#5c554c','#3b3e44','#8a6a4f','#6f7378'],MET=['#aeb4b8','#b0643c','#f2f2f0','#6a5140','#3a3f45','#1f2226'];
// Welche Oberflächen passen wohin, mit passenden Farben
const WAHL={wand:[['putz',[...WEISS,...BUNT]],['fliesen',[...WEISS,...STEIN]],['kfliesen',[...WEISS,...BUNT]],['holz',HOLZ],['quer',HOLZ],['klinker',['#a3603c','#8a4a35','#c98f6b','#e6ded0','#6d6a66']],['beton',STEIN]],
 fassade:[['putz',[...WEISS,...BUNT]],['klinker',['#a3603c','#8a4a35','#6b3a2e','#c98f6b','#d8c3a0','#e6ded0','#55524f']],['holz',HOLZ],['quer',HOLZ],['stein',STEIN],['beton',STEIN],['schiefer',['#4b4f55','#6a6e73','#39424a']]],
 boden:[['dielen',HOLZ],['fliesen',[...STEIN,...WEISS]],['kfliesen',[...STEIN,...WEISS]],['teppich',['#cdc5b9','#8f8d89','#5b5650','#7a8a96','#8a5a4a','#6f7f63']],['beton',STEIN],['stein',STEIN]],
 dach:[['ziegel',ZIEG],['schiefer',['#4b4f55','#39424a','#6a6e73','#5b4f52']],['blech',MET]],first:[['metall',ZIEG]],
 rinne:[['metall',MET]],farbe:[['metall',[...WEISS,'#3a3f45','#1f2226','#6b4034','#a98058','#2f5d4a','#2f4a6b','#9c2f2a']]],holzf:[['dielen',HOLZ],['metall',['#ffffff','#dfe1e2','#3a3f45','#1f2226']]],
 gelaender:[['quer',['#c79440',...HOLZ]],['stab',MET],['glas',MET]],balkon:[['platten',STEIN],['deck',HOLZ],['beton',STEIN]],stufen:[['beton',STEIN],['stein',STEIN],['platten',STEIN],['klinker',['#a3603c','#8a4a35']],['metall',[...MET,...HOLZ]]],
 pflaster:[['platten',STEIN],['pflaster',[...STEIN,'#8a4a35']],['stein',STEIN],['kies',['#cfc8ba','#a9a59b','#7f7d79','#d9c7a3']],['deck',HOLZ],['rasen',['#6f9148','#5d7c42','#86a05c']]],
 moebel:[['metall',['#ffffff','#f4f1ea','#d9cdb8','#c8a77c','#7b5638','#4b3527','#8f8d89','#5b5650','#1f2226','#b9cdd8','#5b7284','#3f5a66','#8fa58a','#b5614c','#c9853a','#a8443a']]]};
const lager={},bilder={};
function bild(k,f){const y=k+f;if(bilder[y])return bilder[y];const a=A[k],c=document.createElement('canvas'),q=256;c.width=q;c.height=Math.max(64,Math.min(256,Math.round(q*a[2]/a[1]/64)*64));if(k==='klinker')c.height=128;a[3](c.getContext('2d'),c.width,c.height,f);return bilder[y]=c}
// uv: wie viele Meter eine Einheit der Körper-Koordinaten misst
function mat([k,f],uv=[1,1],innen=0,o={}){const y=k+f+uv+innen+(o.zwei||'');if(lager[y])return lager[y];const a=A[k]||A.putz,p={},echt=H3R.wahl(k,f,uv,innen,o);if(echt)return lager[y]=echt;if(k==='metall'){p.roughness=.45;p.metalness=.1}if(k==='metall'||k==='stab'||k==='glas')p.color=new T.Color(f);else{const t=new T.CanvasTexture(bild(k,f));t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(uv[0]/a[1],uv[1]/a[2]);t.anisotropy=8;p.map=t}if(innen)p.emissive=new T.Color(f).multiplyScalar(.23);if(o.zwei)p.side=T.DoubleSide;return lager[y]=new T.MeshLambertMaterial(p)}
return{A,WAHL,mat,bild,probe:(k,f)=>bild(k,f).toDataURL('image/png')}})();
