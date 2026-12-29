// AGPL-3.0-only · The server owns the calendar, avatar movement and admission.
import { commuterPosition } from "./traffic.js";
import { identify, enableAnthem } from "./station.js";
import { portrait } from "./art.js";
import { mountPersonalTV } from "./personal-tv.js";
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
function time(t, detail = false) {
  const h = Math.floor(t / 3600) % 24;
  return `${h % 12 || 12}:${pad(Math.floor(t / 60) % 60)}${detail ? ":" + pad(t % 60) : ""} ${h < 12 ? "AM" : "PM"}`;
}
const dayLabel = (d) =>
  new Date(d + "T12:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export function broadcastUI({
  state,
  send,
  stop,
  handset,
  btn,
  el,
  dialog,
  closeConversation,
}) {
  let received = 0,
    prior,
    stamp = "",
    reply = 0,
    source = "",
    lastFrame = 0,
    previousSecond = -1;
  const b = () => state()?.broadcast;
  const current = () => b()?.schedule[b().index];
  const next = () => b().schedule[b().index + 1];
  const at = () =>
    Math.min(
      86399,
      b().second + (state().ps0?.active&&!b().practice&&!state().ps0.running?0:
        Math.min(4, Math.max(0, (performance.now() - received) / 1000))),
    );
  const room = (v) => (v.room ? state().rooms[v.room] + (state().ps0?.active ? " · Wing 1" : "") : "Hallways");
  const subject = (v) => (v ? `${v.name} · ${room(v)}` : "Off the air");
  function operate(op) {
    stop();
    closeConversation();
    send(op, {}, () => {
      if (op === "raiseHand") {
        reply = performance.now() + 5000;
        previousSecond = -1;
      }
    });
  }
  $("practice").onclick = () => operate("rehearse");
  $("observe").onclick = () =>
    operate(state().me.observing ? "takeControl" : "observe");
  $("bellNow").onclick = () => schedule();
  $("replayDay").onclick = () => replay();
  document.addEventListener("pointerdown", enableAnthem, { once: true });
  function calendar() {
    handset("Calendar", "app");
    const day = b().date,
      x = new Date(day + "T12:00Z");
    el(
      "h3",
      x.toLocaleString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    );
    const grid = el("div", "");
    grid.className = "bellCalendar";
    for (const n of "SMTWTFS") el("b", n, grid);
    x.setUTCDate(1);
    for (let k = 0; k < x.getUTCDay(); k++) el("span", "", grid);
    for (const [i, open] of b().calendar.entries()) {
      const tile = el("span", i + 1, grid);
      tile.className =
        (!open ? "closed " : "") + (+day.slice(-2) === i + 1 ? "today" : "");
    }
    el("p", "Gold: today · Dim: school closed.");
    el(
      "small",
      "Chicago time · 7:30 AM to 5:00 PM. Weekends, New Year’s Day, July 4, Labor Day, Thanksgiving and Christmas are off.",
    );
    btn("Schedule", schedule);
  }
  function schedule() {
    handset("Schedule", "app");
    const data = b();
    el(
      "small",
      `${dayLabel(data.date)} · Chicago · ${data.practice ? "Practice" : state().me.name}`,
    );
    el("article", "").id = "currentBell";
    btn("Calendar", calendar);
    const list = el("div", "");
    list.id = "personalSchedule";
    for (const [index, v] of data.schedule.entries()) {
      const item = el("article", "", list);
      item.className = "bellSlot " + v.type;
      el("small", `${time(v.start)} – ${time(v.end)}`, item);
      el("b", v.name, item);
      if (v.teacher) el("div", `${v.teacher} · ${room(v)}`, item);
      item.dataset.index = index;
    }
    el("small", "2:40 PM dismissal · 5:00 PM sign-off");
    previousSecond = -1;
    update();
  }
  function replay() {
    handset("My school day", "app");
    const entries = state()
      .me.log.filter((e) => e.date)
      .reverse();
    const latest = entries.at(-1)?.date,
      events = entries.filter((e) => e.date === latest);
    el(
      "small",
      latest
        ? `${dayLabel(latest)} · From your Notebook`
        : "No recorded moments yet.",
    );
    if (events.length) {
      const card = el("article", "");
      card.id = "recollection";
      let index = 0,
        playing = true;
      const show = () => {
        card.replaceChildren();
        const e = events[index];
        el(
          "small",
          `${index + 1} / ${events.length} · ${e.time} · ${state().rooms[e.room] || "School"}`,
          card,
        );
        const face = el("canvas", "", card);
        face.width = face.height = 128;
        portrait(face, e.look ?? state().me.look);
        el("h3", e.type, card);
        el("p", e.text, card);
      };
      function shift(n) {
        index = Math.max(0, Math.min(events.length - 1, n));
        show();
      }
      const prev = btn("Back", () => {
        playing = false;
        shift(index - 1);
        pause.textContent = "Play";
      });
      const pause = btn("Pause", () => {
        playing = !playing;
        if (playing && index === events.length - 1) shift(0);
        pause.textContent = playing ? "Pause" : "Play";
      });
      btn("Next", () => {
        playing = false;
        shift(index + 1);
        pause.textContent = "Play";
      });
      show();
      const interval = setInterval(() => {
        if (!dialog.open || !card.isConnected) {
          clearInterval(interval);
          return;
        }
        if (!playing) return;
        if (index === events.length - 1) {
          playing = false;
          pause.textContent = "Play";
        } else shift(index + 1);
      }, 4800);
    }
    if (!b().practice) {
      const field = el(
        "textarea",
        "",
        el("label", "Leave a thought for the next school morning"),
      );
      field.maxLength = 220;
      btn("Save thought", () => {
        if (field.value.trim()) send("thought", { text: field.value }, replay);
      });
      for (const item of state().me.morning ?? []) el("article", item.text);
    }
  }
  let receiver,receiverOwner,revision;
  function unmount(){
    $("innerVoice").hidden=true;$("innerVoice").textContent="";
    receiver?.dispose();
    receiver=null;receiverOwner=null;
  }
  function receive() {
    const s = state(),
      data = b();
    if (!data) return unmount();
    if(s.ps0?.active&&s.ps0.revision!==revision){
      unmount();revision=s.ps0.revision;
    }
    if(data.open || data.practice || s.me.account?.acknowledged===false)unmount();
    else {
      const owner=JSON.stringify([s.privateSchool,s.campus?.id,s.me.id,s.me.name,s.me.replay?.[0]?.date,s.ps0?.active?s.me.replay?.length:null]);
      if(receiverOwner!==owner){
        unmount();
        receiver=mountPersonalTV($('personalTV'),state,dialog);
        receiverOwner=owner;
      }
    }
    const v = current(),
      token = [data.date, data.index, data.practice].join(":");
    if (prior && prior !== token) {
      stop();
      closeConversation();
      reply = 0;
      $("bellNow").classList.remove("ring");
      void $("bellNow").offsetWidth;
      $("bellNow").classList.add("ring");
      if (
        !data.practice &&
        !prior.endsWith("true") &&
        !s.campus &&
        !s.privateSchool && !s.ps0?.active
      ) {
        if (!data.open && source === "open") identify(false);
        if (data.open && source === "closed") identify(true);
      }
    }
    prior = token;
    source = data.open ? "open" : "closed";
    received = performance.now();
    previousSecond = -1;
    $("broadcast").hidden = false;
    $("offAir").hidden = data.open;
    const who=$('who');
    if(data.open && who.parentNode===$('tools'))$('studentStrip').append(who);
    if(!data.open && who.parentNode!==$('tools'))$('tools').prepend(who);
    $("practice").hidden = !!s.campus;
    $("offAir").querySelector("small").hidden = !!s.campus;
    $("play").classList.toggle("closedSchool", !data.open);
    $("play").classList.toggle("practice", data.practice);
    $("observe").hidden = !data.open;
    $("observe").textContent = s.me.observing ? "Take control" : "Observe";
    $("resumeAt").textContent =
      `Back ${dayLabel(data.next)} at 7:30 AM Chicago time.`;
    const canAct = data.open && s.me.mode === "Live" && !s.me.observing;
    const here = v?.type === "class" && v.room === s.me.room && (s.me.wing ?? 1) === 1;
    $("lecture").hidden = !here;
    const marker = [
      token,
      canAct,
      here,
      data.manual,
      s.me.room,
      data.walking,
    ].join("/");
    if (marker !== stamp) {
      stamp = marker;
      const panel = $("schoolActions");
      panel.replaceChildren();
      function control(text, op) {
        return btn(text, () => operate(op), panel);
      }
      if (canAct && here) {
        control("Raise hand", "raiseHand");
        control("Ditch class", "ditch");
      }
      if (
        canAct &&
        data.manual &&
        !here &&
        ["pass", "class", "lunch"].includes(v.type)
      )
        control(
          v.type === "pass"
            ? "Follow route"
            : v.type === "class"
              ? "Return to class"
              : "Go to lunch",
          "attend",
        );
      if (data.practice) {
        control("Next bell", "nextBell").id = "practiceNext";
        control("Leave practice", "leavePractice");
      }
    }
    if (data.practice) $("deadline").textContent = "Practice · Not saved";
    if (data.open && s.me.observing)
      $("hint").textContent =
        "Watching routine attendance · Take control to interact.";
    if (data.open && v.type === "arrival" && s.me.log[0]?.type === "Thought")
      $("hint").textContent = "A thought crosses my mind: " + s.me.log[0].text;
    if (data.open && data.walking)
      $("hint").textContent =
        `Walking to ${room(v.type === "pass" ? next() : v)} · Live movement overrides the route`;
    if (data.open && s.me.mode === "AI" && !s.me.observing)
      $("hint").textContent =
        "Auto · Routine attendance during class; your instructions during free time.";
    if (!data.open) $("talk").hidden = true;
    if (!data.open || s.me.observing) stop();
    if (data.practice) $("share-game").hidden = true;
    update();
  }
  function update() {
    const data = b();
    if (!data) return;
    const v = current(),
      s = state(),
      second = Math.floor(at());
    if (previousSecond === second) return;
    previousSecond = second;
    const remaining = Math.max(0, v ? v.end - second : 0),
      left = `${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`;
    const clock = time(second, true);
    const dial=$('clock');
    if(data.open){
      if(!dial.querySelector('.hours')){
        dial.innerHTML='<span class="hours"></span><span class="seconds"></span><span class="meridian"></span><span class="calendar"></span><span class="periodName"></span>';
      }
      const [digits,meridian]=clock.split(' ');
      dial.querySelector('.hours').textContent=digits.slice(0,-3);
      dial.querySelector('.seconds').textContent=digits.slice(-3);
      dial.querySelector('.meridian').textContent=' '+meridian;
      const mode=data.practice?'Practice':!s.ps0?.active?'':s.ps0.progress<1?'Advancing':!s.ps0.running?'Ⅱ Paused':'Live 1:1';
      dial.querySelector('.calendar').textContent=dayLabel(data.date)+(mode?' · '+mode:' · CT');
      dial.querySelector('.periodName').textContent=s.period;
    }else dial.textContent=`${clock} CT · ${s.period}`;
    $("bellNow").textContent =
      (data.practice ? "Practice · " : "") +
      (v
        ? (v.type === "pass"
            ? `To ${subject(next())}`
            : v.name + (v.teacher ? " · " + v.teacher : "")) + ` · Bell in ${left}`
        : "Schedule · " + dayLabel(data.date));
    if ($("schoolTime")) $("schoolTime").textContent = clock;
    if ($("currentBell")) {
      const later = data.schedule
        .slice(data.index + 1)
        .find((x) => x.type !== "pass");
      $("currentBell").textContent = v
        ? `Now: ${subject(v)} · ${left} left. Next: ${subject(later)}${later ? " at " + time(later.start) : ""}`
        : `Off air · ${dayLabel(data.next)} at 7:30 AM`;
      for (const item of $("personalSchedule").children)
        item.classList.toggle(
          "current",
          Number(item.dataset.index) === data.index,
        );
    }
    const thought = data.open && !data.practice && s.me.thinking;
    const voice = $("innerVoice");
    voice.hidden = !thought || second >= thought.second + 18;
    const words = voice.hidden ? "" : thought.text;
    if (voice.textContent !== words) voice.textContent = words;
    if (!$("lecture").hidden) {
      const chars = "bK%#xY+@?2!5%$8Z$";
      let value = Math.floor(second / 4);
      const gib = Array.from({ length: 17 }, (_, i) => {
        value = (value * 16807) % 2147483647;
        return i % 5 === 4 ? " " : chars[value % chars.length];
      }).join("");
      $("lecture").textContent =
        performance.now() < reply ? "Absolutely. It’s on the test." : gib;
    }
  }
  function frame(t) {
    if (!b()) return;
    update();
    const slot = current();
    if (slot?.type !== "pass" || t - lastFrame < 80) return;
    lastFrame = t;
    for (const q of state().students) {
      if (q.commuter === undefined) continue;
      Object.assign(
        q,
        commuterPosition(
          q,
          state().doors,
          at() - slot.start,
          slot.end - slot.start,
        ),
      );
    }
  }
  return { receive, frame, schedule, calendar, replay, unmount };
}