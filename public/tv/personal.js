const privateView = true,
  episodes = [
    {
      s: 2,
      d: 3,
      date: "Thu, Sep 9 · 2027",
      i: 0,
      desc: "Pico promised to stand beside Jerome at the election. With the polls about to close, his chair is empty.",
      events: [
        [
          466,
          10,
          "Pico",
          "promise",
          "You give the speech. I’ll be right there in the front row. Promise.",
        ],
        [
          501,
          11,
          "Mrs. Henderson",
          "class",
          "7k@# + 9?x = %%%. Everybody got that?",
        ],
        [
          702,
          2,
          "Jerome",
          "promise",
          "See that chair with the red scarf? I saved it for Pico.",
        ],
        [
          790,
          5,
          "Jerome",
          "memory",
          "Private thought: I’m afraid nobody will show up.",
        ],
        [
          875,
          15,
          "Jerome",
          "absence",
          "Five minutes to go. Everybody was there except him.",
        ],
        [
          880,
          15,
          "Principal",
          "ballot",
          "Polls are closed. Wait. We have a request from Pico to keep them open.",
        ],
        [888, 15, "Jerome", "absence", "I gave the speech to an empty chair."],
        [912, 16, "Maple", "question", "Jerome, did you know where he went?"],
        [
          954,
          16,
          "Jerome",
          "memory",
          "Private note: I almost tore up my speech.",
        ],
        [
          968,
          17,
          "Jerome",
          "absence",
          "I took the scarf home. I didn’t know what else to do.",
        ],
      ],
    },
    {
      s: 2,
      d: 2,
      date: "Wed, Sep 8 · 2027",
      i: 0,
      desc: "An empty classroom becomes campaign headquarters.",
      events: [
        [
          455,
          0,
          "Jerome",
          "poster",
          "The only place left for my poster was behind a drinking fountain.",
        ],
        [704, 2, "Pico", "promise", "We can move it after lunch."],
        [
          890,
          10,
          "Jerome",
          "poster",
          "One desk. Four markers. Our entire campaign office.",
        ],
        [
          920,
          10,
          "Jerome",
          "poster",
          "By the last bell, we had a poster for every hallway.",
        ],
      ],
    },
    {
      s: 2,
      d: 1,
      date: "Tue, Sep 7 · 2027",
      i: 0,
      desc: "Jerome brings last year’s question to a new class.",
      events: [
        [465, 0, "Jerome", "class", "Seventh grade. Same hallway. New locker."],
        [503, 11, "Mrs. Henderson", "class", "#Q89! wW3$? 771!"],
        [
          700,
          2,
          "Jerome",
          "class",
          "What if we voted on what we actually wanted to learn?",
        ],
        [910, 17, "Pico", "ballot", "You’d have to run first."],
      ],
    },
    {
      s: 2,
      d: 4,
      date: "Fri, Sep 10 · 2027",
      i: 0,
      desc: "A correction lands in Jerome’s locker before class.",
      events: [
        [462, 0, "Jerome", "press", "There was a folded paper in my locker."],
        [
          483,
          10,
          "Jerome",
          "press",
          "Eleven students? I read that part twice.",
        ],
        [545, 0, "Jerome", "question", "I need to find Pico."],
      ],
    },
    {
      s: 1,
      d: 1,
      date: "Tue, Sep 8 · 2026",
      i: 0,
      desc: "A question ordinary math class can’t answer.",
      events: [
        [
          451,
          0,
          "Pico",
          "shirt",
          "How much would you charge for a school shirt?",
        ],
        [500, 11, "Mrs. Henderson", "class", "33K# 9$w = !?"],
        [
          705,
          2,
          "Jerome",
          "shirt",
          "We spent the whole lunch period figuring it out.",
        ],
        [886, 16, "Maple", "shirt", "Can I put your shirt in the paper?"],
      ],
    },
  ];
let thoughts = [];
function privateTools() {
  return `<div class=panel><h3>Leave Jerome a thought</h3><p class=hint>For the next school morning · A suggestion, not a command. Fictional demo. Use sample text only; stored in this browser.</p><textarea maxlength=240 id=thought placeholder="Maybe ask Pico what happened before you decide."></textarea><div class=actions>${button("saveNote", "Save thought", "main")}${button("notes", "View thoughts", "secondary")}</div></div>`;
}
function bindNotes() {
  $("thought").onfocus = () => {
    playing = false;
    paintFrame();
  };
}
function saveNote() {
  const t = $("thought").value.trim();
  if (!t) return toast("Write a thought first.");
  thoughts.unshift({ text: t, code: code(current), when: getPosition() });
  $("thought").value = "";
  toast(
    store("sample-thoughts", thoughts)
      ? "Saved for the next school morning"
      : "Saved in this session",
  );
}
function notesPage() {
  main.innerHTML =
    "<div class=heading><h2>Jerome’s thoughts</h2><p class=hint>Private sample queue · Only in this prototype.</p></div>" +
    (thoughts
      .map(
        (t) =>
          `<div class=panel><small>${esc(t.code)} · ${esc(t.when)}</small><h3>${esc(t.text)}</h3></div>`,
      )
      .join("") || "<p>No thoughts saved yet.</p>") +
    button("home", "‹ Back to episodes", "secondary");
}
