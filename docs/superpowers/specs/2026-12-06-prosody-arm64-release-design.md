# Prosody ARM64 Release Design

## Intent

Extend the existing Prosody container release so each allocated version is
published as one multi-platform GHCR image supporting `linux/amd64` and
`linux/arm64`. This meets the ARM64 image requirement while preserving the
current container-based delivery model.

## Approaches

1. **Add QEMU and a two-platform Buildx build (selected):** smallest change,
   consistent with the existing Jicofo workflow. Depends on the pinned Jitsi
   base image and all build dependencies supporting ARM64.
2. **Validate dependency support before changing the workflow:** lowers the
   chance of a failed release, but delays the requested workflow update.

## Scope and constraints

- Modify `.github/workflows/release-prosody.yml` to set up QEMU and configure
  the existing `docker/build-push-action` with
  `platforms: linux/amd64,linux/arm64`.
- Preserve current version allocation, GHCR image name/tag, Dockerfile,
  public build arguments, and runtime configuration boundaries.
- Do not create a GitHub Release or add archive artifacts; this workflow
  continues to publish a container image only.
- ARM64 build success depends on `ghcr.io/jitsi/base:stable-11248` and the
  Dockerfile's package/download dependencies being available for ARM64. A
  failed build must be reported rather than represented as ARM64 support.

## Verification

- Inspect the workflow diff to confirm QEMU setup and both target platforms.
- Run applicable local workflow/configuration checks if available.
- Do not dispatch a release as part of this change unless separately requested.
