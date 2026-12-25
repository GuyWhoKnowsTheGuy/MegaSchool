// AGPL-3.0-only · Broadcast Day sign-on and sign-off
import { stage } from "./art.js";
const screenEl = document.getElementById("signal"),
  panel = document.getElementById("station");
let muted = false,
  elapsed = 0,
  animation;
const ink = "#302547",
  paper = "#fff4cf",
  gold = "#ffca52",
  pink = "#ff6b70",
  teal = "#318b8f";
let c;
function r(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function box(x, y, w, h, color) {
  r(x, y, w, h, ink);
  r(x + 1, y + 1, w - 2, h - 2, color);
}
function label(s, x, y, color = ink, size = 9) {
  c.fillStyle = color;
  c.font = `bold ${size}px monospace`;
  c.textAlign = "center";
  c.fillText(s, x, y);
}
// Public domain: John Stafford Smith, The Star-Spangled Banner, standardized melody,
// G. Schirmer 1918. Opening strain, single melody line transposed to C.
const strain = [
  [67, 0.75],
  [64, 0.25],
  [60, 1],
  [64, 1],
  [67, 1],
  [72, 2],
  [76, 0.75],
  [74, 0.25],
  [72, 1],
  [76, 1],
  [78, 1],
  [79, 2],
  [79, 0.5],
  [79, 0.5],
  [76, 1.5],
  [74, 0.5],
  [72, 1],
  [71, 2],
  [69, 0.5],
  [71, 0.5],
  [72, 2],
];
const endTime = 4 + strain.reduce((a, b) => a + b[1] * 0.68, 0);
let ac, voice;
function stopMusic() {
  if (voice) {
    try {
      voice.stop();
    } catch {}
    voice = null;
  }
}
function anthem() {
  stopMusic();
  if (!ac || muted || elapsed > endTime - 2) return;
  voice = ac.createOscillator();
  const env = ac.createGain();
  voice.type = "triangle";
  voice.connect(env);
  env.connect(ac.destination);
  let t = ac.currentTime + 0.07;
  env.gain.value = 0;
  let at = 0;
  for (const [m, d] of strain) {
    let len = d * 0.68;
    at += len;
    if (at < elapsed) continue;
    len = Math.min(len, at - elapsed);
    voice.frequency.setValueAtTime(440 * 2 ** ((m - 69) / 12), t);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.102, t + 0.025);
    env.gain.exponentialRampToValueAtTime(0.07, t + len * 0.68);
    env.gain.linearRampToValueAtTime(0, t + len * 0.99);
    t += len;
  }
  voice.start();
  voice.stop(t);
}
function canvasSize(w, h) {
  if (screenEl.width !== w || screenEl.height !== h) {
    screenEl.width = w;
    screenEl.height = h;
  }
  c = screenEl.getContext("2d");
  c.imageSmoothingEnabled = false;
}
function testcard() {
  canvasSize(408, 240);
  const colors = [
    "#eee9d7",
    "#f7cc53",
    "#59dad1",
    "#69b77a",
    "#c472b4",
    "#dd5c5b",
    "#4961b2",
  ];
  colors.forEach((s, i) => r(i * 59, 0, 59, 183, s));
  colors.reverse().forEach((s, i) => r(i * 59, 183, 59, 19, i % 2 ? ink : s));
  r(0, 202, 408, 38, "#151429");
  r(0, 202, 63, 38, "#32336a");
  r(63, 202, 76, 38, paper);
  r(139, 202, 70, 38, "#7c3e71");
  box(70, 65, 268, 103, "#19172f");
  r(78, 73, 252, 1, gold);
  r(78, 158, 252, 1, gold);
  label("★  W E M S  •  0 6  ★", 204, 94, gold, 12);
  label("MEGA SCHOOL", 204, 127, paper, 29);
  label("E V I L L E   M I D D L E", 204, 148, "#8eedd4", 10);
  label("S T A N D   B Y", 303, 226, paper, 9);
}
function exterior(t) {
  canvasSize(320, 160);
  stage(screenEl, "exit", null, t);
  c = screenEl.getContext("2d");
  r(0, 102, 320, 58, "#635a73");
  for (let i = 0; i < 9; i++) r(i * 40, 134, 23, 3, paper);
  const x = Math.round(Math.min(173, -134 + 98 * t));
  c.save();
  c.translate(x, 106);
  box(0, 0, 112, 30, gold);
  box(108, 11, 16, 19, gold);
  r(1, 19, 108, 3, ink);
  for (let j = 0; j < 8; j++) box(4 + j * 13, 4, 11, 12, "#487991");
  for (let j of [15, 94]) {
    box(j, 25, 14, 14, ink);
    r(j + 4, 29, 6, 6, "#c1bedb");
  }
  label("EVILLE", 58, 29, ink, 7);
  c.restore();
  label("GOOD MORNING, EVILLE", 74, 150, paper, 10);
}
function flag(t) {
  canvasSize(408, 240);
  r(0, 0, 408, 240, "#264681");
  for (let i = 0; i < 24; i++)
    r(0, i * 10, 408, 10, `hsl(${217 - i},55%,${32 + i * 1.6}%)`);
  for (let i = 0; i < 5; i++) {
    let x = ((i * 117 + t * 3) % 540) - 95;
    r(x, 30 + 27 * i, 77, 6, "#f9ecce55");
    r(x + 14, 23 + 27 * i, 32, 10, "#fffded55");
  }
  r(52, 26, 5, 214, "#e1d4bb");
  r(56, 26, 2, 214, "#817d90");
  box(50, 21, 10, 10, gold);
  for (let x = 0; x < 268; x++) {
    let y = 38 + Math.round((x / 268) * 10 * Math.sin(x / 33 - t * 2.7));
    for (let j = 0; j < 13; j++)
      r(58 + x, y + j * 11, 1, 11, j % 2 ? "#fff5dc" : "#b22d47");
    if (x < 109) r(58 + x, y, 1, 77, "#253669");
    if (Math.sin(x / 33 - t * 2.7) > 0.2) r(58 + x, y, 1, 143, "#100e221f");
  }
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < (j % 2 ? 5 : 6); i++) {
      const x = 9 + i * 18 + (j % 2) * 9,
        y =
          45 + j * 8 + Math.round((x / 268) * 10 * Math.sin(x / 33 - t * 2.7));
      r(x + 56, y, 5, 1, paper);
      r(58 + x, y - 2, 1, 5, paper);
    }
  r(0, 204, 408, 36, "#15132cdd");
  label("GOOD NIGHT, EVILLE", 204, 227, paper, 14);
  if (t > endTime - 1.3) {
    const h = Math.max(0, (endTime - t - 0.25) * 125);
    r(0, 0, 408, 120 - h, "#000");
    r(0, 120 + h, 408, 120, "#000");
    if (h < 3) r(190, 119, 28, 2, "#fff");
  }
}

function stop() {
  cancelAnimationFrame(animation);
  stopMusic();
  panel.hidden = true;
}
document.getElementById("skipStation").onclick = stop;
export function identify(opening) {
  stop();
  const start = performance.now();
  elapsed = 0;
  panel.hidden = false;
  if (!opening) anthem();
  function frame(now) {
    elapsed = (now - start) / 1000;
    if (elapsed >= (opening ? 6 : endTime)) return stop();
    if (!opening) flag(elapsed);
    else if (elapsed < 1.6) testcard();
    else exterior(elapsed - 1.6);
    animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}
// Browser audio must be activated by a gesture; never autoplay on page load.
export function enableAnthem() {
  try {
    ac ??= new AudioContext();
    ac.resume();
  } catch {
    muted = true;
  }
}
