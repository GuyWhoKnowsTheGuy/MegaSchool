// AGPL-3.0-only • Screenplay notation, not an HTML renderer.
const classmates = ['Johnson', 'Quarterback', 'May', 'Tommy', 'Kid in the cap', 'Student', 'Allen'];
const cast = new Map(Object.entries({
  office: ['Principal', 'Johnson'], gym: ['Principal', 'Quarterback', 'Bleachers'],
  exit: ['Students'], lawn: classmates, phones: classmates, walk: ['Behind Ashley'],
}));

export function parseIntro(source, available) {
  const shots = [];
  let scene, current, timed, lineNumber;
  function fail(reason) { throw Error(`intro.md:${lineNumber}: ${reason}`); }
  function add(shot) {
    shots.push(shot);
    current = shot;
    timed = false;
  }
  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    lineNumber = i + 1;
    const text = lines[i].trim();
    if (!text || (text === '# Commonwealth' && !shots.length)) continue;
    if (text === '---') { current = null; continue; }
    let m;
    if ((m = /^## Scene: (.+)$/.exec(text))) {
      scene = m[1].toLowerCase();
      if (!cast.has(scene)) fail(`Unknown scene: ${m[1]}`);
      current = null;
    } else if ((m = /^\*\*(.+?):\*\*\s*(.+)$/.exec(text))) {
      if (!cast.get(scene)?.includes(m[1])) fail(`Unknown speaker for ${scene || 'missing scene'}: ${m[1]}`);
      add({scene, speaker: m[1], line: m[2]});
    } else if ((m = /^!\[([^\]]+)\]\(pilot\/([a-z0-9_-]+)\.webp\)$/.exec(text))) {
      if (!available(`pilot/${m[2]}.webp`)) fail(`Missing or unlisted illustration: ${m[2]}`);
      add({image: m[2], alt: m[1], line: '', seconds: 3});
    } else if ((m = /^\[Card: (.+)\]$/.exec(text))) {
      add({line: m[1], seconds: 3});
    } else if ((m = /^\[(Duration|Hold): (\d+(?:\.\d+)?)s\]$/.exec(text))) {
      const seconds = Number(m[2]);
      if (!Number.isFinite(seconds) || seconds <= 0) fail('Use a positive duration in seconds.');
      if (m[1] === 'Hold') {
        if (!scene) fail('Set a scene before a hold.');
        add({scene, speaker: '', line: '', seconds});
      } else {
        if (!current || timed) fail('Place one duration after its shot.');
        current.seconds = seconds;
      }
      timed = true;
    } else {
      if (!current || timed || (!current.image && !current.speaker) || /^(#|!\[|\[|\*\*)/.test(text))
        fail('Expected a scene, speaker, illustration, hold, card or duration.');
      current.line = current.line ? `${current.line} ${text}` : text;
    }
  }
  if (!shots.length) fail('Add at least one shot.');
  for (const shot of shots) shot.seconds ??= Math.max(2, Math.ceil(shot.line.length / 1.5) / 10);
  return shots;
}
