"""Workstream C smoke test: consequence labs + district / mission views.
Run: python3 tests/c.py   (serves the repo root on a free port, drives Chromium at 390 and 1366 px)
Screenshots: tests/shots/c-*.png. Fails on any console error or page error."""
import os, sys, socket, subprocess, time, json, contextlib
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots')
os.makedirs(SHOTS, exist_ok=True)
LABS = ['link-1', 'link-2', 'safe-1', 'safe-2', 'safe-3', 'slot-1', 'slot-2', 'hunt-1', 'hunt-2', 'boss']
SIZES = {'390': (390, 844), '1366': (1366, 900)}
ONLY = os.environ.get('C_ONLY')  # e.g. "hunt-1"


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


errors = []
fails = []


def check(cond, msg):
    if not cond:
        fails.append(msg); print('  FAIL', msg)


def wait_idle(page, ms=8000):
    page.wait_for_function('() => window.__ctl && !window.__ctl.state.busy', timeout=ms)


def run_lab(page, base, mid, size):
    tag = '%s-%s' % (mid, size)
    page.goto(base + '/tests/c-harness.html?lab=' + mid)
    page.wait_for_selector('.ql')
    L = page.evaluate('window.__lab')
    typ = L['type']
    n = len(L['orders']) if typ == 'link' else len(L['options'])
    correct = L['orders'].index(L['answer']) if typ == 'link' else [i for i, o in enumerate(L['options']) if o.get('correct')][0]
    gates = L['gates']
    # --- 1. a wrong commit straight away (before any gate)
    removed_first = set(gates[0].get('removes') or [])
    wrong = [i for i in range(n) if i != correct and i not in removed_first][-1]
    if typ == 'link':
        for letter in L['orders'][wrong]:
            page.click('.ql-pool [data-card="%s"]' % letter)
            page.wait_for_timeout(60)
    else:
        page.click('.ql-stage [data-opt="%d"]' % wrong)
    page.wait_for_selector('[data-result="wrong"]', timeout=10000)
    wait_idle(page)
    txt = page.inner_text('[data-result="wrong"]')
    check('Caught by' in txt, tag + ': wrong commit names the step')
    page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-wrong.png' % tag), full_page=True)
    page.click('[data-act="retry"]')
    page.wait_for_selector('.ql-gate[data-gate]')
    # --- 2. guided: walk every gate
    for gi, g in enumerate(gates):
        page.wait_for_function('(gi) => window.__ctl.state.gi === gi && !window.__ctl.state.busy', arg=gi, timeout=10000)
        page.wait_for_selector('.ql-gate[data-gate="%s"]' % g['step'])
        if typ == 'hunt' and g['step'] == 'U' and L.get('keywords'):
            ks = page.evaluate("() => [...new Set([...document.querySelectorAll('.ql-qw')].map(e => +e.dataset.k).filter(k => k >= 0))]")
            check(len(ks) >= min(2, len(L['keywords'])), tag + ': keywords found in question %s' % ks)
            page.click('.ql-qw[data-k="-1"] >> nth=0')  # a non-key word: gentle nudge
            for k in ks:
                page.click('.ql-qw[data-k="%d"] >> nth=0' % k)
                page.wait_for_timeout(120)
            page.wait_for_selector('.ql-choices', timeout=5000)
            if gi == 1 and size == '390':
                page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-underline.png' % tag), full_page=False)
        if typ == 'hunt' and g['step'] == 'T' and L.get('proof'):
            page.click('.ql-sen:not(:has(.ql-proof)) >> nth=0')
            page.click('.ql-sen:has(.ql-proof)')
            page.wait_for_selector('.ql-choices', timeout=5000)
        rm = g.get('removes') or []
        if rm and all(page.evaluate('(i) => !!window.__ctl.state.out[i]', i) for i in rm):
            check(page.locator('.ql-already').count() == 1, tag + ': gate %s says its option is already crossed out' % g['step'])
            if size == '390':
                page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-already.png' % tag), full_page=False)
        choices = g.get('choices') or [{'correct': True}]
        ci = [i for i, c in enumerate(choices) if c.get('correct')][0]
        wrong_ci = [i for i, c in enumerate(choices) if not c.get('correct')]
        if gi == 0 and wrong_ci:
            page.click('.ql-choice[data-ci="%d"]' % wrong_ci[0])
            page.wait_for_selector('.ql-note.is-bad')
        page.click('.ql-choice[data-ci="%d"]' % ci)
        if typ == 'hunt' and g['step'] == 'N':
            targets = [i for i in (g.get('removes') or []) if not page.evaluate('(i) => !!window.__ctl.state.out[i]', i)]
            for ti, i in enumerate(targets):
                fake = L['options'][i]['fake']
                page.click('.ql-hopt[data-opt="%d"]' % i)
                page.wait_for_selector('.ql-menu')
                if ti == 0:
                    other = [f for f in ['not-there', 'twisted', 'too-big', 'off-question'] if f != fake][0]
                    page.click('.ql-menu .ql-mstamp[data-fake="%s"]' % other)
                    page.wait_for_selector('.ql-note.is-bad')
                    check(not page.evaluate('(i) => !!window.__ctl.state.out[i]', i), tag + ': wrong stamp bounces')
                    page.click('.ql-hopt[data-opt="%d"]' % i)
                    page.wait_for_selector('.ql-menu')
                page.click('.ql-menu .ql-mstamp[data-fake="%s"]' % fake)
                page.wait_for_timeout(200)
                check(page.evaluate('(i) => !!window.__ctl.state.out[i]', i), tag + ': correct stamp crosses out option %d' % i)
                if size == '390' and ti == 0:
                    page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-stamp.png' % tag), full_page=False)
        if gi == 1:
            page.wait_for_timeout(700)
            page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-guided.png' % tag), full_page=(size == '1366'))
    page.wait_for_function('(n) => window.__ctl.state.gi === n && !window.__ctl.state.busy', arg=len(gates), timeout=10000)
    left = page.evaluate('() => { const s = window.__ctl.state; const r = []; for (let i = 0; i < %d; i++) if (!s.out[i]) r.push(i); return r; }' % n)
    check(left == [correct], tag + ': guided gates leave only the key (left=%s, key=%s)' % (left, correct))
    # --- 3. right commit
    page.click('[data-act="commit"]')
    page.wait_for_selector('[data-result="solved"]', timeout=10000)
    # an explore tap during the check animation must not be lost (queued)
    early = [i for i in range(n) if i != correct and not page.evaluate('(i) => !!window.__ctl.state.seen[i]', i)]
    if early:
        page.click('.ql-seen-chip[data-seen="%d"]' % early[0])
    wait_idle(page)
    if early:
        page.wait_for_function('(i) => window.__ctl.state.seen[i] && !window.__ctl.state.busy', arg=early[0], timeout=10000)
        check(True, '')
        page.wait_for_selector('[data-result="explore"]')
        wait_idle(page)
    page.wait_for_timeout(1800)
    page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-solved.png' % tag), full_page=True)
    st = page.evaluate('window.__ctl.state')
    if size == '390':
        sheet = page.evaluate("(() => { const c = document.querySelector('.ql-coach'); return c ? c.getBoundingClientRect().height : 0; })()")
        check(sheet <= 844 * 0.45, tag + ': coach sheet height %d <= 45%% of screen' % sheet)
    check(st['solved'] and not st['firstTry'], tag + ': solved, not first try')
    # --- 4. explore every option
    for i in range(n):
        if page.evaluate('(i) => !!window.__ctl.state.seen[i]', i):
            continue
        page.click('.ql-seen-chip[data-seen="%d"]' % i)
        page.wait_for_selector('[data-result="explore"]', timeout=10000)
        wait_idle(page)
    page.wait_for_timeout(400)
    awards = page.evaluate('__log.awards')
    check(any(a[1] == 'lab-explore' for a in awards), tag + ': +10 explore award given (%s)' % awards)
    check(page.locator('.ql-allseen').count() == 1, tag + ': all-seen banner')
    page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-explore.png' % tag), full_page=True)
    exam = page.inner_text('.ql-exam')
    check('paper and pencil' in exam, tag + ': exam reminder line')
    page.click('[data-act="finish"]')
    done = page.evaluate('window.__done')
    check(done and done['solved'] and done['seen'] == n, tag + ': onDone result %s' % done)
    # no sideways scroll
    sw = page.evaluate('document.documentElement.scrollWidth')
    check(sw <= SIZES[size][0] + 1, tag + ': no sideways scroll (%s)' % sw)


