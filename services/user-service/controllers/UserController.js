const User = require("../models/UserModel");
const Session = require("../models/Session");
const { hashPassword, verifyPassword, createSession, clearSession } = require("../auth");

function validCredentials(email, password) {
    return typeof email === "string" && email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        typeof password === "string" && password.length > 0 && password.length <= 128;
}

async function signUp(req, res) {
    const { name, email, password } = req.body || {};
    if (!validCredentials(email, password) || password.length < 8 ||
        typeof name !== "string" || !name.trim() || name.trim().length > 25) {
        return res.status(400).json({ msg: "Enter a valid name, email and password of at least 8 characters" });
    }
    try {
        await User.create({ name: name.trim(), email: email.trim().toLowerCase(), password: await hashPassword(password) });
        return res.status(201).json({ msg: "User created" });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ msg: "Email is already taken!" });
        throw error;
    }
}

async function login(req, res) {
    const { email, password } = req.body || {};
    if (!validCredentials(email, password)) return res.status(400).json({ msg: "Invalid credentials" });
    // Case-insensitive lookup also supports accounts created before email normalization.
    const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, "\$&");
    const user = await User.findOne({ email: { $regex: `^${escaped}$`, $options: "i" } }).select("+password");
    if (!user || !await verifyPassword(password, user.password)) {
        return res.status(401).json({ msg: "Invalid email or password" });
    }
    if (!user.password.startsWith("scrypt$")) {
        await User.updateOne({ _id: user._id, password: user.password }, { password: await hashPassword(password) });
    }
    await createSession(res, user._id);
    return res.json({ user: { email: user.email, name: user.name } });
}

function validItem(body) {
    return body && Number.isSafeInteger(body.id) && body.id > 0 && ["movie", "tv"].includes(body.type);
}

async function addToWatchedList(req, res) {
    if (!validItem(req.body)) return res.status(400).json({ msg: "Invalid title" });
    const { id, type } = req.body;
    await User.updateOne({ _id: req.user._id }, { $addToSet: { watchedList: { id, type } } });
    return res.json({ msg: "Added to watchlist" });
}

async function removeFromWatchedList(req, res) {
    if (!validItem(req.body)) return res.status(400).json({ msg: "Invalid title" });
    const { id, type } = req.body;
    await User.updateOne({ _id: req.user._id }, { $pull: { watchedList: { id, type } } });
    return res.json({ msg: "Removed from watchlist" });
}

function getWatchedList(req, res) {
    return res.json({ msg: "Success getting list", arr: req.user.watchedList });
}

async function logout(req, res) {
    await clearSession(req, res);
    return res.json({ msg: "Logged out" });
}

async function deleteAccount(req, res) {
    await User.deleteOne({ _id: req.user._id });
    await Session.deleteMany({ userId: req.user._id });
    await clearSession(req, res);
    return res.json({ msg: "Successfully deleted" });
}

module.exports = { signUp, login, logout, deleteAccount, addToWatchedList, removeFromWatchedList, getWatchedList };
