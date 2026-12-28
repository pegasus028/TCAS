# TCAS Quest — SPEC v1 (binding for all workstreams)

Read BRIEF.md first. This spec merges Opus's draft with Fable 5.2's and Gemini's design advice. Static site in `/home/claude/tcas-app` (repo root = site root). No build step. Plain ES2019 scripts (classic `<script>` tags, globals) except the 3D module. Everything must work at 390 px (phone), 820 px (iPad) and 1366 px (laptop) with no sideways scroll, and with `prefers-reduced-motion`.

## 1. Product
**TCAS Quest — Road to 14 March.** Realistic tone for 16–18-year-old girls (Satriwithaya, all-girls). Spine (Fable): a storm knocks out the network on the crew's revision night; their "Road to 14 March" group chat and notes are scrambled. Sonia (Ploy's tutor, her inner voice) says: don't fix it by guessing, fix it by route. Crew: Ploy (protagonist), Mint, Fah, Pim. Recommended path (all open from day one): **Briefing → LINK Chain Bridge → SAFE Chat Harbour → SLOT Keyboard Workshop → HUNT Newsroom Tower → Exam Hall**. Each lab ends with a line like "In the exam it's paper and pencil: same steps." Never show Ploy using a phone in the exam.

Route colours (use everywhere): SAFE `#0f766e` (teal), SLOT `#1d4ed8` (blue), LINK `#7c3aed` (violet), HUNT `#be185d` (rose); gold accent `#d4a017`; ink `#0f1b2d`; paper `#f6f4ef`. Dark dusk theme for HQ/map (`#0b1526` → `#1c2a48` gradient), light paper theme for reading/practice screens. Fonts: "Inter" (UI) and "Source Serif 4" (passages) from Google Fonts. Icons are emoji. Sticker icon = 🧸, bubble 💬, sign 🪧.

### Screens (hash routes)
| Route | Owner | What |
|---|---|---|
| `#login` | A | Sign in with existing TCAS70 account (id + password), Create account, or "Try as guest" (local only, never posts). |
| `#hq` | A (+B 3D) | Landing after login. Countdown to **2027-03-14T04:00:00Z** (11:00 Bangkok): days · hrs · min · sec, calm style, "hide countdown" toggle (saved); after the time: "Exam day". 3D city map (B) with 5 landmarks you can tap. Crew status: signal meter per district (0–100 % from missions done), stars, rank title, streak. Buttons: Continue (next recommended step), Daily Signal, Exam Hall, Vocab Vault, Review Cards, My Traps, Locker. |
| `#briefing` | A | Chapter 0: exam map (3 sections, 9 types, points, time plan) + master tree TYPE → route → stop when one option is left → CHECK, with the 4 route acronyms. Game **Route Sorter**: 12 cards (from QUEST.sorter) fly in; tap the right gate; wrong gate bounces with reason; stars. |
| `#district/<id>` | C | District page: 3D scene (B, camera preset of that district) as header, story intro, its missions as cards with stars/badges, boss item when all missions done. |
| `#mission/<id>` | C | Mission flow, 4 steps with a stepper: **1 Story** (chat-style story panel, skippable) → **2 Learn** (route steps for this lane, each step a card with its lesson text) → **3 Lab** (consequence lab, §3) → **4 Practice** (6 items, §4) → card awarded. |
| `#practice/<missionId>` | D | Practice runner (embedded by C via `QPractice.mount`). |
| `#daily` | D | Daily Signal: 5 mixed items (1 per route + 1 extra), seeded by date, once per day gives "Day N: signal sent" + streak. |
| `#exam` / `#exam/<paperId>` | D | Exam Hall: 5 papers (q-m1…q-m5) + 4 route sprints (10 items, 10 min each). Paper: 90-min timer from wall clock, section navigator, flag, answer grid, one-minute pace ring (amber 60 s, red 120 s on the current item), autosave every answer locally, resume. Results: score /100, section bars, route bars (SAFE/HUNT/SLOT/LINK), vs goal 80+, every wrong item reviewable with its explanation and "which step would have caught it?" self-tag (adds to My Traps), recommended missions. |
| `#vocab` | D | Vocab Vault: 280 words; flip cards by theme + 10-word quiz (meaning → word, word → meaning). Thai meaning shown on the back only. |
| `#cards` | A | Review Cards gallery: collected knowledge cards (QUEST.cards), locked ones greyed with how to earn. |
| `#traps` | A | My Traps notebook: wrong answers stored with route, lane, tag and the self-tagged step; "Retry traps" reruns them (uses QPractice with a fixed item list). |
| `#locker` | A | Light avatar card: student's avatar (code-drawn SVG girl in SW uniform, older proportions) + ~12 Bangkok-teen items bought with stars (cha yen cup, film camera, wireless headphones, tote bag, keychain, glasses, bow colours, plant, watch, sketchbook, sneakers, desk lamp). |
| `teacher.html` | D | Teacher console (PIN via existing backend): roster table (name, id, last active, missions done /9, stars, Daily streak, best mock %, weakest route), class diagnostics ("x % of answers on LINK hooks wrong" from quest.laneStats), student detail (missions, mocks, traps, recent attempts), CSV download. |

