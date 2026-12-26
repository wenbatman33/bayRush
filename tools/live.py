"""Play the production build through its real loop (touch device, bot input) and save frames.
usage: npm run build && npx vite preview --port 5198 &  python3 tools/live.py out.png"""
import sys
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']);ims=[]
    for (w,h) in ((390,780),(1000,560)):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=w<h,is_mobile=w<h);g=c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.goto('http://localhost:5198/?webgl&bot&q=mid');g.wait_for_function('window.ready',timeout=200000);g.wait_for_timeout(2500);g.screenshot(path='/tmp/l.png');ims.append(Image.open('/tmp/l.png').convert('RGB'));(g.tap if w<h else g.click)('#go');g.wait_for_timeout(16000)
        print(g.evaluate('[__g.game.phase,__g.player.s,__g.player.gust.value]'));g.screenshot(path='/tmp/l.png');ims.append(Image.open('/tmp/l.png').convert('RGB'));c.close()
    b.close();H=560;ims=[i.resize((i.width*H//i.height,H)) for i in ims];S=Image.new('RGB',(sum(i.width for i in ims[:3]),H*1));x=0
    S=Image.new('RGB',(max(ims[0].width+ims[1].width+ims[2].width,1),H*2))
    for i in ims[:3]: S.paste(i,(x,0));x+=i.width
    S.paste(ims[3],(0,H));S.save(sys.argv[1])
