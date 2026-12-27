// Draws the three watches on the website: transparent, straight from the front, with a black screen.
// The page draws the app on top. Run by render.mjs.
import * as THREE from 'three';
const W=1200,H=2200;
const R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
R.setSize(W,H,false);R.setClearColor(0,0);R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(23.3,W/H,.1,100);cam.position.z=13.2;
// a studio: dark room, soft boxes
const room=new THREE.Scene();room.background=new THREE.Color(0x20242b);
const box=(w,h,x,y,z,i,c=0xffffff)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m)};
box(7,4,-5,7,5,7);box(2,9,8,1,2,5);box(2,8,-8,-2,1,2.5);box(9,4,0,-8,4,2.6);box(5,5,1,2,9,1.1);
S.environment=new THREE.PMREMGenerator(R).fromScene(room,.05).texture;
const key=new THREE.DirectionalLight(0xffffff,2);key.position.set(-3,5,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.radius=6;key.shadow.bias=-.0006;Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3});S.add(key);const fill=new THREE.DirectionalLight(0xffffff,1.3);fill.position.set(2,-5,6);
const mat=(color,metalness,roughness,o={})=>new THREE.MeshPhysicalMaterial({color,metalness,roughness,side:THREE.DoubleSide,...o});
function rshape(w,h,r){const p=[],n=24; // rounded with a soft shoulder, no doubled points (they tear the bevel)
  for(let c=0;c<4;c++)for(let i=0;i<=n;i++){const a=(c+i/n)*Math.PI/2,e=(f=>Math.sign(f)*Math.abs(f)**.86);const sx=[1,-1,-1,1][c],sy=[1,1,-1,-1][c];p.push(new THREE.Vector2(sx*(w/2-r)+r*e(Math.cos(a)),sy*(h/2-r)+r*e(Math.sin(a))))}
  return new THREE.Shape(p)}
function slab(w,h,d,r,m,b=.05){const e=new THREE.ExtrudeGeometry(rshape(w-2*b,h-2*b,Math.max(.01,r-b)),{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:10,curveSegments:48});e.translate(0,0,-d/2+b);return new THREE.Mesh(e,m)}
function lathe(p,m){const c=new THREE.SplineCurve(p.map(q=>new THREE.Vector2(...q))).getPoints(80);const e=new THREE.LatheGeometry(c,240);e.rotateX(Math.PI/2);return new THREE.Mesh(e,m)}
function strap(width,m,from){const G=new THREE.Group(),N=80,M=36; // two halves that bend away behind the wrist
  for(const side of[1,-1]){const v=[],ix=[];
    for(let i=0;i<=N;i++){const u=i/N,y=from+u*4.4,z=-.12-.085*(y-from)**1.7,w=width*(1-.2*Math.min(1,u*1.5))/2;
      for(let j=0;j<M;j++){const q=j/M*2*Math.PI,c=Math.cos(q),t=Math.sin(q);v.push(Math.sign(c)*Math.abs(c)**.3*w,side*y,z+Math.sign(t)*Math.abs(t)**.55*.09)}}
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*M+j,b=i*M+(j+1)%M;side>0?ix.push(a,b,a+M,b,b+M,a+M):ix.push(a,a+M,b,b,a+M,b+M)}
    const e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.Float32BufferAttribute(v,3));e.setIndex(ix);e.computeVertexNormals();G.add(new THREE.Mesh(e,m))}
  return G}
function toothed(m,marks){const G=new THREE.Group(),s=new THREE.Shape(),n=84,k=8;
  for(let i=0;i<=n*k;i++){const a=i/(n*k)*2*Math.PI,r=1.115+.009*Math.tanh(3*Math.sin(a*n));i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}
  s.holes.push(new THREE.Path().absarc(0,0,.985,0,2*Math.PI,true));
  const e=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.1,bevelEnabled:true,bevelSize:.022,bevelThickness:.035,bevelSegments:5,curveSegments:200}),m);e.position.z=.17;G.add(e);
  G.add(lathe([[.93,.2],[.95,.235],[.975,.27],[1.0,.3]],m));
  for(let i=0;i<60;i++){const big=i%5===0,t=new THREE.Mesh(new THREE.BoxGeometry(big?.016:.007,big?.062:.034,.004),mat(marks,.1,.5));const a=i/60*2*Math.PI;t.position.set(1.045*Math.sin(a),1.045*Math.cos(a),.307);t.rotation.z=-a;G.add(t)}return G}
const KIND={
  dial:{body:[0xd9dde3,1,.33],band:[0x1b1e24,0,.62],w:1.3},
  slim:{body:[0x7c8593,1,.27],band:[0xdc6a4a,0,.6],w:1.26},
  ring:{body:[0x3a414d,1,.28],band:[0xf2b200,0,.58],w:1.22},
};
function watch(kind){const k=KIND[kind],body=new THREE.Group(),ring=new THREE.Group(),m=mat(...k.body);
  const st=strap(k.w,mat(...k.band),kind==='dial'?.85:1.12);body.add(st);let zs=.2;
  if(kind==='dial'){body.add(slab(2.38,2.38,.34,.78,m,.11));ring.add(toothed(mat(0x23272e,.9,.33),0xf2f4f7));for(const y of[.42,-.42]){const b=slab(.13,.36,.16,.06,m,.04);b.position.set(1.215,y,0);body.add(b)}zs=.225}
  else{for(const s of[1,-1]){const l=slab(k.w+.16,.5,.24,.14,m,.07);l.position.set(0,s*.98,-.1);body.add(l)}
    if(kind==='slim'){body.add(lathe([[.2,-.18],[.92,-.18],[1.05,-.1],[1.095,.02],[1.07,.13],[1.0,.2],[.955,.205],[.94,.18]],m));const c=slab(.14,.2,.2,.05,m,.03);c.position.set(1.14,.0,0);body.add(c)}
    else{body.add(lathe([[.2,-.2],[.95,-.2],[1.1,-.1],[1.15,.03],[1.11,.14],[1.04,.19],[.95,.19]],m));ring.add(lathe([[.945,.17],[.965,.235],[1.01,.265],[1.06,.235],[1.085,.17]],mat(0xffca25,.35,.28,{clearcoat:1,clearcoatRoughness:.1})));for(const y of[.4,-.4]){const b=slab(.14,.3,.16,.06,m,.04);b.position.set(1.12,y,0);b.rotation.z=y*.9;body.add(b)}}}
  const g=new THREE.Mesh(new THREE.CircleGeometry(.957,200),new THREE.MeshBasicMaterial({color:0x050607}));g.position.z=zs;body.add(g);
  body.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});ring.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});g.castShadow=false;
  // screen radius as a share of the picture's width, for the CSS
  const p=new THREE.Vector3(.93,0,zs).project(cam);return{body,ring,screen:p.x}}
window.go=async(kind,part)=>{S.clear();S.add(key,fill);cam.updateMatrixWorld();const w=watch(kind);
  if(part!=='ring')S.add(w.body);if(part!=='body')S.add(w.ring);R.render(S,cam);return [R.domElement.toDataURL('image/png'),w.screen]};
