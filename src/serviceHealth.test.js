import backend from "./backend";
import { waitForBackend } from "./serviceHealth";

jest.mock("./backend", () => ({ get: jest.fn() }));

afterEach(() => jest.resetAllMocks());

test("accepts only a ready health response", async () => {
    backend.get.mockResolvedValueOnce({ data: "<html>Starting</html>" })
        .mockResolvedValueOnce({ data: { status: "ready" } });
    let time = 0;
    await waitForBackend(new AbortController().signal, {
        now: () => time,
        sleep: async ms => { time += ms; },
    });
    expect(backend.get).toHaveBeenCalledTimes(2);
});

test("surfaces a missing endpoint without retrying", async () => {
    backend.get.mockRejectedValueOnce({ response: { status: 404 } });
    await expect(waitForBackend(new AbortController().signal)).rejects.toBeDefined();
    expect(backend.get).toHaveBeenCalledTimes(1);
});

test("does not request after cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(waitForBackend(controller.signal)).rejects.toThrow();
    expect(backend.get).not.toHaveBeenCalled();
});

test("stops retrying when the startup deadline expires", async () => {
    let time = 0;
    backend.get.mockRejectedValue({ response: { status: 503 } });
    await expect(waitForBackend(new AbortController().signal, {
        now: () => time,
        sleep: async ms => { time += ms; },
    })).rejects.toThrow("Backend did not become ready");
    expect(time).toBe(110000);
});
