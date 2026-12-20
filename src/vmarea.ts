// Points the cache toolkit at the VMArea cache server when VMAREA_CACHE_URL is set; does nothing otherwise.
// Imported first by every entry point, and only changes this process's environment.

export function applyVmareaCacheUrl(
    env: NodeJS.ProcessEnv = process.env
): boolean {
    const url = (env.VMAREA_CACHE_URL ?? "").trim();
    if (!url) {
        return false;
    }
    env.ACTIONS_RESULTS_URL = url.endsWith("/") ? url : `${url}/`;
    env.ACTIONS_CACHE_SERVICE_V2 = "true";
    return true;
}

applyVmareaCacheUrl();
