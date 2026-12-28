# TCAS Quest — Road to 14 March

Self-study portal for the TCAS70 A-Level English exam (82), Sunday 14 March 2027, 11:00–12:30. Built on the class decision tree: **TYPE → follow the route → stop when one option is left → CHECK**, with four routes: **SAFE** (conversations), **SLOT** (text completion), **LINK** (paragraph order) and **HUNT** (all reading).

Live: https://pegasus028.github.io/TCAS/ · Teacher console: https://pegasus028.github.io/TCAS/teacher.html

## What students do
- **HQ:** countdown to the exam, a 3D Bangkok map at dusk (Chain Bridge = LINK, Chat Harbour = SAFE, Keyboard Workshop = SLOT, Newsroom Tower = HUNT, Exam Hall = mocks), signal meters, rank, stars, streak, and a Continue button that always points to the next step.
- **Story spine:** a storm scrambles the crew's revision chat; Ploy, Mint, Fah and Pim fix it "not by guessing, but by route". Sonia (Ploy's tutor, her inner voice) and the crew read the story and lessons aloud (voice switch in the top bar).
- **Briefing:** the exam map, the master tree and the Route Sorter game.
- **9 missions** (Story → Learn → Lab → Practice → review card): link-1/2, safe-1/2/3 (+ boss conversation), slot-1/2, hunt-1/2. Each lab lets students try every option and see the consequence (SAFE: the friend replies; SLOT: the sentence cracks; LINK: the chain snaps; HUNT: stamp the fakes and fact-check).
- **Practice** from a bank of 657 original items with a fading scaffold (steps ticked on items 1–2, folded on 3–4, timed with a one-minute pace ring on 5–6).
- **Daily Signal:** 5 items a day, one per route plus the weakest lane.
- **Exam Hall:** 5 full original papers (80 items, 90 minutes, wall-clock timer, autosave/resume, flag, answer grid, pace ring) and 4 route sprints; results by section, route and lane, with "which step would have caught it?" tagging into **My Traps**.
- **Vocab Vault** (280 words), **Review Cards**, **Locker**.

The predicted TCAS70 paper (P70) is deliberately not in this app: it is kept unseen for the class mock test on Saturday 13 February 2027.

## Accounts and data
Students sign in with their existing **TCAS70 Launchpad** account (same Google Sheet and Apps Script backend, no backend change). The new app stores its state inside the same progress record under `progress.quest`, leaves the Launchpad's fields untouched, and sends answer rows with `mode: 'quest'`. "Try as guest" keeps progress on the device only. Teacher console: same PIN as the Launchpad console.

## Files
`index.html` · `css/` · `js/core.js` (state, save rule, router) · `js/api.js` · `js/views-*.js` · `js/labs.js` · `js/practice.js` · `js/exam.js` · `js/world3d.js` (three.js 0.160.0 from jsDelivr) + `js/world-fallback.js` · `js/voice.js` + `v/` (recorded clips) · `data/quest.js` (story, missions, labs, cards) · `data/bank.js`, `data/mocks.js`, `data/words.js` (built by `tools/convert.js` from the Launchpad's original items) · `teacher.html` + `js/teacher.js` · `tests/` (Playwright suites).
