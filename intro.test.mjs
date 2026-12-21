import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as server from './server.mjs';

test('the actual intro is playable and all illustrations are served', () => {
  assert.ok(server.readIntro().length);
});

test('screenplay edits control wording, cuts and timing', () => {
  const shots = server.readIntro(`# Commonwealth

## Scene: Office

**Johnson:** What if we
try again?

**Principal:** Make a much longer speech so the audience has time to read it.

[Hold: 1.25s]

---

![The street.](pilot/street.webp)

Hello?

---

[Card: Later]

[Duration: 4s]`.replaceAll('\n','\r\n'));
  assert.equal(shots[0].line, 'What if we try again?');
  assert.ok(shots[1].seconds > shots[0].seconds);
  assert.deepEqual(shots.slice(2), [
    {scene:'office', speaker:'', line:'', seconds:1.25},
    {image:'street', alt:'The street.', line:'Hello?', seconds:3},
    {line:'Later', seconds:4},
  ]);
});

test('bad directions identify the source line', () => {
  for (const bad of ['## Scene: Cafe', '**Jhonson:** Hi', '[Hold: 0s]', '[Johnson smiles]',
    '![oops](pilot/absent.webp)', '![oops](../street.webp)', '[Duration: 2s]']) {
    assert.throws(() => server.readIntro(`## Scene: Office\n\n${bad}`), /intro.md:3:/);
  }
});
