const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'release-prosody.yml');
const skillPath = path.join(__dirname, '..', 'skills', 'cloudmeet-prosody-help', 'SKILL.md');

test('manual release allocates before building and pushes an immutable GHCR tag', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /contents: write/);
  assert.match(workflow, /packages: write/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /version-ledger\.cjs/);
  assert.match(workflow, /git push origin HEAD:main/);
  assert.match(workflow, /if ! git push origin HEAD:main; then[\s\S]*main changed during version allocation[\s\S]*exit 1/);
  assert.ok(workflow.indexOf('git push origin HEAD:main') < workflow.indexOf('docker/build-push-action'));
  assert.match(workflow, /docker\/prosody\/Dockerfile/);
  assert.match(workflow, /JITSI_REPO=ghcr\.io\/jitsi/);
  assert.match(workflow, /BASE_TAG=stable-11248/);
  assert.match(workflow, /ghcr\.io\/stevenzxs\/cloudmeet-prosody:\$\{\{ needs\.allocate\.outputs\.version \}\}/);
  assert.match(workflow, /docker\/login-action/);
  assert.doesNotMatch(workflow, /JWT_APP_SECRET|JICOFO_AUTH_PASSWORD|JVB_AUTH_PASSWORD|HOST_ROLE_CHECK_SECRET|HOST_TRANSFER_URL|XMPP_DOMAIN/);
});

test('help skill triggers and monitors release but leaves server deployment to the user', async () => {
  const skill = await fs.readFile(skillPath, 'utf8');
  assert.match(skill, /stevenzxs\/cloudmeet-prosody/);
  assert.match(skill, /release-prosody\.yml/);
  assert.match(skill, /trigger|dispatch/i);
  assert.match(skill, /monitor|poll/i);
  assert.match(skill, /ghcr\.io\/stevenzxs\/cloudmeet-prosody/);
  assert.match(skill, /PROSODY_COMPOSE_DIR/);
  assert.match(skill, /PROSODY_SERVICE_NAME/);
  assert.match(skill, /Do not.*(SSH|deploy)|never.*(SSH|deploy)/is);
});
