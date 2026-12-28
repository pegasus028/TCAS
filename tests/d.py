#!/usr/bin/env python3
"""Workstream D smoke test: practice runner, Exam Hall (paper + sprint + results + traps),
Daily Signal, Vocab Vault and the teacher console (demo mode), at 390 px and 1366 px.
Fails on any console error. Uses tests/d-harness.html (stub Q) and, if present,
the real index.html?guest=1 for an integration pass.
Run: python3 tests/d.py            (screenshots go to tests/shots/d-*.png)"""
import json, os, socket, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots')
os.makedirs(SHOTS, exist_ok=True)
EXTERNAL = ('fonts.googleapis.com', 'fonts.gstatic.com', 'script.google.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com')

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

PORT = free_port()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
BASE = 'http://127.0.0.1:%d' % PORT
time.sleep(0.6)
fails = []
def check(cond, msg):
    if not cond:
        fails.append(msg); print('  FAIL', msg)
    else:
        print('  ok  ', msg)

def new_page(browser, w, h, errors):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
    # keep tests hermetic: external fonts / backend are blocked (the console must cope)
    ctx.route('**/*', lambda route: route.abort() if any(x in route.request.url for x in EXTERNAL) else route.continue_())
    page = ctx.new_page()
    def on_console(m):
        if m.type == 'error':
            url = (m.location or {}).get('url', '') or ''
            if any(x in url for x in EXTERNAL) or '127.0.0.1:9/' in url or ('Failed to load resource' in m.text and 'ERR_FAILED' in m.text):
                return
            errors.append('%s @%s' % (m.text, url))
    page.on('console', on_console)
    page.on('pageerror', lambda e: errors.append('pageerror: %s' % e))
    return ctx, page

def answer_of(page, idx):
    return page.evaluate('i => window.__ph.items[i].answer', idx)

def practice(page, tag):
    print('[practice]', tag)
    page.goto(BASE + '/tests/d-harness.html#practice/link-1')
    page.evaluate("() => { const v = Q.views.practice; const m = v.mount; }")
    page.wait_for_selector('.pq-step')
    # expose the handle for answers
    page.evaluate("""() => { const host=document.getElementById('view'); Q.views.practice.unmount(); host.innerHTML='';
      const w=document.createElement('div'); w.className='study-host'; w.style.padding='12px'; host.appendChild(w);
      window.__ph = QPractice.mount(w, Object.assign({missionId:'link-1'}, QUEST.missions['link-1'].practice), {onDone: r => { window.__done = r; }}); }""")
    n = page.evaluate('window.__ph.items.length')
    check(n == 6, 'practice picked 6 items (%d)' % n)
    routes = page.evaluate('window.__ph.items.map(i => i.route + ":" + i.lane)')
    check(all(r.startswith('LINK:') and r.split(':')[1] in ('LEADER', 'HOOKS') for r in routes), 'items match route+lanes %s' % routes)
    # item 1: guided — options locked until steps ticked
    check(page.locator('.rq-opt').first.is_disabled(), 'guided: options locked before steps')
    for k in range(4):
        page.locator('.pq-step:not(.done)').first.click()
    check(not page.locator('.rq-opt').first.is_disabled(), 'guided: options unlock after 4 steps')
    page.screenshot(path=os.path.join(SHOTS, 'd-practice-guided-%s.png' % tag), full_page=False)
    a = answer_of(page, 0)
    wrong = (a + 1) % 4
    page.locator('.rq-opt').nth(wrong).click()
    check(page.locator('.pq-try').count() == 1, 'wrong try shows retry note')
    page.locator('.rq-opt').nth(a).click()
    check('+5' in page.locator('.pq-win').inner_text(), 'second try earns 5 stars')
    check(page.locator('.rq-stepchip').count() == 4, 'step chips shown after a miss')
    page.locator('.rq-stepchip').nth(1).click()
    traps = page.evaluate('__log.traps.filter(t => t.step).length')
    check(traps >= 1, 'step chip saves a trap with step')
    page.click('.pq-next')
    # item 2: guided, right first time
    for k in range(4):
        page.locator('.pq-step:not(.done)').first.click()
    page.locator('.rq-opt').nth(answer_of(page, 1)).click()
    check('+10' in page.locator('.pq-win').inner_text(), 'first try earns 10 stars')
    page.click('.pq-next')
    # item 3: folded steps
    check(page.locator('.pq-fold').count() == 1, 'item 3 shows folded steps')
    page.locator('.rq-opt').nth(answer_of(page, 2)).click()
    page.click('.pq-next')
    # item 4
    page.locator('.rq-opt').nth(answer_of(page, 3)).click()
    page.click('.pq-next')
    # item 5: timed, three wrong → reveal
    check(page.locator('.pq-steps').count() == 0 and page.locator('.rq-pace').count() == 1, 'item 5 timed with pace ring, no steps')
    a = answer_of(page, 4)
    for k in [x for x in range(4) if x != a]:
        page.locator('.rq-opt').nth(k).click()
    check('answer is' in page.locator('.pq-win').inner_text(), 'three misses reveal the answer')
    page.screenshot(path=os.path.join(SHOTS, 'd-practice-reveal-%s.png' % tag), full_page=False)
    page.click('.pq-next')
    page.locator('.rq-opt').nth(answer_of(page, 5)).click()
    page.click('.pq-next')
    page.wait_for_selector('.pq-sumcard')
    page.wait_for_timeout(1000)
    page.screenshot(path=os.path.join(SHOTS, 'd-practice-summary-%s.png' % tag), full_page=False)
    page.click('.pq-sum .pq-next')
    done = page.evaluate('window.__done')
    check(done and done['total'] == 6 and done['correct'] == 4 and done['stars'] == 45, 'onDone %s' % json.dumps(done and {k: done[k] for k in ('correct', 'total', 'stars')}))
    nans = page.evaluate('__log.answers.length')
    check(nans == 6, 'recordAnswer once per item (%d)' % nans)

