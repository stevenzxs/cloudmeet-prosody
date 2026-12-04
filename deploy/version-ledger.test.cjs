const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { parseVersion, nextVersion, allocate } = require('./version-ledger.cjs');

test('accepts only canonical numeric three-part versions', () => {
  assert.deepEqual(parseVersion('12.3.4'), [12, 3, 4]);
  for (const value of ['1.2', '1.2.3.4', '01.2.3', '1.-1.3', 'v1.2.3', '1.2.x']) {
    assert.throws(() => parseVersion(value), RangeError);
  }
});

test('increments patch and rolls over safely', () => {
  assert.equal(nextVersion('0.0.0'), '0.0.1');
  assert.equal(nextVersion('2.4.9'), '2.4.10');
  assert.equal(nextVersion('2.4.9007199254740991'), '2.5.0');
  assert.throws(() => nextVersion('9007199254740991.9007199254740991.9007199254740991'), RangeError);
  assert.throws(() => parseVersion('1.2.9007199254740992'), RangeError);
});

test('allocates a version and records run metadata', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'prosody-ledger-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const ledgerPath = path.join(dir, 'ledger.json');
  await fs.writeFile(ledgerPath, JSON.stringify({ schemaVersion: 1, lastVersion: '0.0.0', allocations: [] }));

  const result = await allocate({ ledgerPath, runId: '12345', now: new Date('2026-12-04T00:00:00Z') });

  assert.equal(result.version, '0.0.1');
  assert.deepEqual(result.ledger.allocations[0], { version: '0.0.1', runId: '12345', allocatedAt: '2026-12-04T00:00:00.000Z' });
  assert.deepEqual(JSON.parse(await fs.readFile(ledgerPath, 'utf8')), result.ledger);
});

test('rejects malformed ledger without modifying its bytes', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'prosody-ledger-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const ledgerPath = path.join(dir, 'ledger.json');
  const original = '{"schemaVersion":1,"lastVersion":"01.0.0","allocations":[]}\n';
  await fs.writeFile(ledgerPath, original);

  await assert.rejects(allocate({ ledgerPath, runId: '12345', now: new Date() }), /ledger|version/i);
  assert.equal(await fs.readFile(ledgerPath, 'utf8'), original);
});
