# CloudMeet host-control plugins

`mod_muc_jwt_owner.lua` (migrated 2026-11-29 from deploy/patches): assigns the
MUC owner role from the JWT identity. Enabled unconditionally in the MUC
component via `docker/prosody/rootfs/defaults/conf.d/jitsi-meet.cfg.lua`.
Formerly deployed as a file overlay; now built into the image.

`mod_muc_host_transfer.lua` was recovered read-only on 2026-11-10 from the
historical 202 instance's persistent custom plugin directory. Original SHA256:
`91779945f43d4f7d7ad2cabe32f04503fb62d29ddaf410e74cfc87209b1b201c`.
The historical server was not modified. This is now the maintained source;
deployment copies must identify this repository commit and match SHA256.

The module defaults off. It requires the online JWT owner revocation gate,
authenticated HTTPS internal API endpoints, exact XMPP session bindings,
durable transfer fencing and private credential acknowledgement by the recipient.
Administrator recovery remains off. Never substitute an ordinary moderator grant.

`mod_transcript_delivery.lua` and `transcript_delivery_queue.lua` provide the
meeting transcript delivery adapter. The adapter is enabled on the meeting MUC
and fails closed unless `transcript_delivery_endpoint` is HTTPS and
`transcript_delivery_service_token` is non-empty. Deployment supplies the
internal API endpoint and the shared `TRANSCRIPT_INGEST_SERVICE_TOKEN`; never
log the token or transcript text. The Prosody Dockerfile packages these
repository-owned plugins into `/prosody-plugins/`.

Run executable protocol boundary tests from the repository root:

```sh
lua tests/host-transfer.lua jitsi-plugins/cloudmeet/mod_muc_host_transfer.lua
luac -p jitsi-plugins/cloudmeet/mod_muc_host_transfer.lua
lua tests/transcript-delivery.lua jitsi-plugins/cloudmeet/mod_transcript_delivery.lua
luac -p jitsi-plugins/cloudmeet/mod_transcript_delivery.lua
luac -p jitsi-plugins/cloudmeet/transcript_delivery_queue.lua
```

These exercise real plugin handlers with controlled MUC/HTTP boundaries, not a
live server. Installed Android/Electron acceptance is a separate deployment gate.
