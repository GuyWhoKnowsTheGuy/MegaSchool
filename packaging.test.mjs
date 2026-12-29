// AGPL-3.0-only • Exercise the hosted import graph outside the source tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

test('Docker COPY allowlist loads the server and hosted district without preview modules', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'school-package-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const docker = readFileSync(new URL('./Dockerfile', import.meta.url), 'utf8');
  for (const line of docker.split(/\r?\n/).filter(line => /^COPY\s/i.test(line))) {
    if (line === 'COPY public ./public') {
      cpSync(new URL('./public/', import.meta.url), join(dir, 'public'), {recursive:true});
      continue;
    }
    const fields = line.split(/\s+/).slice(1);
    assert.equal(fields.pop(), './');
    for (const file of fields) {
      assert.match(file, /^[\w.-]+\.mjs$/);
      assert.doesNotMatch(file, /^(autoday|tau-sim|social[.-]|crushes\.|ps0-benchmark)/);
      copyFileSync(new URL(file, import.meta.url), join(dir, file));
    }
  }
  for (const entry of ['server.mjs', 'ps0.mjs']) await import(pathToFileURL(join(dir, entry)));
});
