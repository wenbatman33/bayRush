import base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);g=b.new_page();g.on('pageerror',lambda e:print(e))
    g.goto('http://localhost:5199/tools/trees.html');g.wait_for_function('window.ready',timeout=60000);r=g.evaluate('make()');print(r['info']);open('/tmp/trees.glb','wb').write(base64.b64decode(r['b']));b.close()
