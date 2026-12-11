#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
umask 077
image="$(sed -n 's/^POSTGRES_BACKUP_IMAGE=//p' .server-notes/images.env | tr -d '\r')"
case "$image" in *@sha256:*) ;; *) printf 'Set a compatible, digest-pinned POSTGRES_BACKUP_IMAGE first.\n' >&2; exit 2;; esac
exec 9>/tmp/ujian-backup.lock
flock -n 9 || { printf 'Backup is already running.\n' >&2; exit 1; }
# One-shot backup containers have no running container reference, so a host-level
# `docker image prune -a` can evict the digest-pinned Postgres image. Re-pulling
# the exact @sha256 digest before opening the dump pipe keeps backups self-healing.
if ! docker image inspect "$image" >/dev/null 2>&1; then
    docker pull "$image" >/dev/null
fi
python3 scripts/ops/prepare_backup.py
compose() { bash scripts/ops/compose.sh "$@"; }
# The dump is verified in container tmpfs, encrypted in tmpfs, then uploaded.
# Run database and configuration backups independently so one failure does not
# starve the other; still exit non-zero if either fails.
db_status=0
if ! (compose --profile operations run --rm -T --no-deps --pull never -e BACKUP_STDOUT=1 database-backup \
    | compose --profile operations run --rm -T --no-deps --pull never backup-store capture database); then
    db_status=1
fi
cfg_status=0
if ! compose --profile operations run --rm -T --no-deps --pull never backup-store configuration; then
    cfg_status=1
fi
if (( db_status != 0 || cfg_status != 0 )); then
    exit 1
fi
