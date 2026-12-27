// node make.js : reads screens/*.png, writes out/. One picture: node make.js 2-inbox
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),{execFileSync}=require('child_process');
process.chdir(__dirname);const cfg=JSON.parse(fs.readFileSync('pictures.json')),only=process.argv[2];
execFileSync('npx',['esbuild','watch3d.js','--bundle','--format=iife','--global-name=store','--outfile=bundle.js','--log-level=error']);
const srv=http.createServer((q,r)=>fs.readFile(path.join(__dirname,path.normalize('/'+q.url.split('?')[0])),(e,b)=>{r.writeHead(e?404:200,{'content-type':q.url.endsWith('.js')?'text/javascript':q.url.endsWith('.png')?'image/png':'text/html'});r.end(b)}));
srv.listen(0,async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const pg=await b.newPage({viewport:{width:1400,height:3000}});pg.on('pageerror',e=>console.log('ERR',e.message));await pg.goto(`http://localhost:${srv.address().port}/index.html`);
fs.mkdirSync('out/phone',{recursive:true});fs.mkdirSync('out/watch',{recursive:true});
const save=async f=>{await pg.locator('#p').screenshot({path:'/tmp/_s.png'});execFileSync('ffmpeg',['-v','error','-y','-i','/tmp/_s.png','-pix_fmt','rgb24',f])};
for(const o of cfg.phone)if(!only||only===o.name){await pg.evaluate(o=>phone(o,1080,1920),o);await save(`out/phone/${o.name}.png`)}
if(!only||only==='feature'){await pg.evaluate(()=>feature());await save('out/feature-graphic.png')}
if(!only)cfg.watch.forEach((n,i)=>execFileSync('ffmpeg',['-v','error','-y','-i',`screens/${n}.png`,'-pix_fmt','rgb24',`out/watch/${i+1}-${n.replace('store-watch-','')}.png`]));
await b.close();srv.close()});