## 2. Core runtime (owner A) — `js/core.js`, `js/api.js`, `js/audio.js`
Global `window.Q`:
```
Q.views = {}                       // Q.views[name] = { mount(el, params), unmount?() }
Q.go(hash)                         // navigate; router reads location.hash "#name/arg"
Q.user                             // {id, name, guest:bool} or null
Q.P                                // full server progress object (old app fields kept!)
Q.S                                // shortcut to Q.P.quest (created if missing; schema below)
Q.save(reason)                     // debounced (2 s) sync: merges, bumps nothing by itself
Q.recordAnswer(a)                  // a = {itemId, route, lane, tag, level, type, correct, given, expected, ms, mode}
                                   //  → P.stats.seen++, P.stats.correct += correct, P.stats.byTag[tag]={a,c}
                                   //  → S.laneStats[route+':'+lane] = {a,c}; queues attempt row (mode:'quest'); Q.save()
Q.recordMock(r)                    // r = {paperId, marks, total, pct, durationSec, sections:{...}, routes:{SAFE:{c,t},...}}
                                   //  → S.mocks[paperId] = {best, last, at}; queues row {kind:'mock', mockId:paperId,...}
Q.award(stars, reason, key?)       // adds stars/XP; if key given, only once per key (S.awarded[key]); toast "+10 ★"
Q.missionDone(missionId, part, stars)  // part in 'story'|'learn'|'lab'|'practice'; S.missions[id] = {story,learn,lab,practice, stars, best}
Q.giveCard(cardId)                 // S.cards[cardId] = date; toast with card title
Q.addTrap(t)                       // t = {itemId, route, lane, tag, step?, at}; S.traps keyed by itemId, max 150
Q.signal(districtId)               // 0..100 from missions done in that district
Q.toast(text, kind)                // bottom toast, never over the passage
Q.sfx(name)                        // 'tap','good','bad','star','whoosh','snap','send','stamp','card'
Q.music(on)                        // soft long warm pad chords (Web Audio), off by default; switches saved
Q.el(tag, attrs, children)         // tiny DOM helper
Q.esc(str)                         // HTML escape
```
`Q.S` schema (keep compact — it is saved inside the server blob):
```
{ v:1, started:ISO, lastDay:'YYYY-MM-DD', streak:n, stars:n, xp:n,
  missions:{ [id]:{story:1,learn:1,lab:1,practice:1,stars:n,best:n} },
  labs:{ [id]:{seen:[optionIdx...], solved:1} }, cards:{ [id]:'YYYY-MM-DD' },
  traps:{ [itemId]:{route,lane,tag,step,at} }, laneStats:{ 'SAFE:BUBBLE':{a,c} },
  daily:{ 'YYYY-MM-DD':score }, mocks:{ [paperId]:{best,last,at} }, sorter:{best},
  locker:{own:[], wear:[]}, awarded:{ key:1 }, prefs:{hideCountdown:0, music:0, sfx:1} }
```
**Save rule (Code.gs):** on login, `P` = server progress (or blankProgress). Never rebuild P from scratch; only touch `P.quest`, `P.stats.*`, `P.displayName`. Before every save set `P.stats.seen = max(local, lastServerSeen)`. If the response says `kept:'server'`, take `r.progress`, re-attach our newer `quest` (merge: max stars per mission, union of cards/labs/traps, max of counters) and save again once. Guest mode: localStorage only, no network. Offline: queue in localStorage outbox (copy api.js behaviour; api.js may be copied from src-ref/tcas70/api.js and adapted: storage keys prefixed `tq.`).

