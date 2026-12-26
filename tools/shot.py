import sys,json,asyncio
from playwright.sync_api import sync_playwright
url,js,out=sys.argv[1:4];W,H=(int(x) for x in (sys.argv[4] if len(sys.argv)>4 else '1500x900').split('x'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    g=b.new_page(viewport={'width':W,'height':H});g.on('console',lambda m:print('LOG',m.text[:300]) if m.type in('error','warning') else None);g.on('pageerror',lambda e:print('ERR',str(e)[:600]))
    g.goto(url);g.wait_for_function('window.ready',timeout=120000);print(g.evaluate(js));g.screenshot(path=out,timeout=120000);b.close()
