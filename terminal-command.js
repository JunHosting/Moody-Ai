/** Workspace-relative terminal command checks for the direct-Bash runner. */
export function normalizeWorkspaceCommand(rawCmd, workspacePath) {
  let normalized = String(rawCmd || '').trim();
  if (workspacePath) normalized = normalized.split(String(workspacePath)).join('/workspace');
  return normalized;
}

export function validateWorkspaceCommand(rawCmd, workspacePath) {
  const normalized = normalizeWorkspaceCommand(rawCmd, workspacePath);
  const protectedPathPattern = /(?:^|[\\/\s"'`=:(,;|&<>])(?:\.env(?:\.[A-Za-z0-9._-]+)?|server\.js)(?=$|[\\/\s"'`;|&<>),.*?\]])/i;
  const protectedDirectoryPattern = /(?:^|[\\/\s"'`=:(,;|&<>])scripts(?:[\\/]|(?=$|[\s"'`;|&<>),.*?\]]))/i;

  if (protectedPathPattern.test(normalized) || protectedDirectoryPattern.test(normalized)) {
    return { ok: false, cmd: normalized, error: 'Access to protected application configuration and server implementation files is blocked.' };
  }

  // Explicit parent-directory components are always rejected, including quoted paths.
  if (/(^|[\\/\s"'`=:(,;|&<>])\.\.(?:[\\/]|[\s"'`;|&<>),]|$)/.test(normalized)) {
    return { ok: false, cmd: normalized, error: 'Path traversal is not allowed. Use paths inside /workspace.' };
  }

  // A terminal command may use only absolute operands rooted at /workspace.
  // Resolve executables through PATH instead of hard-coding host binary paths.
  const absolutePathPattern = /(^|[\s"'`=:(<>])((?:\/(?:[A-Za-z0-9._@+-]+))+(?:\/[A-Za-z0-9._@+-]+)*|\/)(?=$|[\s"'`;|&<>),])/g;
  let match;
  while ((match = absolutePathPattern.exec(normalized)) !== null) {
    const candidate = match[2];
    if (candidate !== '/workspace' && !candidate.startsWith('/workspace/')) {
      return { ok: false, cmd: normalized, error: 'Absolute path access outside /workspace is not allowed.' };
    }
  }
  if (/(^|[\s=:(])~(?=\/|\s|$)/.test(normalized)) {
    return { ok: false, cmd: normalized, error: 'Home-directory paths are not allowed. Use paths inside /workspace.' };
  }
  return { ok: true, cmd: normalized };
}
