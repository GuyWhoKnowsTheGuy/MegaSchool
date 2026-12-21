// AGPL-3.0-only • Artwork and story: Commonwealth, Jerome Bell
import { stage } from "./art.js";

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
function cue(audio, scene, index, seconds) {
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
    ? murmur(audio, scene, seconds) : null;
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
  const shotBox = make("div");
  shotBox.className = "shot";
  const screen = make("div", shotBox), canvas = make("canvas", screen);
  screen.className = "screen";
  canvas.width = 320; canvas.height = 160;
  const text = make("div", shotBox), name = make("strong",text), line = make("div",text);
  text.className = "subtitles"; text.setAttribute("aria-live", "polite");
  const controls = make("div"); controls.className = "transport";
  function button(label, action) {
    const b = make("button", row); b.textContent = label; b.onclick = action; return b;
  }
  let story, index = 0, time = 0, previous = performance.now(), frame, ended = false, audio;
  let paused = false, muted = false, silence;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  try { audio = new AudioContext(); } catch { muted = true; }
  let row = make("div", controls);
  const back = button("Back", () => step(-1));
  const pause = button("Pause", () => setPaused(!paused));
  function setPaused(value) {
    paused = value;
    if (paused) revealed = bubble?.reveal(99,true);
    pause.textContent = paused ? "Play" : "Pause";
    dialog.classList.toggle("paused", paused);
    if (paused) audio?.suspend();
    else {
      time = 0;
      previous = performance.now();
      if (!muted) {
        audio?.resume();
        silence?.();
        silence = cue(audio, story[index].scene, index, story[index].seconds);
      }
    }
  }
  function step(delta) {
    setPaused(true);
    advance(delta);
  }
  const next = button("Next", () => step(1));
  row = make("div", controls);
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
  // Keep the current shot intact until its replacement can be painted.
  let request = 0;
  async function advance(delta = 1) {
    const ticket = ++request;
    const target = index + delta;
    if (target === story.length) return end(true);
    const {image: src, alt} = story[target];
    let image;
    if (src) {
      next.disabled = true;
      image = new Image();
      image.alt = alt;
      image.src = `/pilot/${src}.webp`;
      try { await image.decode(); }
      catch {
        // An unavailable illustration gets its own description, never stale art.
        image = document.createElement("div");
        image.className = "missing-panel";
        image.textContent = alt;
      }
      if (ended || ticket !== request) return;
    }
    next.disabled = false;
    index = target;
    previous = performance.now();
    time = 0;
    display(image);
  }
  function display(image) {
    back.disabled = index === 0;
    const {scene, speaker, line: words, image: src} = story[index];
    dialog.classList.toggle("black", !scene && !src);
    screen.replaceChildren(image || canvas);
    canvas.hidden = !scene;
    if (scene) stage(canvas, scene, speaker, speaker === "Behind Ashley" ? 3 : 0);
    name.textContent = speaker || ""; line.textContent = words;
    bubble = scene && words ? speech(screen, "", words, audio) : null;
    revealed = bubble?.reveal(paused ? 99 : 0,true);
    position();
    silence?.();
    if (!paused && !muted) silence = cue(audio, scene, index, story[index].seconds);
  }
  function tick(now) {
    const shot = story[index];
    if (!paused && !next.disabled && !document.hidden) {
      const before = time;
      time += Math.max(0, Math.min(.1, (now - previous) / 1000));
      if (!revealed) revealed = bubble?.reveal(time, muted);
      if (shot.scene && !still && Math.floor(before*16) !== Math.floor(time*16)) {
        stage(canvas, shot.scene, shot.speaker, time + (shot.speaker === "Behind Ashley" ? 3 : 0));
      }
      if (time >= shot.seconds) advance();
    }
    previous = now;
    if (!ended) frame = requestAnimationFrame(tick);
  }
  async function load() {
    back.disabled = pause.disabled = next.disabled = true;
    line.textContent = "Loading intro…";
    try {
      const response = await fetch("/intro.json", {signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw Error("Invalid screenplay");
      story = await response.json();
    } catch {
      if (!ended) line.textContent = "The intro couldn't load. Select Skip intro to continue, then try again from Notebook → Story.";
      return;
    }
    if (ended) return;
    for (const {image} of story) if (image) new Image().src = `/pilot/${image}.webp`;
    await advance(0);
    if (ended) return;
    pause.disabled = false;
    pause.focus();
    frame = requestAnimationFrame(tick);
  }
  load();
  return () => end(false);
}
