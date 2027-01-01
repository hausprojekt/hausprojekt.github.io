/* Sonne und Himmel: Sonnenstand nach Ort, Datum und Uhrzeit, mit sichtbarer Sonne, Dämmerung und Nacht. */
'use strict';
const H3S=(()=>{
const T=THREE,R=Math.PI/180,gl=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},C=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
// Sommerzeit: letzter Sonntag im März bis letzter Sonntag im Oktober
const sommer=d=>{const j=d.getFullYear(),so=m=>{const l=new Date(j,m,31);return new Date(j,m,31-l.getDay())};return d>=so(2)&&d<so(9)};
// Azimut ab Nord im Uhrzeigersinn und Höhe, beides in Grad
function stand(d,min,br,la){const n=Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,1))/864e5),ut=min-(sommer(d)?120:60),g=2*Math.PI/365*(n+(ut/60-12)/24),eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),de=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g),h=((ut+eq+4*la)/4-180)*R,s=Math.sin(br*R)*Math.sin(de)+Math.cos(br*R)*Math.cos(de)*Math.cos(h),e=Math.asin(s),az=Math.atan2(Math.sin(h),Math.cos(h)*Math.sin(br*R)-Math.tan(de)*Math.cos(br*R));return[(az/R+540)%360,e/R]}
function tag(d,br,la){let a=null,u=null,v=stand(d,0,br,la)[1]+.83;for(let m=1;m<1440;m++){const e=stand(d,m,br,la)[1]+.83;if(v<0&&e>=0)a=m;if(v>=0&&e<0)u=m;v=e}return[a,u]}
function himmel(szene,weit){const u={so:{value:new T.Vector3(0,1,0)},ho:{value:new T.Color()},ze:{value:new T.Color()},gl:{value:new T.Color()},na:{value:0},sc:{value:new T.Color()},env:{value:0}},m=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,fog:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;uniform vec3 so,ho,ze,gl,sc;uniform float na,env;
 float pm(float x){return mod(floor((x*34.+1.)*x+.5),289.);}float h2(vec2 p){p=mod(floor(p+.5),289.);return fract(pm(pm(p.x)+p.y)*.0243902439);}
 float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 float wo(vec2 p){float a=.5,s=0.;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){s+=a*n2(p);p=r*p*2.07+3.1;a*=.5;}return s;}
 void main(){vec3 v=normalize(d);float h=max(v.y,0.),s=max(dot(v,so),0.),tg=1.-na;vec3 c=mix(ho,ze,pow(min(h*1.35,1.),.5));
 vec2 a=normalize(v.xz+1e-5),b=normalize(so.xz+1e-5);float nah=.5+.5*dot(a,b);c=mix(c,gl,clamp(exp(-h*7.)*pow(nah,3.)*.85+pow(s,40.)*.5,0.,1.)*step(.001,gl.r+gl.g));
 vec3 q=floor(v*420.);float st=fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);c+=na*step(.9993,st)*smoothstep(.02,.2,v.y)*.8;
 c+=sc*(pow(s,6.)*.1+pow(s,60.)*.35)*tg*step(-.02,so.y);
 if(v.y>.012){vec2 p=v.xz/(v.y+.09)*1.15+vec2(4.2,1.7);float w=wo(p*.62),w2=wo(p*.62+normalize(so.xz+1e-4)*.14*(1.-h)),di=smoothstep(.47,.72,w),li=clamp(.62+(w-w2)*3.6,0.,1.);
  vec3 hell=mix(ho*1.05,sc*1.25,.62)*(.32+.68*tg),dunkel=mix(ho,ze,.25)*.62;vec3 wf=mix(dunkel,hell,li)*(1.-di*.16)+sc*pow(s,12.)*.5*(1.-di)*tg;c=mix(c,wf,di*smoothstep(.012,.16,v.y)*.94);c=mix(c,hell,smoothstep(.5,.8,wo(p*vec2(.5,2.1)+20.))*.16*smoothstep(.05,.3,v.y));}
 if(env<.5){float di=smoothstep(.99972,.99984,s)*step(-.03,v.y);c=mix(c,sc*14.,clamp(di+pow(s,900.)*.5,0.,1.)*step(-.03,v.y)*tg);}else if(v.y<0.)c=mix(c,(ze*.25+sc*vec3(.16,.19,.09)*(.15+max(so.y,0.)))*(.06+.94*tg),smoothstep(0.,-.12,v.y));
 if(env>.5)c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62)*vec3(1.04,1.,.95);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 }`}),o=new T.Mesh(new T.SphereGeometry(weit,40,24),m);o.renderOrder=-20;o.frustumCulled=false;o.raycast=()=>{};szene.add(o);return{o,u}}
// Licht und Farben für eine Sonnenhöhe
const licht=e=>{const t=gl(-9,8,e),tief=Math.exp(-Math.pow((e-1.5)/7,2)),ho=C(0x18233c,0xc3d8e8,t).lerp(new T.Color(0xe9c3a2),tief*.38);return{ho,ze:C(0x080e20,0x3f7fc4,t),gl:tief>.02?C(0xff9a4a,0xffc98a,gl(0,10,e)).lerp(ho,1-tief):new T.Color(0,0,0),na:1-gl(-9,-2,e),sc:C(0xffe9b8,0xfffdf2,gl(0,16,e)),sonne:C(0xff8a3c,0xfff3e0,gl(0,24,e)),staerke:3.1*gl(-1,11,e),hemi:.42-.27*t,hf:C(0x8fa4d8,0xffffff,t),nacht:1-gl(-4,5,e)}};
return{stand,tag,himmel,licht}})();
