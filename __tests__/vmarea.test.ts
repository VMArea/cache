// Unit tests for the VMAREA_CACHE_URL redirect module.
import { expect, test } from "@jest/globals";

import { applyVmareaCacheUrl } from "../src/vmarea";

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