def exam(page, tag, w):
    print('[exam]', tag)
    page.goto(BASE + '/tests/d-harness.html#exam')
    page.wait_for_selector('.hall-card')
    check(page.locator('.hall-card').count() == 5, '5 papers listed')
    check(page.locator('.hall-sprint').count() == 4, '4 sprints listed')
    page.screenshot(path=os.path.join(SHOTS, 'd-hall-%s.png' % tag), full_page=True)
    page.evaluate("localStorage.removeItem('tq.exam.q-m1')")
    page.goto(BASE + '/tests/d-harness.html#exam/q-m1')
    page.wait_for_selector('.ex-intro .go')
    page.screenshot(path=os.path.join(SHOTS, 'd-exam-intro-%s.png' % tag))
    page.click('.ex-intro .go')
    page.wait_for_selector('.ex-head')
    answers = page.evaluate("QPAPERS[0].sections.reduce((a,s)=>a.concat(s.items.map(i=>i.answer)),[])")
    check(len(answers) == 80, 'paper has 80 items')
    # answer the first 12 correctly with clicks, item 3 wrong
    for i in range(12):
        k = answers[i] if i != 2 else (answers[i] + 1) % 4
        page.locator('.ex-stage .rq-opt').nth(k).click()
        if i == 5:
            page.click('.ex-flag')
        page.click('.ex-nextb')
    page.screenshot(path=os.path.join(SHOTS, 'd-exam-item-%s.png' % tag))
    # jump to section II-4 (visuals) via navigator, answer one
    page.locator('.ex-navb[title="Visuals"]').click()
    page.wait_for_selector('.rq-visual')
    page.screenshot(path=os.path.join(SHOTS, 'd-exam-visual-%s.png' % tag))
    page.locator('.ex-navb[title="Paragraph order"]').click()
    page.wait_for_timeout(200)
    page.screenshot(path=os.path.join(SHOTS, 'd-exam-link-%s.png' % tag))
    page.locator('.ex-navb[title="Advertisements"]').click()
    page.wait_for_selector('.rq-ad')
    page.screenshot(path=os.path.join(SHOTS, 'd-exam-ad-%s.png' % tag))
    # resume after reload
    page.reload()
    page.wait_for_selector('.ex-head')
    st = page.evaluate("JSON.parse(localStorage.getItem('tq.exam.q-m1'))")
    check(len(st['ans']) == 12 and st['flag'].get('5') == 1, 'autosave + resume keeps answers and flag')
    # pace ring colour after 61 s on an item (fake the elapsed time)
    page.goto(BASE + '/tests/d-harness.html#exam'); page.wait_for_selector('.hall-card')
    check(page.locator('.hall-badge.live').count() == 1, 'hall shows the paper in progress')
    page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('tq.exam.q-m1')); s.ms[s.cur] = 61000; localStorage.setItem('tq.exam.q-m1', JSON.stringify(s)); }""")
    page.goto(BASE + '/tests/d-harness.html#exam/q-m1'); page.wait_for_selector('.rq-pace')
    page.wait_for_timeout(400)
    check(page.locator('.ex-stage .rq-pace.amber').count() == 1, 'pace ring amber after 60 s')
    page.click('.ex-gridbtn')
    page.wait_for_selector('.ex-cell')
    check(page.locator('.ex-cell').count() == 80 and page.locator('.ex-cell.a').count() == 12 and page.locator('.ex-cell.f').count() == 1, 'answer grid shows 80 cells, 12 answered, 1 flagged')
    page.wait_for_timeout(450)
    page.screenshot(path=os.path.join(SHOTS, 'd-exam-grid-%s.png' % tag))
    if w > 800:
        page.click('.ex-submit2')
        page.wait_for_selector('.ex-modal')
        page.click('.ex-yes')
    else:
        page.click('.ex-x')
        # time-up path: leave, move the start back 91 minutes, come back
        page.goto(BASE + '/tests/d-harness.html#exam'); page.wait_for_selector('.hall-card')
        page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('tq.exam.q-m1')); s.start -= 91*60000; localStorage.setItem('tq.exam.q-m1', JSON.stringify(s)); }""")
        page.goto(BASE + '/tests/d-harness.html#exam/q-m1')
    page.wait_for_selector('.ex-res .ex-score')
    page.wait_for_timeout(1400)
    if w <= 800:
        check(page.locator('.ex-timeup').count() == 1, 'time-up submits automatically')
    score = page.locator('.ex-count').inner_text()
    check(score == '13.75', 'score 11 correct x 1.25 = 13.75 (%s)' % score)
    page.screenshot(path=os.path.join(SHOTS, 'd-results-%s.png' % tag), full_page=False)
    n1 = page.evaluate('__log.answers.length')
    check(n1 == 12, 'only answered items sent to recordAnswer (%d of 80; the log restarted at the reload)' % n1)
    mocks = page.evaluate('__log.mocks')
    check(len(mocks) == 1 and mocks[0]['paperId'] == 'q-m1' and mocks[0]['marks'] == 13.75 and mocks[0]['total'] == 100, 'recordMock called once')
    check(page.evaluate("__log.cards.includes('time-plan')"), "giveCard('time-plan')")
    check(page.evaluate("localStorage.getItem('tq.exam.q-m1')") is None, 'exam state cleared after submit')
    # review a wrong item and tag a step
    page.locator('.ex-w summary').first.click()
    page.wait_for_selector('.ex-w .rq-stepchip')
    page.locator('.ex-w .rq-stepchip').nth(0).click()
    t = page.evaluate("__log.traps.slice(-1)[0]")
    check(t and t.get('step') and t.get('route'), 'review step chip adds trap %s' % json.dumps(t))
    page.locator('.ex-fb', has_text='HUNT').click()
    check(page.locator('.ex-w').count() > 0, 'route filter shows HUNT misses')
    page.screenshot(path=os.path.join(SHOTS, 'd-results-review-%s.png' % tag), full_page=True)
    # last result reachable from the hall
    page.goto(BASE + '/tests/d-harness.html#exam/q-m1/result')
    page.wait_for_selector('.ex-res .ex-score')
    # sprint
    page.goto(BASE + '/tests/d-harness.html#exam/sprint-LINK')
    page.wait_for_selector('.ex-intro .go'); page.click('.ex-intro .go')
    page.wait_for_selector('.ex-head')
    ids = page.evaluate("JSON.parse(localStorage.getItem('tq.exam.sprint-LINK')).ids")
    check(len(ids) == 10, 'sprint has 10 items')
    for i in range(10):
        page.locator('.ex-stage .rq-opt').nth(0).click()
        page.click('.ex-nextb')
    page.wait_for_selector('.ex-grid')
    page.click('.ex-submit2'); page.click('.ex-yes')
    page.wait_for_selector('.ex-res .ex-score')
    check(page.evaluate("Q.S.mocks['sprint-LINK'] && typeof Q.S.mocks['sprint-LINK'].best === 'number'"), 'sprint best saved in S.mocks')
    check(page.evaluate("Q.S.mocks['sprint-LINK'].at === QRender.today()"), 'sprint date is the Bangkok date')
    paper_ids = page.evaluate("[].concat(...QPAPERS.map(p => [].concat(...p.sections.map(s => s.items.map(i => i.id)))))")
    check(not any(i in paper_ids for i in ids), 'sprint items come from the bank, never from the papers')
    check(all(page.evaluate("ids => ids.map(id => (QRender.bankItem(id) || {}).route)", ids)[k] == 'LINK' for k in range(10)), 'sprint items are all LINK')
    check(page.evaluate("location.hash") == '#exam/sprint-LINK/result', 'hash moves to the result after submit')
    page.reload(); page.wait_for_selector('.ex-res .ex-score')
    check(True, 'reload keeps the sprint result')
    page.goto(BASE + '/tests/d-harness.html#exam'); page.wait_for_selector('.hall-sprint')
    check(page.locator('.hall-sprint .hs-last').count() == 1, 'sprint card shows a Last result link')
    page.locator('.hall-sprint .hs-last').click(); page.wait_for_selector('.ex-res .ex-score')
    page.wait_for_timeout(1200)
    page.screenshot(path=os.path.join(SHOTS, 'd-sprint-result-%s.png' % tag))

