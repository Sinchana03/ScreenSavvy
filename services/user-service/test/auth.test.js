const test = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, verifyPassword } = require("../auth");
const User = require("../models/UserModel");
const Session = require("../models/Session");
const app = require("../express");

test("password hashing and legacy verification", async () => {
    const hash = await hashPassword("correct horse battery");
    assert.match(hash, /^scrypt\$/);
    assert.notEqual(hash, "correct horse battery");
    assert.equal(await verifyPassword("correct horse battery", hash), true);
    assert.equal(await verifyPassword("wrong", hash), false);
    assert.equal(await verifyPassword("old password", "old password"), true);
});

test("session authentication isolates watchlists and revokes logout", async () => {
    const users = [];
    const sessions = [];
    User.create = async data => {
        if (users.some(u => u.email === data.email)) throw Object.assign(new Error(), { code: 11000 });
        const user = { ...data, _id: String(users.length + 1), watchedList: [] };
        users.push(user);
        return user;
    };
    User.findOne = query => ({
        select: async () => users.find(u => new RegExp(query.email.$regex, "i").test(u.email)),
    });
    User.findById = async id => users.find(u => u._id === id);
    User.deleteOne = async query => {
        const index = users.findIndex(u => u._id === query._id);
        if (index >= 0) users.splice(index, 1);
    };
    User.updateOne = async (query, update) => {
        const user = users.find(u => u._id === query._id);
        if (update.$addToSet) user.watchedList.push(update.$addToSet.watchedList);
        if (update.$pull) user.watchedList = user.watchedList.filter(item =>
            item.id !== update.$pull.watchedList.id || item.type !== update.$pull.watchedList.type);
        return {};
    };
    Session.create = async data => { sessions.push(data); return data; };
    Session.findOne = async query => sessions.find(s => s.tokenHash === query.tokenHash && s.expiresAt > new Date());
    Session.deleteOne = async query => {
        const index = sessions.findIndex(s => s.tokenHash === query.tokenHash);
        if (index >= 0) sessions.splice(index, 1);
    };
    Session.deleteMany = async query => {
        for (let i = sessions.length - 1; i >= 0; i--) {
            if (sessions[i].userId === query.userId) sessions.splice(i, 1);
        }
    };
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/user`;
    const request = (path, method = "GET", body, cookie, csrf = true) => fetch(base + path, {
        method,
        headers: {
            ...(body ? { "Content-Type": "application/json" } : {}),
            ...(csrf ? { "X-Requested-With": "XMLHttpRequest" } : {}),
            ...(cookie ? { Cookie: cookie } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    try {
        const a = { name: "Alice", email: "alice@example.com", password: "password123" };
        const b = { name: "Bob", email: "bob@example.com", password: "password456" };
        assert.equal((await request("/signup", "POST", a, null, false)).status, 403);
        assert.equal((await request("/signup", "POST", a)).status, 201);
        assert.equal((await request("/signup", "POST", b)).status, 201);
        assert.notEqual(users[0].password, a.password);
        assert.equal((await request("/login", "POST", { ...a, password: "wrong" })).status, 401);
        assert.equal((await request("/get?email=alice@example.com")).status, 401);
        const login = await request("/login", "POST", a);
        const cookie = login.headers.get("set-cookie").split(";")[0];
        assert.match(login.headers.get("set-cookie"), /HttpOnly/);
        assert.equal((await request("/add", "PUT", { id: 12, type: "movie", email: b.email }, cookie)).status, 200);
        assert.deepEqual((await (await request("/get", "GET", null, cookie)).json()).arr, [{ id: 12, type: "movie" }]);
        assert.deepEqual(users[1].watchedList, []);
        assert.equal((await request("/remove", "DELETE", { id: 12, type: "movie" }, cookie)).status, 200);
        const bobLogin = await request("/login", "POST", b);
        const bobCookie = bobLogin.headers.get("set-cookie").split(";")[0];
        assert.equal((await request("/delete", "DELETE", { email: a.email }, bobCookie)).status, 200);
        assert.equal((await request("/me", "GET", null, bobCookie)).status, 401);
        assert.equal((await request("/me", "GET", null, cookie)).status, 200);
        assert.equal((await request("/logout", "POST", null, cookie)).status, 200);
        assert.equal((await request("/me", "GET", null, cookie)).status, 401);
    } finally {
        await new Promise(resolve => server.close(resolve));
    }
});
