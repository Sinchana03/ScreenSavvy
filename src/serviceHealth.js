import backend from "./backend";

function delay(ms, signal) {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(new Error("Aborted"));
        const onAbort = () => {
            clearTimeout(timer);
            reject(new Error("Aborted"));
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}

// Render Free can take a minute to wake. Bound the entire wait below Vercel's
// proxy timeout and retry only this read-only endpoint.
export async function waitForBackend(signal, { client = backend, sleep = delay, now = Date.now } = {}) {
    const deadline = now() + 110000;
    while (!signal.aborted && now() < deadline) {
        try {
            const response = await client.get("/health", {
                signal,
                timeout: Math.max(1, Math.min(90000, deadline - now())),
                headers: { Accept: "application/json" },
            });
            if (response.data?.status === "ready") return;
        } catch (error) {
            if (signal.aborted) throw error;
            const status = error.response?.status;
            if (status && status < 500 && status !== 408 && status !== 429) throw error;
        }
        const remaining = deadline - now();
        if (remaining > 0) await sleep(Math.min(2000, remaining), signal);
    }
    throw new Error("Backend did not become ready");
}