def daily(page, tag):
    print('[daily]', tag)
    page.goto(BASE + '/tests/d-harness.html#daily')
    page.wait_for_selector('.daily-go')
    page.screenshot(path=os.path.join(SHOTS, 'd-daily-%s.png' % tag))
    page.click('.daily-go')
    for i in range(5):
        page.wait_for_selector('.rq-opt')
        # pick options until correct
        for k in range(4):
            if page.locator('.pq-next').count():
                break
            b = page.locator('.rq-opt:not(:disabled)').first
            b.click()
        page.click('.pq-next')
    page.wait_for_selector('.pq-sum .pq-next')
    page.click('.pq-sum .pq-next')
    page.wait_for_selector('.daily-done')
    day = page.evaluate("QRender.today()")
    check(page.evaluate("Q.S.daily[QRender.today()] !== undefined"), 'S.daily[%s] set' % day)
    check('signals sent 1' in page.locator('.daily-meta').inner_text(), 'daily header updates after sending (%s)' % page.locator('.daily-meta').inner_text())
    check(page.evaluate("__log.awards.some(a => String(a[2]).startsWith('daily-'))"), 'daily award given')
    routes = page.evaluate("QStudy.dailyItems(QRender.today()).items.map(i => i.route)")
    check(routes[:4] == ['SAFE', 'HUNT', 'SLOT', 'LINK'] and len(routes) == 5, 'daily = 4 routes + weakest lane %s' % routes)
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(SHOTS, 'd-daily-done-%s.png' % tag))

