#!/usr/bin/env bash
# Execute a command with ordinary Bash, rooted at the session workspace as cwd.
# This is a workspace-scoped runner, not a kernel-enforced filesystem jail.
# The caller validates path references; cwd alone is not a security boundary.
set -euo pipefail

WORKSPACE=${1:?workspace path required}
COMMAND=${2:?command required}

if [[ "$WORKSPACE" != /* || ! -d "$WORKSPACE" ]]; then
  echo 'Invalid or missing workspace directory.' >&2
  exit 125
fi

WORKSPACE_REAL=$(cd -- "$WORKSPACE" 2>/dev/null && pwd -P) || {
  echo 'Workspace could not be resolved.' >&2
  exit 125
}
cd -- "$WORKSPACE_REAL"

# Keep resource usage bounded even though no kernel isolation is used.
ulimit -t 20 2>/dev/null || true
ulimit -v 524288 2>/dev/null || true
ulimit -n 128 2>/dev/null || true
ulimit -f 102400 2>/dev/null || true
ulimit -c 0 2>/dev/null || true

export HOME="$WORKSPACE_REAL"
export PWD="$WORKSPACE_REAL"
export TMPDIR="$WORKSPACE_REAL"
export PATH="${PATH:-/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin}"
export LANG="C.UTF-8"

exec /bin/bash --noprofile --norc -c "$COMMAND"
