// Points the cache toolkit at the VMArea cache server when VMAREA_CACHE_URL is set; does nothing otherwise.
// Imported first by every entry point, and only changes this process's environment.
import * as http from "http";
import * as https from "https";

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

const ANSWER_MS = 3000;

function answers(url: URL, ms: number): Promise<boolean> {
    return new Promise(resolve => {
        const { request } = url.protocol === "https:" ? https : http;
        const req = request(url, { agent: false }, res => {
            res.destroy();
            resolve(![502, 503, 504].includes(res.statusCode ?? 0));
        });
        const timer = setTimeout(() => req.destroy(new Error("timeout")), ms);
        req.once("error", () => resolve(false));
        req.once("close", () => clearTimeout(timer));
        req.end();
    });
}

/**
 * False when the VMArea cache server gives no HTTP answer. The toolkit alone would wait from 30 seconds to over two minutes for each request.
 * An open connection proves nothing: a runner's network can accept it on behalf of a server that is down.
 */
export async function vmareaCacheAnswers(
    env: NodeJS.ProcessEnv = process.env,
    ms = ANSWER_MS
): Promise<boolean> {
    const url = (env.VMAREA_CACHE_URL ?? "").trim();
    if (!url) {
        return true;
    }
    const target = new URL(url);
    return (await answers(target, ms)) || (await answers(target, ms));
}

applyVmareaCacheUrl();
