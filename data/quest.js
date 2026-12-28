/* TCAS Quest — story, districts, missions, labs, cards (owner E).
   All texts are original. Options are printed shortest → longest, as in the exam.
   Extra fields beyond SPEC §5 (safe to ignore): lab.id, lab.examNote, option.step on HUNT options,
   card.earn, district.icon, story lines with who:"System" (a status chip, not a person). */
(function () {
  var EXAM_NOTE = "In the exam it's paper and pencil: same steps.";

  /* ───────────────────────── LABS ───────────────────────── */

  var LAB_LINK_1 = {
    id: "lab-link-1", type: "link", title: "Mint's notes: the water stations",
    sentences: {
      A: "However, the first week was far from easy.",
      B: "Last term, our school replaced plastic bottles with free water stations.",
      C: "These problems disappeared once a second station was installed on each floor.",
      D: "That week, queues stretched down the corridor, and many students were late for class."
    },
    answer: "BADC",
    orders: ["ABDC", "BADC", "BCAD", "BDAC"],
    hooks: [
      { in: "A", word: "However", to: "B", why: "'However' turns away from the good news in B. It needs that news just before it." },
      { in: "D", word: "That week", to: "A", why: "'That week' is the first week named in A, and D shows why it was far from easy." },
      { in: "C", word: "These problems", to: "D", why: "'These problems' are the queues and the late students in D." }
    ],
    wrong: {
      ABDC: { step: "L", why: "The chain snaps at the very first link: 'However' reaches back into empty space. A sentence with a sign cannot be the leader." },
      BCAD: { step: "I", why: "'These problems' arrives before any problem has been mentioned. The hook grabs at nothing, and the reader asks: what problems?" },
      BDAC: { step: "N", why: "'However' now follows the queues, so it turns from bad news to more bad news. And 'That week' comes before any week has been named. B and A must touch." }
    },
    gates: [
      { step: "L", ask: "Leader: which sentence can open?",
        choices: [
          { label: "A: However, the first week…", correct: false, why: "'However' is a sign. It needs something to turn from, so A cannot open." },
          { label: "B: Last term, our school…", correct: true, why: "B starts the story: a time, a place and the news, with no pointer and no sign." },
          { label: "C: These problems…", correct: false, why: "'These problems' is a pointer. Nothing has been named yet." }
        ],
        removes: [0] },
      { step: "I", ask: "Identify hooks: what does 'These problems' in C point back to?",
        choices: [
          { label: "The water stations in B", correct: false, why: "The stations are the solution here, not the problems." },
          { label: "The queues and late students in D", correct: true, why: "D names the problems, so C must come after D. B–C–A–D puts C before any problem exists." },
          { label: "Plastic bottles in general", correct: false, why: "The paragraph never calls the bottles a problem. Stay with what the sentences say." }
        ],
        removes: [2] },
      { step: "N", ask: "Next pairs: which two must touch?",
        choices: [
          { label: "B → A", correct: true, why: "'However' turns from the good news in B to the hard first week. Lock B–A and cut the order that splits them." },
          { label: "D → A", correct: false, why: "D is already bad news. 'However' after it would turn from bad to bad." },
          { label: "C → A", correct: false, why: "C is the happy ending. Nothing can be 'far from easy' after the problems have disappeared." }
        ],
        removes: [3] },
      { step: "K", ask: "Key check: read B–A–D–C aloud. Does every link hold?",
        choices: [
          { label: "Yes: news → however → that week's trouble → these problems solved", correct: true, why: "Every hook lands on the sentence before it. The chain holds." },
          { label: "No: the solution should come before the problems", correct: false, why: "A solution can only follow the problems it solves." }
        ],
        removes: [] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_LINK_2 = {
    id: "lab-link-2", type: "link", title: "Mint's notes: from bottle to shirt",
    sentences: {
      A: "The flakes are then melted and pulled into long, thin threads.",
      B: "Finally, these threads are woven into a soft fabric for sports shirts.",
      C: "Turning used plastic bottles into clothing takes only a few steps.",
      D: "To begin with, the bottles are washed and cut into small flakes."
    },
    answer: "CDAB",
    orders: ["ACDB", "CADB", "CBDA", "CDAB"],
    hooks: [
      { in: "D", word: "the bottles", to: "C", why: "'the bottles' repeats 'used plastic bottles' from C, and 'To begin with' is the first of the 'few steps'." },
      { in: "A", word: "The flakes", to: "D", why: "'The flakes' are the 'small flakes' made in D. 'then' means a step came just before." },
      { in: "B", word: "these threads", to: "A", why: "'these threads' are the 'long, thin threads' made in A. 'Finally' closes the process." }
    ],
    wrong: {
      ACDB: { step: "L", why: "The chain snaps at once: 'The flakes' and 'then' both point back, and there is nothing behind them. Flakes of what?" },
      CADB: { step: "N", why: "The factory melts flakes that have not been cut yet, and 'then' arrives before 'To begin with'. D and A must touch, in that order." },
      CBDA: { step: "I", why: "'Finally, these threads' comes second: the shirts are finished before a single bottle has been washed. The hook 'these threads' finds no threads." }
    },
    gates: [
      { step: "L", ask: "Leader: which sentence can open?",
        choices: [
          { label: "A: The flakes are then melted…", correct: false, why: "'The flakes' is a repeat with 'the', and 'then' is a sign. Both need an earlier sentence." },
          { label: "C: Turning used plastic bottles…", correct: true, why: "C is general: it names the topic and promises 'a few steps'. It leans on nothing." },
          { label: "D: To begin with, the bottles…", correct: false, why: "It sounds like a start, but 'the bottles' points back: which bottles? C introduces them." }
        ],
        removes: [0] },
      { step: "I", ask: "Identify hooks: what does 'these threads' in B need before it?",
        choices: [
          { label: "The sentence that makes the threads (A)", correct: true, why: "A pointer needs its noun first, so B must come after A. C–B–D–A puts B before A." },
          { label: "The sentence about bottles (D)", correct: false, why: "D makes flakes, not threads." },
          { label: "Nothing: 'Finally' can go anywhere", correct: false, why: "'Finally' is a closing sign. It belongs at the end of the process." }
        ],
        removes: [2] },
      { step: "N", ask: "Next pairs: which two must touch?",
        choices: [
          { label: "A → D", correct: false, why: "That melts the flakes before they are cut." },
          { label: "D → A", correct: true, why: "'small flakes' → 'The flakes … then'. Lock D–A and cut the order that breaks it." },
          { label: "C → A", correct: false, why: "C talks about bottles. 'The flakes' would have nothing to point to." }
        ],
        removes: [1] },
      { step: "K", ask: "Key check: read C–D–A–B aloud. Does the chain tell the process?",
        choices: [
          { label: "Yes: a few steps → to begin with → then → finally", correct: true, why: "Topic, first step, next step, last step. Every link holds." },
          { label: "No: 'Finally' should come straight after the topic", correct: false, why: "A process cannot finish before it has begun." }
        ],
        removes: [] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_SAFE_1 = {
    id: "lab-safe-1", type: "safe", title: "The lost message: Mint's laptop",
    people: { me: "Ploy", them: "Fah" },
    before: [
      { from: "me", text: "You look exhausted. Group project?" },
      { from: "them", text: "Until two in the morning. And Mint's laptop crashed at midnight." }
    ],
    options: [
      { text: "Poor Mint!", kind: "bubble", correct: false, step: "A",
        reply: "Luckily, yes… hang on. Yes to what? You didn't ask me anything 😅",
        why: "Ahead: 'Luckily, yes' is the return to a yes/no question. A reaction like 'Poor Mint!' asks nothing, so the 'yes' has no serve." },
      { text: "Did she lose all of it?", kind: "bubble", correct: false, step: "E",
        reply: "Luckily, yes?! No, no. Losing everything would NOT be lucky. We only lost a page!",
        why: "Echo: 'Did she lose all of it? Luckily, yes… we only lost a page.' The exchange contradicts itself when you say it as one piece." },
      { text: "Did your laptop start again?", kind: "bubble", correct: false, step: "F",
        reply: "My laptop? Mine's fine. It was Mint's that died. Are you even reading my messages? 😂",
        why: "Flashback: the laptop that crashed was Mint's, not Fah's. Wrong person." },
      { text: "Was she able to get the file back?", kind: "bubble", correct: true, step: "E",
        reply: "Luckily, yes. She had saved a copy online, so we only lost a page.",
        why: "A yes/no question about Mint's file. 'Luckily, yes' answers it, and 'saved a copy online' explains how." }
    ],
    after: [
      { from: "them", text: "Luckily, yes. She had saved a copy online, so we only lost a page." }
    ],
    gates: [
      { step: "S", ask: "Scan the four: bubble, sticker or sign?",
        choices: [
          { label: "💬 bubble", correct: true, why: "All four are ordinary sentences: the words mean what they say. Bubble lane." },
          { label: "🧸 sticker", correct: false, why: "A sticker is an idiom. None of these has a hidden meaning." },
          { label: "🪧 sign", correct: false, why: "A sign is a short linking phrase, usually with a comma. These are whole turns." }
        ],
        removes: [] },
      { step: "A", ask: "Jump ahead: Fah replies 'Luckily, yes.' What serve gets that return?",
        choices: [
          { label: "A yes/no question", correct: true, why: "'Yes' answers a yes/no question. Cross out the option that asks nothing." },
          { label: "A reaction to her news", correct: false, why: "Nobody answers 'Poor Mint!' with 'Luckily, yes.'" },
          { label: "A 'what' or 'why' question", correct: false, why: "A wh- question gets information back, not 'yes'." }
        ],
        removes: [0] },
      { step: "F", ask: "Flash back: whose laptop crashed?",
        choices: [
          { label: "Fah's", correct: false, why: "Scroll up: Fah wrote 'Mint's laptop crashed'." },
          { label: "Mint's", correct: true, why: "So 'your laptop' is the wrong person. Cross it out." },
          { label: "Ploy's", correct: false, why: "Ploy is the one asking." }
        ],
        removes: [2] },
      { step: "E", ask: "Echo: say the line before, each remaining option and the line after as one exchange. Which one flows?",
        choices: [
          { label: "'Did she lose all of it?' 'Luckily, yes… we only lost a page.'", correct: false, why: "Lucky to lose it all, and then only a page was lost? It contradicts itself." },
          { label: "'Was she able to get the file back?' 'Luckily, yes. She had saved a copy online…'", correct: true, why: "Question, answer, explanation. It sounds like a real chat." }
        ],
        removes: [1] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_SAFE_2 = {
    id: "lab-safe-2", type: "safe", title: "The lost message: Mint has a plan",
    people: { me: "Ploy", them: "Mint" },
    before: [
      { from: "them", text: "Ploy, have you got a minute? I've thought of a way to split the history project so that nobody gets stuck with everything." }
    ],
    options: [
      { text: "I'm all ears.", kind: "sticker", correct: true, step: "E",
        reply: "OK, here's the plan: you and Fah do the interviews, and Pim and I make the slides.",
        why: "Plain message: 'I'm listening.' Mint has a plan to explain, and in the next line she explains it." },
      { text: "It's a piece of cake.", kind: "sticker", correct: false, step: "F",
        reply: "Easy? You haven't even heard it yet! 😂 Let me at least tell you what it is.",
        why: "Flashback: Mint has only said that she HAS a plan. Ploy cannot call it easy before she has heard it." },
      { text: "Let's play it by ear, then.", kind: "sticker", correct: false, step: "A",
        reply: "No plan?? I just said I've GOT a plan. That was the whole point of my message 😩",
        why: "Ahead: the next line is Mint laying out her plan. 'Play it by ear' means 'no plan, decide as we go': the wait/later family, not the one this chat needs." },
      { text: "Don't count your chickens yet.", kind: "sticker", correct: false, step: "A",
        reply: "Chickens? I'm not celebrating anything. I only wanted to tell you my idea…",
        why: "Ahead: 'Don't count your chickens' warns someone who is sure too early. Mint goes on to explain her plan, so the gap must invite her to speak." }
    ],
    after: [
      { from: "them", text: "OK, here's the plan: you and Fah do the interviews, and Pim and I make the slides." }
    ],
    gates: [
      { step: "S", ask: "Scan the four: bubble, sticker or sign?",
        choices: [
          { label: "💬 bubble", correct: false, why: "Nobody here is talking about real ears, cake or chickens." },
          { label: "🧸 sticker", correct: true, why: "All four are idioms. Read the feeling, not the words." },
          { label: "🪧 sign", correct: false, why: "These are complete turns, not linking phrases." }
        ],
        removes: [] },
      { step: "A", ask: "Jump ahead: Mint starts explaining her plan. What plain message did Ploy send?",
        choices: [
          { label: "👍 Go on, I'm listening (cheer / agree)", correct: true, why: "Mint goes straight on, so Ploy invited her to. Cross out the stickers from the wait / later family." },
          { label: "⏳ Let's wait and see (wait / later)", correct: false, why: "If Ploy had said 'wait', Mint would not launch into the plan." },
          { label: "👎 That's bad news (trouble / blame)", correct: false, why: "Nothing has gone wrong. Mint is offering a solution." }
        ],
        removes: [2, 3] },
      { step: "F", ask: "Flash back: has Ploy heard the plan yet?",
        choices: [
          { label: "Yes, Mint has explained it", correct: false, why: "Scroll up: Mint has only said she has thought of a way." },
          { label: "No, Mint has only said she has one", correct: true, why: "So Ploy cannot judge it yet. 'A piece of cake' (= easy) is the right family but the wrong member." }
        ],
        removes: [1] },
      { step: "E", ask: "Echo: 'I've thought of a way…' 'I'm all ears.' 'OK, here's the plan…' Does it flow?",
        choices: [
          { label: "Yes: offer to explain → 'I'm listening' → the plan", correct: true, why: "It sounds like a real chat. One option left, and the echo confirms it." },
          { label: "No: Ploy should answer with a fact", correct: false, why: "Mint asked for her attention, and Ploy gives it." }
        ],
        removes: [] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_SAFE_3 = {
    id: "lab-safe-3", type: "safe", title: "The lost message: the open day",
    people: { me: "Ploy", them: "Pim" },
    before: [
      { from: "them", text: "How was the university open day?" },
      { from: "me", text: "Better than I expected. The campus is huge, and the student guides were really friendly." }
    ],
    options: [
      { text: "Otherwise,", kind: "sign", correct: false, step: "A",
        reply: "Otherwise… what? 'Be friendly, or else we'll feed you'? Scariest warning ever 😂",
        why: "Ahead: 'Otherwise' is an IF sign. It warns what happens if something is not done. The next part is simply one more good thing." },
      { text: "On top of that,", kind: "sign", correct: true, step: "E",
        reply: "A free lunch too? I'm definitely going next year.",
        why: "GO ON: huge campus, friendly guides, and one more good thing. The sign adds." },
      { text: "On the other hand,", kind: "sign", correct: false, step: "A",
        reply: "Hold on. Is the free lunch the BAD part? I was waiting for a 'but'…",
        why: "Ahead: 'On the other hand' is a U-TURN. It needs the talk to change direction, but a free bag and lunch is more good news." },
      { text: "At the end of the day,", kind: "sign", correct: false, step: "F",
        reply: "That sounds like your final verdict. So the best thing about a whole university was… lunch? 😅",
        why: "Flashback: Ploy is still listing good points. 'At the end of the day' is a FLAG that sums everything up, and she has not finished yet." }
    ],
    after: [
      { from: "me", text: "they gave every visitor a free tote bag and lunch." },
      { from: "them", text: "A free lunch too? I'm definitely going next year." }
    ],
    gates: [
      { step: "S", ask: "Scan the four: bubble, sticker or sign?",
        choices: [
          { label: "💬 bubble", correct: false, why: "None of these is a full sentence." },
          { label: "🧸 sticker", correct: false, why: "They are not idioms with a hidden feeling." },
          { label: "🪧 sign", correct: true, why: "Short linking phrases, each with a comma. They steer the talk." }
        ],
        removes: [] },
      { step: "A", ask: "Jump ahead: '…they gave every visitor a free tote bag and lunch.' What does this part do?",
        choices: [
          { label: "➕ It adds one more good thing", correct: true, why: "So the talk goes on in the same direction. Cross out the U-TURN and the IF warning." },
          { label: "↩ It turns to a bad point", correct: false, why: "A free bag and lunch is not a bad point." },
          { label: "❓ It warns what happens if…", correct: false, why: "There is no condition and no warning here." }
        ],
        removes: [0, 2] },
      { step: "F", ask: "Flash back: is Ploy summing up, or still listing good points?",
        choices: [
          { label: "Summing up the whole day", correct: false, why: "A summary gives the overall verdict. A tote bag is a detail." },
          { label: "Still listing: campus, guides, and now one more", correct: true, why: "So the FLAG 'At the end of the day,' comes too early. Cross it out." }
        ],
        removes: [3] },
      { step: "E", ask: "Echo: '…the student guides were really friendly. On top of that, they gave every visitor a free tote bag and lunch.' Does it flow?",
        choices: [
          { label: "Yes: good, good, and even more good", correct: true, why: "GO ON joins two points that pull the same way." },
          { label: "No: it needs a contrast", correct: false, why: "Nothing here pulls the other way." }
        ],
        removes: [] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_SAFE_BOSS = {
    id: "lab-safe-boss", type: "safe", title: "The long conversation: Sunday at the pier café",
    people: { me: "Ploy", them: "Fah" },
    before: [
      { from: "them", text: "Are we still revising at the pier café on Sunday?" },
      { from: "me", text: "Yes! Mint has booked the big table by the window." },
      { from: "them", text: "Perfect. I've got the dentist at two, though, so I can't get there before four." },
      { from: "me", text: "No problem. Pim's bringing the practice papers, and I'll bring my notes on linkers." },
      { from: "them", text: "Should I bring anything?" },
      { from: "me", text: "Just your highlighters. Oh, and Mint says the café closes early on Sundays, at six." },
      { from: "them", text: "Six? That only gives me two hours with you all." }
    ],
    options: [
      { text: "I can send you the papers now.", kind: "bubble", correct: true, step: "E",
        reply: "That would be great, thanks. Then I can try them at home tonight and bring my questions.",
        why: "An offer earns 'That would be great, thanks', and 'them' in Fah's next sentence is the papers." },
      { text: "Two hours is plenty of time, honestly.", kind: "bubble", correct: false, step: "A",
        reply: "That would be great, thanks… wait. What would? You haven't offered me anything 😂",
        why: "Ahead: 'That would be great, thanks' is the return to an offer. An opinion about two hours offers nothing." },
      { text: "Then come at two, straight after lunch.", kind: "bubble", correct: false, step: "F",
        reply: "At two I'll be in the dentist's chair with my mouth wide open 😬 Scroll up!",
        why: "Flashback, a long way up: Fah has the dentist at two and cannot arrive before four. In a long conversation the clue can be many lines back." },
      { text: "Shall I ask Mint to move it to Saturday?", kind: "bubble", correct: false, step: "E",
        reply: "Um, sure… but 'try them at home tonight'? Try what? You haven't given me anything to try.",
        why: "Echo: it is an offer, so 'That would be great' fits. But Fah goes on: 'Then I can try them at home tonight'. 'Them' has nothing to point to." }
    ],
    after: [
      { from: "them", text: "That would be great, thanks. Then I can try them at home tonight and bring my questions." },
      { from: "me", text: "Deal. See you at four!" }
    ],
    gates: [
      { step: "S", ask: "Scan the four: bubble, sticker or sign?",
        choices: [
          { label: "💬 bubble", correct: true, why: "Four ordinary sentences. Bubble lane, even in a long conversation." },
          { label: "🧸 sticker", correct: false, why: "No idioms here." },
          { label: "🪧 sign", correct: false, why: "These are whole turns, not linking phrases." }
        ],
        removes: [] },
      { step: "A", ask: "Jump ahead: Fah replies 'That would be great, thanks.' What serve gets that return?",
        choices: [
          { label: "An offer or a suggestion", correct: true, why: "We thank people for offers. Cross out the option that offers nothing." },
          { label: "An opinion", correct: false, why: "'Two hours is plenty' is an opinion. Nobody replies 'That would be great, thanks' to an opinion." },
          { label: "An apology", correct: false, why: "An apology gets 'Never mind' or 'That's OK'." }
        ],
        removes: [1] },
      { step: "F", ask: "Flash back, right to the top: when can Fah arrive?",
        choices: [
          { label: "Any time after lunch", correct: false, why: "Scroll up to her third message." },
          { label: "Not before four: she has the dentist at two", correct: true, why: "So 'come at two' ignores the facts. Cross it out." },
          { label: "Only after six", correct: false, why: "Six is when the café closes." }
        ],
        removes: [2] },
      { step: "E", ask: "Echo: Fah continues, 'Then I can try them at home tonight.' What is 'them'?",
        choices: [
          { label: "The practice papers Ploy offers to send", correct: true, why: "The whole exchange holds together: offer, thanks, plan." },
          { label: "The highlighters", correct: false, why: "Fah already owns those, and nobody 'tries' highlighters at home." },
          { label: "Saturday and Sunday", correct: false, why: "You cannot try days at home. Moving the day leaves 'them' with nothing to point to." }
        ],
        removes: [3] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_SLOT_1 = {
    id: "lab-slot-1", type: "slot", title: "Pim's essay: the night market",
    before: "By the time the rain stopped, most of the stalls ",
    after: " for the night.",
    outside: "By the time the rain stopped",
    lane: "FORM",
    options: [
      { text: "close", correct: false, clash: "outside", step: "O",
        why: "'close' is the present simple, for habits and facts. The clue outside the slot, 'By the time the rain stopped', puts the whole sentence in the past, so the time line cracks." },
      { text: "closing", correct: false, clash: "left", step: "L",
        why: "'most of the stalls' is a subject, and a subject needs a full verb. An -ing form alone is only half a verb: there is no 'were' to carry it." },
      { text: "had closed", correct: true, clash: null, step: "T",
        why: "'By the time' + past simple marks a point in the past. The stalls closed before that point, and the earlier of two past actions takes had + past participle." },
      { text: "have closed", correct: false, clash: "outside", step: "O",
        why: "'have closed' ties the action to now. But 'stopped' fixes the story at a finished moment in the past, so the bridge to the present has nothing to stand on." }
    ],
    gates: [
      { step: "S", ask: "Shape: what changes across the four?",
        choices: [
          { label: "🔤 form: one verb in four forms", correct: true, why: "close, closing, had closed, have closed: the same verb each time. FORM lane." },
          { label: "🔗 link word: four different small words", correct: false, why: "These are not connectors or prepositions." },
          { label: "💡 meaning: four different content words", correct: false, why: "The meaning 'close' stays the same. Only the form changes." }
        ],
        removes: [] },
      { step: "L", ask: "Left and right: 'most of the stalls ____ for the night.' What do the neighbours need?",
        choices: [
          { label: "A noun", correct: false, why: "The subject is already there: 'most of the stalls'." },
          { label: "A full verb for the subject", correct: true, why: "A subject on the left and no verb anywhere: the slot must hold a complete verb. Cross out the bare -ing form." },
          { label: "An adjective", correct: false, why: "There is no 'were' or 'looked' for an adjective to follow." }
        ],
        removes: [1] },
      { step: "O", ask: "Outside: 'By the time the rain stopped'. When did the stalls close?",
        choices: [
          { label: "Every night, as a habit", correct: false, why: "'stopped' is one finished evening, not a habit." },
          { label: "Before a moment in the past", correct: true, why: "Earlier than another past action: had + past participle. Cross out the present form and the form linked to now." },
          { label: "Some time before now", correct: false, why: "The sentence never reaches 'now'. It stays in that rainy evening." }
        ],
        removes: [0, 3] },
      { step: "T", ask: "Try it: 'By the time the rain stopped, most of the stalls had closed for the night.'",
        choices: [
          { label: "It sounds right and makes sense", correct: true, why: "First the stalls closed, then the rain stopped. The sentence tells that order clearly." },
          { label: "It still sounds wrong", correct: false, why: "Read it once more: subject, full verb, and a time line that matches." }
        ],
        removes: [] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_SLOT_2 = {
    id: "lab-slot-2", type: "slot", title: "Pim's essay: the delivery riders",
    before: "The riders delivered every order on time ",
    after: " the heavy rain and the traffic along Sukhumvit Road.",
    outside: "on time",
    lane: "LINKWORD",
    options: [
      { text: "despite", correct: true, clash: null, step: "T",
        why: "'despite' takes a noun phrase ('the heavy rain and the traffic') and marks a contrast: on time, even with rain and traffic against them." },
      { text: "although", correct: false, clash: "right", step: "L",
        why: "'although' needs a full clause after it, with a subject and a verb. 'the heavy rain and the traffic…' is only a noun phrase, so the right-hand neighbour cracks." },
      { text: "thanks to", correct: false, clash: "outside", step: "O",
        why: "The grammar is fine: 'thanks to' takes a noun. But it gives a helpful cause, and rain and traffic do not help anyone arrive 'on time'. The meaning outside the slot needs a U-TURN, not a BECAUSE." },
      { text: "regardless", correct: false, clash: "right", step: "L",
        why: "'regardless' cannot touch a noun directly. Its fixed partner is 'of': 'regardless of the rain'. Without 'of', the join breaks." }
    ],
    gates: [
      { step: "S", ask: "Shape: what changes across the four?",
        choices: [
          { label: "🔤 form: one word in four forms", correct: false, why: "These are four different words." },
          { label: "🔗 link word: four different linking words", correct: true, why: "Four small words that join ideas. LINK-word lane: check what follows, then the road sign." },
          { label: "🔀 order: the same words in different orders", correct: false, why: "Each option is a different word." }
        ],
        removes: [] },
      { step: "L", ask: "Left and right: what comes straight after the gap?",
        choices: [
          { label: "A full clause (subject + verb)", correct: false, why: "Look again: there is no verb after the gap." },
          { label: "A noun phrase: 'the heavy rain and the traffic…'", correct: true, why: "So the slot needs a word that can take a noun directly. 'although' needs a clause, and 'regardless' needs 'of'." },
          { label: "An -ing verb", correct: false, why: "'the heavy rain' is a noun phrase." }
        ],
        removes: [1, 3] },
      { step: "O", ask: "Outside: 'on time' and 'heavy rain and traffic'. Which road sign joins them?",
        choices: [
          { label: "↩ U-TURN: one pulls against the other", correct: true, why: "Rain and traffic should make riders late, yet they were on time. Cross out the option that gives a helpful cause." },
          { label: "∵ BECAUSE: the rain is the reason", correct: false, why: "Rain and traffic are not the reason the riders were on time." },
          { label: "➕ GO ON: it simply adds", correct: false, why: "The two halves pull in opposite directions." }
        ],
        removes: [2] },
      { step: "T", ask: "Try it: 'The riders delivered every order on time despite the heavy rain and the traffic along Sukhumvit Road.'",
        choices: [
          { label: "It sounds right and makes sense", correct: true, why: "despite + noun phrase, and the contrast is clear." },
          { label: "It needs 'of' after 'despite'", correct: false, why: "'despite of' is a classic trap. It is 'despite the rain' or 'in spite of the rain'." }
        ],
        removes: [] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_HUNT_1 = {
    id: "lab-hunt-1", type: "hunt", title: "The forwarded ad: Riverside Study Café",
    text: {
      kind: "ad",
      title: "Riverside Study Café",
      from: "Forwarded to M6 class group",
      paragraphs: [
        "A quiet place to study, two minutes from the pier.",
        "Day pass: 199 baht, 9:00–21:00, including one drink and unlimited Wi-Fi.",
        "Private rooms for up to four people: 80 baht extra per hour. Book at least one day ahead.",
        "Show your school ID for 10% off the day pass, weekdays only."
      ]
    },
    question: "What must a student do to get a discount on the day pass?",
    lane: "DETAIL",
    keywords: ["discount", "pass"],
    proof: "Show your school ID for 10% off the day pass, weekdays only.",
    options: [
      { text: "Book a day ahead", correct: false, fake: "twisted", step: "N",
        live: "She books on Monday for Tuesday, arrives feeling clever, and pays the full 199 baht. Booking ahead was the rule for private rooms, not a discount.",
        why: "TWISTED: the words 'book … one day ahead' are in the ad, but they belong to the private rooms. They have nothing to do with paying less." },
      { text: "Order a second drink", correct: false, fake: "not-there", step: "U",
        live: "She orders a second iced tea and waits for the discount. The cashier smiles and adds 60 baht to the bill.",
        why: "NOT THERE: the ad mentions one drink in the day pass and nothing else about drinks. Go where the key words point and you will not find it." },
      { text: "Show a school ID on a weekday", correct: true, fake: null, step: "T",
        live: "Wednesday afternoon, ID on the counter: 10% off, as promised. She spends the difference on a biscuit.",
        why: "The last line gives both conditions: a school ID, and a weekday." },
      { text: "Show a school ID whenever she visits", correct: false, fake: "too-big", step: "T",
        live: "Saturday morning, ID in hand. 'Sorry, weekdays only.' Full price, and a free lesson in reading the small print.",
        why: "TOO BIG: 'whenever' covers every day, but the ad says 'weekdays only'. Testing the proof word by word catches it." }
    ],
    gates: [
      { step: "H", ask: "Head the question: what kind is it?",
        choices: [
          { label: "🎯 big picture", correct: false, why: "It does not ask what the whole ad is for." },
          { label: "🔎 detail", correct: true, why: "'What must a student do…' asks for a condition written in the ad. DETAIL lane: check the conditions." },
          { label: "🧠 infer", correct: false, why: "Nothing to work out. The answer is printed in the ad." }
        ],
        removes: [] },
      { step: "U", ask: "Underline and go: the key words are 'discount' and 'day pass'. Which line do they point to?",
        choices: [
          { label: "Day pass: 199 baht… including one drink", correct: false, why: "That line gives the full price, not a way to pay less." },
          { label: "Private rooms… Book at least one day ahead", correct: false, why: "That line is about rooms, and it costs extra." },
          { label: "Show your school ID for 10% off the day pass…", correct: true, why: "'10% off' is the ad's way of saying 'discount'. Nothing on this line is about drinks, so that option is not there." }
        ],
        removes: [1] },
      { step: "N", ask: "Narrow it: 'Book a day ahead' uses the ad's own words. Which fake is it?",
        choices: [
          { label: "❌ not there", correct: false, why: "The words are there. Look at what they are attached to." },
          { label: "🔄 twisted", correct: true, why: "The ad's words, moved to the wrong thing: booking ahead is for private rooms." },
          { label: "📏 too big", correct: false, why: "It does not stretch a true statement. It attaches a rule to the wrong offer." }
        ],
        removes: [0] },
      { step: "T", ask: "Test it: put your finger on the proof. What do the last two words, 'weekdays only', rule out?",
        choices: [
          { label: "'whenever she visits'", correct: true, why: "'Whenever' includes weekends. The proof is smaller than that option." },
          { label: "'on a weekday'", correct: false, why: "That is exactly what the proof says." }
        ],
        removes: [3] }
    ],
    examNote: EXAM_NOTE
  };

  var LAB_HUNT_2 = {
    id: "lab-hunt-2", type: "hunt", title: "The forwarded post: 'Night owls score higher!'",
    text: {
      kind: "post",
      title: "Survey PROVES night owls score higher!!",
      from: "Forwarded many times",
      paragraphs: [
        "During exam week, a survey asked 120 M6 students at a Bangkok school about their usual bedtime, their latest mock score and their weekend tutoring.",
        "A note under the table adds: 'Scores rose with hours of weekend tutoring, not with bedtime.'"
      ],
      table: {
        head: ["Usual bedtime", "Students", "Average mock score", "Weekend tutoring (hours)"],
        rows: [
          ["Before 22:00", "18", "61", "2"],
          ["22:00–23:59", "54", "64", "3"],
          ["00:00–01:00", "36", "66", "5"],
          ["After 01:00", "12", "58", "2"]
        ]
      }
    },
    question: "What does the survey suggest about the students with the highest average score?",
    lane: "INFER",
    keywords: ["highest", "score"],
    proof: "Scores rose with hours of weekend tutoring, not with bedtime.",
    options: [
      { text: "They form the biggest group.", correct: false, fake: "twisted", step: "U",
        live: "Ploy posts 'the biggest group wins!' Fah replies with a screenshot of the table: 54 is more than 36. The group chat adds a correction note.",
        why: "TWISTED: the highest score (66) is in the 00:00–01:00 row, which has 36 students. The biggest group, 54, is the row above. Right table, wrong row." },
      { text: "They were surveyed in exam week.", correct: false, fake: "off-question", step: "T",
        live: "True, and no help at all: every group was surveyed that week. Fah: 'OK… and?'",
        why: "TRUE BUT OFF-QUESTION: all 120 students were surveyed in exam week. It says nothing special about the highest scorers." },
      { text: "Their late bedtime made them smarter.", correct: false, fake: "too-big", step: "N",
        live: "Half the class stays up until one 'for science'. Monday's quiz is very quiet, and the After 01:00 row, with its average of 58, explains why.",
        why: "TOO BIG: that is the headline's claim, not the survey's. The note says scores did not rise with bedtime, and the latest sleepers scored lowest." },
      { text: "Their tutoring may explain their scores better than bedtime.", correct: true, fake: null, step: "T",
        live: "Fah pins the note to the chat: 'So it's the tutoring, not the bedtime. Everyone go to sleep.' Rumour over.",
        why: "One safe step from the text: this group has the most tutoring (5 hours), and the note links scores to tutoring, not to bedtime. 'May' keeps the claim small." }
    ],
    gates: [
      { step: "H", ask: "Head the question: what kind is it?",
        choices: [
          { label: "🔎 detail", correct: false, why: "The answer is not printed word for word." },
          { label: "🧠 infer", correct: true, why: "'Suggest' means the answer is one small, safe step from what the text says. You will need the table too." },
          { label: "📖 word", correct: false, why: "It does not ask what a word means." }
        ],
        removes: [] },
      { step: "U", ask: "Underline and go: 'highest' and 'score'. Which row of the table do they point to?",
        choices: [
          { label: "22:00–23:59 (54 students, 64)", correct: false, why: "That is the biggest group, not the highest score." },
          { label: "00:00–01:00 (36 students, 66)", correct: true, why: "66 is the highest average. Read across: 36 students, 5 hours of tutoring. So it is not the biggest group." },
          { label: "After 01:00 (12 students, 58)", correct: false, why: "58 is the lowest average in the table." }
        ],
        removes: [0] },
      { step: "N", ask: "Narrow it: 'Their late bedtime made them smarter.' Which fake is it?",
        choices: [
          { label: "📏 too big", correct: true, why: "It claims a cause that the survey never gives. The note says the opposite: 'not with bedtime'." },
          { label: "🎯 true but off-question", correct: false, why: "It is not true according to the survey." },
          { label: "It is not a fake", correct: false, why: "A headline with two exclamation marks is not proof. Check the note under the table." }
        ],
        removes: [2] },
      { step: "T", ask: "Test it: two options are left. Which one does the note prove AND answers the question about the highest scorers?",
        choices: [
          { label: "They were surveyed in exam week.", correct: false, why: "True of every student, so it tells us nothing about this group." },
          { label: "Their tutoring may explain their scores…", correct: true, why: "Point to it: 'Scores rose with hours of weekend tutoring, not with bedtime.'" }
        ],
        removes: [1] }
    ],
    examNote: EXAM_NOTE
  };

  /* ───────────────────────── QUEST ───────────────────────── */

  window.QUEST = {
    story: {
      prologue: [
        { who: "Mint", text: "Revision night! Notes are in the chat, practice papers are in the folder, and snacks are on Pim. Nobody logs off until Section III is done." },
        { who: "Pim", text: "Snacks confirmed. Was that thunder? It's getting loud over the river." },
        { who: "System", text: "⚠ Storm over Bangkok. Connection lost." },
        { who: "Fah", text: "I'm back. But half of our 'Road to 14 March' chat is missing, and the rest has come through in the wrong order. Mint's notes are scrambled too." },
        { who: "Mint", text: "It's fine, I'll just guess what went where. Quickly." },
        { who: "Ploy", text: "Guessing is how we lose marks, Mint. My tutor, Sonia, has a better way. I can hear her saying it right now." },
        { who: "Sonia", text: "Don't fix it by guessing. Fix it by route. First, TYPE: what kind of question is it? Then follow its route, stop as soon as one option is left, and CHECK." },
        { who: "Sonia", text: "Four routes cover the whole paper: LINK, SAFE, SLOT and HUNT. Restore the signal in four districts, and you'll be ready for the Exam Hall." },
        { who: "Ploy", text: "Briefing first, then Chain Bridge. Let's get our signal back." }
      ],
      finale: [
        { who: "Sonia", text: "It's the night before. Every district has its signal back. Put the notes away and get some sleep." },
        { who: "Ploy", text: "And if my mind goes blank tomorrow?" },
        { who: "Sonia", text: "Then ask the first question: what TYPE is it? The route does the rest. And notice whose voice is asking those questions now. It isn't mine any more. It's your own." },
        { who: "Mint", text: "Sunday 14 March, eleven o'clock. Phones off and in our bags at the door. Just the paper and a pencil." },
        { who: "Fah", text: "Eighty questions, ninety minutes. About a minute each, never more than two. And no marks are taken off for a wrong answer, so we answer everything." },
        { who: "Ploy", text: "TYPE, route, stop when one option is left, CHECK. On paper, with a pencil: the same steps we've used every night on this road." },
        { who: "Pim", text: "See you in the 80+ club. The snacks afterwards are on me." }
      ]
    },

    sorter: [
      { text: "Waiter: Would you like to see the dessert menu?\nGuest: ____ I couldn't eat another bite.",
        route: "SAFE", why: "Two speakers and a missing turn: it's a conversation, so SAFE." },
      { text: "Nan: I've got some news about the school trip.\nJune: ____\nNan: It's been moved to Chiang Mai!\n1. I'm all ears.   2. It's a piece of cake.",
        route: "SAFE", why: "A lost line between two speakers. The options are idioms, but the route is still SAFE (sticker lane)." },
      { text: "A: The printer has jammed again.\nB: ____ the shop downstairs can print it for us.\n1. At any rate,   2. Otherwise,",
        route: "SAFE", why: "The gap is a linking phrase, but it sits inside a dialogue: SAFE (sign lane)." },
      { text: "Coral reefs, ____ cover less than one per cent of the ocean floor, are home to a quarter of all sea life.\n1. what   2. which   3. where   4. whose",
        route: "SLOT", why: "One gap inside a passage sentence, with four small words to choose from: SLOT." },
      { text: "The new footbridge is expected ____ by the end of next year.\n1. finish   2. finishing   3. to finish   4. to be finished",
        route: "SLOT", why: "A gap in a sentence and one verb in four forms: SLOT (FORM lane)." },
      { text: "Researchers still cannot explain ____ the same beach every year.\n1. why the turtles choose   2. why do the turtles choose",
        route: "SLOT", why: "A gap in a passage where the same words come in different orders: SLOT (ORDER lane)." },
      { text: "A. They then store it in wax cells.\nB. Bees collect nectar from flowers.\nC. Finally, it thickens into honey.\nD. Back at the hive, they pass it to other bees.\n1. B–A–D–C   2. B–D–A–C",
        route: "LINK", why: "Four sentences A–D and four possible orders: paragraph order, so LINK." },
      { text: "A. This habit saves her about an hour a day.\nB. Dao plans her whole week every Sunday evening.\nC. …\nD. …\nWhich order is correct?",
        route: "LINK", why: "You are asked to put sentences in order: LINK. Start with the leader." },
      { text: "A. However, the ban lasted only a month.\nB. In 2019, the town banned cars from its old centre.\nC. …\nD. …\n1. A–B–D–C   2. B–A–C–D",
        route: "LINK", why: "The options are orders of A–D, not words: LINK." },
      { text: "WEEKEND SALE at PaperHouse! All notebooks 20% off; members save 30%. Ends Sunday.\nHow much does a member save on a notebook?",
        route: "HUNT", why: "A text (here an ad) followed by a question about it: reading, so HUNT." },
      { text: "A fire closed part of Rama IV Road for three hours on Monday morning. Nobody was hurt, but hundreds of commuters were late for work.\nWhat is the report mainly about?",
        route: "HUNT", why: "A news report and a main-idea question: HUNT (big picture lane)." },
      { text: "Library visits — Mon: 120 · Tue: 95 · Wed: 150\nOn which day did the fewest students visit the library?",
        route: "HUNT", why: "A table or chart with a question is still reading: HUNT (numbers lane)." }
    ],

    districts: [
      { id: "link", route: "LINK", name: "Chain Bridge", icon: "🔗", color: "#7c3aed",
        place: "A footbridge over the Chao Phraya, lit violet at dusk",
        problem: "Mint's revision notes arrived as four messages in the wrong order.",
        intro: [
          { who: "Mint", text: "My notes came through in pieces. Four messages each time, and never in the order I sent them." },
          { who: "Sonia", text: "A paragraph is a chain. Every sentence after the first hooks back to the one before it. Find the leader, follow the hooks, and the bridge lights come back on." },
          { who: "Ploy", text: "Leader, Identify hooks, Next pairs, Key check. LINK." }
        ],
        outro: [
          { who: "Mint", text: "The lights are on the whole way across! And my notes actually make sense again." },
          { who: "Sonia", text: "Five questions in the exam work exactly like this. Leader first, hooks next, and stop as soon as one order is left." },
          { who: "Ploy", text: "Next stop: the pier. Fah says our meet-up chat is full of holes." }
        ],
        missions: ["link-1", "link-2"] },

      { id: "safe", route: "SAFE", name: "Chat Harbour", icon: "💬", color: "#0f766e",
        place: "A riverside pier with a café, where the crew meets after school",
        problem: "Messages are missing from the crew's meet-up chat, and the app can only guess what was sent.",
        intro: [
          { who: "Fah", text: "The chat has holes in it. For every lost message the app suggests four, and they all look possible until you read on." },
          { who: "Sonia", text: "So read on. Scan the four, jump Ahead to the line after the gap, Flash back to who is talking, then Echo the exchange. Play it SAFE." },
          { who: "Ploy", text: "Bubbles, stickers and signs. Three lanes, one route." }
        ],
        outro: [
          { who: "Fah", text: "Every message is back, and the harbour lights are steady. I can finally see what time we agreed to meet." },
          { who: "Sonia", text: "Twenty questions in Section I, and you now have a lane for each kind. Remember: the return answers the serve." },
          { who: "Pim", text: "Can someone look at my essay now? My keyboard has a mind of its own." }
        ],
        missions: ["safe-1", "safe-2", "safe-3"],
        boss: LAB_SAFE_BOSS },

      { id: "slot", route: "SLOT", name: "Keyboard Workshop", icon: "⌨️", color: "#1d4ed8",
        place: "A glass co-working space near Sam Yan, with a keyboard-shaped front wall",
        problem: "Keyboard suggestions keep putting the wrong words into Pim's scholarship essay.",
        intro: [
          { who: "Pim", text: "Every time I reach a gap, the keyboard offers four words. I pick one, and the sentence falls apart." },
          { who: "Sonia", text: "Only one shape fits each slot. Look at the Shape of the four, then Left and right, then Outside, then Try it aloud. SLOT." },
          { who: "Ploy", text: "So the neighbours tell us what fits. We don't choose by feeling." }
        ],
        outro: [
          { who: "Pim", text: "Essay sent, and every slot is clean. The whole building is glowing blue." },
          { who: "Sonia", text: "Fifteen gaps in the exam, and each one is a slot. Neighbours first, then the wider sentence." },
          { who: "Fah", text: "Good timing. There's a rumour spreading in the class group, and I want proof before anyone believes it." }
        ],
        missions: ["slot-1", "slot-2"] },

      { id: "hunt", route: "HUNT", name: "Newsroom Tower", icon: "📰", color: "#be185d",
        place: "A media tower near Asok, with a news ticker running across its screen",
        problem: "Forwarded posts and polls are spreading rumours in the class group, and nobody is checking the text.",
        intro: [
          { who: "Fah", text: "Someone forwards a post, someone adds a poll, and forty people vote without reading it. I want proof." },
          { who: "Sonia", text: "Then hunt for it. Head the question, Underline two key words and go, Narrow out the four fakes, and Test the proof. HUNT." },
          { who: "Ploy", text: "Question first, text second. Half the exam is reading, so this tower matters most." }
        ],
        outro: [
          { who: "Fah", text: "Rumour corrected, proof pinned to the top of the chat. The ticker is running properly again." },
          { who: "Sonia", text: "Forty questions in Section II. Every wrong option is one of four fakes, and you can now name each of them." },
          { who: "Ploy", text: "Four districts, four routes. Only the Exam Hall is left." }
        ],
        missions: ["hunt-1", "hunt-2"] },

      { id: "exam", route: "ALL", name: "Exam Hall", icon: "🏛️", color: "#d4a017",
        place: "The school hall with the clock tower: Sunday 14 March, 11:00",
        problem: "Eighty questions in ninety minutes, on paper, with a pencil and no signal at all.",
        intro: [
          { who: "Sonia", text: "This is where the routes meet. A full paper has 80 questions and 90 minutes: about a minute each, never more than two." },
          { who: "Ploy", text: "Section I in 14 minutes, Section II in 46, Section III in 18, and 12 minutes to check." },
          { who: "Sonia", text: "Sit a full paper when you are ready, or warm up with a ten-minute sprint. Afterwards, look at which step would have caught each mistake." }
        ],
        outro: [
          { who: "Sonia", text: "A mock score is information, not a verdict. Find the route that leaked marks and walk it again." },
          { who: "Ploy", text: "Goal: 80 or more. One route at a time." }
        ],
        missions: [] }
    ],

    missions: {
      "link-1": {
        id: "link-1", district: "link", title: "Leader & hooks", lane: "LEADER", lanes: ["LEADER", "HOOKS"],
        goal: "Find the sentence that can open, then spot the words that point back.",
        story: [
          { who: "Mint", text: "My notes on the water-station project came through as four separate messages, in the wrong order. I can't even tell which one starts." },
          { who: "Ploy", text: "One of them begins with 'However'. That can't be the first thing you said." },
          { who: "Sonia", text: "Good. A leader stands on its own. Find the sentence that needs nothing before it." },
          { who: "Mint", text: "And after that?" },
          { who: "Sonia", text: "Follow the hooks: words like 'these', 'however' and 'the' that point back. Each one is a link in the chain." }
        ],
        learn: [
          { letter: "L", word: "Leader", ask: "Leader: which sentence can open?",
            explain: "The opener is the most general sentence. It starts the topic and leans on nothing: no pointer (this, these, it, they) and no sign (However, Finally). Cross out every order that begins with a sentence that cannot open.",
            example: "'However, the first week was far from easy.' cannot open: 'However' has nothing to turn from." },
          { letter: "I", word: "Identify hooks", ask: "Identify hooks: what points back?",
            explain: "Every later sentence hooks back to the one before. Look for three kinds of hook: pointers (these problems), signs (However, As a result) and repeats (a station → the station). Each hook tells you what must come earlier.",
            example: "'These problems disappeared…' → the sentence that names the problems must come before it." },
          { letter: "N", word: "Next pairs", ask: "Next pairs: which two must touch?",
            explain: "A hook and the thing it points to usually sit side by side. Lock that pair and cut every order that separates it. You will train this step fully in the next mission.",
            example: "'However' turns from the good news, so the good-news sentence and the 'However' sentence touch." },
          { letter: "K", word: "Key check", ask: "Key check: read the chain aloud.",
            explain: "Read your order as one paragraph. If every hook lands on something, the chain holds. If you stumble or ask 'which ones?', a link is in the wrong place.",
            example: "News → however → that week's trouble → these problems solved. Every link holds." }
        ],
        lab: LAB_LINK_1,
        practice: { route: "LINK", lanes: ["LEADER", "HOOKS"], n: 6 },
        card: "link-leader"
      },

      "link-2": {
        id: "link-2", district: "link", title: "Next pairs & key check", lane: "PAIRS", lanes: ["PAIRS"],
        goal: "Lock two sentences that must touch, cut the orders that split them, then read the chain.",
        story: [
          { who: "Mint", text: "Next batch: my notes on how bottles become sports shirts. Three of the four orders start with the same sentence, so the leader won't settle it." },
          { who: "Sonia", text: "Then lock a pair. Find two sentences that must touch, and cut every order that pulls them apart." },
          { who: "Ploy", text: "'The flakes' has to come straight after the sentence that makes the flakes." },
          { who: "Sonia", text: "Exactly. Then do the key check: read the whole chain aloud. If it tells the story, the bridge lights hold." }
        ],
        learn: [
          { letter: "L", word: "Leader", ask: "Leader: which sentence can open?",
            explain: "Start here even when it looks easy: it often removes one order straight away. In a process text, the leader names the whole process. A sentence that begins with a step ('then', 'the flakes') cannot open.",
            example: "'Turning used plastic bottles into clothing takes only a few steps.' opens. 'The flakes are then melted…' cannot." },
          { letter: "I", word: "Identify hooks", ask: "Identify hooks: what points back?",
            explain: "In process and comparison texts the hooks are step signs (To begin with, then, Finally; By contrast, Similarly) and repeats with 'the' or 'these'. List them before you look at the four orders.",
            example: "'Finally, these threads…' has two hooks: a closing sign and a pointer to the threads." },
          { letter: "N", word: "Next pairs", ask: "Next pairs: which two must touch?",
            explain: "This is the step that decides most items. Find a noun that is introduced with 'a' or no article and then repeated with 'the' or 'these': those two sentences must touch, in that order. Lock the pair and cross out every order that breaks it.",
            example: "'…cut into small flakes.' → 'The flakes are then melted…' D and A are locked." },
          { letter: "K", word: "Key check", ask: "Key check: read the chain aloud.",
            explain: "One order is left, so read it as a paragraph, quietly, in your head. In a process, the steps should happen in real-world order. In a comparison, each side should be finished before the text turns.",
            example: "A few steps → to begin with → then → finally. The chain tells the process." }
        ],
        lab: LAB_LINK_2,
        practice: { route: "LINK", lanes: ["PAIRS"], n: 6 },
        card: "link-pairs"
      },

      "safe-1": {
        id: "safe-1", district: "safe", title: "Bubble lane", lane: "BUBBLE", lanes: ["BUBBLE"],
        goal: "When the options are ordinary sentences, let the line after the gap choose for you.",
        story: [
          { who: "Fah", text: "Our meet-up chat has holes in it. The app offers four possible messages for each gap, and I honestly can't remember which one you sent." },
          { who: "Ploy", text: "These four are all ordinary sentences. Bubbles." },
          { who: "Sonia", text: "Then jump ahead. The line after the gap is the return. Ask yourself: what serve gets that return?" },
          { who: "Ploy", text: "And if two of them still fit?" },
          { who: "Sonia", text: "Flash back to who is talking and what just happened. Then echo all three lines as one exchange." }
        ],
        learn: [
          { letter: "S", word: "Scan", ask: "Scan the four: bubble, sticker or sign?",
            explain: "Look at the four options only, before you read the dialogue. If they are normal sentences, questions or one-word reactions, and the words mean what they say, you are in the bubble lane.",
            example: "'Poor Mint!' / 'Did she lose all of it?' → ordinary sentences: 💬 bubbles." },
          { letter: "A", word: "Ahead", ask: "Jump ahead: what serve gets that return?",
            explain: "Read the line after the blank first. It is the return, so the blank must be the serve that earns it: a question gets an answer, an offer gets 'Yes, please', a thank-you gets 'My pleasure'. If the next line starts with 'but', the blank pulls the other way.",
            example: "The next line is 'Luckily, yes.' → the blank must be a yes/no question." },
          { letter: "F", word: "Flashback", ask: "Flash back: who's talking, what just happened?",
            explain: "Scroll up to the line before the blank. Cross out any option with the wrong facts, the wrong person or the wrong mood for this speaker.",
            example: "'Did your laptop start again?' → wrong person. It was Mint's laptop." },
          { letter: "E", word: "Echo", ask: "Echo: say the three lines as one exchange.",
            explain: "Say the line before, your option and the line after together, in your head. A real exchange flows. If it contradicts itself or sounds odd, the option is wrong.",
            example: "'Did she lose all of it?' 'Luckily, yes… we only lost a page.' → it contradicts itself." }
        ],
        lab: LAB_SAFE_1,
        practice: { route: "SAFE", lanes: ["BUBBLE"], n: 6 },
        card: "safe-bubble"
      },

      "safe-2": {
        id: "safe-2", district: "safe", title: "Sticker lane", lane: "STICKER", lanes: ["STICKER"],
        goal: "When the options are idioms, read the feeling, not the words.",
        story: [
          { who: "Mint", text: "This gap is strange. All four suggestions are sayings: ears, cake, chickens…" },
          { who: "Sonia", text: "Stickers. Don't read the words, read the feeling. Say the plain message in three words, then pick its family." },
          { who: "Ploy", text: "'I'm all ears' is… 'I'm listening'." },
          { who: "Sonia", text: "Cheer or agree, trouble or blame, wait or later, order or advice. Four families. The line after the gap tells you which one the chat needs." }
        ],
        learn: [
          { letter: "S", word: "Scan", ask: "Scan the four: bubble, sticker or sign?",
            explain: "If the options are idioms or sayings, where the words do not mean what they say, you are in the sticker lane. Like a sticker in a chat, an idiom sends a feeling in one tap.",
            example: "'I'm all ears.' / 'It's a piece of cake.' → 🧸 stickers." },
          { letter: "A", word: "Ahead", ask: "Jump ahead: what's the plain message?",
            explain: "Read the line after the blank and ask what the speaker must have meant. Say it in three plain words, then pick the family: 👍 cheer / agree, 👎 trouble / blame, ⏳ wait / later, 🎯 order / advice. Cross out the stickers from the other families.",
            example: "Mint goes on to explain her plan → the message was 'Go on, I'm listening' → 👍." },
          { letter: "F", word: "Flashback", ask: "Flash back: who's talking, what just happened?",
            explain: "Two stickers can come from the same family. Check the facts so far: who knows what, and what mood is the speaker in? A sticker that judges something nobody has heard yet does not fit.",
            example: "'It's a piece of cake' (= easy) fails: Ploy hasn't heard the plan yet." },
          { letter: "E", word: "Echo", ask: "Echo: say the three lines as one exchange.",
            explain: "Swap the sticker for its plain message and say the exchange. If the plain version flows, the sticker fits.",
            example: "'I've thought of a way…' 'I'm listening.' 'OK, here's the plan…' → it flows." }
        ],
        lab: LAB_SAFE_2,
        practice: { route: "SAFE", lanes: ["STICKER"], n: 6 },
        card: "safe-sticker"
      },

      "safe-3": {
        id: "safe-3", district: "safe", title: "Sign lane", lane: "SIGN", lanes: ["SIGN"],
        goal: "When the options are linking phrases, name the road sign the next part needs.",
        story: [
          { who: "Pim", text: "Mine is cut off in the middle of a message. The gap is only a short phrase with a comma, and then my sentence carries on." },
          { who: "Sonia", text: "That's a sign. It tells the listener where the talk goes next. Read the part after it: does it add, turn, start or finish, explain, give a reason, or say what happens if?" },
          { who: "Ploy", text: "Six road signs: GO ON, U-TURN, FLAG, ZOOM, BECAUSE and IF." },
          { who: "Sonia", text: "Name the sign the next part needs and cross out the rest. One more thing: the last gap in this harbour is inside a long conversation, so keep your Flashback ready. The clue may be many lines up." }
        ],
        learn: [
          { letter: "S", word: "Scan", ask: "Scan the four: bubble, sticker or sign?",
            explain: "If the options are short linking phrases, usually ending in a comma, you are in the sign lane. A sign carries no news of its own. It tells you where the talk goes next.",
            example: "'On top of that,' / 'On the other hand,' / 'Otherwise,' → 🪧 signs." },
          { letter: "A", word: "Ahead", ask: "Jump ahead: which sign fits the next part?",
            explain: "Read the part straight after the blank and ask what it does: ➕ GO ON adds, ↩ U-TURN turns, 🏁 FLAG starts, finishes or returns to the point, 🔍 ZOOM explains, ∵ BECAUSE gives the reason, ❓ IF gives a condition or a warning. Cross out the signs of every other kind.",
            example: "'…they gave every visitor a free tote bag and lunch.' → one more good thing → ➕ GO ON." },
          { letter: "F", word: "Flashback", ask: "Flash back: who's talking, what just happened?",
            explain: "Check what the speaker was doing just before: still listing, changing her mind or wrapping up? In the long conversation, the fact you need may be several turns back, so scroll all the way up.",
            example: "Ploy is still listing good points → 'At the end of the day,' (a finishing FLAG) comes too early." },
          { letter: "E", word: "Echo", ask: "Echo: say the three lines as one exchange.",
            explain: "Say the part before, the sign and the part after together. The sign should join them the way a road sign joins two stretches of road: same direction, a turn, or an ending.",
            example: "'…really friendly. On top of that, they gave every visitor a free tote bag and lunch.' → it flows." }
        ],
        lab: LAB_SAFE_3,
        practice: { route: "SAFE", lanes: ["SIGN"], n: 6 },
        card: "safe-sign"
      },

      "slot-1": {
        id: "slot-1", district: "slot", title: "FORM & ORDER", lane: "FORM", lanes: ["FORM", "ORDER"],
        goal: "When one word comes in four forms, or the same words in four orders, let the neighbours decide.",
        story: [
          { who: "Pim", text: "My scholarship essay is due on Friday, and the keyboard keeps offering four suggestions for every slot. Three of them wreck the sentence." },
          { who: "Sonia", text: "Only one shape fits a slot. Start with the four suggestions only: what changes across them?" },
          { who: "Ploy", text: "Here it's one verb in four forms." },
          { who: "Sonia", text: "FORM lane. Then left and right: what do the neighbours need? Then outside: the time words further away. Then try it aloud." }
        ],
        learn: [
          { letter: "S", word: "Shape", ask: "Shape: what changes across the four?",
            explain: "Look at the four options only. If it is one word or verb in different forms (close, closing, had closed), take the FORM lane. If it is the same words in different orders (why the birds fly / why do the birds fly), take the ORDER lane.",
            example: "close / closing / had closed / have closed → 🔤 FORM." },
          { letter: "L", word: "Left & right", ask: "Left and right: what do the neighbours need?",
            explain: "Read the words just before and after the gap. FORM: do they need a noun, an adjective, an adverb or a full verb, and does the subject do the action or receive it? ORDER: after 'know', 'explain' or 'wonder', use statement order, not question order.",
            example: "'most of the stalls ____ for the night' → a subject with no verb → the slot needs a full verb, so 'closing' is out." },
          { letter: "O", word: "Outside", ask: "Outside: what does the wider sentence say?",
            explain: "Now look further away: time words, the tense of the other verbs, and whether the subject is singular or plural. These decide between forms that both look fine next door.",
            example: "'By the time the rain stopped' → an earlier past action → 'had closed', not 'close' or 'have closed'." },
          { letter: "T", word: "Try it", ask: "Try it: read the whole sentence aloud.",
            explain: "Put your answer in and read the whole sentence, quietly, in your head. It should sound right and make sense from the first word to the last.",
            example: "'By the time the rain stopped, most of the stalls had closed for the night.' ✔" }
        ],
        lab: LAB_SLOT_1,
        practice: { route: "SLOT", lanes: ["FORM", "ORDER"], n: 6 },
        card: "slot-form"
      },

      "slot-2": {
        id: "slot-2", district: "slot", title: "LINK-word & MEAN", lane: "LINKWORD", lanes: ["LINKWORD", "MEAN"],
        goal: "When the options are small linking words or different content words, check what follows and what partners what.",
        story: [
          { who: "Pim", text: "Next paragraph. Now the suggestions are four different little words: despite, although… They all seem to mean 'but'." },
          { who: "Sonia", text: "LINK-word lane. Two checks: what comes after the gap, a noun or a full clause? And which road sign does the meaning need?" },
          { who: "Ploy", text: "And when the four are simply different content words?" },
          { who: "Sonia", text: "MEAN lane. Ask which word partners its neighbours: we make a decision, we don't do one. Neighbours first, then the wider sentence." }
        ],
        learn: [
          { letter: "S", word: "Shape", ask: "Shape: what changes across the four?",
            explain: "If the options are four different small words of one class (connectors, prepositions, determiners such as other / another), take the LINK-word lane. If they are four different content words, take the MEAN lane.",
            example: "despite / although / thanks to / regardless → 🔗 LINK-word.   decision / choice / mind / opinion → 💡 MEAN." },
          { letter: "L", word: "Left & right", ask: "Left and right: what do the neighbours need?",
            explain: "LINK-word: is there a noun or -ing form after the gap (despite, because of, thanks to), or a full clause (although, because, while)? Is there a fixed partner (regardless of, either … or)? MEAN: which word forms a natural pair with its neighbour, such as 'make a decision' or 'heavy traffic'?",
            example: "'____ the heavy rain and the traffic' → a noun phrase follows → 'although' is out, and 'regardless' needs 'of'." },
          { letter: "O", word: "Outside", ask: "Outside: what does the wider sentence say?",
            explain: "Read both halves of the sentence and choose the road sign: do they add (GO ON), pull against each other (U-TURN) or give a reason (BECAUSE)? In the MEAN lane, check that the word is positive or negative enough for the topic.",
            example: "'on time' against 'heavy rain and traffic' → U-TURN → 'thanks to' is out." },
          { letter: "T", word: "Try it", ask: "Try it: read the whole sentence aloud.",
            explain: "Read the full sentence with your answer in place. Listen for traps that almost sound right, such as 'despite of' or 'although … but'.",
            example: "'The riders delivered every order on time despite the heavy rain…' ✔" }
        ],
        lab: LAB_SLOT_2,
        practice: { route: "SLOT", lanes: ["LINKWORD", "MEAN"], n: 6 },
        card: "slot-linkword"
      },

      "hunt-1": {
        id: "hunt-1", district: "hunt", title: "BIG picture & DETAIL / NOT", lane: "DETAIL", lanes: ["BIG", "DETAIL"],
        goal: "Read the question first, go straight to the right place, and prove your answer.",
        story: [
          { who: "Fah", text: "Someone has forwarded an ad to the class group with a poll: 'How do we get the student discount?' Forty votes already, and every answer has fans." },
          { who: "Sonia", text: "A poll isn't proof. Head the question first: what kind is it? Then underline two key words and go straight to the place they point to." },
          { who: "Ploy", text: "So we don't read the whole thing three times." },
          { who: "Sonia", text: "No. Go to the right line, cross out the fakes, and test the last option: put your finger on the words that prove it." }
        ],
        learn: [
          { letter: "H", word: "Head", ask: "Head the question: what kind is it?",
            explain: "Read the question before the text. 'Mainly about', 'purpose', 'attitude' and 'best title' are BIG picture questions. 'According to the text', 'What must…', 'How much…' and NOT / EXCEPT are DETAIL questions.",
            example: "'What must a student do to get a discount…?' → a condition in the text → 🔎 DETAIL." },
          { letter: "U", word: "Underline", ask: "Underline and go: where is the answer?",
            explain: "Underline two key words in the question and go to the place they point to. BIG picture: the title, the first lines and the last lines. DETAIL: scan for the key word or a synonym, and read the conditions around it. NOT / EXCEPT: find the three true ones; the answer is the one you cannot find.",
            example: "'discount' + 'day pass' → the line with '10% off the day pass'." },
          { letter: "N", word: "Narrow", ask: "Narrow it: cross out the four fakes.",
            explain: "Wrong options are built in four ways: ❌ not there, 🔄 twisted, 📏 too big or too small, 🎯 true but off-question. For a BIG picture question, an option about only one paragraph is too small. For a DETAIL question, watch for the text's own words attached to the wrong thing.",
            example: "'Book a day ahead' → the ad's words, but about private rooms → 🔄 twisted." },
          { letter: "T", word: "Test", ask: "Test it: can you point to the proof?",
            explain: "Put your finger on the words that prove your answer, and read them to the end. Small-print words such as 'only', 'except' and 'from' can change everything.",
            example: "'…10% off the day pass, weekdays only.' → 'whenever she visits' is too big." }
        ],
        lab: LAB_HUNT_1,
        practice: { route: "HUNT", lanes: ["BIG", "DETAIL"], n: 6 },
        card: "hunt-big"
      },

      "hunt-2": {
        id: "hunt-2", district: "hunt", title: "INFER, WORD & NUMBERS", lane: "INFER", lanes: ["INFER", "WORD", "NUMBERS"],
        goal: "Take one small, safe step from the text, and read tables by row and column.",
        story: [
          { who: "Fah", text: "New rumour in the group: 'Survey proves night owls score higher!' There's a table and everything." },
          { who: "Mint", text: "It's science! I'm staying up until one from now on." },
          { who: "Sonia", text: "Then let's read the science. 'Suggest' in the question means INFER: one small, safe step from what the text says. In the table, find the row first, then read across." },
          { who: "Ploy", text: "And if an option says more than the survey does?" },
          { who: "Sonia", text: "Then it's too big. Stamp it, and keep the option you can prove." }
        ],
        learn: [
          { letter: "H", word: "Head", ask: "Head the question: what kind is it?",
            explain: "'Suggest', 'imply', 'can be inferred' and 'best supports' are INFER questions. 'The word … means' and 'it / this refers to' are WORD questions. A question about a table or chart is a NUMBERS question, and some questions mix two lanes.",
            example: "'What does the survey suggest about the students with the highest average score?' → 🧠 INFER, with help from the table." },
          { letter: "U", word: "Underline", ask: "Underline and go: where is the answer?",
            explain: "INFER: find the clue line and read one line before and after it. WORD: read the whole sentence, then try each option in place of the word. NUMBERS: find the row and the column, then check the units and any note under the table.",
            example: "'highest' + 'score' → the row with 66 → read across: 36 students, 5 hours of tutoring." },
          { letter: "N", word: "Narrow", ask: "Narrow it: cross out the four fakes.",
            explain: "An inference must be true if the text is true. Cross out options that claim a cause the text never gives, or that use 'all', 'always' or 'proves' when the text is milder: those are too big. In a table, a number taken from the wrong row is twisted.",
            example: "'Their late bedtime made them smarter.' → the headline's claim, not the survey's → 📏 too big." },
          { letter: "T", word: "Test", ask: "Test it: can you point to the proof?",
            explain: "Even an inference has proof: the line or the numbers it rests on. If an option is true but does not answer this question, it is off-question. Careful options with 'may' or 'some' are often the safe ones.",
            example: "Proof: 'Scores rose with hours of weekend tutoring, not with bedtime.'" }
        ],
        lab: LAB_HUNT_2,
        practice: { route: "HUNT", lanes: ["INFER", "WORD", "NUMBERS"], n: 6 },
        card: "hunt-infer"
      }
    },

    cards: {
      "master-tree": {
        title: "The master tree", route: "ALL", icon: "🌳",
        points: [
          "TYPE first: what kind of question is it?",
          "Conversation → SAFE. Reading → HUNT. A gap in a passage → SLOT. Sentences to order → LINK.",
          "Follow the route step by step, in order.",
          "Stop as soon as one option is left, then CHECK."
        ],
        example: "Four sentences A–D and four orders? TYPE = paragraph order → LINK → Leader first.",
        earn: "Finish the Route Sorter in the Briefing."
      },
      "time-plan": {
        title: "The 90-minute time plan", route: "ALL", icon: "⏱️",
        points: [
          "80 questions, 90 minutes, 1.25 points each. No marks are taken off for wrong answers.",
          "Section I (conversations): 14 min · Section II (reading): 46 min · Section III: 18 min · check: 12 min.",
          "Reading: ads 5 · review 6 · news 7 · visuals 6 · articles 22 minutes.",
          "About one minute per question, never more than two. Mark it, move on, come back.",
          "Options are printed shortest → longest. Length tells you nothing."
        ],
        example: "Stuck after two minutes? Choose your best option, circle the number and keep moving.",
        earn: "Finish a full paper or a sprint in the Exam Hall."
      },
      "link-leader": {
        title: "LINK: the Leader", route: "LINK", icon: "👑",
        points: [
          "The leader is the most general sentence: a topic, a definition, the start of a process or the first mention of a name.",
          "It has no pointer (this, these, such, it, they).",
          "It has no sign (However, Additionally, For example, Finally).",
          "Cross out every order whose first sentence cannot open."
        ],
        example: "'However, the first week was far from easy.' ✗   'Last term, our school replaced plastic bottles…' ✔",
        earn: "Finish mission Leader & hooks."
      },
      "hooks": {
        title: "LINK: three kinds of hook", route: "LINK", icon: "🪝",
        points: [
          "🔁 Pointer: this, these, such, it, they → points to a noun in the sentence before.",
          "🪧 Sign: However needs something to turn from; For example needs a claim; Finally closes.",
          "🔤 Repeat: a station → the station; Dr Lim → she; a → the.",
          "Every sentence after the first hooks back to the one before it."
        ],
        example: "'These problems disappeared…' → 'problems' must already be on the page.",
        earn: "Restore the signal at Chain Bridge."
      },
      "link-pairs": {
        title: "LINK: Next pairs & Key check", route: "LINK", icon: "🔗",
        points: [
          "Find two sentences that must touch: a hook and the thing it points to.",
          "Lock the pair, then cross out every order that splits or reverses it.",
          "Process texts run in real-world order: to begin with → then → finally.",
          "Key check: read the last order as one paragraph. Every link should hold."
        ],
        example: "'…cut into small flakes.' + 'The flakes are then melted…' → D–A is locked.",
        earn: "Finish mission Next pairs & key check."
      },
      "safe-bubble": {
        title: "SAFE 💬 Bubble lane: ping-pong", route: "SAFE", icon: "💬",
        points: [
          "The line after the blank is the RETURN. Ask: what SERVE gets that return?",
          "Question → answer · offer → Yes, please · thank you → My pleasure · sorry → Never mind.",
          "'Would you mind…?' → 'Not at all' (= go ahead).",
          "'but' after the blank → the blank pulls the other way.",
          "Complaints follow ARRR: Apologise, Relate, Reason, Remedy."
        ],
        example: "Next line: 'Luckily, yes.' → the blank is a yes/no question: 'Was she able to get the file back?'",
        earn: "Finish mission Bubble lane."
      },
      "safe-sticker": {
        title: "SAFE 🧸 Sticker lane: four families", route: "SAFE", icon: "🧸",
        points: [
          "Read the feeling, not the words. Say the plain message in three words.",
          "👍 Cheer / agree: I'm all ears · a piece of cake · over the moon · look on the bright side.",
          "👎 Trouble / blame: when it rains, it pours · cut corners · fall on deaf ears.",
          "⏳ Wait / later: all in due time · play it by ear · don't count your chickens.",
          "🎯 Order / advice: stick to the point · pull your weight · go the extra mile."
        ],
        example: "'I've got an idea.' 'I'm all ears.' = 'Go on, I'm listening.'",
        earn: "Finish mission Sticker lane."
      },
      "safe-sign": {
        title: "SAFE 🪧 Sign lane: how to choose", route: "SAFE", icon: "🪧",
        points: [
          "A sign is a short linking phrase, usually with a comma. It steers the talk.",
          "Read the part AFTER the blank: does it add, turn, start or finish, explain, give a reason, or say what happens if?",
          "Name the road sign, then cross out the signs of every other kind.",
          "Watch for fake phrases that only look like signs, such as 'to say the most'."
        ],
        example: "'…really friendly. ____ they gave every visitor a free lunch.' → it adds → 'On top of that,'",
        earn: "Finish mission Sign lane."
      },
      "six-signs": {
        title: "The six road signs", route: "SAFE", icon: "🚦",
        points: [
          "➕ GO ON: Moreover · What's more · On top of that · As a result",
          "↩ U-TURN: However · Nevertheless · On the other hand · Instead",
          "🏁 FLAG: Without further ado (start) · At the end of the day (finish) · At any rate (back to the point)",
          "🔍 ZOOM: For example · In other words · To make an analogy",
          "∵ BECAUSE: Now that · Since · You see     ❓ IF: As long as · Provided that · In that case · Otherwise"
        ],
        example: "'The bus was late and it rained. At any rate, we got there.' → 🏁 back to the point (= anyway).",
        earn: "Beat the long conversation at Chat Harbour."
      },
      "slot-form": {
        title: "SLOT 🔤 FORM & 🔀 ORDER", route: "SLOT", icon: "🔤",
        points: [
          "FORM: one word in four forms. Do the neighbours need a noun, an adjective, an adverb or a full verb?",
          "A subject needs a full verb: an -ing form or a past participle alone is not enough.",
          "Does the subject do it (active) or is it done (passive)? Time words outside the slot fix the tense.",
          "ORDER: after know / explain / wonder, use statement order: 'how it works', not 'how does it work'.",
          "Adjective order: opinion · size · age · colour · origin · material."
        ],
        example: "'By the time the rain stopped, most of the stalls had closed.' (earlier past → had + past participle)",
        earn: "Finish mission FORM & ORDER."
      },
      "slot-linkword": {
        title: "SLOT 🔗 LINK-word & 💡 MEAN", route: "SLOT", icon: "🔗",
        points: [
          "Check 1, the shape after the gap: noun / -ing → despite, because of, thanks to. Full clause → although, because, while.",
          "Check 2, the road sign: add, turn, or reason?",
          "Fixed partners: regardless of · either … or · not only … but also · in spite of.",
          "MEAN: choose the word that partners its neighbours: make a decision, heavy traffic, pay attention.",
          "Traps: 'despite of' ✗ · 'although … but' ✗"
        ],
        example: "'on time despite the heavy rain' = 'on time although it was raining heavily'",
        earn: "Finish mission LINK-word & MEAN."
      },
      "hunt-big": {
        title: "HUNT 🎯 BIG picture & 🔎 DETAIL", route: "HUNT", icon: "🎯",
        points: [
          "Read the question before the text. Underline two key words and go.",
          "BIG picture: title + first lines + last lines. Who is it for, and why?",
          "DETAIL: scan for the key word or a synonym ('discount' = '10% off'), then read the conditions.",
          "NOT / EXCEPT: find the three true ones. The answer is the one you cannot find.",
          "Small print decides: only · except · from · up to."
        ],
        example: "'10% off the day pass, weekdays only' → a school ID on a weekday, not 'whenever'.",
        earn: "Finish mission BIG picture & DETAIL / NOT."
      },
      "four-fakes": {
        title: "The four fakes", route: "HUNT", icon: "✂️",
        points: [
          "❌ NOT THERE: the text never says it.",
          "🔄 TWISTED: the text's own words with a changed meaning (wrong person, wrong cause, wrong row).",
          "📏 TOO BIG / TOO SMALL: all, always, never, proves; or only one part of the text.",
          "🎯 TRUE BUT OFF-QUESTION: it is in the text, but it does not answer this question."
        ],
        example: "Ad: 'Book private rooms one day ahead.' Option: 'Book ahead for a discount.' → 🔄 twisted.",
        earn: "Restore the signal at Newsroom Tower."
      },
      "hunt-infer": {
        title: "HUNT 🧠 INFER, 📖 WORD & 📊 NUMBERS", route: "HUNT", icon: "🧠",
        points: [
          "INFER: one small, safe step. If the text is true, your answer must be true.",
          "Careful words (may, some, often) are usually safer than all, always and proves.",
          "WORD: read the whole sentence, then try each option in place of the word. it / this → look back.",
          "NUMBERS: find the row and the column first. Check the units and any note under the table.",
          "Things that rise together do not prove that one causes the other."
        ],
        example: "Highest score = the group with the most tutoring → tutoring 'may explain' it. Not: bedtime 'made them smarter'.",
        earn: "Finish mission INFER, WORD & NUMBERS."
      }
    },

    ranks: [
      { min: 0, title: "Rookie" },
      { min: 80, title: "Signal Seeker" },
      { min: 220, title: "Route Runner" },
      { min: 420, title: "Chain Builder" },
      { min: 650, title: "Signal Pro" },
      { min: 900, title: "80+ Ready" }
    ],

    locker: [
      { id: "keychain", name: "Lucky cat keychain", emoji: "🐱", cost: 30 },
      { id: "cha-yen", name: "Cha yen to go", emoji: "🧋", cost: 40 },
      { id: "bow-violet", name: "Violet hair bow", emoji: "🎀", cost: 50 },
      { id: "plant", name: "Desk plant", emoji: "🪴", cost: 60 },
      { id: "glasses", name: "Round glasses", emoji: "👓", cost: 80 },
      { id: "tote", name: "Canvas tote bag", emoji: "👜", cost: 100 },
      { id: "sketchbook", name: "Sketchbook", emoji: "📓", cost: 120, needs: 2 },
      { id: "lamp", name: "Warm desk lamp", emoji: "💡", cost: 150, needs: 3 },
      { id: "watch", name: "Exam-day wristwatch", emoji: "⌚", cost: 180, needs: 4 },
      { id: "sneakers", name: "White sneakers", emoji: "👟", cost: 220, needs: 5 },
      { id: "headphones", name: "Wireless headphones", emoji: "🎧", cost: 260, needs: 7 },
      { id: "film-camera", name: "Film camera", emoji: "📷", cost: 300, needs: 9 }
    ]
  };
})();
