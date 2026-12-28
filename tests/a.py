"""Workstream A smoke + unit tests: shell, router, save rule, HQ, briefing,
cards, traps, locker. Run:  python3 tests/a.py   (needs python playwright)
Serves the repo root on a free port, drives Chromium at 390 and 1366 px,
saves screenshots to tests/shots/a-*.png and fails on console errors."""
import asyncio, json, os, socket, subprocess, sys, time, datetime
from urllib.parse import urlparse
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots')
os.makedirs(SHOTS, exist_ok=True)
EXAM_MS = int(datetime.datetime(2027, 3, 14, 4, 0, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)
FAIL = []


def check(cond, msg):
    if cond:
        print('  ok  ', msg)
    else:
        print('  FAIL', msg)
        FAIL.append(msg)


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def missing_local(url, base):
    """True if url is a local file that does not exist yet (another owner's file)."""
    if not url.startswith(base):
        return False
    path = urlparse(url).path.lstrip('/')
    return not os.path.exists(os.path.join(ROOT, path))


def watch(page, base, errors, gas):
    def on_console(m):
        if m.type == 'error':
            loc = m.location.get('url', '') if m.location else ''
            txt = m.text
            if 'Failed to load resource' in txt and (missing_local(loc, base) or loc == ''):
                return
            if 'fonts.g' in txt or 'fonts.g' in loc:
                return  # offline sandbox: Google Fonts may be unreachable
            if 'cdn.jsdelivr' in txt or 'cdn.jsdelivr' in loc:
                return  # three.js CDN may be unreachable in the sandbox
            errors.append(txt + ' @ ' + loc)
    page.on('console', on_console)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('request', lambda r: gas.append(r.url) if 'script.google.com' in r.url else None)
    page.on('response', lambda r: (r.status == 404 and not missing_local(r.url, base) and r.url.startswith(base)) and errors.append('404 ' + r.url))


FAKE_SERVER = r"""
(() => {
  // A tiny Code.gs double: same save rule (refuse lower stats.seen).
  const S = window.__srv = { reqs: [], stored: null, offline: false, beacons: [] };
  const realFetch = window.fetch.bind(window);
  window.fetch = function (url, opts) {
    if (String(url).indexOf('script.google.com') < 0) return realFetch(url, opts);
    if (S.offline) return Promise.reject(new TypeError('Failed to fetch'));
    const body = JSON.parse(opts.body); S.reqs.push(body);
    const p = body.payload || {}; let out = { ok: true };
    const seen = x => Number(x && x.stats && x.stats.seen) || 0;
    if (body.action === 'login') {
      out = p.pw === 'pass1' ? { ok: true, token: 'tok-1', progress: JSON.parse(JSON.stringify(S.stored)) } : { ok: false, error: 'Wrong password.' };
    } else if (body.action === 'save') {
      if (S.stored && seen(p.progress) < seen(S.stored)) { out = { ok: true, kept: 'server', progress: JSON.parse(JSON.stringify(S.stored)) }; }
      else { S.stored = JSON.parse(JSON.stringify(p.progress)); out = { ok: true, kept: 'client' }; }
    }
    return Promise.resolve(new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  };
  navigator.sendBeacon = function (url, blob) { S.beacons.push(url); return true; };
})();
"""


async def run_viewport(b, base, w, h, tag):
    print(f'\n== {tag}: {w}x{h}')
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
    page = await ctx.new_page()
    errors, gas = [], []
    watch(page, base, errors, gas)

    # ---------------- login screen
    await page.goto(base + '/index.html')
    await page.wait_for_selector('.login-card')
    check(await page.evaluate('location.hash') == '#login', 'unauthenticated → #login')
    check(await page.evaluate('document.getElementById("topbar").hidden'), 'top bar hidden on login')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-login.png')
    await page.click('#li-submit')
    check('student ID' in (await page.inner_text('.form-msg')), 'empty login shows a message')

    # ---------------- guest → HQ
    await page.goto(base + '/index.html?guest=1&reset=1#hq')
    await page.wait_for_selector('.hq')
    check(await page.evaluate('Q.user && Q.user.guest === true'), '?guest=1 enters guest')
    check(await page.evaluate('Q.S.streak === 0 && document.querySelector(".chip-streak").hidden'), 'fresh account: streak 0 until activity')
    await page.wait_for_selector('.story-modal', timeout=4000)
    await page.click('#story-next'); await page.wait_for_timeout(250)
    await page.screenshot(path=f'{SHOTS}/a-{tag}-prologue.png')
    await page.click('#story-skip')
    check(await page.evaluate('!!Q.S.awarded["story:prologue"]'), 'prologue skippable and remembered')
    await page.wait_for_timeout(800)

    # countdown values
    now = await page.evaluate('Date.now()')
    shown = await page.evaluate('["days","hrs","min","sec"].map(k=>+document.getElementById("cd-"+k).textContent)')
    exp = (EXAM_MS - now) // 1000
    got = shown[0] * 86400 + shown[1] * 3600 + shown[2] * 60 + shown[3]
    check(abs(got - exp) <= 2, f'countdown shows {shown} (diff {got-exp}s)')
    t0 = int(datetime.datetime(2026, 12, 28, 17, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)  # 29 Dec 00:00 BKK
    c = await page.evaluate(f'Q.countdown({t0})')
    check((c['days'], c['hrs'], c['min'], c['sec']) == (75, 11, 0, 0), f'countdown from 29 Dec 00:00 BKK = 75d 11h ({c})')
    c2 = await page.evaluate(f'Q.countdown({EXAM_MS + 1000})')
    check(c2['done'] is True, 'countdown done after exam start')
    await page.wait_for_timeout(1100)
    shown2 = await page.evaluate('+document.getElementById("cd-sec").textContent')
    check(shown2 != shown[3], 'countdown ticks')
    # meters in path order, tiles
    ids = await page.evaluate('[...document.querySelectorAll(".sig")].map(a=>a.dataset.id)')
    check(ids == ['briefing', 'link', 'safe', 'slot', 'hunt', 'exam'], f'signal meters in path order {ids}')
    hrefs = await page.evaluate('[...document.querySelectorAll(".tile")].map(a=>a.getAttribute("href"))')
    check(hrefs == ['#daily', '#exam', '#vocab', '#cards', '#traps', '#locker'], 'six tiles')
    check(await page.get_attribute('#hq-continue', 'href') == '#briefing', 'Continue → #briefing first')
    mode = await page.evaluate('document.querySelector(".hq-map canvas, .hq-map .css-map, .hq-map *") ? "ok" : "none"')
    check(mode == 'ok', 'HQ map area mounted')
    await page.wait_for_timeout(1500)
    await page.screenshot(path=f'{SHOTS}/a-{tag}-hq.png')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-hq-full.png', full_page=True)
    await page.click('#cd-toggle')
    check(await page.evaluate('Q.S.prefs.hideCountdown === 1'), 'hide countdown saved')
    await page.click('#cd-toggle')
    # menu
    await page.click('.tb-menu')
    check(await page.is_visible('.tb-dropdown'), 'menu opens')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-menu.png')
    await page.keyboard.press('Escape')
    # sound switches
    await page.click('.tb-btn[aria-label="Music"]')
    check(await page.evaluate('Q.S.prefs.music === 1 && window.QAudio.playing'), 'music switch on (after tap)')
    await page.click('.tb-btn[aria-label="Music"]')
    check(await page.evaluate('Q.S.prefs.music === 0'), 'music switch off')

    # ---------------- briefing + sorter
    await page.click('#hq-continue')
    await page.wait_for_selector('.brief')
    await page.wait_for_timeout(2600)
    await page.screenshot(path=f'{SHOTS}/a-{tag}-briefing.png')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-briefing-full.png', full_page=True)
    n = await page.evaluate('QUEST.sorter.length')
    stars0 = await page.evaluate('Q.S.stars')
    await page.click('#sorter-start')
    for i in range(n):
        await page.wait_for_selector('#sorter-card')
        key = int(await page.get_attribute('#sorter-card', 'data-key'))
        route = await page.evaluate(f'QUEST.sorter[{key}].route.toUpperCase()')
        if i == 0:
            wrong = [r for r in ['SAFE', 'SLOT', 'LINK', 'HUNT'] if r != route][0]
            await page.click(f'.gate[data-route="{wrong}"]')
            await page.wait_for_timeout(250)
            check('Not ' + wrong in await page.inner_text('.sorter-fb'), 'wrong gate bounces with a reason')
            await page.screenshot(path=f'{SHOTS}/a-{tag}-sorter-wrong.png')
        await page.click(f'.gate[data-route="{route}"]')
        if i == 1:
            await page.wait_for_timeout(300)
            await page.screenshot(path=f'{SHOTS}/a-{tag}-sorter-right.png')
        await page.wait_for_function(f'!document.querySelector("#sorter-card") || document.querySelector("#sorter-card").dataset.key !== "{key}"', timeout=6000)
    await page.wait_for_selector('#sorter-end')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-sorter-end.png')
    best = await page.evaluate('Q.S.sorter.best')
    check(best == n - 1, f'sorter best saved ({best}/{n})')
    check(await page.evaluate('!!Q.S.cards["master-tree"]'), 'master-tree card given')
    check(await page.evaluate('Q.S.stars') == stars0 + n - 1, 'stars awarded = first-try count')
    check(await page.evaluate('Q.nextStep().hash') == '#mission/link-1', 'next step → #mission/link-1')

    # ---------------- cards
    await page.evaluate('Q.go("#cards")')
    await page.wait_for_selector('.rc-grid .rcard')
    nl = await page.evaluate('document.querySelectorAll(".rcard.locked").length')
    nall = await page.evaluate('document.querySelectorAll(".rcard").length')
    check(nall == 14 and nl == 13, f'cards: {nall} shown, {nl} locked')
    check('How to earn' in await page.inner_text('.rcard.locked'), 'locked card shows how to earn')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-cards.png')
    await page.click('.rcard:not(.locked)')
    await page.wait_for_selector('.rcard.big')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-card-open.png')
    await page.keyboard.press('Escape')

    # ---------------- traps
    await page.evaluate('''() => {
      const pick = r => BANK.filter(i => i.route === r).slice(0, 2);
      ['LINK','SAFE','SLOT','HUNT'].forEach((r, k) => pick(r).forEach((it, j) => Q.addTrap({itemId: it.id, route: it.route, lane: it.lane, tag: it.tag, step: j ? '' : Q.ROUTES[r].steps[1][0]})));
    }''')
    await page.evaluate('Q.go("#traps")')
    await page.wait_for_selector('.trap')
    groups = await page.evaluate('[...document.querySelectorAll(".trap-group")].map(g=>g.dataset.route)')
    check(groups == ['LINK', 'SAFE', 'SLOT', 'HUNT'], f'traps grouped by route {groups}')
    check(await page.evaluate('document.querySelectorAll(".trap").length') == 8, '8 traps listed')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-traps.png')
    if await page.evaluate('!!window.QPractice'):
        await page.click('#retry-traps')
        await page.wait_for_timeout(600)
        check(await page.evaluate('document.querySelector(".trap-run").children.length > 0'), 'Retry traps mounts QPractice')
        await page.screenshot(path=f'{SHOTS}/a-{tag}-traps-retry.png')
        await page.click('.page-head.slim .link-btn')
        await page.wait_for_selector('.trap')
        # finishing a retry run returns to the list and removes beaten traps (QPractice stubbed)
        await page.evaluate('''() => { window.__realQP = window.QPractice; window.QPractice = { mount: (el, spec, cb) => {
          const b = document.createElement('button'); b.id = 'stub-done'; b.textContent = 'Continue →';
          b.onclick = () => cb.onDone({ results: spec.items.map((id, i) => ({ id, firstTry: i === 0 })) }); el.appendChild(b); return { unmount() {} }; } }; }''')
        await page.click('#retry-traps')
        await page.click('#stub-done')
        await page.wait_for_selector('.trap')
        check(await page.evaluate('Object.keys(Q.S.traps).length') == 7 and await page.evaluate('!document.querySelector("#stub-done")'), 'retry finish → back to list, beaten trap removed')
        await page.evaluate('window.QPractice = window.__realQP')
    check(await page.evaluate('[...document.querySelectorAll(".trap .tag")].every(t => !/^[a-z]+-[a-z]/.test(t.textContent))'), 'trap chips show lane names, not raw tags')
    await page.click('.trap .icon-btn')
    check(await page.evaluate('Object.keys(Q.S.traps).length') == 6, 'remove a trap')

    # ---------------- locker
    await page.evaluate('Q.award(300, "test")')
    await page.evaluate('Q.go("#locker")')
    await page.wait_for_selector('.lk-item')
    await page.click('.lk-item[data-id="keychain"] button')
    await page.click('.lk-item[data-id="cha-yen"] button')
    await page.click('.lk-item[data-id="glasses"] button')
    await page.click('.lk-item[data-id="bow-violet"] button')
    S = await page.evaluate('Q.S.locker')
    check(set(S['own']) == {'keychain', 'cha-yen', 'glasses', 'bow-violet'} and len(S['wear']) == 4, f'buy + auto-wear {S}')
    check(await page.evaluate('Q.S.stars') == stars0 + n - 1 + 300 - 200, 'stars spent')
    check(await page.evaluate('Q.rank().xp') == stars0 + n - 1 + 300, 'rank xp not lowered by spending')
    check(await page.evaluate('document.querySelector(".lk-item[data-id=\\"sneakers\\"] button").disabled'), 'needs-missions item locked')
    await page.screenshot(path=f'{SHOTS}/a-{tag}-locker.png')
    await page.click('.lk-item[data-id="glasses"] button')
    check('glasses' not in await page.evaluate('Q.S.locker.wear'), 'unwear')

    # finale: offered on HQ once all missions are done; its last Next goes to the Exam Hall
    await page.evaluate('''() => { Object.keys(QUEST.missions).forEach(id => { Q.S.missions[id] = {story:1, learn:1, lab:1, practice:1}; }); Q.S.awarded['story:finale'] = 1; Q.go('#hq'); }''')
    await page.wait_for_selector('#hq-finale')
    await page.click('#hq-finale')
    await page.wait_for_selector('#story-next')
    nf = await page.evaluate('QUEST.story.finale.length')
    for _ in range(nf):
        await page.click('#story-next'); await page.wait_for_timeout(60)
    await page.wait_for_function('location.hash === "#exam"', timeout=3000)
    check(await page.evaluate('location.hash') == '#exam', 'finale last button → #exam')
    await page.evaluate('Q.go("#hq")'); await page.wait_for_selector('#hq-story')
    await page.click('#hq-story'); await page.wait_for_selector('#story-skip'); await page.click('#story-skip')
    check(await page.evaluate('location.hash') == '#hq', 'skipping a story stays on HQ')
    await page.evaluate('Object.keys(QUEST.missions).forEach(id => { delete Q.S.missions[id]; })')

    # persistence across reload (guest)
    await page.goto(base + '/index.html?guest=1#cards')
    await page.wait_for_selector('.rc-grid')
    check(await page.evaluate('Q.S.sorter.best') == n - 1, 'guest progress persists across reload')
    # unknown view placeholder
    await page.evaluate('Q.go("#nope")')
    await page.wait_for_selector('.empty-card')
    # no horizontal scroll on every shell screen
    for v in ['#hq', '#briefing', '#cards', '#traps', '#locker']:
        await page.evaluate(f'Q.go("{v}")'); await page.wait_for_timeout(300)
        sw = await page.evaluate('document.documentElement.scrollWidth')
        check(sw <= w, f'{v}: no sideways scroll ({sw} ≤ {w})')
    check(not gas, f'guest never posts ({len(gas)} requests)')
    check(not errors, 'no console errors' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
    await ctx.close()


async def run_save_tests(b, base):
    print('\n== save rule (fake Code.gs)')
    ctx = await b.new_context(viewport={'width': 1000, 'height': 800})
    await ctx.add_init_script(FAKE_SERVER)
    page = await ctx.new_page()
    errors, gas = [], []
    watch(page, base, errors, gas)
    await page.goto(base + '/index.html')
    await page.wait_for_selector('.login-card')
    # server already holds old-app progress with seen 40 and a quest from another device
    await page.evaluate('''() => {
      const p = API.blankProgress('m6-ploy', 'Ploy');
      p.stats.seen = 40; p.stats.correct = 30; p.stats.byTag = {'cv-react': {a: 4, c: 3}};
      p.subs = {'t1-l1': {best: 1}}; p.xp = 777; p.assignment = {assignmentId: 'A1'};
      p.quest = {v: 1, stars: 55, xp: 55, missions: {'link-1': {story: 1, learn: 1, stars: 4}}, cards: {'hooks': '2026-12-20'}, sorter: {best: 9}, awarded: {}};
      window.__srv.stored = p;
    }''')
    await page.fill('#li-id', 'm6-ploy')
    await page.fill('#li-pw', 'wrong')
    await page.click('#li-submit')
    await page.wait_for_function('document.querySelector(".form-msg").textContent.length > 0')
    check('Wrong password' in await page.inner_text('.form-msg'), 'server error shown on login')
    await page.fill('#li-pw', 'pass1')
    await page.click('#li-submit')
    await page.wait_for_selector('.hq')
    check(await page.evaluate('Q.user.id === "m6-ploy" && !Q.user.guest'), 'signed in with server account')
    check(await page.evaluate('Q.P.subs["t1-l1"].best === 1 && Q.P.xp === 777'), 'old-app fields kept on load')
    check(await page.evaluate('Q.S.stars === 55 && Q.S.prefs && Q.S.locker'), 'existing quest loaded and filled')
    await page.click('#story-skip')
    # local work: 2 answers + a mission part
    await page.evaluate('''() => {
      Q.recordAnswer({itemId: 'x1', route: 'SAFE', lane: 'BUBBLE', tag: 'cv-react', level: 'B1', type: 'gap', correct: true, given: 'A', expected: 'A', ms: 1200});
      Q.recordAnswer({itemId: 'x2', route: 'LINK', lane: 'LEADER', tag: 'po-open', level: 'B2', type: 'choose', correct: false, given: 'B', expected: 'C', ms: 3000});
      Q.missionDone('safe-1', 'story');
      Q.award(10, 'test');
    }''')
    # meanwhile another device (or the old app) saved more answers
    await page.evaluate('''() => { const s = window.__srv.stored; s.stats.seen = 60; s.stats.correct = 45; s.subs['t2-l1'] = {best: .8};
      s.quest.missions['link-2'] = {story: 1, stars: 7}; s.quest.stars = 80; s.quest.xp = 80; }''')
    await page.evaluate('Q.flush()')
    await page.wait_for_function('window.__srv.stored.stats.seen === 62 && !Q._saveState().saving', timeout=8000)
    saves = await page.evaluate('window.__srv.reqs.filter(r => r.action === "save")')
    # (optional login save at seen 40) → 42 refused by the server → merged re-save at 62
    seens = [x['payload']['progress']['stats']['seen'] for x in saves]
    check(seens[-2:] == [42, 62] and all(v == 40 for v in seens[:-2]), f'save sequence {seens}')
    saves = saves[-2:]
    rows = [r for s in await page.evaluate('window.__srv.reqs.filter(r => r.action === "save")') for r in s['payload'].get('attempts', [])]
    check(len(rows) == 2 and all(r['mode'] == 'quest' for r in rows), 'answer rows sent with mode:quest')
    check(set(rows[0].keys()) >= {'ts', 'studentId', 'itemId', 'topic', 'level', 'type', 'tag', 'cefr', 'correct', 'ms', 'given', 'expected', 'mode'}, 'attempt row has all fields')
    check(saves[0]['payload']['progress']['stats']['seen'] == 42, 'save with seen 42 refused by server (kept:server)')
    last = saves[-1]['payload']['progress']
    check(last['stats']['seen'] == 62 and last['stats']['correct'] == 46, f"re-save seen = server 60 + 2 new ({last['stats']['seen']})")
    check(last['stats']['byTag']['cv-react'] == {'a': 5, 'c': 4}, 'byTag delta added on top of server')
    check(last['subs'].get('t2-l1') and last['subs'].get('t1-l1') and last['xp'] == 777, 'server old-app fields adopted')
    q = last['quest']
    check(q['stars'] == 80 and q['missions']['link-2']['story'] == 1 and q['missions']['safe-1']['story'] == 1 and q['missions']['link-1']['learn'] == 1, 'quest merged (max stars, union missions)')
    check(q['cards'].get('hooks') == '2026-12-20', 'cards union')
    stored = await page.evaluate('window.__srv.stored.stats.seen')
    check(stored == 62, 'server now holds merged progress')
    check(await page.evaluate('Q.P.assignment && Q.P.assignment.assignmentId === "A1"'), 'teacher assignment kept')
    check(await page.evaluate('API.pendingCount()') == 0, 'outbox cleared after ack')
    # offline: rows queue, nothing lost
    await page.evaluate('window.__srv.offline = true')
    await page.evaluate('Q.recordAnswer({itemId: "x3", route: "HUNT", lane: "BIG", tag: "rd-main", correct: true}); Q.recordMock({paperId: "q-m1", marks: 60, total: 80, pct: 75, durationSec: 5000, sections: {I: 15}})')
    await page.evaluate('Q.flush()'); await page.wait_for_timeout(400)
    check(await page.evaluate('API.pendingCount()') == 2, 'offline: 2 rows kept in outbox')
    check(await page.evaluate('Q.syncState') == 'offline', 'sync state offline')
    await page.evaluate('window.__srv.offline = false; window.dispatchEvent(new Event("online"))')
    await page.wait_for_function('API.pendingCount() === 0 && !Q._saveState().saving', timeout=8000)
    saves = await page.evaluate('window.__srv.reqs.filter(r => r.action === "save")')
    sent = saves[-1]['payload']
    mock = [r for r in sent['attempts'] if r.get('kind') == 'mock']
    check(len(mock) == 1 and mock[0]['mockId'] == 'q-m1' and mock[0]['pct'] == 75, 'mock row kind:mock sent after reconnect')
    check(sent['progress']['stats']['seen'] == 63, 'seen 63 after reconnect')
    check(await page.evaluate('!!Q.S.cards["time-plan"]'), 'time-plan card on first paper')
    # beacon on pagehide
    await page.evaluate('window.dispatchEvent(new Event("pagehide"))')
    check(await page.evaluate('window.__srv.beacons.length') == 1, 'beacon sent on pagehide')
    # reload re-enters with cached progress + token
    await page.reload()
    await page.wait_for_selector('.hq')
    check(await page.evaluate('Q.user.id === "m6-ploy" && Q.P.stats.seen === 63'), 'reload re-enters signed in from cache')
    # sign out
    await page.evaluate('Q.signOut()')
    await page.wait_for_selector('.login-card')
    check(await page.evaluate('Q.user === null && API.me() === null'), 'sign out clears user and token')
    check(not errors, 'no console errors (save tests)' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
    await ctx.close()


async def main():
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = f'http://127.0.0.1:{port}'
    time.sleep(0.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
            only = sys.argv[1] if len(sys.argv) > 1 else ''
            if only in ('', 'save'):
                await run_save_tests(b, base)
            if only in ('', '390'):
                await run_viewport(b, base, 390, 844, '390')
            if only in ('', '1366'):
                await run_viewport(b, base, 1366, 900, '1366')
            await b.close()
    finally:
        srv.terminate()
    print('\n' + ('ALL PASSED' if not FAIL else f'{len(FAIL)} FAILED:\n  - ' + '\n  - '.join(FAIL)))
    sys.exit(1 if FAIL else 0)


asyncio.run(main())
