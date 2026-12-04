const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const scriptPath = path.join(__dirname, 'deploy-prosody.sh');

test('deployment validates explicit inputs and confirms before scoped Compose mutations', async () => {
  const script = await fs.readFile(scriptPath, 'utf8');
  for (const name of ['PROSODY_HOST', 'PROSODY_SSH_USER', 'PROSODY_COMPOSE_DIR', 'PROSODY_SERVICE_NAME', 'PROSODY_IMAGE']) {
    assert.ok(script.includes(name));
  }
  assert.match(script, /PROSODY_SSH_PORT/);
  assert.match(script, /PROSODY_HOST.*\[\[.*=~/s);
  assert.match(script, /PROSODY_COMPOSE_DIR.*\[\[.*=~/s);
  assert.match(script, /PROSODY_SERVICE_NAME.*\[\[.*=~/s);
  assert.match(script, /PROSODY_IMAGE.*\[\[.*=~/s);
  assert.ok(script.indexOf('read -r -p') < script.lastIndexOf('\nssh '), 'confirmation must precede SSH');
  assert.match(script, /docker compose pull .*service/);
  assert.match(script, /docker compose up -d .*service/);
  assert.match(script, /cd -- "\$1"/);
  assert.match(script, /PROSODY_COMPOSE_DIR" "\$PROSODY_SERVICE_NAME/);
  assert.match(script, /PROSODY_SSH_PORT.*22/);
  assert.match(script, /docker compose config --format json/);
  assert.match(script, /image.*PROSODY_IMAGE|PROSODY_IMAGE.*image/s);
  assert.match(script, /not requested image/);
});