def solve_lab_in_mission(page):
    L = page.evaluate("() => { const id = location.hash.split('/')[1]; return QUEST.missions[id].lab; }")
    if L['type'] == 'link':
        idx = L['orders'].index(L['answer'])
    else:
        idx = [i for i, o in enumerate(L['options']) if o.get('correct')][0]
    page.click('.ql-stage [data-opt="%d"]' % idx)
    page.wait_for_selector('[data-result="solved"]', timeout=10000)
    page.wait_for_timeout(2500)
    page.click('[data-act="finish"]')


def run_views(page, base, size):
    tag = size
    page.goto(base + '/tests/c-harness.html#district/link')
    page.wait_for_selector('.qm-district')
    page.wait_for_timeout(600)
    page.screenshot(path=os.path.join(SHOTS, 'c-district-link-%s.png' % tag), full_page=True)
    check(page.locator('.qm-mcard').count() == 2, tag + ': link district shows 2 missions')
    page.click('.qm-mcard[data-mission="link-1"]')
    page.wait_for_selector('.qm-mission')
    page.wait_for_timeout(1800)
    page.screenshot(path=os.path.join(SHOTS, 'c-mission-story-%s.png' % tag), full_page=False)
    page.click('[data-act="skip"]')
    page.click('.qm-chat-foot [data-act="next"]')
    page.wait_for_selector('.qm-learn')
    cards = page.locator('.qm-flip')
    check(cards.count() == 4, tag + ': 4 learn cards')
    check(page.is_disabled('.qm-nextbar [data-act="next"]'), tag + ': lab locked until all read')
    for i in range(cards.count()):
        cards.nth(i).click()
        page.wait_for_timeout(150)
    page.wait_for_timeout(700)
    page.screenshot(path=os.path.join(SHOTS, 'c-mission-learn-%s.png' % tag), full_page=True)
    page.click('.qm-nextbar [data-act="next"]')
    page.wait_for_selector('.ql')
    solve_lab_in_mission(page)
    page.wait_for_selector('[data-act="practice-done"]')
    page.screenshot(path=os.path.join(SHOTS, 'c-mission-practice-%s.png' % tag), full_page=False)
    page.click('[data-act="practice-done"]')
    page.wait_for_selector('.qm-reward')
    page.wait_for_timeout(2600)
    page.screenshot(path=os.path.join(SHOTS, 'c-mission-reward-%s.png' % tag), full_page=False)
    ms = page.evaluate('Q.S.missions["link-1"]')
    check(all(ms.get(p) for p in ['story', 'learn', 'lab', 'practice']), tag + ': all 4 parts recorded %s' % ms)
    check('link-leader' in page.evaluate('__log.cards'), tag + ': mission card given')
    nxt = page.inner_text('[data-act="next-mission"]')
    check('Next pairs' in nxt or 'link-2' in nxt or 'Pairs' in nxt or 'pairs' in nxt, tag + ': next mission button -> link-2 (%s)' % nxt)
    page.click('[data-act="next-mission"]')
    page.wait_for_function('location.hash === "#mission/link-2"')
    # finish link-2 quickly to test the district "hooks" card
    page.wait_for_selector('[data-act="skip"]'); page.click('[data-act="skip"]'); page.click('.qm-chat-foot [data-act="next"]')
    for i in range(page.locator('.qm-flip').count()):
        page.locator('.qm-flip').nth(i).click()
    page.click('.qm-nextbar [data-act="next"]')
    page.wait_for_selector('.ql'); solve_lab_in_mission(page)
    page.wait_for_selector('[data-act="practice-done"]'); page.click('[data-act="practice-done"]')
    page.wait_for_selector('.qm-reward')
    check('hooks' in page.evaluate('__log.cards'), tag + ': hooks card when all LINK missions done')
    nxt = page.inner_text('[data-act="next-mission"]')
    check('Bubble' in nxt or 'safe' in nxt.lower(), tag + ': after link-2 next is safe-1 (%s)' % nxt)
    # district outro + next stop
    page.goto(base + '/tests/c-harness.html#district/link')
    page.wait_for_selector('.qm-district')
    page.evaluate('() => { Q.S = Q.S; }')
    # (state lives in the page; reload lost it, so set it again)
    page.evaluate("() => { ['link-1','link-2'].forEach(id => Q.S.missions[id] = {story:1,learn:1,lab:1,practice:1,stars:55}); Q.rerender(); }")
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(SHOTS, 'c-district-link-done-%s.png' % tag), full_page=True)
    check(page.locator('.qm-nextbar').count() == 1, tag + ': outro + next stop shown')
    # safe district: boss locked, then unlocked
    page.goto(base + '/tests/c-harness.html#district/safe')
    page.wait_for_selector('.qm-boss.is-locked')
    page.evaluate("() => { ['safe-1','safe-2','safe-3'].forEach(id => Q.S.missions[id] = {story:1,learn:1,lab:1,practice:1,stars:40}); Q.rerender(); }")
    page.wait_for_selector('.qm-boss:not(.is-locked)')
    page.screenshot(path=os.path.join(SHOTS, 'c-district-safe-boss-%s.png' % tag), full_page=True)
    page.click('[data-act="boss"]')
    page.wait_for_selector('.qm-sheet .ql')
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(SHOTS, 'c-boss-open-%s.png' % tag), full_page=False)
    B = page.evaluate("QUEST.districts.filter(d => d.boss)[0].boss")
    k = [i for i, o in enumerate(B['options']) if o.get('correct')][0]
    page.click('.qm-sheet .ql-stage [data-opt="%d"]' % k)
    page.wait_for_selector('.qm-sheet [data-result="solved"]', timeout=10000)
    page.wait_for_timeout(2500)
    page.click('.qm-sheet [data-act="finish"]')
    page.wait_for_selector('.qm-sheet', state='detached')
    check('six-signs' in page.evaluate('__log.cards'), tag + ': six-signs card after safe boss')
    # exam district
    page.goto(base + '/tests/c-harness.html#district/exam')
    page.wait_for_selector('[data-act="exam"]')
    page.screenshot(path=os.path.join(SHOTS, 'c-district-exam-%s.png' % tag), full_page=True)
    for d in ['safe', 'slot', 'hunt']:
        page.goto(base + '/tests/c-harness.html#district/' + d)
        page.wait_for_selector('.qm-district')
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(SHOTS, 'c-district-%s-%s.png' % (d, tag)), full_page=False)
        sw = page.evaluate('document.documentElement.scrollWidth')
        check(sw <= SIZES[size][0] + 1, tag + ': district %s no sideways scroll (%s)' % (d, sw))


