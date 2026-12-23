// Unit tests for the VMAREA_CACHE_URL redirect module.
import { expect, test } from "@jest/globals";
import * as http from "http";
import * as net from "net";

import { applyVmareaCacheUrl, vmareaCacheAnswers } from "../src/vmarea";

test("does nothing when VMAREA_CACHE_URL is unset", () => {
    const env: NodeJS.ProcessEnv = { ACTIONS_RESULTS_URL: "https://gh/" };
    expect(applyVmareaCacheUrl(env)).toBe(false);
    expect(env.ACTIONS_RESULTS_URL).toBe("https://gh/");
    expect(env.ACTIONS_CACHE_SERVICE_V2).toBeUndefined();
});

test("does nothing when VMAREA_CACHE_URL is blank", () => {
    const env: NodeJS.ProcessEnv = { VMAREA_CACHE_URL: "  " };
    expect(applyVmareaCacheUrl(env)).toBe(false);
    expect(env.ACTIONS_RESULTS_URL).toBeUndefined();
});

test("redirects results URL and enables the v2 service", () => {
    const env: NodeJS.ProcessEnv = {
        VMAREA_CACHE_URL: "http://10.0.0.5:4001",
        ACTIONS_RESULTS_URL: "https://gh/"
    };
    expect(applyVmareaCacheUrl(env)).toBe(true);
    expect(env.ACTIONS_RESULTS_URL).toBe("http://10.0.0.5:4001/");
    expect(env.ACTIONS_CACHE_SERVICE_V2).toBe("true");
});

test("keeps a trailing slash as is", () => {
    const env: NodeJS.ProcessEnv = { VMAREA_CACHE_URL: "http://c:1/" };
    applyVmareaCacheUrl(env);
    expect(env.ACTIONS_RESULTS_URL).toBe("http://c:1/");
});

async function listening(server: net.Server): Promise<NodeJS.ProcessEnv> {
    await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as net.AddressInfo;
    return { VMAREA_CACHE_URL: `http://127.0.0.1:${port}/` };
}

test.each([
    [200, true],
    [404, true],
    [502, false]
])("a server that answers %i counts as up: %s", async (status, up) => {
    const server = http.createServer((_, res) =>
        res.writeHead(status).end("x")
    );
    const env = await listening(server);
    expect(await vmareaCacheAnswers(env)).toBe(up);
    await new Promise(r => server.close(r));
    expect(await vmareaCacheAnswers(env)).toBe(false);
});

test("a connection that is accepted and then dropped or left silent is no answer", async () => {
    const dropped = net.createServer(c => c.resetAndDestroy());
    expect(await vmareaCacheAnswers(await listening(dropped))).toBe(false);
    dropped.close();

    const sockets: net.Socket[] = [];
    const silent = net.createServer(c => void sockets.push(c));
    const began = Date.now();
    expect(await vmareaCacheAnswers(await listening(silent), 200)).toBe(false);
    expect(Date.now() - began).toBeLessThan(2000);
    sockets.forEach(s => s.destroy());
    silent.close();
});

test("a silent address is given up quickly", async () => {
    const began = Date.now();
    const env = { VMAREA_CACHE_URL: "http://192.0.2.1:4001/" };
    expect(await vmareaCacheAnswers(env, 200)).toBe(false);
    expect(Date.now() - began).toBeLessThan(2000);
});

test("without a VMArea server nothing is checked", async () => {
    expect(await vmareaCacheAnswers({})).toBe(true);
});