def vocab(page, tag):
    print('[vocab]', tag)
    page.goto(BASE + '/tests/d-harness.html#vocab')
    page.wait_for_selector('.vcard')
    check(page.locator('.vcard').count() == 280, '280 word cards')
    page.locator('.vault-chip', has_text='Idioms').click()
    n = page.locator('.vcard').count()
    check(0 < n < 280, 'theme chip filters (%d)' % n)
    page.locator('.vcard').first.click()
    page.wait_for_timeout(700)
    check(page.locator('.vcard.flip').count() == 1, 'card flips')
    page.screenshot(path=os.path.join(SHOTS, 'd-vocab-%s.png' % tag))
    page.fill('.vault-q', 'deepfake')
    check(page.locator('.vcard').count() >= 1, 'search finds deepfake')
    page.fill('.vault-q', '')
    page.click('.vault-quiz')
    for i in range(10):
        page.wait_for_selector('.vq-opts .rq-opt')
        page.locator('.vq-opts .rq-opt').first.click()
        if i == 0:
            page.screenshot(path=os.path.join(SHOTS, 'd-vocab-quiz-%s.png' % tag))
        page.click('.vq-next')
    page.wait_for_selector('.vq-end')
    check(True, 'quiz reaches the end screen')

def teacher(page, tag):
    print('[teacher]', tag)
    page.goto(BASE + '/teacher.html?demo=1')
    page.wait_for_selector('#tcTable tbody tr')
    check(page.locator('.tc-banner').count() >= 1 and 'Demo mode' in page.locator('.tc-banner').first.inner_text(), 'demo mode is clearly labelled')
    rows = page.locator('#tcTable tbody tr').count()
    check(rows == 12, 'demo roster rows (%d)' % rows)
    check(page.locator('.tc-tag', has_text='not started').count() >= 1, 'student without quest handled')
    page.screenshot(path=os.path.join(SHOTS, 'd-teacher-%s.png' % tag), full_page=True)
    page.locator('#tcTable th', has_text='Best mock').click()
    page.locator('#tcTable tbody tr').first.click()
    page.wait_for_selector('.tc-dbody .tc-panel')
    page.wait_for_timeout(450)
    page.screenshot(path=os.path.join(SHOTS, 'd-teacher-detail-%s.png' % tag))
    page.click('#tcClose')
    # unreachable server → message + demo button
    page.evaluate("localStorage.setItem('tq.apiUrl', 'http://127.0.0.1:9/none')")
    page.goto(BASE + '/teacher.html')
    page.fill('#tcPin', '0000')
    page.click('#tcGo')
    page.wait_for_selector('#tcDemo', timeout=25000)
    check("reach the class server" in page.locator('#tcErr').inner_text(), 'unreachable server explained')
    page.click('#tcDemo')
    page.wait_for_selector('#tcTable tbody tr')
    page.evaluate("localStorage.removeItem('tq.apiUrl')")

