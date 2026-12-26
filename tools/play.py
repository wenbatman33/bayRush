"""Headless playtest: python play.py '<query>' WxH out_prefix '<js returning after setup>' ..."""
import sys,time
from playwright.sync_api import sync_playwright
q,wh,out,*js=sys.argv[1:];W,H=map(int,wh.split('x'))
with sync_playwright() as p:
    a=['--no-sandbox','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']
    if 'webgl' not in q: a+=['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan']
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=a);g=b.new_page(viewport={'width':W,'height':H});seen=set()
    def log(m):
        t=m.text[:420]
        if m.type in('error','warning') and 'GPU stall' not in t and t[:90] not in seen: seen.add(t[:90]);print(m.type,t)
    g.on('console',log);g.on('pageerror',lambda e:print('PAGEERR',str(e)[:700]))
    t=time.time();g.goto('http://localhost:5199/?test&'+q)
    try: g.wait_for_function('window.ready',timeout=240000)
    except Exception as e: print('NOT READY',str(e)[:100]);g.screenshot(path=out+'_fail.png');sys.exit(1)
    print('ready %.1fs'%(time.time()-t),'webgpu',g.evaluate('__g.gpu'),g.evaluate('__g.tier'))
    for i,s in enumerate(js):
        t=time.time();r=g.evaluate('async()=>{'+s+';await new Promise(r=>setTimeout(r,1500));__g.post.render();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));__g.post.render();window.__shot=document.getElementById("c").toDataURL("image/png");return [__g.game.phase,Math.round(__g.player.s),Math.round(__g.game.score),__g.renderer.info.render.drawCalls,__g.renderer.info.render.triangles]}');print(i,r,'%.1fs'%(time.time()-t));g.screenshot(path=f'{out}_{i}.png',timeout=120000);open(f'{out}_{i}_c.png','wb').write(__import__('base64').b64decode(g.evaluate('window.__shot').split(',')[1]))
    b.close()
