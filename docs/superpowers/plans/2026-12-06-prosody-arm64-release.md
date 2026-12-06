# Prosody ARM64 Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Configure the Prosody GHCR release image to target `linux/amd64` and `linux/arm64`.

**Architecture:** Keep the existing version allocation and image-publish workflow. Set up QEMU before Buildx and pass both platforms to the existing Docker build-push action. Do not add a GitHub Release or archive artifact.

**Tech Stack:** GitHub Actions, Docker Buildx, QEMU.

**Spec:** `docs/superpowers/specs/2026-12-06-prosody-arm64-release-design.md`

## Global Constraints

- Publish both `linux/amd64` and `linux/arm64` under the existing immutable version tag.
- Preserve current version allocation, image name, Dockerfile and public build args.
- Do not bake runtime configuration into the image.
- Do not create a GitHub Release or trigger a release run as part of this change.
- A successful ARM64 build depends on the pinned base image and Dockerfile dependencies supporting ARM64.

## Review Focus

- ARM64 base-image availability: the build may fail if `ghcr.io/jitsi/base:stable-11248` lacks ARM64; inspect failure rather than claiming support.
- Existing AMD64 release behavior: retain the current `linux/amd64` target alongside ARM64.
- Build ordering: QEMU must be installed before Buildx performs the multi-platform build.
- Release scope: workflow must remain image-only and not introduce `gh release create` or archive publishing.
- Build configuration: preserve `JITSI_REPO=ghcr.io/jitsi` and `BASE_TAG=stable-11248` unchanged.

---

### Task 1: Configure multi-platform Prosody image build

**Files:**
- Modify: `.github/workflows/release-prosody.yml`

**Interfaces:**
- Consumes: existing allocated version output and GHCR credentials.
- Produces: the existing versioned GHCR image tag built for `linux/amd64` and `linux/arm64`.

- [ ] **Step 1: Add QEMU setup before Buildx**

Add `docker/setup-qemu-action@v3` before the existing `docker/setup-buildx-action@v3` step.

- [ ] **Step 2: Configure both target platforms**

Add `platforms: linux/amd64,linux/arm64` to the existing `docker/build-push-action@v6` configuration. Preserve `push`, build args, context, Dockerfile, and versioned tag.

- [ ] **Step 3: Verify the workflow diff**

Run: `git diff --check`

Inspect `.github/workflows/release-prosody.yml` and confirm QEMU precedes Buildx; both platforms are set; existing tag and build args are unchanged; no GitHub Release or archive steps were added.

- [ ] **Step 4: Commit the workflow change**

```bash
git add .github/workflows/release-prosody.yml
git commit -m "ci(prosody): build ARM64 release image"
```
