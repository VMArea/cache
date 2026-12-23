// Points the cache toolkit at the VMArea cache server when VMAREA_CACHE_URL is set; does nothing otherwise.
// Imported first by every entry point, and only changes this process's environment.
import * as net from "net";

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

const CONNECT_MS = 3000;

function connects(host: string, port: number, ms: number): Promise<boolean> {
    return new Promise(resolve => {
        const socket = net.connect({ host, port });
        const done = (ok: boolean): void => {
            socket.destroy();
            resolve(ok);
        };
        socket.setTimeout(ms, () => done(false));
        socket.once("connect", () => done(true));
        socket.once("error", () => done(false));
    });
}

/** False when the VMArea cache server does not answer. The toolkit alone would wait over two minutes for each request. */
export async function vmareaCacheAnswers(
    env: NodeJS.ProcessEnv = process.env,
    ms = CONNECT_MS
): Promise<boolean> {
    const url = (env.VMAREA_CACHE_URL ?? "").trim();
    if (!url) {
        return true;
    }
    const { hostname, port, protocol } = new URL(url);
    const target = Number(port) || (protocol === "https:" ? 443 : 80);
    return (
        (await connects(hostname, target, ms)) ||
        (await connects(hostname, target, ms))
    );
}

applyVmareaCacheUrl();
