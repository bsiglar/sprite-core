import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
const W=1200,H=1400,Y='#FFCA25',K='#0D1117',SKY='#5CC3F5',GRN='#3FBF7A',COR='#EC7F62',WHT='#FFFFFF';
const FONT='"Inter Display",Inter,sans-serif';

// ---------- helpers
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k;
const p=(t,a,d)=>cl((t-a)/d);
const io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2, out=k=>1-Math.pow(1-k,3), inn=k=>k*k*k;
const back=(k,s=1.9)=>k<=0?0:1+(s+1)*Math.pow(k-1,3)+s*Math.pow(k-1,2);
const el=k=>k<=0?0:k>=1?1:Math.pow(2,-9*k)*Math.sin((k*8-.75)*2*Math.PI/3)+1;
const rnd=i=>{const x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x)};
const img={};const load=n=>new Promise((r,j)=>{const i=new Image();i.onload=()=>{img[n]=i;r()};i.onerror=()=>j(n);i.src='tex/'+n+'.png'});
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,w,h,r)};
// ---------- 3D
const main=cv(W,H),g=main.getContext('2d');
const R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
R.setSize(W,H,false);R.setClearColor(0,0);R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(16,W/H,.1,100);cam.position.set(0,0,13.6);
S.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;S.environmentIntensity=.75;
const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(-4,6,8);S.add(key);
const rim=new THREE.DirectionalLight(0xffffff,1.6);rim.position.set(6,2,-3);S.add(rim);
const std=(c,m=.1,r=.5,o={})=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r,...o});
const basic=t=>new THREE.MeshBasicMaterial({map:t,toneMapped:false});
const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t};
function rshape(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI);return s}
function slab(w,h,d,r,mat,b=.05){const e=new THREE.ExtrudeGeometry(rshape(w-2*b,h-2*b,Math.max(.01,r-b)),{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:6,curveSegments:24});e.translate(0,0,-d/2+b);return new THREE.Mesh(e,mat)}
function face(w,h,r,t){const s=new THREE.ShapeGeometry(rshape(w,h,r),24),q=s.attributes.position,u=s.attributes.uv;for(let i=0;i<q.count;i++)u.setXY(i,q.getX(i)/w+.5,q.getY(i)/h+.5);return new THREE.Mesh(s,basic(t))}
function band(width,mat){ // one closed loop behind the case, tapered
  const N=90,M=20,v=[],ix=[];const a0=.62,a1=2*Math.PI-.62,Ry=1.36,Rz=1.5,th=.1;
  for(let i=0;i<=N;i++){const a=lerp(a0,a1,i/N),f=Math.min(1,Math.min(i,N-i)/26),w=lerp(width,width*.76,out(f))/2;
    const cy=Ry*Math.sin(a),cz=-1.38+Rz*Math.cos(a),ny=Math.sin(a),nz=Math.cos(a);
    for(let j=0;j<M;j++){const q=j/M*2*Math.PI,sx=Math.sign(Math.cos(q))*Math.pow(Math.abs(Math.cos(q)),.35)*w,so=Math.sign(Math.sin(q))*Math.pow(Math.abs(Math.sin(q)),.7)*th;
      v.push(sx,cy+ny*so,cz+nz*so)}}
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*M+j,b=i*M+(j+1)%M,c=a+M,d=b+M;ix.push(a,b,c,b,d,c)}
  const e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.Float32BufferAttribute(v,3));e.setIndex(ix);e.computeVertexNormals();mat.side=THREE.DoubleSide;return new THREE.Mesh(e,mat)}
function lathe(pts,mat){const e=new THREE.LatheGeometry(pts.map(q=>new THREE.Vector2(q[0],q[1])),128);e.rotateX(Math.PI/2);mat.side=THREE.DoubleSide;return new THREE.Mesh(e,mat)}
function watch({kind,body,strap,accent=0x222222}){
  const G=new THREE.Group(),c=cv(900,900),x=c.getContext('2d'),T=tex(c);
  const metal=std(body,.85,.28);
  if(kind==='bezel'){ // cushion body, toothed turning ring
    G.add(slab(2.34,2.34,.34,.72,metal,.1));
    const s=new THREE.Shape(),n=72;for(let i=0;i<=n*4;i++){const a=i/(n*4)*2*Math.PI,r=1.1+((i%4)<2?.028:0);i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}
    s.holes.push(new THREE.Path().absarc(0,0,.93,0,2*Math.PI,true));
    const ring=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.12,bevelEnabled:true,bevelSize:.02,bevelThickness:.03,bevelSegments:2,curveSegments:96}),std(accent,.8,.3));ring.position.z=.17;G.add(ring);G.ring=ring;
    for(let i=0;i<12;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(.022,i%3?.05:.09,.01),std(0xffffff,.1,.5));const a=i/12*2*Math.PI;m.position.set(1.01*Math.sin(a),1.01*Math.cos(a),.153);m.rotation.z=-a;ring.add(m)}
  }else if(kind==='sport'){ // round, coloured ring
    G.add(lathe([[0,-.2],[.95,-.2],[1.1,-.1],[1.14,.04],[1.1,.16],[.99,.22],[.95,.22]],metal));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.03,.045,16,128),std(accent,.2,.35));ring.position.z=.2;G.add(ring);G.ring=ring;
    for(const sy of[1,-1]){const l=slab(1.5,.42,.24,.12,metal,.06);l.position.set(0,sy*1,-.09);G.add(l)}
  }else{ // slim round
    G.add(lathe([[0,-.17],[.9,-.17],[1.04,-.09],[1.08,.03],[1.05,.13],[.98,.18],[.94,.18]],metal));
    for(const sy of[1,-1]){const l=slab(1.36,.36,.2,.12,metal,.06);l.position.set(0,sy*.98,-.09);G.add(l)}
  }
  const zs=kind==='bezel'?.262:kind==='sport'?.215:.185,rad=.93;
  const back0=new THREE.Mesh(new THREE.CircleGeometry(.955,96),new THREE.MeshBasicMaterial({color:0}));back0.position.z=zs-.006;G.add(back0);
  const d=new THREE.Mesh(new THREE.CircleGeometry(rad,96),basic(T));d.position.z=zs;G.add(d);
  const gl=new THREE.Mesh(new THREE.CircleGeometry(.95,96),new THREE.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.07,roughness:.05,metalness:0,envMapIntensity:2}));gl.position.z=zs+.012;G.add(gl);
  for(const s of[.36,-.36]){const b=slab(.15,.34,.15,.07,metal,.04);b.position.set(kind==='bezel'?1.2:1.12,s,0);b.rotation.z=kind==='bezel'?0:s*.9;G.add(b)}
  G.add(band(kind==='sport'?1.2:1.26,std(strap,0,.62)));
  G.x=x;G.T=T;S.add(G);G.visible=false;G.scr=f=>{x.fillStyle='#000';x.fillRect(0,0,900,900);f(x);T.needsUpdate=true};return G}

const KINDS={bezel:{kind:'bezel',body:0xd5dae2,strap:0x1c222b,accent:0x20262f},slim:{kind:'slim',body:0x323a46,strap:0xec7f62},sport:{kind:'sport',body:0x1b2028,strap:0xffca25,accent:0xffca25}};
const made={};
export function shoot(kind,image,ry=-.3,rx=.06,rz=0){
  for(const k in made)made[k].visible=false;
  const w=made[kind]??=watch(KINDS[kind]);w.visible=true;w.rotation.set(rx,ry,rz);
  w.scr(x=>x.drawImage(image,0,0,900,900));R.render(S,cam);return R.domElement.toDataURL('image/png')}
