import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateWorkspaceCommand } from '../terminal-command.js';

const script = new URL('../scripts/moody-terminal-sandbox.sh', import.meta.url).pathname;
const supported = process.platform !== 'win32' && fs.existsSync('/bin/bash') && fs.existsSync(script);

test('terminal runner invokes ordinary Bash with the session workspace as cwd', { skip: !supported }, () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'moody-terminal-test-'));
  try {
    fs.writeFileSync(path.join(workspace, 'source.txt'), 'workspace-ok');
    const command = 'test "$PWD" = "$(pwd -P)" && pwd && cat source.txt && touch created.txt && printf "\\nBASH_WORKSPACE_OK\\n"';
    const result = spawnSync('/bin/bash', [script, workspace, command], {
      encoding: 'utf8',
      timeout: 10_000,
      env: { PATH: process.env.PATH || '/usr/bin:/bin', LANG: 'C.UTF-8' },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, new RegExp(workspace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(result.stdout, /workspace-ok/);
    assert.match(result.stdout, /BASH_WORKSPACE_OK/);
    assert.equal(fs.existsSync(path.join(workspace, 'created.txt')), true);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('terminal command validation rejects parent traversal and absolute paths outside workspace', () => {
  const workspace = path.join(os.tmpdir(), 'moody-workspaces', 'session-123');
  assert.equal(validateWorkspaceCommand('cat ../outside.txt', workspace).ok, false);
  assert.equal(validateWorkspaceCommand('cat /workspace/../../etc/passwd', workspace).ok, false);
  assert.equal(validateWorkspaceCommand('cat /etc/passwd', workspace).ok, false);
  assert.equal(validateWorkspaceCommand('cd /; ls', workspace).ok, false);
  assert.equal(validateWorkspaceCommand('cat ~/private.txt', workspace).ok, false);

  const safe = validateWorkspaceCommand('ls -la /workspace/src && cat README.md', workspace);
  assert.equal(safe.ok, true);
  assert.match(safe.cmd, /\/workspace\/src/);
});

test('terminal command validation hard-blocks environment files, scripts, and server implementation files', () => {
  const workspace = path.join(os.tmpdir(), 'moody-workspaces', 'session-456');
  const blocked = [
    'cat .env',
    'cat .env.local',
    'cat /workspace/.env.production',
    'cat .env.*',
    'find . -name .env',
    'cat server.js',
    'node server.js',
    'cat /workspace/server.js',
    'cat ./scripts/deploy.sh',
    'ls scripts/*',
    'grep secret scripts/',
  ];
  for (const command of blocked) {
    assert.equal(validateWorkspaceCommand(command, workspace).ok, false, command);
  }
  assert.equal(validateWorkspaceCommand('node src/server.js', workspace).ok, false);
  assert.equal(validateWorkspaceCommand('node src/main.js && cat README.md', workspace).ok, true);
});

test('terminal runner and server contain no unshare, chroot, or namespace execution path', async () => {
  const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  const runner = fs.readFileSync(new URL('../scripts/moody-terminal-sandbox.sh', import.meta.url), 'utf8');
  assert.match(server, /spawn\('\/bin\/bash'/);
  assert.match(server, /cwd: dir/);
  assert.match(server, /TERMINAL_CMD_TIMEOUT_MS/);
  assert.doesNotMatch(server, /\bunshare\b|\bchroot\b|--map-users|--map-groups/);
  assert.doesNotMatch(runner, /\bunshare\b|\bchroot\b|mount --|setpriv/);
});
