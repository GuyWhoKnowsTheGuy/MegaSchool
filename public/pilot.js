// AGPL-3.0-only • Artwork and story: Commonwealth, Jerome Bell
import { stage } from "./art.js";

const panel = (image, alt, seconds, line = "") => ({image, alt, seconds, line});
const shot = (scene, speaker, line, seconds = 3.6) => ({scene, speaker, line, seconds});
const story = [
  shot("office", "Principal", "You used AI on a graded assignment, Mr. Johnson. That’s a zero.", 5),
  shot("office", "Principal", "Until Athletics finishes its review, you can’t play."),
  shot("office", "Johnson", "We have a game Friday. There are college scouts coming. This could cost me a scholarship.", 6),
  shot("office", "Principal", "You can appeal."),
  shot("office", "Johnson", "Will the appeal be decided before Friday?"),
  shot("office", "Principal", "I can’t guarantee that."),
  shot("gym", "Quarterback", "We’re gonna beat the Tigers for the first time and win the championship!", 4.6),
  shot("gym", "Bleachers", "Play Johnson!  Play Johnson!", 2.5),
  shot("gym", "Quarterback", "Look, we don’t have our guy, but…"),
  shot("gym", "Quarterback", "No. He plays.", 2.4),
  shot("gym", "Principal", "This rally is over. Everyone will walk out of this gym now and return to homeroom.", 5),
  shot("gym", "Bleachers", "No! YOU walk out!", 2),
  shot("exit", "Students", "You walk out!  You walk out!", 3),
  shot("lawn", "Quarterback", "We’re about to get suspended, huh?", 2.3),
  shot("lawn", "Johnson", "They can’t suspend all of us.", 2),
  shot("lawn", "Student", "Yeah. Wish we could suspend THEM.", 2.3),
  shot("lawn", "Kid in the cap", "Well, TECH-nically… we can.", 2),
  shot("lawn", "Johnson", "First things first. No more of this crap about AI.", 3.1),
  shot("lawn", "Tommy", "Student council can’t actually change that.", 2.6),
  shot("lawn", "Johnson", "Then who can? I want the principal’s principal.", 2.9),
  shot("lawn", "Kid in the cap", "School board.", 1.4),
  shot("lawn", "Johnson", "But who’s the school board’s principal?", 2.6),
  shot("lawn", "Kid in the cap", "No one.", 1.4),
  shot("lawn", "Johnson", "So they just do… whatever.", 2),
  panel("johnson", "Johnson looks up. A small smile crosses his face.", 4),
  shot("lawn", "Johnson", "Tommy, you handle the school board, then.", 2.6),
  shot("lawn", "Tommy", "We need a website, a budget, a campaign strategy…", 3.1),
  shot("lawn", "Allen", "Done. Done. Done.", 1.8),
  shot("lawn", "Quarterback", "Allen, bro, you don’t need to do everything.", 2.8),
  shot("lawn", "Allen", "Oh, I’m not doing that. AI’s gonna do it.", 2.7),
  shot("phones", "Tommy", "Everybody, phones… group chat.", 2.2),
  shot("walk", "", "", 2.5),
  shot("walk", "Behind Ashley", "Miss Ashley, a word with you, please.", 3),
  panel("turn", "Ashley turns toward the voice.", 3),
  panel("davis", "Ashley recognizes the voice.", 3, "Shit, Mr. Davis. Consequences."),
  panel("street", "The sidewalk behind her is empty.", 3),
  panel("office", "Ashley looks over her shoulder.", 3, "Let me guess. Your office, first thing in the morning?"),
  panel("stranger", "A man with a school ID stands beside her.", 3),
  panel("talk", "He leans closer.", 3, "Let’s talk… at your place."),
  panel("no", "Ashley raises her hand.", 3, "No."),
  panel("answer", "The man stares at her.", 3, "There is no No."),
  panel("reach", "He reaches for her.", 3),
  panel("run", "Ashley breaks away.", 3),
  panel("corner", "She runs around the corner.", 3),
  panel("ahead", "He’s already across the street.", 3),
  panel("shock", "Ashley freezes.", 3),
  panel("help", "Ashley runs to her front door.", 3, "Mom! Help!"),
  panel("house", "Her mother stands on the porch.", 3, "Get in the house!"),
  panel("kitchen", "Inside, her mother unpacks groceries.", 3, "There’s a man—something—after me!"),
  panel("silence", "Her mother rests both hands on Ashley’s shoulders in silence.", 3, "......."),
  panel("mother", "Her mother holds her shoulders.", 3, "Being a teenager is tough sometimes."),
  panel("ashley", "Ashley stares at her mother, eyes wide.", 3),
  { line: "One week later....", seconds: 2.2 },
];

