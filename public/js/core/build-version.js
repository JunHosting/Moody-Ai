/** Retrieve a server-computed frontend version without caching the response. */
function withGatewayPort(url) {
  try {
    const port = sessionStorage.getItem('xtp') || '';
    if (!port) return url;
    return `${url}${url.includes('?') ? '&' : '?'}XTransformPort=${encodeURIComponent(port)}`;
  } catch {
    return url;
  }
}

export async function getBuildVersion() {
  try {
    const response = await fetch(withGatewayPort('/api/build-version'), {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const data = await response.json();
      if (data && (typeof data.version === 'string' || typeof data.version === 'number')) {
        return String(data.version);
      }
    }
  } catch (error) {
    console.warn('[Moody] Build-version endpoint unavailable; using a per-load cache key.', error);
  }
  return `local-${Date.now().toString(36)}`;
}
