// Unit tests for the VMAREA_CACHE_URL redirect module.
import { expect, test } from "@jest/globals";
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

test("a server that answers is used", async () => {
    const server = net.createServer(c => c.end());
    await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as net.AddressInfo;
    const env = { VMAREA_CACHE_URL: `http://127.0.0.1:${port}/` };
    expect(await vmareaCacheAnswers(env)).toBe(true);
    await new Promise(r => server.close(r));
    expect(await vmareaCacheAnswers(env)).toBe(false);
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
