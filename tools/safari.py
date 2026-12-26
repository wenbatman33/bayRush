"""Run the game in WebKit (Safari's engine) as an iPhone, through the real loop. usage: python3 tools/safari.py <url> out.png"""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    import os;px=os.environ.get('HTTPS_PROXY');b=p.webkit.launch(proxy={'server':px} if px and 'localhost' not in sys.argv[1] else None);c=b.new_context(**p.devices['iPhone 15 Pro']);g=c.new_page()
    g.on('console',lambda m:print(m.type,m.text[:500]) if m.type in('error','warning') else 0);g.on('pageerror',lambda e:print('PAGEERR',str(e)[:900]))
    g.goto(sys.argv[1]);print(g.evaluate("[!!navigator.gpu,!!document.createElement('canvas').getContext('webgl2'),navigator.userAgent]"))
    try: g.wait_for_function('window.ready',timeout=100000)
    except Exception as e: print('NOT READY')
    g.wait_for_timeout(2000);g.screenshot(path=sys.argv[2].replace('.','_menu.'))
    if g.locator('#go').is_visible(): g.tap('#go');g.wait_for_timeout(15000)
    print(g.evaluate("window.__g?[__g.game.phase,__g.player.s,__g.gpu,__g.tier]:document.getElementById('loadt').textContent"));g.screenshot(path=sys.argv[2]);b.close()