def run_real(page, base, size):
    """Integration: the real index.html with core.js, practice.js and World3D (guest mode)."""
    tag = 'real-' + size
    page.goto(base + '/index.html?guest=1#district/link')
    page.wait_for_selector('.qm-district', timeout=15000)
    page.wait_for_timeout(2500)
    page.screenshot(path=os.path.join(SHOTS, 'c-%s-district.png' % tag), full_page=False)
    page.wait_for_function('window.World3D && World3D.ready', timeout=20000)
    page.wait_for_timeout(800)
    if page.evaluate('!!World3D.webgl'):
        check(page.locator('.qm-hero canvas').count() >= 1, tag + ': district upgraded to the 3D header after world3d-ready')
    else:
        print('  (no WebGL here: illustrated fallback kept)')
    # opened directly / refreshed
    page.reload()
    page.wait_for_selector('.qm-district', timeout=15000)
    page.wait_for_function('window.World3D && World3D.ready', timeout=20000)
    page.wait_for_timeout(1500)
    if page.evaluate('!!World3D.webgl'):
        check(page.locator('.qm-hero canvas').count() >= 1 and page.locator('.qm-hero .qm-fallback').count() == 0, tag + ': refreshed district shows 3D')
    page.screenshot(path=os.path.join(SHOTS, 'c-%s-district-3d.png' % tag), full_page=False)
    page.click('.qm-mcard[data-mission="link-1"]')
    page.wait_for_selector('[data-act="skip"]')
    page.click('[data-act="skip"]'); page.click('.qm-chat-foot [data-act="next"]')
    page.wait_for_selector('.qm-learn')
    for i in range(page.locator('.qm-flip').count()):
        page.locator('.qm-flip').nth(i).click()
    page.click('.qm-nextbar [data-act="next"]')
    page.wait_for_selector('.ql')
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(SHOTS, 'c-%s-lab.png' % tag), full_page=False)
    solve_lab_in_mission(page)
    page.wait_for_timeout(1200)
    page.screenshot(path=os.path.join(SHOTS, 'c-%s-practice.png' % tag), full_page=False)
    st = page.evaluate('Q.S.missions["link-1"]')
    check(st and st.get('lab') and st.get('learn') and st.get('story'), tag + ': real core recorded story/learn/lab %s' % st)
    check(page.evaluate('Q.S.stars') >= 15, tag + ': stars awarded in real core (%s)' % page.evaluate('Q.S.stars'))
    check(page.locator('.qm-ph').count() == 0, tag + ': real practice runner mounted')


