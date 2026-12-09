# Transcript Delivery Integration Design

## Intent

Make the existing CloudMeet transcript-delivery adapter loadable by the independently built Prosody image and wire its HTTPS endpoint and service token to the API in the deployment bundle.

## Goals

- Keep the adapter and its queue implementation in `cloudmeet-prosody/jitsi-plugins/cloudmeet/` and copy them into `/prosody-plugins/` during the independent Prosody image build.
- Enable `mod_transcript_delivery` on the meeting MUC component alongside `muc_meeting_id`.
- Configure the adapter to POST to the internal API route through the existing internal HTTPS gateway and use the same optional `TRANSCRIPT_INGEST_SERVICE_TOKEN` as the API.
- Add regression checks for plugin packaging/loadability, MUC module enablement, endpoint, and token wiring.

## Non-goals

- Do not implement HTTP timeout recovery or stop/prevent Jigasi redial on queue overflow; these remain deferred reliability optimizations.
- Do not enable/configure external ASR or DeepSeek, create a real secret, deploy, publish, commit, or push.
- Do not alter transcript retention, authorization, or API semantics.

## Constraints

- Use the existing `cloudmeet-prosody` main workspace and its image plugin path `/prosody-plugins-custom`.
- Use the existing API route `/internal/transcripts/v1` and header `X-CloudMeet-Service-Token`.
- Deployment templates may reference a required secret variable but must not contain a real secret value.
- Preserve unrelated dirty work in all repositories.

## Approaches

1. **Prosody-owned adapter (recommended):** add the two Lua modules to `cloudmeet-prosody/jitsi-plugins/cloudmeet/`, enable the module in the MUC template, and wire required deployment environment variables. This respects the independent image build and avoids a cross-repository Docker build context.
2. **Cross-repository build dependency:** make the Prosody image build fetch/copy files from the Web repository. This couples independent release inputs and is rejected for this increment.

## Design calls

- The Prosody adapter is maintained in the Prosody repository as the deployable copy; the existing Web-repository copy remains untouched in this change.
- Configure the endpoint as `https://cloudmeet-api:9000/mapi/internal/transcripts/v1`.
- Allow `TRANSCRIPT_INGEST_SERVICE_TOKEN` to remain unset so existing deployments stay operational and transcript delivery fails closed by default; when configured, the same value is passed to API and Prosody.
- Route the Prosody request through `https://cloudmeet-gateway:9443/internal/transcripts/v1`; Caddy allows only POST on that exact internal route and rewrites it to the API.
- Add `mod_transcript_delivery` to the meeting MUC module list while preserving existing configured module names.

## Verification

- Lua syntax checks for both plugin modules and the new/updated Lua test.
- Plain Lua tests for adapter hook, field mapping, endpoint and service-token request header using stubbed Prosody/HTTP boundaries.
- Deployment contract tests assert the API and Prosody receive the same required token, endpoint uses HTTPS/internal API route, and the transcript module is enabled.
- `git diff --check`; no commit/push/publish/deploy.

## Remaining implementation choices

- Add explicit Lua-focused test harness coverage following `tests/host-transfer.lua`, with only module/HTTP boundaries stubbed.
- Extend existing deployment bundle contract tests rather than adding a second deployment test framework.
