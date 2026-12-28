import sys, subprocess, time, socket
from playwright.sync_api import sync_playwright
s=socket.socket(); s.bind(('',0)); port=s.getsockname()[1]; s.close()
srv=subprocess.Popen(['python3','-m','http.server',str(port)],cwd='/home/claude/tcas-app',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
routes=sys.argv[1:] or ['#hq']
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for w,h in [(1366,768),(390,844)]:
        pg=b.new_page(viewport={'width':w,'height':h})
        pg.on('console', lambda m: errs.append(f'{w} {m.type}: {m.text}') if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append(f'{w} PAGEERROR {e}'))
        pg.goto(f'http://localhost:{port}/index.html?guest=1')
        pg.wait_for_timeout(2500)
        for r in routes:
            pg.evaluate(f"location.hash='{r}'"); pg.wait_for_timeout(2500)
            pg.screenshot(path=f"/home/claude/tcas-app/tests/shots/lead-{r.strip('#').replace('/','_')}-{w}.png")
    b.close()
srv.terminate()
print('\n'.join(errs[:40]) or 'no console errors')
