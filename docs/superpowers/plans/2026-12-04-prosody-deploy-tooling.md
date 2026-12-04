# Prosody Docker Release Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add tested version allocation, manual GHCR image release, user-confirmed remote deployment, and `cloudmeet-prosody-help`.

**Architecture:** Mirror the Jicofo version-ledger and release handoff pattern, adapting build/publish to the existing Prosody Dockerfile and GHCR. Image builds remain environment-neutral; runtime secrets/configuration are injected only when the container is deployed.

**Tech Stack:** Node.js built-ins and `node:test`, Bash, GitHub Actions, Docker Buildx, GHCR.

**Spec:** `docs/superpowers/specs/2026-12-04-prosody-deploy-tooling-design.md`

## Global Constraints

- Ledger starts at `0.0.0`, increments patch first, and uses schemaVersion `1`.
- Build from `docker/prosody/Dockerfile` with `JITSI_REPO=ghcr.io/jitsi` and `BASE_TAG=stable-11248`.
- Publish `ghcr.io/stevenzxs/cloudmeet-prosody:<version>`; do not publish mutable `latest`.
- No JWT, service passwords, gateway addresses, XMPP domains, or runtime environment values are Docker build args or image contents.
- Deploy inputs include `PROSODY_HOST`, `PROSODY_SSH_USER`, `PROSODY_COMPOSE_DIR`, `PROSODY_SERVICE_NAME`, `PROSODY_IMAGE`; script must show target and require confirmation.
- Help skill may trigger/monitor release only; never SSH or deploy.

## Review Focus

- Invalid, exhausted, or malformed version ledger must fail without changing its bytes; test invalid ledger preservation.
- Release must not publish on non-main refs, must serialize concurrent allocation, and must publish exact immutable version tag; assert workflow contract.
- Runtime secrets/config must not leak into Docker build arguments or workflow; assert workflow excludes those names and only passes fixed public build args.
- Deployment must reject missing values, invalid paths/service/image and declined confirmation before remote mutation; test guards and command ordering.
- Deployment command must target only the configured Compose directory/service and image, never an inferred path or all services; test exact Compose invocation contract.

---

### Task 1: Version ledger allocator

**Files:**
- Create: `deploy/version-ledger.cjs`
- Create: `deploy/version-ledger.json`
- Test: `deploy/version-ledger.test.cjs`

**Interfaces:** Exports `parseVersion(version)`, `nextVersion(version)`, and `allocate({ ledgerPath, runId, now })`; CLI `node deploy/version-ledger.cjs --ledger=PATH --run-id=ID --output=PATH` writes a JSON result with `version` and `ledger`.

- [ ] Write Node tests for strict three-part parsing, patch rollover, maximum safe values, allocation metadata, and invalid ledger rejection without file mutation.
- [ ] Run `node --test deploy/version-ledger.test.cjs`; confirm expected failure because module is absent.
- [ ] Implement allocator with atomic temp-file replacement, schemaVersion 1, initial `0.0.0` ledger.
- [ ] Re-run targeted test; confirm all tests pass.

### Task 2: Explicit Compose deployment script

**Files:**
- Create: `deploy/deploy-prosody.sh`
- Test: `deploy/deploy-prosody.test.cjs`

**Interfaces:** Required `PROSODY_HOST`, `PROSODY_SSH_USER`, `PROSODY_COMPOSE_DIR`, `PROSODY_SERVICE_NAME`, `PROSODY_IMAGE`; optional `PROSODY_SSH_PORT` defaults to 22. Script uses SSH to run `docker compose pull <service>` and `docker compose up -d <service>` only within the configured directory after confirmation.

- [ ] Write static Node tests for required settings, host/user/path/service/image/port validation, display and confirmation before SSH, and scoped Compose commands.
- [ ] Run `node --test deploy/deploy-prosody.test.cjs`; confirm expected missing-script failure.
- [ ] Implement script with strict validation, safe quoting, no implicit directory/service defaults, and confirmation before remote mutations.
- [ ] Run targeted tests and `bash -n deploy/deploy-prosody.sh`; confirm pass.

### Task 3: GHCR release workflow and help skill

**Files:**
- Create: `.github/workflows/release-prosody.yml`
- Create: `skills/cloudmeet-prosody-help/SKILL.md`
- Test: `deploy/workflow.test.cjs`

**Interfaces:** Workflow is manual-dispatch and main-only; jobs allocate/commit version, build/push GHCR image, then finish. Skill triggers exactly once, monitors that run to terminal, and reports the immutable image tag with user-run deployment instructions.

- [ ] Write failing workflow/skill tests for main gate, permissions `contents: write` and `packages: write`, no-cancel concurrency, allocation commit before build, fixed Dockerfile/build args/tag, no runtime secrets, GHCR login, job order, and help skill no-SSH/no-auto-deploy boundaries.
- [ ] Run `node --test deploy/workflow.test.cjs`; confirm expected missing workflow/skill failure.
- [ ] Implement workflow using Buildx and `GITHUB_TOKEN`; tag/push only `ghcr.io/stevenzxs/cloudmeet-prosody:<version>`; do not pass runtime variables/secrets as build args.
- [ ] Implement `cloudmeet-prosody-help` with repo `stevenzxs/cloudmeet-prosody`, workflow `release-prosody.yml`, and the explicit Compose deployment handoff.
- [ ] Re-run workflow tests; confirm pass.

### Task 4: Full verification

**Files:** all files created above.

- [ ] Run `node --test deploy/*.test.cjs`; confirm all tests pass.
- [ ] Run `bash -n deploy/deploy-prosody.sh`; confirm zero exit status.
- [ ] Run `git diff --check`; confirm no whitespace errors and inspect changed files for unrelated modifications.