// A short synthesized pulse; the two silent close-ups deliberately break it.
function murmur(audio, scene, seconds) {
  // Layer filtered noise below the voices, then let the quad fall quiet.
  const bed = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = bed.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter();
  const gain = audio.createGain(), now = audio.currentTime;
  source.buffer = bed; source.loop = true;
  filter.type = "bandpass"; filter.frequency.value = scene === "gym" ? 820 : 420;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(scene === "gym" ? .09 : .04, now + .35);
  gain.gain.linearRampToValueAtTime(0, now + seconds);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(); source.stop(now + seconds);
  return source;
}
function cue(audio, scene, index) {
  if (!audio || !scene) return;
  const note = audio.createOscillator(), volume = audio.createGain();
  const now = audio.currentTime;
  note.type = "triangle";
  note.frequency.value = scene === "phones" ? 880 : [147, 220, 196, 165][index % 4];
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(.08, now + .04);
  volume.gain.exponentialRampToValueAtTime(.0001, now + 1.4);
  note.connect(volume).connect(audio.destination);
  note.start(); note.stop(now + 1.5);
  const bed = ["gym", "exit", "lawn", "phones"].includes(scene)
    ? murmur(audio, scene, story[index].seconds) : null;
  return () => { note.disconnect(); bed?.disconnect(); };
}

// Shared text window. Reserve the entire line so typing never moves the pointer.
export function speech(parent, title, words, audio) {
  const box = document.createElement("div");
  box.className = "speech";
  parent.append(box);
  if (title) {
    const heading = document.createElement("h3");
    heading.textContent = title;
    box.append(heading);
  } else box.setAttribute("aria-hidden", "true"); // film already captioned
  const shown = document.createTextNode(""), rest = document.createElement("span");
  rest.className = "untyped";
  rest.textContent = words;
  box.append(shown, rest);
  let count = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    box,
    place(x, y, offscreen = false) {
      const w = parent.clientWidth, bw = box.offsetWidth;
      const left = offscreen ? 18 : Math.max(4, Math.min(w - bw - 4, x - bw/2));
      box.style.left = `${left}px`;
      box.style.top = `${Math.round(y - box.offsetHeight - 13)}px`;
      box.classList.toggle("offscreen", offscreen);
      box.style.setProperty("--tip", `${Math.min(bw-18, Math.max(12, x-left-3))}px`);
    },
    reveal(seconds, quiet = false) {
      const n = reduced ? words.length : Math.min(words.length, 1 + Math.floor(seconds * 42));
      if (n !== count) {
        if (!quiet && !reduced && audio?.state === "running" && Math.floor(n/4) > Math.floor(count/4)) {
          const note = audio.createOscillator(), vol = audio.createGain(), t = audio.currentTime;
          note.type = "triangle"; note.frequency.value = 510 + (n % 3)*48;
          vol.gain.setValueAtTime(.022, t); vol.gain.exponentialRampToValueAtTime(.0001,t+.038);
          note.connect(vol).connect(audio.destination); note.start(); note.stop(t+.04);
        }
        shown.data = words.slice(0,n); rest.textContent = words.slice(n); count = n;
      }
      return count === words.length;
    },
  };
}

