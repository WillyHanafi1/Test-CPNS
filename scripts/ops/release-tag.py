"""Record a content-derived release tag and per-service digests without reading any private configuration."""
import hashlib
from pathlib import Path
import subprocess
from datetime import datetime, timezone

root = Path(__file__).resolve().parents[2]
images_env_path = root / '.server-notes/images.env'
existing_lines = images_env_path.read_text().splitlines()
existing_map = {}
for line in existing_lines:
    if '=' in line and not line.lstrip().startswith('#'):
        k, v = line.split('=', 1)
        existing_map[k.strip()] = v.strip()


def git_files(*roots):
    raw = subprocess.check_output(
        ['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z', *roots],
        cwd=root,
    ).decode().split('\0')
    return sorted(set(raw) - {''})


def hash_paths(paths, *, exclude_prefixes=(), extra_bytes=()):
    digest = hashlib.sha256()
    for name in paths:
        if any(name == p.rstrip('/') or name.startswith(p) for p in exclude_prefixes):
            continue
        path = root / name
        if path.is_file():
            digest.update(name.encode() + b'\0' + path.read_bytes().replace(b'\r\n', b'\n'))
    for blob in extra_bytes:
        digest.update(b'\0' + blob)
    return digest.hexdigest()


prod_env_bytes = (root / '.production.env').read_bytes().replace(b'\r\n', b'\n')
all_paths = git_files('backend', 'frontend', 'infra', 'scripts/ops', 'compose.production.yml')
overall = hash_paths(all_paths, extra_bytes=(prod_env_bytes,))

backend_digest = hash_paths(
    git_files('backend'),
    exclude_prefixes=('backend/tests/',),
    extra_bytes=(existing_map.get('PYTHON_IMAGE', '').encode(),),
)[:16]
frontend_digest = hash_paths(
    git_files('frontend'),
    exclude_prefixes=('frontend/e2e/', 'frontend/tests/'),
    extra_bytes=(existing_map.get('NODE_IMAGE', '').encode(), prod_env_bytes),
)[:16]
gateway_digest = hash_paths(
    git_files('infra/gateway'),
    extra_bytes=(existing_map.get('NGINX_IMAGE', '').encode(),),
)[:16]

revision = subprocess.check_output(['git', 'rev-parse', '--short=8', 'HEAD'], cwd=root).decode().strip()
tag = revision + '-' + overall[:12] + '-' + datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')

managed_keys = ('RELEASE_TAG=', 'BACKEND_DIGEST=', 'FRONTEND_DIGEST=', 'GATEWAY_DIGEST=')
kept_lines = [line for line in existing_lines if not line.startswith(managed_keys)]
images_env_path.write_text('\n'.join(kept_lines + [
    'RELEASE_TAG=' + tag,
    'BACKEND_DIGEST=' + backend_digest,
    'FRONTEND_DIGEST=' + frontend_digest,
    'GATEWAY_DIGEST=' + gateway_digest,
]) + '\n')
images_env_path.chmod(0o600)
print('Release tag:', tag)
