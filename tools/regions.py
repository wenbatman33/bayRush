"""Contact sheet of every region: python tools/regions.py out.png [WxH] [query] [s1,s2,...]"""
import sys;from playwright.sync_api import sync_playwright
from PIL import Image
out=sys.argv[1];W,H=map(int,(sys.argv[2] if len(sys.argv)>2 else '760x460').split('x'));q=sys.argv[3] if len(sys.argv)>3 else 'webgl&q=mid';S=[float(v) for v in (sys.argv[4] if len(sys.argv)>4 else '4,45,190').split(',')];R=(sys.argv[5] if len(sys.argv)>5 else 'us,eu,as').split(',')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport={'width':W,'height':H});g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print(m.type,m.text[:400]) if m.type in('error','warning') and 'stall' not in m.text else None)
    g.goto('http://127.0.0.1:5199/?test&'+q);g.wait_for_function('window.ready||!document.getElementById("bar").offsetParent',timeout=280000)
    if not g.evaluate('!!window.ready'): print(g.evaluate('document.getElementById("loadt").textContent'));sys.exit(1)
    g.evaluate('document.getElementById("ui").style.display="none"');sheet=Image.new('RGB',((W+4)*len(S),(H+4)*len(R)))
    for j,r in enumerate(R):
        g.evaluate(f'()=>{{const G=__g;G.game.phase="menu";G.game.region="{r}";G.game.reset(9);G.game.start();G.game.crash=()=>{{}}}}')
        for i,s in enumerate(S):
            print(r,s,g.evaluate(f'()=>{{const G=__g;let n=0;while(G.player.s<{s}&&n++<9000)G.step(1);G.step(1);G.post.render();return [G.renderer.info.render.drawCalls,G.renderer.info.render.triangles,G.game.path.region(G.player.s),G.game.path.type(G.player.s)]}}'))
            g.wait_for_timeout(400);g.evaluate('__g.post.render()');g.screenshot(path='/tmp/f.png');sheet.paste(Image.open('/tmp/f.png').convert('RGB'),(i*(W+4),j*(H+4)))
    k=min(1,2000/sheet.width);sheet.resize((int(sheet.width*k),int(sheet.height*k)),Image.LANCZOS).save(out);b.close()