def overflow(page, tag, url):
    page.goto(BASE + url)
    page.wait_for_timeout(500)
    sw = page.evaluate('document.documentElement.scrollWidth'); cw = page.evaluate('document.documentElement.clientWidth')
    check(sw <= cw + 1, 'no sideways scroll on %s at %s (%d/%d)' % (url, tag, sw, cw))

with sync_playwright() as p:
    browser = p.chromium.launch()
    try:
        for (w, h) in [(390, 844), (1366, 900)]:
            tag = str(w)
            errors = []
            ctx, page = new_page(browser, w, h, errors)
            practice(page, tag)
            exam(page, tag, w)
            daily(page, tag)
            vocab(page, tag)
            teacher(page, tag)
            for u in ['/tests/d-harness.html#exam', '/tests/d-harness.html#vocab', '/tests/d-harness.html#daily', '/teacher.html?demo=1']:
                overflow(page, tag, u)
            check(not errors, 'no console errors at %s: %s' % (tag, errors[:5]))
            ctx.close()
        # iPad width: no sideways scroll on the main D screens
        errors = []
        ctx, page = new_page(browser, 820, 1180, errors)
        for u in ['/tests/d-harness.html#exam', '/tests/d-harness.html#vocab', '/tests/d-harness.html#daily', '/teacher.html?demo=1', '/tests/d-harness.html#practice/hunt-2']:
            overflow(page, '820', u)
        page.goto(BASE + '/tests/d-harness.html#exam/q-m3'); page.wait_for_selector('.ex-intro .go'); page.click('.ex-intro .go')
        page.wait_for_selector('.ex-stage .rq-opt')
        sw = page.evaluate('document.documentElement.scrollWidth')
        check(sw <= 821, 'exam item fits at 820 (%d)' % sw)
        page.screenshot(path=os.path.join(SHOTS, 'd-exam-item-820.png'))
        page.evaluate("localStorage.removeItem('tq.exam.q-m3')")
        check(not errors, 'no console errors at 820: %s' % errors[:5])
        ctx.close()
        # integration pass with the real shell, if it exists
        if os.path.exists(os.path.join(ROOT, 'index.html')):
            for (w, h) in [(390, 844), (1366, 900)]:
                print('[integration] index.html?guest=1 at', w)
                errors = []
                ctx, page = new_page(browser, w, h, errors)
                page.goto(BASE + '/index.html?guest=1#hq'); page.wait_for_timeout(1200)
                page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('tq.exam')).forEach(k => localStorage.removeItem(k))")
                for route in ['#exam', '#daily', '#vocab']:
                    page.goto(BASE + '/index.html?guest=1' + route)
                    page.wait_for_timeout(1200)
                    ok = page.locator('.hall-card, .daily-go, .daily-done, .vcard').count() > 0
                    check(ok, 'real shell mounts %s' % route)
                    page.screenshot(path=os.path.join(SHOTS, 'd-int-%s-%d.png' % (route[1:], w)))
                page.goto(BASE + '/index.html?guest=1#exam/q-m2'); page.wait_for_selector('.ex-intro .go'); page.click('.ex-intro .go')
                page.wait_for_selector('.ex-stage .rq-opt')
                for i in range(3):
                    page.locator('.ex-stage .rq-opt').nth(1).click(); page.click('.ex-nextb')
                page.mouse.wheel(0, 600); page.wait_for_timeout(300)
                box = page.locator('.ex-head').bounding_box(); tb = page.locator('#topbar').bounding_box()
                check(box and (not tb or box['y'] >= tb['y'] + tb['height'] - 1), 'exam header (clock, submit) stays visible below the app top bar')
                page.screenshot(path=os.path.join(SHOTS, 'd-int-exam-%d.png' % w))
                page.click('.ex-submit'); page.click('.ex-yes'); page.wait_for_selector('.ex-res .ex-score')
                check(page.evaluate("Q.S.mocks['q-m2'] && Q.S.mocks['q-m2'].last >= 0"), 'real core recorded the mock')
                check(page.evaluate("!!Q.S.cards['time-plan']"), 'real core gave the time-plan card')
                seen = page.evaluate("Q.P.stats.seen")
                check(seen == 3, 'only the 3 answered items are recorded, blanks are not logged (%s)' % seen)
                page.wait_for_timeout(1300)
                page.screenshot(path=os.path.join(SHOTS, 'd-int-result-%d.png' % w))
                # quick drill through the real core
                page.goto(BASE + '/index.html?guest=1#practice/safe-1')
                page.wait_for_selector('.pq-step')
                for item in range(6):
                    page.wait_for_selector('.rq-opt')
                    while page.locator('.pq-step:not(.done):not(:disabled)').count():
                        page.locator('.pq-step:not(.done):not(:disabled)').first.click()
                    for k in range(4):
                        if page.locator('.pq-next').count(): break
                        page.locator('.rq-opt:not(:disabled)').first.click()
                    if item == 0: page.screenshot(path=os.path.join(SHOTS, 'd-int-drill-%d.png' % w))
                    page.click('.pq-next')
                page.click('.pq-sum .pq-next')
                page.wait_for_timeout(800)
                check(page.evaluate("!!(Q.S.missions['safe-1'] && Q.S.missions['safe-1'].practice)"), 'quick drill marks mission practice done via Q.missionDone')
                page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('tq.exam')).forEach(k => localStorage.removeItem(k))")
                check(not errors, 'no console errors in the real shell at %d: %s' % (w, errors[:5]))
                ctx.close()
    finally:
        browser.close()
        srv.terminate()

print('\nRESULT:', 'PASS' if not fails else 'FAIL (%d)' % len(fails))
for f in fails:
    print(' -', f)
sys.exit(1 if fails else 0)
