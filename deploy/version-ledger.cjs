const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function parseVersion(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new RangeError(`Invalid numeric version: ${version}`);
  }
  const parts = version.split('.').map(Number);
  if (parts.some((part) => !Number.isSafeInteger(part))) {
    throw new RangeError(`Version component exceeds the safe integer limit: ${version}`);
  }
  return parts;
}

function nextVersion(version) {
  const [major, minor, patch] = parseVersion(version);
  if (patch < Number.MAX_SAFE_INTEGER) return `${major}.${minor}.${patch + 1}`;
  if (minor < Number.MAX_SAFE_INTEGER) return `${major}.${minor + 1}.0`;
  if (major < Number.MAX_SAFE_INTEGER) return `${major + 1}.0.0`;
  throw new RangeError(`Version space exhausted: ${version}`);
}

function validateLedger(ledger) {
  if (!ledger || ledger.schemaVersion !== 1 || !Array.isArray(ledger.allocations)) {
    throw new Error('Invalid version ledger schema');
  }
  parseVersion(ledger.lastVersion);
  let previous = '0.0.0';
  for (const allocation of ledger.allocations) {
    if (!allocation || typeof allocation.runId !== 'string' || typeof allocation.allocatedAt !== 'string') {
      throw new Error('Invalid version ledger allocation');
    }
    const expected = nextVersion(previous);
    if (allocation.version !== expected || !Number.isFinite(Date.parse(allocation.allocatedAt))) {
      throw new Error('Invalid version ledger allocation history');
    }
    previous = expected;
  }
  if (ledger.lastVersion !== previous) throw new Error('Ledger lastVersion does not match allocation history');
}

async function allocate({ ledgerPath, runId, now = new Date() }) {
  if (typeof runId !== 'string' || !runId.trim()) throw new TypeError('runId must be a non-empty string');
  const ledger = JSON.parse(await fs.readFile(ledgerPath, 'utf8'));
  validateLedger(ledger);
  const version = nextVersion(ledger.lastVersion);
  const updated = {
    ...ledger,
    lastVersion: version,
    allocations: [...ledger.allocations, { version, runId, allocatedAt: new Date(now).toISOString() }],
  };
  const temporaryPath = `${ledgerPath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, `${JSON.stringify(updated, null, 2)}\n`, { flag: 'wx' });
    await fs.rename(temporaryPath, ledgerPath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
  return { version, ledger: updated };
}

async function main(args) {
  const options = Object.fromEntries(args.map((arg) => {
    const match = /^--([^=]+)=(.*)$/.exec(arg);
    if (!match) throw new Error(`Invalid argument: ${arg}`);
    return [match[1], match[2]];
  }));
  if (!options.ledger || !options['run-id'] || !options.output || Object.keys(options).length !== 3) {
    throw new Error('Usage: version-ledger.cjs --ledger=PATH --run-id=ID --output=PATH');
  }
  const result = await allocate({ ledgerPath: options.ledger, runId: options['run-id'] });
  const outputPath = path.resolve(options.output);
  await fs.writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { parseVersion, nextVersion, allocate };