def main():
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = 'http://127.0.0.1:%d' % port
    time.sleep(0.8)
    try:
        with sync_playwright() as p:
            br = p.chromium.launch()
            for size, (w, hgt) in SIZES.items():
                ctx = br.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=1)
                page = ctx.new_page()
                page.on('console', lambda m, s=size: (m.type == 'error' and not ('fonts.g' in (m.location or {}).get('url', '') or 'Failed to load resource' in m.text)) and errors.append('[%s] console: %s' % (s, m.text)))
                page.on('pageerror', lambda e, s=size: errors.append('[%s] pageerror: %s' % (s, e)))
                for mid in LABS:
                    if ONLY and mid != ONLY:
                        continue
                    print('lab', mid, size)
                    try:
                        run_lab(page, base, mid, size)
                    except Exception as e:
                        fails.append('%s-%s: exception %s' % (mid, size, str(e).splitlines()[0]))
                        print('  EXC', e)
                        page.screenshot(path=os.path.join(SHOTS, 'c-lab-%s-%s-ERROR.png' % (mid, size)), full_page=True)
                if not ONLY or ONLY == 'views':
                    print('views', size)
                    try:
                        run_views(page, base, size)
                    except Exception as e:
                        fails.append('views-%s: exception %s' % (size, str(e).splitlines()[0]))
                        print('  EXC', e)
                        page.screenshot(path=os.path.join(SHOTS, 'c-views-%s-ERROR.png' % size), full_page=True)
                if (not ONLY or ONLY == 'real') and os.path.exists(os.path.join(ROOT, 'index.html')):
                    print('real app', size)
                    try:
                        run_real(page, base, size)
                    except Exception as e:
                        fails.append('real-%s: exception %s' % (size, str(e).splitlines()[0]))
                        print('  EXC', e)
                        page.screenshot(path=os.path.join(SHOTS, 'c-real-%s-ERROR.png' % size), full_page=True)
                ctx.close()
            br.close()
    finally:
        srv.terminate()
    for e in errors:
        print('ERROR', e)
    print('\n%d failures, %d console errors' % (len(fails), len(errors)))
    for f in fails:
        print(' -', f)
    sys.exit(1 if fails or errors else 0)


if __name__ == '__main__':
    main()
