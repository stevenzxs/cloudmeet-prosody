# Transcript Delivery Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the transcript delivery adapter loadable by the Prosody image and wire it to the internal CloudMeet API in generated deployment bundles.

**Architecture:** Maintain the two adapter Lua modules in `cloudmeet-prosody/jitsi-plugins/cloudmeet/` and package them into `/prosody-plugins/` in the independent Prosody image build. Enable the adapter in the public meeting MUC component, and provide its HTTPS endpoint and shared optional service token from deployment Compose to Prosody and API.

**Tech Stack:** Lua 5.4, Prosody 13 plugin/template configuration, Docker Compose, Node.js `node:test` deployment contract tests.

**Spec:** `docs/superpowers/specs/2026-12-09-transcript-delivery-integration-design.md`

## Global Constraints

- Work in the existing `main` workspaces; preserve all unrelated dirty files.
- Never put a real service token in source, tests, templates, logs, or reports.
- Keep the configured endpoint HTTPS through the internal gateway and route only to `/internal/transcripts/v1`.
- Do not enable external ASR or DeepSeek; keep scheduler/provider defaults disabled.
- Do not implement HTTP timeout recovery or Jigasi stop/redial on queue overflow; both remain deferred optimizations.
- No commit, push, publish, release, or deployment.

## Review Focus

- **Plugin discovery:** Dockerfile must package both Lua module files into `/prosody-plugins/` and module names must omit `mod_`; assert packaging path and enabled name.
- **Wrong MUC component:** adapter must be enabled on the public meeting MUC, not internal MUC or VirtualHost; assert template section.
- **Secret drift:** API and Prosody receive the same optional environment variable without a committed literal; missing values leave both fail-closed/default-off; assert both Compose service blocks and empty example env value.
- **Transport/route drift:** endpoint must remain HTTPS through internal Gateway TLS; Caddy permits only POST on the exact transcript route and rewrites to API context; assert exact endpoint and route policy.
- **Payload/header drift:** adapter must preserve the existing event field mapping and `X-CloudMeet-Service-Token`; run real Lua plugin boundary tests with stubbed HTTP/Prosody APIs.

---

### Task 1: Add deployable transcript plugins to cloudmeet-prosody

**Files:**
- Create: `jitsi-plugins/cloudmeet/transcript_delivery_queue.lua`
- Create: `jitsi-plugins/cloudmeet/mod_transcript_delivery.lua`
- Modify: `jitsi-plugins/cloudmeet/README.md`
- Create: `tests/transcript-delivery.lua`

**Interfaces:**
- Consumes: Prosody `module:get_option_string`, `module:get_option_number`, `module:hook`, `module:log`, `net.http.request`, `cjson.safe`, and `util.timer.add_task`.
- Produces: `mod_transcript_delivery` hook for `jitsi-transcript-received`, which posts the existing normalized payload to configured endpoint with `X-CloudMeet-Service-Token`; bounded queue implementation is module-local library `transcript_delivery_queue`.

- [ ] **Step 1: Write the failing adapter test**

Create a Lua boundary test that stubs `net.http`, `cjson.safe`, `util.timer`, and Prosody module options, loads the real plugin, fires a representative `jitsi-transcript-received` event, and asserts endpoint, method, content type, token header, and exact mapped payload (`roomName`, `meetingInstanceId`, `segmentId`, `timestamp`, `text`, `speakerId`). Assert invalid/missing configuration registers no transcript hook and logs no token or transcript body.

- [ ] **Step 2: Run the test and verify failure**

Run: `lua tests/transcript-delivery.lua jitsi-plugins/cloudmeet/mod_transcript_delivery.lua`
Expected: FAIL because the adapter modules do not exist yet.

- [ ] **Step 3: Add the adapter and queue modules**

Copy the current Web implementation into the Prosody-owned plugin directory, retaining behavior and names. Keep the adapter fail-closed unless endpoint is HTTPS and the service token is non-empty. Do not add timeout/Jigasi-overflow control in this task.

- [ ] **Step 4: Run the adapter test and syntax checks**

Run:
`lua tests/transcript-delivery.lua jitsi-plugins/cloudmeet/mod_transcript_delivery.lua`
`luac -p jitsi-plugins/cloudmeet/mod_transcript_delivery.lua`
`luac -p jitsi-plugins/cloudmeet/transcript_delivery_queue.lua`
Expected: adapter contract passes and all Lua files parse.

- [ ] **Step 5: Document the deployable source and focused test command**

Update the plugin README with adapter ownership, required options, and the Lua test command. Run the Lua test again.

### Task 2: Enable and wire the adapter in deployment templates

**Files:**
- Modify: `docker/prosody/rootfs/defaults/conf.d/jitsi-meet.cfg.lua`
- Modify: `D:\code\jitsi\cloudmeet-deploy\deploy\compose.yaml`
- Modify: `D:\code\jitsi\cloudmeet-deploy\deploy\bundle.env.example`
- Modify: `D:\code\jitsi\cloudmeet-deploy\deploy\release-bundle.test.cjs`

**Interfaces:**
- Consumes: Task 1 plugin option names `transcript_delivery_endpoint` and `transcript_delivery_service_token`.
- Produces: meeting MUC loads `transcript_delivery`; Prosody endpoint is `https://cloudmeet-gateway:9443/internal/transcripts/v1`; API and Prosody both receive the same optional `TRANSCRIPT_INGEST_SERVICE_TOKEN` Compose variable.

- [ ] **Step 1: Add failing deployment contract assertions**

Extend the deployment contract test to verify the MUC template enables `transcript_delivery` alongside `muc_meeting_id`; Compose supplies the exact HTTPS gateway endpoint and the same optional token to `cloudmeet-api` and `cloudmeet-prosody`; Caddy restricts and forwards only POST `/internal/transcripts/v1`; the example environment file has an empty token key.

- [ ] **Step 2: Run the focused deployment test and verify failure**

Run: `node --test deploy/release-bundle.test.cjs`
Expected: new contract assertions fail because these wiring entries are absent.

- [ ] **Step 3: Implement the configuration wiring**

Add the plugin name to the public meeting MUC `modules_enabled`; configure its endpoint/token options in that component. Add optional `${TRANSCRIPT_INGEST_SERVICE_TOKEN:-}` references to API and Prosody service environments, configure the HTTPS gateway endpoint, and allow-list the exact POST route in Caddy.

- [ ] **Step 4: Run focused deployment tests**

Run: `node --test deploy/release-bundle.test.cjs`
Expected: all deployment bundle tests pass.

### Task 3: Full scoped verification and checkpoint

**Files:**
- Verify only; do not broaden implementation scope.

- [ ] Run `lua tests/transcript-delivery.lua jitsi-plugins/cloudmeet/mod_transcript_delivery.lua` and both `luac -p` commands.
- [ ] Run deployment tests: `node --test deploy/release-bundle.test.cjs` from `cloudmeet-deploy`.
- [ ] Run `git diff --check` and inspect `git status --short` in both workspaces, confirming unrelated dirty state is preserved.
- [ ] Update the meeting-transcription progress ledger with exact changed paths, test results, and deferred items; do not mark the overall feature deployed or fully live-accepted.
- [ ] Stop without commit, push, publish, release, or deployment.
