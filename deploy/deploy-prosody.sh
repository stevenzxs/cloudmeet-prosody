#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf 'Error: %s\n' "$1" >&2
  exit 2
}

required=(PROSODY_HOST PROSODY_SSH_USER PROSODY_COMPOSE_DIR PROSODY_SERVICE_NAME PROSODY_IMAGE)
for name in "${required[@]}"; do
  [[ -n "${!name:-}" ]] || fail "Required setting is missing: $name"
done

[[ "$PROSODY_HOST" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || fail 'Invalid PROSODY_HOST'
[[ "$PROSODY_SSH_USER" =~ ^[a-zA-Z0-9_.-]+$ ]] || fail 'Invalid PROSODY_SSH_USER'
[[ "$PROSODY_COMPOSE_DIR" =~ ^/[a-zA-Z0-9_./-]+$ ]] || fail 'PROSODY_COMPOSE_DIR must be an absolute safe path'
[[ "$PROSODY_COMPOSE_DIR" != *'..'* ]] || fail 'PROSODY_COMPOSE_DIR must not contain parent traversal'
[[ "$PROSODY_SERVICE_NAME" =~ ^[a-zA-Z0-9_.-]+$ ]] || fail 'Invalid PROSODY_SERVICE_NAME'
[[ "$PROSODY_IMAGE" =~ ^[a-zA-Z0-9][a-zA-Z0-9./:_-]*$ ]] || fail 'Invalid PROSODY_IMAGE'

ssh_port=${PROSODY_SSH_PORT:-22}
[[ "$ssh_port" =~ ^[0-9]+$ ]] && (( ssh_port >= 1 && ssh_port <= 65535 )) || fail 'Invalid PROSODY_SSH_PORT'

command -v ssh >/dev/null 2>&1 || fail 'Required command not found: ssh'

printf 'Target: %s@%s:%s (service %s, image %s)\n' \
  "$PROSODY_SSH_USER" "$PROSODY_HOST" "$PROSODY_COMPOSE_DIR" "$PROSODY_SERVICE_NAME" "$PROSODY_IMAGE"
read -r -p 'Proceed with Prosody deployment? [y/N] ' confirmation
[[ "$confirmation" == [yY] ]] || { printf 'Deployment cancelled.\n'; exit 0; }

remote_script=$(cat <<'REMOTE'
set -euo pipefail
cd -- "$1"
service=$2
image=$3
export PROSODY_IMAGE="$image"
resolved_image=$(docker compose config --format json | python3 -c 'import json,sys; service=sys.argv[1]; config=json.load(sys.stdin); print(config.get("services", {}).get(service, {}).get("image", ""))' "$service")
if [[ "$resolved_image" != "$image" ]]; then
  printf 'Error: Compose service %s resolves to image %s, not requested image %s. Configure its image as ${PROSODY_IMAGE}.\n' "$service" "$resolved_image" "$image" >&2
  exit 2
fi
docker compose pull "$service"
docker compose up -d "$service"
REMOTE
)
ssh -p "$ssh_port" -- "$PROSODY_SSH_USER@$PROSODY_HOST" bash -s -- \
  "$PROSODY_COMPOSE_DIR" "$PROSODY_SERVICE_NAME" "$PROSODY_IMAGE" <<< "$remote_script"
