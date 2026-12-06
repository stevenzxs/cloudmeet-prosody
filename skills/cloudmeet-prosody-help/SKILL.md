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

1. Check the configured release workflow/repository before dispatch. If the workflow is not available or the selected ref is not `main`, report that and do not substitute a different workflow.
2. Dispatch `release-prosody.yml` exactly once on `main`.
3. Record the returned run ID and monitor that same run until it succeeds, fails, or is cancelled. Do not dispatch duplicate runs because a run is slow.
4. Before dispatch, check that the release workflow configures a multi-platform build for `linux/amd64,linux/arm64`. If it does not, report that the ARM64 requirement is not implemented and do not imply the published image supports ARM64. After a successful run, verify or report the workflow's multi-platform build result, then provide the allocated immutable version and full GHCR image reference. On failure, report the failed job and useful error details; do not claim the image was published.
5. Tell the user they may use `deploy/deploy-prosody.sh` themselves. It requires `PROSODY_HOST`, `PROSODY_SSH_USER`, `PROSODY_COMPOSE_DIR`, `PROSODY_SERVICE_NAME`, and `PROSODY_IMAGE`, and asks for confirmation before changing the remote service.

## Deployment boundary

Never SSH to a server, request or handle SSH credentials, upload files, execute the deployment script, or perform server deployment as part of this skill. The user owns that step and must run the script in their own environment after reviewing the target.
