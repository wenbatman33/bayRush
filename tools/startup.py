"""Startup cost: number of shader programs, shader bytes and time per stage. usage: python3 tools/startup.py <url> [webkit|chrome]"""
import sys
from playwright.sync_api import sync_playwright
INIT='''(()=>{const S=window.__S={link:0,comp:0,vs:new Set(),fs:new Set(),bytes:0,tCompile:0,tLink:0,tStat:0,tex:0,tTex:0,tDraw:0,draws:0,maxU:0};const P=WebGL2RenderingContext.prototype;
const w=(n,k,f)=>{const o=P[n];P[n]=function(...a){const t=performance.now();const r=o.apply(this,a);S[k]+=performance.now()-t;f&&f(a);return r}};
w('shaderSource','tCompile',a=>{S.bytes+=a[1].length;(a[1].includes('gl_Position')?S.vs:S.fs).add(a[1])});w('compileShader','tCompile',()=>S.comp++);w('linkProgram','tLink',()=>S.link++);w('getProgramParameter','tStat');w('getUniformBlockIndex','tStat');w('getUniformLocation','tStat');w('texSubImage2D','tTex',()=>S.tex++);w('texImage2D','tTex');w('generateMipmap','tTex');w('drawElementsInstanced','tDraw',()=>S.draws++);w('drawElements','tDraw',()=>S.draws++)})()'''
with sync_playwright() as p:
    wk=len(sys.argv)>2 and sys.argv[2]=='webkit'
    b=p.webkit.launch() if wk else p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_context(viewport={'width':393,'height':660}).new_page();g.add_init_script(INIT);g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.goto(sys.argv[1]);g.wait_for_function('window.ready',timeout=90000)
    print(g.evaluate('''()=>{const S=__S,o={};for(const k in S)o[k]=S[k] instanceof Set?S[k].size:Math.round(S[k]);o.marks=window.__marks;return JSON.stringify(o)}'''));b.close()