function anchor(screen, windowBox, scene, speaker) {
  const w = Math.min(screen.clientWidth, screen.clientHeight*2), scale = w/320;
  const crowd = speaker === "Bleachers" || speaker === "Students";
  const x = scene === "office" ? (speaker === "Principal" ? 94 : 225)
    : crowd ? 160 : scene === "gym" ? (speaker === "Principal" ? 230 : 72)
    : 22 + 46*["Johnson","Quarterback","May","Tommy","Kid in the cap","Student","Allen"].indexOf(speaker);
  const y = scene === "office" ? 57 : crowd ? 40 : scene === "gym" ? 84 : 92;
  windowBox.place((screen.clientWidth-w)/2+x*scale, (screen.clientHeight-w/2)/2+y*scale, scene === "walk");
}

export function pilot(dialog, content, finish) {
  dialog.classList.add("pilot");
  dialog.oncancel = e => e.preventDefault();
  const make = (tag, parent = content) => parent.appendChild(document.createElement(tag));
  const screen = make("div"), canvas = make("canvas", screen), image = make("img", screen);
  screen.className = "screen";
  canvas.width = 320; canvas.height = 160;
  const text = make("div"), name = make("strong",text), line = make("div",text);
  text.className = "subtitles"; text.setAttribute("aria-live", "polite");
  const controls = make("div"); controls.className = "transport";
  function button(label, action) {
    const b = make("button", controls); b.textContent = label; b.onclick = action; return b;
  }
  let index = 0, time = 0, previous = performance.now(), frame, ended = false, audio;
  let paused = false, muted = false, silence;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  try { audio = new AudioContext(); } catch { muted = true; }
  const pause = button("Pause", () => {
    paused = !paused;
    if (paused) revealed = bubble?.reveal(99,true);
    pause.textContent = paused ? "Play" : "Pause";
    dialog.classList.toggle("paused", paused);
    if (paused) audio?.suspend(); else if (!muted) audio?.resume();
  });
  button("Next", advance);
  const sound = button("Mute", () => {
    muted = !muted;
    sound.textContent = muted ? "Sound" : "Mute";
    if (muted) audio.suspend(); else if (!paused) audio.resume();
  });
  sound.hidden = !audio;
  button("Skip intro", () => end(true));
  let bubble, revealed;
  function position() {
    if (bubble) anchor(screen, bubble, story[index].scene, story[index].speaker);
  }
  const observer = new ResizeObserver(position);
  observer.observe(screen);
  function end(complete) {
    if (ended) return;
    ended = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    audio?.close();
    dialog.classList.remove("pilot", "black", "paused");
    dialog.oncancel = null;
    if (complete) finish();
  }
  function advance() {
    if (++index === story.length) return end(true);
    time = 0; display();
  }
  function display() {
    const {scene, speaker, line: words, image: src, alt} = story[index];
    dialog.classList.toggle("black", !scene && !src);
    canvas.hidden = !scene; image.hidden = !src;
    if (scene) stage(canvas, scene, speaker, speaker === "Behind Ashley" ? 3 : 0);
    if (src) { image.alt = alt; image.src = `/pilot/${src}.webp`; }
    name.textContent = speaker || ""; line.textContent = words;
    bubble?.box.remove();
    bubble = scene && words ? speech(screen, "", words, audio) : null;
    revealed = bubble?.reveal(paused ? 99 : 0,true);
    position();
    silence?.();
    if (!paused && !muted) silence = cue(audio, scene, index);
  }
  function tick(now) {
    const shot = story[index];
    if (!paused && !document.hidden) {
      const before = time;
      time += Math.min(.1, (now - previous) / 1000);
      if (!revealed) revealed = bubble?.reveal(time, muted);
      if (shot.scene && !still && Math.floor(before*16) !== Math.floor(time*16)) {
        stage(canvas, shot.scene, shot.speaker, time + (shot.speaker === "Behind Ashley" ? 3 : 0));
      }
      if (time >= shot.seconds) advance();
    }
    previous = now;
    if (!ended) frame = requestAnimationFrame(tick);
  }
  // Warm the illustrations during the pixel scenes, not on the first close-up.
  for (const {image} of story) if (image) new Image().src = `/pilot/${image}.webp`;
  display(); pause.focus(); frame = requestAnimationFrame(tick);
  return () => end(false);
}