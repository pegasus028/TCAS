#!/usr/bin/env python3
"""Workstream B smoke test: 3D city (js/world3d.js) + illustrated fallback (js/world-fallback.js).

Runs headless Chromium with SwiftShader WebGL against tests/b-harness.html served by
`python3 -m http.server` from the repo root. Fails on any console error / page error.
Screenshots -> tests/shots/b-*.png at 1366x768 and 390x844.
Usage: python3 tests/b.py [--quick]   (--quick = HQ + one focus only)
"""
import os, socket, subprocess, sys, time, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots')
os.makedirs(SHOTS, exist_ok=True)
ARGS = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
FOCI = ['hq', 'link', 'safe', 'slot', 'hunt', 'exam']
QUICK = '--quick' in sys.argv
fails = []
notes = []


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def check(cond, msg):
    (notes if cond else fails).append(('ok   ' if cond else 'FAIL ') + msg)
    print(('ok   ' if cond else 'FAIL ') + msg, flush=True)


def watch(page, tag):
    errs = []
    page.on('console', lambda m: errs.append(f'[{tag}] console.{m.type}: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append(f'[{tag}] pageerror: {e}'))
    return errs


def wait_ready(page):
    page.wait_for_function('window.__ready === true', timeout=60000)


def run():
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = f'http://127.0.0.1:{port}/tests/b-harness.html'
    time.sleep(0.6)
    all_errs = []
    perf = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=ARGS)
            for (w, h) in [(1366, 768), (390, 844)]:
                ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
                page = ctx.new_page(); errs = watch(page, f'{w}')
                page.goto(base + '?focus=hq'); wait_ready(page)
                page.wait_for_function('World3D.stats().webgl && World3D.stats().triangles > 0', timeout=60000)
                page.wait_for_timeout(2500)
                st = page.evaluate('World3D.stats()')
                perf[f'{w}x{h}'] = st
                check(st['webgl'] and not st['fallback'], f'{w}: WebGL renderer active')
                check(st['triangles'] <= 120000, f"{w}: triangles {st['triangles']} <= 120k")
                check(st['pixelRatio'] <= 2, f"{w}: pixel ratio {st['pixelRatio']} <= 2")
                page.screenshot(path=os.path.join(SHOTS, f'b-hq-{w}.png'))
                # labels present & on screen
                vis = page.evaluate("[...document.querySelectorAll('.w3d-pill')].filter(b=>!b.classList.contains('dim')).map(b=>b.dataset.id)")
                check(len(vis) >= 4, f'{w}: HQ shows landmark labels {vis}')
                # pick by clicking the 3D building (raycast)
                for lid in (['slot', 'exam'] if not QUICK else ['slot']):
                    pt = page.evaluate(f"__h.project('{lid}','hit')")
                    box = page.locator('#mapA').bounding_box()
                    page.evaluate("World3D.setFocus('hq')") if False else None
                    before = len(page.evaluate('__picks'))
                    # pause the orbit drift between measuring and clicking: click immediately
                    page.mouse.click(box['x'] + pt['x'], box['y'] + pt['y'])
                    page.wait_for_timeout(150)
                    picks = page.evaluate('__picks')
                    check(len(picks) > before and picks[-1] == lid, f'{w}: canvas tap picks {lid} (got {picks[before:]})')
                    page.wait_for_timeout(200)
                    tip = page.evaluate("document.querySelector('.w3d-tip').classList.contains('show')")
                    check(tip, f'{w}: floating label shown after tap on {lid}')
                    page.evaluate("World3D.setFocus('hq')"); page.wait_for_function('!World3D.stats().flying', timeout=40000)
                # pick via label pill (keyboard-accessible button)
                page.evaluate("World3D.setFocus('hq')"); page.wait_for_function('!World3D.stats().flying', timeout=40000)
                pid = page.evaluate("(document.querySelector('.w3d-pill:not(.dim)[data-id=hunt]') || document.querySelector('.w3d-pill:not(.dim)')).dataset.id")
                page.locator(f'.w3d-pill[data-id="{pid}"]').focus(); page.keyboard.press('Enter')
                check(page.evaluate('__picks')[-1] == pid, f'{w}: label button (keyboard Enter) picks {pid}')
                # every focus preset
                for f in (FOCI if not QUICK else ['hq', 'hunt']):
                    page.click(f'#bar [data-f="{f}"]')
                    page.wait_for_timeout(300)
                    try:
                        page.wait_for_function(f"World3D.stats().focus === '{f}' && !World3D.stats().flying", timeout=40000)
                    except Exception:
                        pass
                    page.wait_for_timeout(400)
                    st = page.evaluate('World3D.stats()')
                    check(st['focus'] == f and not st['flying'], f'{w}: focus {f} reached')
                    page.screenshot(path=os.path.join(SHOTS, f'b-{f}-{w}.png'))
                    if f == 'hunt' and w == 1366:
                        # hover tooltip with signal %
                        pt = page.evaluate("__h.project('hunt','hit')"); box = page.locator('#mapA').bounding_box()
                        page.mouse.move(box['x'] + pt['x'], box['y'] + pt['y']); page.wait_for_timeout(250)
                        txt = page.evaluate("document.querySelector('.w3d-tip').textContent")
                        check('Newsroom Tower' in txt and '%' in txt, f'{w}: hover label "{txt[:50]}"')
                        page.mouse.move(2, 300)
                # signals: all 100 → beams
                page.click('#bar [data-f="hq"]'); page.click('#all100'); page.wait_for_function('!World3D.stats().flying', timeout=40000); page.wait_for_timeout(1500)
                page.screenshot(path=os.path.join(SHOTS, f'b-hq-all100-{w}.png'))
                page.click('#all0'); page.wait_for_timeout(2500)
                page.screenshot(path=os.path.join(SHOTS, f'b-hq-all0-{w}.png'))
                # remount on second canvas: old context released, only one alive
                page.click('#swap'); page.wait_for_timeout(1500)
                r = page.evaluate("""(() => { const a = document.getElementById('mapA'); const gl = a.getContext('webgl2');
                    return { oldLost: !gl || gl.isContextLost(), layers: document.querySelectorAll('.w3d-layer').length, s: World3D.stats() }; })()""")
                check(r['oldLost'] and r['layers'] == 1 and r['s']['webgl'], f'{w}: remount on new canvas (old context released, 1 overlay) {r["layers"]}')
                page.click('#swap'); page.wait_for_timeout(1500)
                r = page.evaluate("({ s: World3D.stats(), layers: document.querySelectorAll('.w3d-layer').length, c: document.querySelectorAll('canvas.map').length })")
                check(r['s']['webgl'] and r['layers'] == 1 and r['c'] == 2, f'{w}: remount back onto the first canvas works')
                # pause when offscreen
                page.evaluate("document.getElementById('stageA').style.display='none'"); page.wait_for_timeout(600)
                check(not page.evaluate('World3D.stats().running'), f'{w}: render loop pauses when canvas is hidden/offscreen')
                page.evaluate("document.getElementById('stageA').style.display=''"); page.wait_for_timeout(600)
                check(page.evaluate('World3D.stats().running'), f'{w}: render loop resumes when visible again')
                # fps sample (SwiftShader = CPU rendering, so this is a floor, not a laptop number)
                page.wait_for_timeout(1500)
                perf[f'{w}x{h}']['fps_swiftshader'] = page.evaluate('World3D.stats().fps')
                page.evaluate('World3D.destroy()')
                check(page.evaluate("document.querySelectorAll('.w3d-layer').length") == 0, f'{w}: destroy() removes overlay')
                all_errs += errs
                ctx.close()

                # header-strip use (district page)
                if w == 1366 and not QUICK:
                    ctx = browser.new_context(viewport={'width': w, 'height': h})
                    page = ctx.new_page(); errs = watch(page, 'header')
                    for f in ['link', 'safe', 'slot', 'hunt', 'exam']:
                        page.goto(base + f'?header=1&focus={f}'); wait_ready(page)
                        page.wait_for_function('World3D.stats().triangles > 0', timeout=60000); page.wait_for_timeout(1200)
                        page.locator('#stageA').screenshot(path=os.path.join(SHOTS, f'b-header-{f}.png'))
                    all_errs += errs; ctx.close()
                if w == 390 and not QUICK:
                    ctx = browser.new_context(viewport={'width': w, 'height': h})
                    page = ctx.new_page(); errs = watch(page, 'header390')
                    page.goto(base + '?header=1&focus=safe'); wait_ready(page)
                    page.wait_for_function('World3D.stats().triangles > 0', timeout=60000); page.wait_for_timeout(1200)
                    page.locator('#stageA').screenshot(path=os.path.join(SHOTS, 'b-header-safe-390.png'))
                    all_errs += errs; ctx.close()

                # reduced motion → illustrated fallback
                ctx = browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce')
                page = ctx.new_page(); errs = watch(page, f'{w}-reduced')
                page.goto(base + '?focus=hq'); wait_ready(page); page.wait_for_timeout(400)
                st = page.evaluate('World3D.stats()')
                check(st['fallback'] and not st['webgl'], f'{w}: reduced motion uses SVG fallback')
                n = page.evaluate("document.querySelectorAll('.wf-lm').length")
                check(n == 5, f'{w}: fallback has 5 landmarks ({n})')
                page.screenshot(path=os.path.join(SHOTS, f'b-fallback-{w}.png'))
                page.locator('.wf-lm[data-id="exam"]').click()
                check(page.evaluate('__picks')[-1:] == ['exam'], f'{w}: fallback tap picks exam')
                page.wait_for_timeout(200)
                page.screenshot(path=os.path.join(SHOTS, f'b-fallback-exam-{w}.png'))
                page.locator('.wf-lm[data-id="safe"]').focus(); page.keyboard.press('Enter')
                check(page.evaluate('__picks')[-1:] == ['safe'], f'{w}: fallback keyboard Enter picks safe')
                all_errs += errs; ctx.close()

            # early mount (before three.js has loaded) completes once it arrives
            ctx = browser.new_context(viewport={'width': 1366, 'height': 768})
            page = ctx.new_page(); errs = watch(page, 'early')
            page.goto(base + '?early=1'); wait_ready(page)
            page.wait_for_function('World3D.stats().triangles > 0', timeout=60000)
            r = page.evaluate("({ pending: window.__earlyPending, s: World3D.stats(), layers: document.querySelectorAll('.w3d-layer').length })")
            check(r['s']['webgl'] and r['layers'] == 1, f"early mount (pending={r['pending']}) renders after world3d-ready")
            all_errs += errs; ctx.close()

            # three.js CDN unreachable → fallback, no console errors
            ctx = browser.new_context(viewport={'width': 1366, 'height': 768})
            ctx.route('**/three.module.js', lambda r: r.abort())
            page = ctx.new_page(); errs = watch(page, 'offline')
            page.goto(base); wait_ready(page); page.wait_for_timeout(300)
            check(page.evaluate('World3D.stats().fallback'), 'three.js unreachable: fallback mounted')
            # the aborted request itself logs a network console error; ignore only that one
            errs = [e for e in errs if 'three.module.js' not in e and 'net::ERR_FAILED' not in e]
            all_errs += errs; ctx.close()

            # no WebGL at all → fallback
            ctx = browser.new_context(viewport={'width': 1366, 'height': 768})
            page = ctx.new_page(); errs = watch(page, 'nowebgl')
            page.goto(base + '?nowebgl=1'); wait_ready(page); page.wait_for_timeout(300)
            check(page.evaluate('World3D.stats().fallback'), 'no WebGL: fallback mounted')
            all_errs += errs; ctx.close()
            browser.close()
    finally:
        srv.terminate()
    for e in all_errs:
        fails.append('FAIL ' + e); print('FAIL', e)
    print(json.dumps(perf, indent=1))
    print(f'\n{len(notes)} passed, {len(fails)} failed')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(run())
