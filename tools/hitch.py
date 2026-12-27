"""量電腦高畫質（WebGPU）開頭的卡頓：載入秒數、每秒 fps、最長凍結、遊戲中才編譯的 pipeline 數。
每次會讓 shader 帶不同的極小係數，避開系統快取，等同第一次開啟；額外參數加 &warm 則測第二次開啟。
用法：python3 tools/hitch.py <標籤> <網址> [秒數] [額外網址參數，如 "&region=eu"]"""
import sys,json
from playwright.sync_api import sync_playwright
tag,url=sys.argv[1:3]; sec=int(sys.argv[3]) if len(sys.argv)>3 else 20; extra=sys.argv[4] if len(sys.argv)>4 else ''
COLD='false' if '&warm' in extra else 'true'
INIT='''(()=>{const COLD=__COLD__;const E=window.__E={pipe:[],apipe:[],mod:0,tex:[],gpu:[]};if(!window.GPUDevice)return;const P=GPUDevice.prototype;
const w=(o,n,k)=>{const f=o[n];o[n]=function(...a){const t=performance.now(),r=f.apply(this,a);E[k].push([t,performance.now()-t,a[0]?.label||'']);if(r?.then)r.then(()=>E.gpu.push(['a',performance.now(),performance.now()-t]));return r}};
w(P,'createRenderPipeline','pipe');w(P,'createRenderPipelineAsync','apipe');const m=P.createShaderModule;const K=(1-Math.random()*1e-3).toFixed(7);let hit=0;P.createShaderModule=function(a){E.mod++;let c=a.code;if(COLD){const f=c.match(/output\\.(\\w+) = /);if(f)c=c.replace(/return output;/,`output.${f[1]} = output.${f[1]} * ${K}; return output;`);const v=c.match(/varyings\\.(\\w*[Vv]ertex\\w*|builtinClipSpace) = /);if(v)c=c.replace(/return varyings;/,`varyings.${v[1]} = varyings.${v[1]} * ${K}; return varyings;`);if(c!==a.code){hit++;E.hit=hit;a={...a,code:c}}}return m.call(this,a)};w(P,'createTexture','tex');const rq=GPUAdapter.prototype.requestDevice;GPUAdapter.prototype.requestDevice=async function(...a){const d=await rq.apply(this,a);window.__dev=d;return d}})()'''
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=metal','--ignore-gpu-blocklist','--enable-unsafe-webgpu'])
    try:
        g=b.new_page(viewport={'width':1280,'height':800}); g.add_init_script(INIT.replace('__COLD__',COLD)); g.on('pageerror',lambda e:print('ERR',str(e)[:300])); g.on('console',lambda m:print(m.type,m.text[:300]) if m.type=='error' else 0)
        g.goto(url+'/?q=high&webgpu&bot'+(extra if 'region=' in extra else '&region=us'+extra)); g.wait_for_function('window.ready',timeout=60000)
        r=g.evaluate('''async sec=>{const G=__g,F=[],Q=[],t0=performance.now();const pr=[],resets=[];let busy=false;G.game.reset(5);G.game.start();let l=t0;await new Promise(r=>{const f=()=>{const n=performance.now();F.push([n-t0,n-l]);l=n;pr.push(G.renderer.getPixelRatio());if(G.game.phase==='dead'||G.game.phase==='over'){resets.push(Math.round(n-t0));G.game.reset(5);G.game.start()}if(!busy&&window.__dev){busy=true;__dev.queue.onSubmittedWorkDone().then(()=>{Q.push([n-t0,performance.now()-n]);busy=false})}n-t0<sec*1000?requestAnimationFrame(f):r()};requestAnimationFrame(f)});
          const fps=[];for(let i=0;i<sec;i++)fps.push(F.filter(x=>x[0]>=i*1000&&x[0]<i*1000+1000).length);
          const long=F.filter(x=>x[1]>50).map(x=>[Math.round(x[0]),Math.round(x[1]),E_in(x[0]-x[1],x[0])]);function E_in(a,b){return __E.pipe.filter(p=>p[0]-t0>=a&&p[0]-t0<=b).length}
          return {ready:Math.round(t0),marks:window.__marks,gpu:G.gpu,tier:G.tier,fps,long:long.slice(0,40),nlong:long.length,worst:Math.round(Math.max(...F.map(x=>x[1]))),pipeBefore:__E.pipe.filter(x=>x[0]<t0).length,pipeAfter:__E.pipe.filter(x=>x[0]>=t0).length,late:[...new Set(__E.pipe.filter(x=>x[0]>=t0).map(x=>x[2]+'@'+Math.round(x[0]-t0)))].slice(0,60),apipe:__E.apipe.length,mod:__E.mod,hit:__E.hit,resets,texAfter:__E.tex.filter(x=>x[0]>=t0).length,q:Q.filter(x=>x[1]>60).map(x=>x.map(Math.round)).slice(0,20),pr:[pr[0],pr.at(-1)],s:Math.round(G.player.s)}}''',sec)
        print(tag,f"載入 {r['ready']/1000:.1f}s｜每秒 fps {r['fps']}｜前 13 秒平均 {sum(r['fps'][:13])/len(r['fps'][:13]):.1f}｜最長凍結 {r['worst']}ms｜遊戲中編譯 {r['pipeAfter']}｜{r['gpu'],r['tier']}")
    finally: b.close()
