/**
 * Ordered compatibility loader for the existing frontend runtime.
 * Each chunk is a classic script so historical top-level var/function bindings
 * continue to share one application scope. New isolated features should use ESM.
 */
export async function loadClassicModules(modulePaths, version) {
  if (!Array.isArray(modulePaths)) throw new TypeError('modulePaths must be an array');
  const loaded = [];

  for (const modulePath of modulePaths) {
    const url = new URL(modulePath, import.meta.url);
    url.searchParams.set('v', String(version));

    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url.href;
      script.async = false;
      script.dataset.moodyModule = modulePath;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error(`Failed to load frontend module: ${modulePath}`));
      };
      document.head.appendChild(script);
    });
    loaded.push(modulePath);
  }

  return loaded;
}
