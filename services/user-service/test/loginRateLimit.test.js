const test = require("node:test");
const assert = require("node:assert/strict");
const { createLoginRateLimit } = require("../loginRateLimit");

test("authentication limits expire and normalize email addresses", () => {
    let time = 1000;
    const limit = createLoginRateLimit({ now: () => time, windowMs: 1000, perEmail: 2, globalLimit: 3 });
    function call(email) {
        const result = { passed: false, headers: {}, statusCode: 200 };
        const res = {
            set(name, value) { result.headers[name] = value; return this; },
            status(code) { result.statusCode = code; return this; },
            json() { return this; },
        };
        limit({ body: { email } }, res, () => { result.passed = true; });
        return result;
    }
    assert.equal(call("A@example.com").passed, true);
    assert.equal(call("a@example.com").passed, true);
    assert.equal(call("a@example.com").statusCode, 429);
    assert.equal(call("b@example.com").passed, true);
    assert.equal(call("c@example.com").statusCode, 429);
    time += 1000;
    assert.equal(call("a@example.com").passed, true);
});
