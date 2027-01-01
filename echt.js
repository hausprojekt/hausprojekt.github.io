/* Echte Oberflächen und echtes Licht: Fototexturen (ambientCG, CC0), Himmelslicht, Spiegelungen, Laub, Gras und Schatten in Ecken. */
'use strict';
const H3R=(()=>{
const T=THREE,C=T.Color.prototype,grob=matchMedia('(pointer:coarse)').matches;
// ---------- Farben richtig rechnen: eingegeben wie am Bildschirm, gerechnet wie Licht
const sH=C.setHex,sS=C.setStyle,gH=C.getHex;
C.setHex=function(h){sH.call(this,h);return this.convertSRGBToLinear()};
C.setStyle=function(s){sS.call(this,s);return/^\s*(#|rgb|hsl)/i.test(s)?this.convertSRGBToLinear():this};
C.getHex=function(){return gH.call(new T.Color().copy(this).convertLinearToSRGB())};C.getHexString=function(){return('000000'+this.getHex().toString(16)).slice(-6)};
const CT=T.CanvasTexture;T.CanvasTexture=function(...a){const t=new CT(...a);t.encoding=T.sRGBEncoding;return t};
const tl=T.TextureLoader.prototype.load;T.TextureLoader.prototype.load=function(u,...a){const t=tl.call(this,u,...a);if(!/_n\.jpg/.test(u))t.encoding=T.sRGBEncoding;return t};
const MS=T.MeshStandardMaterial;
T.MeshLambertMaterial=function(p){return new MS({roughness:.86,...p})};
T.MeshPhongMaterial=function(p){const{specular,shininess,...q}=p||{};return new MS({roughness:.28,metalness:specular&&specular.r>.2?.75:0,...q})};
for(const k of['LineBasicMaterial','PointsMaterial','SpriteMaterial']){const A=T[k];T[k]=function(p){const m=new A(p);m.toneMapped=false;return m}}
// ---------- Fototexturen: [Breite m, Höhe m, Mittelwert, Relief, Streuung, rau]
const S={klinker:[1.15,1.2,0,1,.16,1],klinkern:[1.15,1.2,.55,1,.16,1],putz:[1.6,1.6,.8,1.5,.3,1],ziegel:[4.1,4.3,.55,1.25,.3,1],schiefer:[3,3.2,.53,1,.25,1],holz:[1.7,1.7,.55,1.1,.22,1],dielen:[1.5,1.5,.55,.5,.1,.75],deck:[1.15,1.15,.55,1,.15,1],kfliesen:[1,1,.8,.8,.04,.8],fliesen:[1.8,1.8,.8,.7,.08,.7],teppich:[.9,.9,.51,1,.08,1],beton:[2.2,2.2,.8,.7,.3,1],wasch:[1,1,.55,.9,.18,1],stein:[2.6,2.6,.55,1.1,.18,1],platten:[2.4,2.4,.55,1,.18,1],pflaster:[1.2,1.2,.55,1,.18,1],kies:[1.3,1.3,.54,1,.15,1],weg:[2,2,.54,1,.25,1],rasen:[1.6,1.6,.55,1,.3,1],rinde:[1.2,1.2,.53,1,.1,1],maser:[1.5,1.5,.55,.6,.1,.9]};
const L=new T.TextureLoader(),bilder={};let neuBild=()=>{},aniso=8;
const bild=n=>bilder[n]||(bilder[n]=L.load('pbr/'+n,()=>neuBild()));
const wiederhol=n=>{const t=bild(n);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;return t};
const RAUSCH=`float pm(float x){return mod(floor((x*34.+1.)*x+.5),289.);}float h21(vec2 p){p=mod(floor(p+.5),289.);return fract(pm(pm(p.x)+p.y)*.0243902439);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.1+7.3)*.28+ns(p*4.3+1.7)*.22;}
`;
const ch=T.ShaderChunk;
// Oberfläche aus Fotos. uv: wie viele Meter eine Einheit der Körper-Koordinaten misst
function stoff(art,farbe,o={}){const s=S[art],q=o.uv||[1,1],c=new T.Color(farbe||'#ffffff'),ma=new MS({color:c.clone(),roughness:o.rau??s[5],metalness:0,envMapIntensity:o.innen?.5:1,side:o.zwei?T.DoubleSide:T.FrontSide});
 const map=wiederhol(art+'.webp'),nm=wiederhol((art==='klinkern'?'klinker':art)+'_n.jpg');ma.map=art==='putz'&&o.innen?null:map;ma.normalMap=nm;const r=(o.relief??1)*s[3];ma.normalScale=new T.Vector2(r,r);if(!ma.map){}else if(s[2])ma.color.multiplyScalar(1/s[2]);else ma.color.setRGB(1,1,1);
 const gr=o.gross||1,a=q[0]/s[0]/gr,b=q[1]/s[1]/gr,M=new T.Matrix3();o.dreh?M.set(0,b,0,a,0,0,0,0,1):M.set(a,0,0,0,b,0,0,0,1);const U={uM:{value:M},uS:{value:(o.streu??1)*s[4]},uW:{value:o.wetter||0}};
 ma.onBeforeCompile=h=>{Object.assign(h.uniforms,U);h.vertexShader='uniform mat3 uM;varying vec3 vWp;\n'+h.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vUv=(uM*vec3(uv,1.)).xy;').replace('#include <project_vertex>','#include <project_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  h.fragmentShader='uniform float uS,uW;varying vec3 vWp;\n'+RAUSCH+h.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   {vec2 q=vec2(vWp.x+vWp.z*.73,vWp.y*.8+vWp.z*.31-vWp.x*.17);diffuseColor.rgb*=1.+uS*(fb(q*.55)-.5)*1.5;
   if(uW>0.){float l=fb(vec2((vWp.x+vWp.z)*3.1,vWp.y*.35)),k=fb(q*.9+3.);diffuseColor.rgb*=1.-uW*smoothstep(.5,.85,l*.6+k*.5)*vec3(.42,.38,.36);}}`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness*texture2D(normalMap,vUv).b,.04,1.);')
   .replace('#include <normal_fragment_maps>','vec3 mapN;mapN.xy=texture2D(normalMap,vUv).xy*2.-1.;mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));mapN.xy*=normalScale;normal=perturbNormal2Arb(-vViewPosition,normal,mapN,faceDirection);')};
 ma.customProgramCacheKey=()=>'stoff';if(o.leucht)ma.emissive=new T.Color(o.leucht);return ma}
// Was im Haus wie aussieht. Namen wie in haus3d.js
const W1=[1,.5],FEST={klinker:['klinker',0,{uv:W1}],holz:['holz','#6e3b31',{uv:W1}],putz:['putz','#e6e7e6',{uv:W1,wetter:.34}],neuputz:['putz','#f3efe6',{uv:W1}],ziegel:['ziegel','#5a5048',{uv:[1.2,1.4]}],dielen:['dielen','#c8a77c',{innen:1}],kachel:['fliesen','#dfe1e0',{innen:1}],kachelneu:['fliesen','#fbf9f2',{innen:1}],
 wand:['putz','#f4f1ea',{uv:W1,innen:1,relief:.35,streu:.15,leucht:'#2b2926'}],wandneu:['putz','#f4f1ea',{uv:W1,innen:1,relief:.35,streu:.15,leucht:'#2b2926'}],beton:['beton','#b9b6ae',{uv:W1}],stufe:['maser','#a98058',{innen:1}],handlauf:['maser','#8a5f38',{innen:1}],latten:['maser','#cf9a45',{uv:W1}],pfosten:['maser','#6d5230',{uv:W1}],cpp:['maser','#7a5b3c',{uv:W1}],erde:['weg','#6f5b45',{}],ort:['maser','#4b443d',{uv:W1}],unters:['holz','#8a7763',{uv:W1}]};
const fest=(k,o)=>{if(k==='stamm')return stoff('rinde','#7a6a58',{uv:[1,3]});if(FEST[k])return stoff(FEST[k][0],FEST[k][1],FEST[k][2]);if(/^g#/.test(k))return stoff(k==='g#b9b6ae'?'wasch':'beton',k.slice(1),{uv:W1,wetter:k==='g#a8a49a'?1:.3});
 const p=typeof o==='number'?{color:o}:o,x={rahmen:{roughness:.35},zink:{roughness:.45,metalness:.15},first:{roughness:.95},glas:{color:0x1c2629,roughness:.02,opacity:.34,envMapIntensity:2.4},gglas:{roughness:.02},dfg:{roughness:.03,metalness:.2},dfl:{envMapIntensity:.3},pv:{roughness:.12,metalness:.35},tuer:{roughness:.45,envMapIntensity:.5},tuerA:{roughness:.5},weiss:{envMapIntensity:.45,roughness:.95},weissD:{envMapIntensity:.45,roughness:.95},kappe:{roughness:.6},gel:{roughness:.4,metalness:.5}}[k]||{};const r=new MS({roughness:.86,...p,...x});return r};
// Gewählte Oberflächen aus der Farbkarte
const KARTE={putz:'putz',klinker:'klinkern',holz:'holz',quer:'holz',dielen:'dielen',fliesen:'fliesen',kfliesen:'kfliesen',teppich:'teppich',beton:'beton',stein:'stein',ziegel:'ziegel',schiefer:'schiefer',platten:'platten',pflaster:'pflaster',kies:'kies',rasen:'rasen',deck:'deck'};
function wahl(k,f,uv,innen,o={}){const a=KARTE[k];if(!a)return null;const g={platten:1}[k];return stoff(a==='klinkern'&&f==='#a3603c'?'klinker':a,f,{uv,innen,zwei:o.zwei,gross:g,dreh:k==='quer'||k==='deck'?1:0,relief:innen&&k==='putz'?.35:1,streu:innen?.4:1,leucht:innen?'#'+new T.Color(f).multiplyScalar(.02).getHexString():0})}
// ---------- Boden: das Luftbild gibt die Farbe, aus der Nähe kommen echtes Gras und Kies dazu
function boden(ma,weit){ma.roughness=1;ma.envMapIntensity=.55;if(weit)return ma;const U={tR:{value:wiederhol('rasen.webp')},tRn:{value:wiederhol('rasen_n.jpg')},tW:{value:wiederhol('weg.webp')},tWn:{value:wiederhol('weg_n.jpg')}};
 ma.onBeforeCompile=h=>{Object.assign(h.uniforms,U);h.vertexShader='varying vec3 vWp;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  h.fragmentShader='uniform sampler2D tR,tRn,tW,tWn;varying vec3 vWp;float gGr,gNa;\n'+RAUSCH+h.fragmentShader.replace('#include <map_fragment>',`vec3 w=diffuse,gm=diffuse;
  #ifdef USE_MAP
   vec4 fein=mapTexelToLinear(texture2D(map,vUv));w=mapTexelToLinear(texture2D(map,vUv,3.4)).rgb*.62;gm=mapTexelToLinear(texture2D(map,vUv,1.6)).rgb;diffuseColor.rgb*=fein.rgb*.62;
  #endif
  {vec2 p=vWp.xz;float d=length(cameraPosition-vWp);gNa=1.-smoothstep(14.,75.,d);float n=fb(p*.35),l=dot(w,vec3(.2126,.7152,.0722));float lg=max(.004,dot(gm,vec3(.2126,.7152,.0722)));gGr=smoothstep(-.06,.03,(gm.g-max(gm.r,gm.b))/lg+(min(gm.r,gm.g)-gm.b)/lg*.8-.245+smoothstep(.1,.05,lg)*.4+(n-.5)*.06);
  vec3 a=pow(mix(texture2D(tR,p/1.6).rgb,texture2D(tR,vec2(p.y,-p.x)/2.3+.37).rgb,smoothstep(.35,.65,ns(p*.8))),vec3(2.2))/.55,b=pow(texture2D(tW,p/2.).rgb,vec3(2.2))/.54;
  vec3 gr=mix(w*1.15,vec3(.074,.118,.026)*(.75+l*2.2),.62)*(.72+.6*n)*mix(vec3(1.),vec3(1.25,1.08,.8),smoothstep(.55,.8,fb(p*.13+9.))*.7),we=mix(w,vec3(.235,.222,.2)*(.6+l*1.6),.45)*(.85+.3*n);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(we*b,gr*a,gGr),gNa);}`)
  .replace('#include <normal_fragment_maps>','{vec2 p=vWp.xz,m=mix(texture2D(tWn,p/2.).xy,texture2D(tRn,p/1.6).xy,gGr)*2.-1.;normal=normalize(normal+mat3(viewMatrix)*vec3(m.x,0.,-m.y)*gNa*.8);}')};ma.customProgramCacheKey=()=>'boden';return ma}
// ---------- Laub: Blattbüschel auf der Oberfläche der Krone
let z=77;const zu=()=>(z=(z*16807)%2147483647)/2147483647;
function kugel(n,g){const po=[],no=[],uv=[],ix=[],v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),q=new T.Vector3();z=77+n;for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,w=i*2.39996+zu()*.5,r=Math.sqrt(1-y*y);v.set(Math.cos(w)*r,y,Math.sin(w)*r);const t=.62+.38*Math.sqrt(zu());q.set(zu()-.5,zu()-.5,zu()-.5).multiplyScalar(1.1).add(v).normalize();a.set(zu()-.5,zu()-.5,zu()-.5).cross(q).normalize();b.crossVectors(q,a);const s=g*(.75+zu()*.5),k=po.length/3;for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]]){po.push(v.x*t+(a.x*e+b.x*f)*s,v.y*t+(a.y*e+b.y*f)*s,v.z*t+(a.z*e+b.z*f)*s);const nx=v.x+(a.x*e+b.x*f)*.35,ny=v.y+.25+(a.y*e+b.y*f)*.35,nz=v.z+(a.z*e+b.z*f)*.35,l=Math.hypot(nx,ny,nz);no.push(nx/l,ny/l,nz/l);uv.push((e+1)/2,(f+1)/2)}ix.push(k,k+1,k+2,k,k+2,k+3)}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(po,3));o.setAttribute('normal',new T.Float32BufferAttribute(no,3));o.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.setIndex(ix);return o}
const geos={},laubG=(n,g)=>geos[n+'_'+g]||(geos[n+'_'+g]=kugel(n,g)),laubM={};
const beidseitig=h=>{h.fragmentShader=h.fragmentShader.replace('#include <normal_fragment_begin>',ch.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/,'1.0'))};
function blatt(n){if(laubM[n])return laubM[n];const map=bild(n+'.webp');map.anisotropy=4;const m=new MS({map,alphaTest:.42,side:T.DoubleSide,roughness:.72,envMapIntensity:.8});m.alphaToCoverage=!grob;m.onBeforeCompile=h=>{beidseitig(h);h.fragmentShader=h.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.055,.075,.012);')};m.customProgramCacheKey=()=>'blatt';const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.42,side:T.DoubleSide});return laubM[n]={m,d}}
const kern=new MS({color:'#1f2c14',roughness:1,envMapIntensity:.35});
// ---------- Gras: Halme auf allem, was im Luftbild grün ist
let grasM=null;function gras(l){const g=new T.BufferGeometry(),po=[],no=[],uv=[],ix=[];for(let i=0;i<2;i++){const w=i*Math.PI/2+.4,c=Math.cos(w)*.24,s=Math.sin(w)*.24,k=po.length/3;po.push(-c,0,-s,c,0,s,c*1.08,.1,s*1.08,-c*1.08,.1,-s*1.08);for(let j=0;j<4;j++)no.push(0,1,0);uv.push(0,0,1,0,1,.9,0,.9);ix.push(k,k+1,k+2,k,k+2,k+3)}g.setAttribute('position',new T.Float32BufferAttribute(po,3));g.setAttribute('normal',new T.Float32BufferAttribute(no,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 if(!grasM){grasM=new MS({map:bild('gras.webp'),alphaTest:.3,side:T.DoubleSide,roughness:.9,envMapIntensity:.6});grasM.alphaToCoverage=!grob;grasM.onBeforeCompile=beidseitig;grasM.customProgramCacheKey=()=>'gras'}
 const o=new T.InstancedMesh(g,grasM,l.length),d=new T.Object3D(),c=new T.Color();l.forEach(([x,y,zz,h],i)=>{d.position.set(x,y,zz);d.rotation.y=zu()*6.3;const s=.8+zu()*.5;d.scale.set(s,s*(h||1)*(.7+zu()*.6),s);d.updateMatrix();o.setMatrixAt(i,d.matrix);const f=.62+zu()*.45;o.setColorAt(i,c.setRGB(f*(1.1+zu()*.25),f*1.1,f*.75))});o.receiveShadow=true;o.castShadow=false;o.frustumCulled=false;o.raycast=()=>{};return o}
// Kommt statt des Luftbilds eine Hinweistafel (Wartung, Fehlerseite), bleibt die Wiese einfach grün
function istLuftbild(img){try{const c=document.createElement('canvas'),x=c.getContext('2d');c.width=c.height=64;x.drawImage(img,0,0,64,64);const d=x.getImageData(0,0,64,64).data,f=new Map();for(let i=0;i<d.length;i+=4){const k=(d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4);f.set(k,(f.get(k)||0)+1)}return Math.max(...f.values())<4096*.35}catch(e){return true}}
// Welche Stellen sind grün? Liest das geladene Luftbild aus
function gruenKarte(img){try{const c=document.createElement('canvas'),n=c.width=c.height=512,x=c.getContext('2d');x.filter='blur(1px)';x.drawImage(img,0,0,n,n);const d=x.getImageData(0,0,n,n).data;return(u,v)=>{const i=(Math.min(n-1,Math.max(0,(1-v)*n|0))*n+Math.min(n-1,Math.max(0,u*n|0)))*4,r=d[i],g=d[i+1],b=d[i+2];const k=v=>Math.pow(v/255,2.2),R=k(r),G=k(g),B=k(b),l=Math.max(.004,.2126*R+.7152*G+.0722*B);return(G-Math.max(R,B))/l+(Math.min(R,G)-B)/l*.8-.245+(l<.07?.3:0)>-.01}}catch(e){return null}}
// ---------- Himmelslicht und Spiegelungen
let pm=null,ziel=null,um=null;function umgebung(rend,szene,hi,l){if(!pm){pm=new T.PMREMGenerator(rend);um=new T.Scene();um.add(new T.Mesh(new T.SphereGeometry(40,32,20),hi.o.material))}const u=hi.u.env;u.value=1;const a=pm.fromScene(um,0,.1,100);u.value=0;szene.environment=a.texture;if(ziel)ziel.dispose();ziel=a}
// ---------- Schatten in Ecken und Fugen: eigener Durchgang mit halber Auflösung, liegt über dem fertigen Bild
function ecken(rend,szene,kam){const V='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',rt=(w,h,d)=>{const t=new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:d?T.NearestFilter:T.LinearFilter});if(d){t.depthTexture=new T.DepthTexture(w,h);t.depthTexture.type=T.UnsignedIntType}return t};let A=null,B=null,W=0,H=0;
 const ma1=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},pi:{value:new T.Matrix4()},px:{value:new T.Vector2()},p0:{value:1}},vertexShader:V,fragmentShader:`varying vec2 v;uniform sampler2D t;uniform mat4 pi;uniform vec2 px;uniform float p0;
 vec3 P(vec2 u){vec4 q=pi*vec4(vec3(u,texture2D(t,u).x)*2.-1.,1.);return q.xyz/q.w;}
 void main(){float z=texture2D(t,v).x;vec3 p=P(v);if(z>.99999||-p.z>70.){gl_FragColor=vec4(1.);return;}vec3 r=P(v+vec2(px.x,0.)),l=P(v-vec2(px.x,0.)),o=P(v+vec2(0.,px.y)),u=P(v-vec2(0.,px.y)),dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(o.z-p.z)<abs(u.z-p.z)?o-p:p-u,n=normalize(cross(dx,dy));
 float s=0.,w=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,R=clamp(-p.z*.06,.28,1.1),k=min(R*p0/-p.z,.16);for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=w+float(i)*2.39996;vec3 q=P(v+vec2(cos(a),sin(a)*px.y/px.x)*k*sqrt(f)*1.)-p;float d=length(q);s+=max(0.,dot(n,q)/(d+1e-4)-.09)*smoothstep(R*1.6,R*.3,d);}
 float ao=clamp(1.-s/14.*1.75,0.,1.);gl_FragColor=vec4(mix(ao,1.,smoothstep(35.,70.,-p.z)),clamp(-p.z/80.,0.,1.),0.,1.);}`}),
 ma2=new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:T.MultiplyBlending,uniforms:{t:{value:null},px:{value:new T.Vector2()}},vertexShader:V,fragmentShader:`varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,v).xy;float s=0.,g=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec2 q=texture2D(t,v+vec2(float(i),float(j))*px).xy;float w=exp(-abs(q.y-c.y)*400.);s+=q.x*w;g+=w;}gl_FragColor=vec4(vec3(s/g),1.);}`});
 ma1.toneMapped=ma2.toneMapped=false;const sz=new T.Scene(),q=new T.Mesh(new T.PlaneGeometry(2,2),ma1),ok=new T.OrthographicCamera(-1,1,1,-1,0,1),leer=new T.MeshBasicMaterial({side:T.DoubleSide});leer.colorWrite=false;q.frustumCulled=false;sz.add(q);const gr=new T.Vector2();
 return()=>{rend.getDrawingBufferSize(gr);const w=gr.x>>1,h=gr.y>>1;if(w!==W||h!==H){W=w;H=h;A&&A.dispose();B&&B.dispose();A=rt(w,h,1);B=rt(w,h)}const bg=szene.background,auto=rend.autoClear,sa=rend.shadowMap.needsUpdate;szene.background=null;szene.overrideMaterial=leer;const lm=kam.layers.mask;kam.layers.set(1);rend.shadowMap.needsUpdate=false;rend.setRenderTarget(A);rend.clear();rend.render(szene,kam);szene.overrideMaterial=null;szene.background=bg;kam.layers.mask=lm;
  q.material=ma1;ma1.uniforms.t.value=A.depthTexture;ma1.uniforms.pi.value.copy(kam.projectionMatrixInverse);ma1.uniforms.px.value.set(1/w,1/h);ma1.uniforms.p0.value=kam.projectionMatrix.elements[0]*.5;rend.setRenderTarget(B);rend.render(sz,ok);rend.setRenderTarget(null);q.material=ma2;ma2.uniforms.t.value=B.texture;ma2.uniforms.px.value.set(1/w,1/h);rend.autoClear=false;rend.render(sz,ok);rend.autoClear=auto;rend.shadowMap.needsUpdate=sa}}
// Nur feste Körper werfen Eckenschatten, kein Glas, Himmel, Laub oder Schilder
const merke=w=>w.traverse(o=>{if(!o.isMesh)return;const m=Array.isArray(o.material)?o.material[0]:o.material;if(m.transparent||m.alphaTest||m.isShaderMaterial||m.isMeshBasicMaterial||o.userData.keinAo)o.layers.disable(1);else o.layers.enable(1)});
function start(rend,los){neuBild=los;aniso=Math.min(grob?4:12,rend.capabilities.getMaxAnisotropy());rend.outputEncoding=T.sRGBEncoding;rend.toneMapping=T.ACESFilmicToneMapping;rend.toneMappingExposure=.6}
return{start,istLuftbild,stoff,fest,wahl,boden,laubG,blatt,kern,gras,gruenKarte,umgebung,ecken,merke,grob}})();