## 3. Consequence labs (owner C) — `js/labs.js` (+ `css/labs.css`)
`QLabs.mount(el, lab, {onDone(result)})` where `lab.type` ∈ safe|slot|link|hunt. Every lab has **Guided mode** (the route's steps as gates, in order; each gate asks its question with 2–4 choices; correct gate choices cross out the options that gate removes, with the reason, until one option is left; then the student commits) and then **Explore mode** ("Try the others — see what happens": each wrong option plays its consequence; challenge = see all consequences → +10 ★ once). A wrong commit plays the consequence, names the step that would have caught it, and lets her try again. Done → `onDone({solved, firstTry, seen})`.
- **SAFE — "Send it and watch the reply":** a phone-style chat (LINE-like but unbranded: green-ish bubbles for "me", white for friend, "connection lost" chip in the gap). Choosing sends the bubble; the friend's next reply plays with typing dots: correct → natural flow, signal bar fills; wrong → the authored funny/confused reply (`reply`), bubbles shake, and the step chip (S/A/F/E) lights. Echo step replays line before + answer + line after highlighted.
- **SLOT — "Drop it in; neighbours glow or crack":** the sentence large; a keyboard-suggestion bar with the 4 options. Tap → the word drops into the slot; the left/right neighbour words glow green or crack red (`clash` word index); for Outside, the clue word (`outside` text, e.g. a timeline or a linker) lights; Try it reads the sentence with a highlight sweep (no audio needed).
- **LINK — "Build the chain; a bad link snaps":** 4 sentence cards A–D; student taps cards into 4 slots (tap-to-place, no drag needed; drag optional). Hooks (`hooks[]`) draw SVG chain lines to their targets; a broken order snaps the chain at the first failing hook with the authored reason; the four printed option orders are also shown (the exam gives 4 orders) and can be tried.
- **HUNT — "Stamp the fakes, then live the choice":** the text (ad / post / news / chart) on a card; question; Underline: tap words — the two key words light and the matching part of the text highlights; Narrow: stamp each wrong option with its fake type (NOT THERE / TWISTED / TOO BIG OR SMALL / OFF-QUESTION) — correct stamp → option fades; wrong → stamp bounces; Test: tap the proof sentence; then "live the choice": short consequence line for each option (`live`).

## 4. Practice runner (owner D) — `js/practice.js`
`QPractice.mount(el, spec, {onDone(r)})`; spec = `{missionId, route, lanes:[...], tags:[...], n:6}` or `{items:[ids]}`. Picks n items from `BANK` (filter route+lane+tags; deterministic per student+mission so retries show new items when possible). Fading scaffold (Fable): items 1–2 show the route step card beside the question and require ticking each step before answering; items 3–4 show the steps collapsed; items 5–6 timed with the pace ring, no steps. Stars 10/5/2 by try (3 tries max, options eliminated as tried). After a wrong answer: show `why` + ask "Which step would have caught it?" (4 step chips; saves a trap). Only MCQ item types (gap, cloze, read, choose) are used. Renders dialogue lines, passages with the blank highlighted, ads (`ad` object), visuals (tables/charts in item data — reuse the old app's renderers from `src-ref/tcas70/student.js`/`engine.js` where needed).

## 5. Data (owner D builds from src-ref with `tools/convert.js`; owner E writes quest.js)
- `data/bank.js`: `window.BANK = [{id, route, lane, tag, level, type, lines?, passage?, ad?, visual?..., blank?, stem, options[4], answer, hint, why}]` from topics t1–t13 (MCQ types only). Route/lane by tag: SAFE: cv-*→BUBBLE, id-*→STICKER, dm-*→SIGN; SLOT: wf-*, vt-*, vp-*, vm-*, ac-*→FORM; lk-*, dt-*, pl-*, rc-*, nc-*→LINKWORD; wo-*→ORDER; vc-colloc, vc-phrasal, vc-prep (cloze type)→MEAN; LINK: po-*→ the LINK route (lanes LEADER for po-open/po-options, HOOKS for po-ref/po-signal/po-given, PAIRS for the rest); HUNT: rd-main, rd-purpose, rd-tone, rd-attitude, rd-org, rd-views, rv-attitude, ad-purpose, ad-technique, vs-title, rd-factop→BIG; rd-detail, rd-notexcept, rd-mention, rd-news, rv-evidence, ad-detail, ad-fineprint, ad-compare, wk-*→DETAIL; rd-infer, rv-infer, rd-support, rd-conclude, rd-cause, rd-next→INFER; vc-* (read type), rd-expression, rd-reference, ad-vocab→WORD; vs-* (other)→NUMBERS. Items inside a topic's t1/t2 conversations keep `lines`.
- `data/mocks.js`: `window.QPAPERS = [{id:'q-m1', name, minutes:90, sections:[{code, title, route, items:[{...item, route, lane, n}]}]}]` from mock-1…5, 80 scored items each (drop section 'T' extras). Route by section: I-*→SAFE, II-*→HUNT, III-1→SLOT, III-2→LINK; lane by tag as above.
- `data/words.js`: `window.WORDS = [{w, pos, cefr, theme, meaning, thai, example}]` from lexicon.js + `window.WORD_THEMES`.
- `data/quest.js` (owner E, Fable): `window.QUEST = { story:{prologue:[{who,text}], finale:[{who,text}]}, sorter:[{text, route, why}] (12), districts:[{id:'link'|'safe'|'slot'|'hunt'|'exam', route, name, place, problem, color, intro:[{who,text}], outro:[{who,text}], missions:[ids], boss?:{...lab}}], missions:{[id]:{id, district, title, lane, lanes:[...], goal, story:[{who,text}], learn:[{letter, word, ask, explain, example}], lab:{...}, practice:{route, lanes, tags?, n:6}, card:'id'}}, cards:{[id]:{title, route, icon, points:[...], example}}, ranks:[{min, title}], locker:[{id, name, emoji, cost, needs?}] }`. Nine missions: `link-1` (Leader & hooks), `link-2` (Next pairs & key check), `safe-1` (Bubble lane), `safe-2` (Sticker lane), `safe-3` (Sign lane; long-conversation twist as boss), `slot-1` (FORM & ORDER), `slot-2` (LINK-word & MEAN), `hunt-1` (BIG picture & DETAIL/NOT), `hunt-2` (INFER, WORD & NUMBERS).
  Lab shapes: SAFE `{type:'safe', title, people:{me:'Ploy', them:'Fah'}, before:[{from:'me'|'them', text}], options:[{text, kind:'bubble'|'sticker'|'sign', correct, reply, step:'S'|'A'|'F'|'E', why}], after:[{from,text}], gates:[{step:'S', ask, choices:[{label, correct, why}], removes:[optIdx...]}, ...]}`; SLOT `{type:'slot', title, before:'text before gap', after:'text after gap', options:[{text, correct, clash:'left'|'right'|'outside'|null, step:'S'|'L'|'O'|'T', why}], outside:'clue words in the sentence', lane, gates:[...]}`; LINK `{type:'link', title, sentences:{A,B,C,D}, answer:'BADC', orders:['ABDC','BADC','BCAD','BDAC'], hooks:[{in:'A', word:'However', to:'B', why}], wrong:{[order]:{step:'L'|'I'|'N'|'K', why}}, gates:[...]}`; HUNT `{type:'hunt', title, text:{kind:'ad'|'post'|'news'|'chart', title, from?, paragraphs:[...], table?:{head:[], rows:[[]]}}, question, lane, keywords:['..'], proof:'exact substring of text', options:[{text, correct, fake:'not-there'|'twisted'|'too-big'|'off-question'|null, live, why}], gates:[...]}`. Options always printed shortest → longest; keys spread across positions.

## 6. 3D world (owner B) — `js/world3d.js`
ES module loading three.js **0.160.0** from `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js` (pinned). Sets `window.World3D = { mountMap(canvas, opts), setFocus(districtId), destroy() }` and dispatches `window` event `world3d-ready`. One stylised-realistic low-poly Bangkok scene at dusk: Chao Phraya river with a slow boat, a bridge (LINK Chain Bridge, violet lights), a pier with a café and chat-bubble signs (SAFE Chat Harbour, teal), a glass co-working building with a giant keyboard façade (SLOT Keyboard Workshop, blue), a newsroom tower with a news ticker/poll screen (HUNT Newsroom Tower, rose), and a school-style Exam Hall with a clock tower (gold), BTS track with a passing train, trees, street lights, small walking figures (girls in white blouse + navy skirt, realistic proportions, simple shapes) and window lights. `opts = {focus:'hq'|'link'|'safe'|'slot'|'hunt'|'exam', signals:{link:0..100,...}, onPick(id), interactive:true, labels:true}`. Landmarks glow brighter with their signal %; a restored district shows a light beam. Hover/tap a landmark → label + onPick. Camera: slow orbit on HQ; `setFocus` flies smoothly to the district preset (used as header on district pages). Pixel ratio ≤ 2, pause when hidden/offscreen, ≤ 120k triangles, 60 fps on a mid laptop. If WebGL fails or reduced motion: draw a static illustrated SVG/CSS skyline fallback with the same 5 tappable landmarks. No external models or textures (all procedural geometry/canvas textures).

## 7. Files and ownership
| Owner | Files |
|---|---|
| A — Opus (shell) | `index.html`, `css/app.css`, `js/core.js`, `js/api.js`, `js/audio.js`, `js/views-shell.js` (login, hq, briefing, cards, traps, locker), `js/avatar.js` |
| B — Opus (3D) | `js/world3d.js`, `js/world-fallback.js` |
| C — Opus (labs + missions) | `js/labs.js`, `css/labs.css`, `js/views-mission.js` (district, mission) |
| D — Opus (practice, exam, vocab, daily, teacher, data) | `js/practice.js`, `js/exam.js`, `js/views-study.js` (daily, exam, vocab), `css/study.css`, `teacher.html`, `js/teacher.js`, `tools/convert.js`, `data/bank.js`, `data/mocks.js`, `data/words.js`, `js/render-item.js` |
| E — Fable (content) | `data/quest.js` |
| Lead | `README.md`, `tests/`, git, deploy, final integration |
`index.html` (A) loads, in order: Google Fonts, css/app.css, css/labs.css, css/study.css, data/words.js, data/bank.js, data/mocks.js, data/quest.js, js/api.js, js/audio.js, js/core.js, js/avatar.js, js/render-item.js, js/practice.js, js/exam.js, js/labs.js, js/views-shell.js, js/views-mission.js, js/views-study.js, js/world-fallback.js, then `<script type="module" src="js/world3d.js">`, then core boots (`Q.boot()` on DOMContentLoaded). Cache-bust with `?v=20261229a`. `window.MC_API_URL` set in index.html and teacher.html (value in BRIEF.md). Footer exam link line: "For TCAS70 A-Level English (82), Sun 14 Mar 2027 · all 9 question types · 80 items, 100 points".

Until a dependency exists, code defensively (`window.QUEST || {}` etc.) and test with stubs. Each owner writes its own Playwright smoke test `tests/<owner>.py` (python playwright, chromium, serve the folder with `python3 -m http.server` on a free port) that loads the page with `?guest=1`, exercises its screens at 390 and 1366 px, and fails on any console error. Do not edit files you don't own; if you need a change in someone else's file, write the request at the end of your final report.
