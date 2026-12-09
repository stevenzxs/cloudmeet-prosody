---
name: cloudmeet-prosody-help
description: Use when the user requests a CloudMeet Prosody Docker image build/release through GitHub Actions, asks to check Prosody release workflow settings, or wants the post-release deployment handoff. Does not deploy to a server.
---

# CloudMeet Prosody Release Help

## Scope

- Repository: `stevenzxs/cloudmeet-prosody`
- Workflow: `.github/workflows/release-prosody.yml`
- Published image: `ghcr.io/stevenzxs/cloudmeet-prosody:<allocated-version>`
- The release image is expected to support both `linux/amd64` and `linux/arm64` under the same immutable version tag (a multi-platform manifest).
- Build uses `docker/prosody/Dockerfile` with public base args `JITSI_REPO=ghcr.io/jitsi` and `BASE_TAG=stable-11248`.
- JWT keys, service passwords, gateway URLs, XMPP domains and other deployment values are runtime configuration; they must not be added to image build args or baked into the image.

## Workflow

1. Check the configured repository and confirm `release-prosody.yml` is available. For a release request, dispatch that workflow exactly once with `ref: "main"`. If the workflow is unavailable or the dispatch call errors/does not confirm dispatch, stop and report **not triggered**; do not use a previous run as a substitute and do not claim release success.
2. Capture the run ID returned by this dispatch. If the dispatch response does not include a run ID, query recent runs only to identify the newly created run, and require matching workflow name, `main` ref, and creation time after the dispatch attempt. If no unique matching run can be established, report that the release was not confirmed and stop. Never select a prior run just because it succeeded.
3. Monitor only this invocation's run ID until it is completed, failed, or cancelled. Do not dispatch duplicates because it is queued or slow. Before reporting success, verify this exact run has `conclusion: success`, belongs to `release-prosody.yml`, targets `main`, and its `head_sha`/checked-out commit contains the user's requested code. If run details or commit provenance are unavailable, say the status/provenance is unverified; do not report the image as published.
4. Before dispatch, check that the release workflow configures a multi-platform build for `linux/amd64,linux/arm64`. If it does not, report that the ARM64 requirement is not implemented and do not imply the image supports ARM64. Only after the current run passes the success and provenance checks, report the allocated immutable version and `ghcr.io/stevenzxs/cloudmeet-prosody:<version>`. This workflow publishes a GHCR container image only; do not say it created a GitHub Release. On failure, report the failed job and useful error details; do not claim an image was published.
5. Tell the user they may use `deploy/deploy-prosody.sh` themselves. It requires `PROSODY_HOST`, `PROSODY_SSH_USER`, `PROSODY_COMPOSE_DIR`, `PROSODY_SERVICE_NAME`, and `PROSODY_IMAGE`, and asks for confirmation before changing the remote service.

## Deployment boundary

Never SSH to a server, request or handle SSH credentials, upload files, execute the deployment script, or perform server deployment as part of this skill. The user owns that step and must run the script in their own environment after reviewing the target.
