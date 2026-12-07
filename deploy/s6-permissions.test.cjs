const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.join(__dirname, '..');
const s6Root = 'docker/prosody/rootfs/etc/s6-overlay';

// s6-overlay v3 executes longrun `run` files, oneshot `up` scripts and the
// scripts they invoke directly, so these must be tracked as 100755 in git.
// The Dockerfile does `COPY rootfs/ /` with no chmod, so git modes flow
// straight into the image; 100644 here breaks the container at runtime.
const expectedScripts = [
  'docker/prosody/rootfs/etc/s6-overlay/s6-rc.d/10-config/up',
  'docker/prosody/rootfs/etc/s6-overlay/s6-rc.d/20-saslauthd/run',
  'docker/prosody/rootfs/etc/s6-overlay/s6-rc.d/70-register-setup/up',
  'docker/prosody/rootfs/etc/s6-overlay/s6-rc.d/prosody/run',
  'docker/prosody/rootfs/etc/s6-overlay/scripts/config',
  'docker/prosody/rootfs/etc/s6-overlay/scripts/prosody',
  'docker/prosody/rootfs/etc/s6-overlay/scripts/register-setup',
  'docker/prosody/rootfs/etc/s6-overlay/scripts/saslauthd',
];

function listTrackedS6Files() {
  const out = execFileSync('git', ['ls-files', '-s', '--', s6Root], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  return out
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [meta, filePath] = line.split('\t');
      const [mode] = meta.split(' ');
      return { mode, path: filePath };
    });
}

test('s6-overlay service scripts are tracked executable and markers are not', () => {
  const files = listTrackedS6Files();
  const modesByPath = new Map(files.map((file) => [file.path, file.mode]));

  for (const script of expectedScripts) {
    assert.ok(modesByPath.has(script), `missing tracked s6 script: ${script}`);
  }

  for (const { mode, path: filePath } of files) {
    const basename = path.posix.basename(filePath);
    const isScript =
      basename === 'up' || basename === 'run' || filePath.includes('/scripts/');
    if (isScript) {
      assert.equal(
        mode,
        '100755',
        `${filePath} must be tracked executable (100755) for s6-overlay`,
      );
    } else {
      assert.equal(
        mode,
        '100644',
        `${filePath} must stay non-executable (100644)`,
      );
    }
  }
});
