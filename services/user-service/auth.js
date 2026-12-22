const crypto = require("crypto");
const { promisify } = require("util");
const User = require("./models/UserModel");
const Session = require("./models/Session");

const scrypt = promisify(crypto.scrypt);
const lifetimeMs = 24 * 60 * 60 * 1000;
const cookieName = "screensavvy_session";
const cookieOptions = {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/",
};
const digest = value => crypto.createHash("sha256").update(value).digest("hex");

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const key = await scrypt(password, salt, 64);
    return `scrypt$${salt}$${key.toString("hex")}`;
}

async function verifyPassword(password, stored) {
    if (typeof stored !== "string") return false;
    if (!stored.startsWith("scrypt$")) {
        // Existing installations stored plaintext. Upgrade on successful login.
        return crypto.timingSafeEqual(Buffer.from(digest(password), "hex"), Buffer.from(digest(stored), "hex"));
    }
    const [, salt, hex] = stored.split("$");
    if (!salt || !hex || !/^[a-f0-9]{128}$/.test(hex)) return false;
    const key = await scrypt(password, salt, 64);
    return crypto.timingSafeEqual(key, Buffer.from(hex, "hex"));
}

function readToken(req) {
    const entry = (req.headers.cookie || "").split(";").map(s => s.trim())
        .find(s => s.startsWith(cookieName + "="));
    const token = entry && entry.slice(cookieName.length + 1);
    return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

async function createSession(res, userId) {
    const token = crypto.randomBytes(32).toString("hex");
    await Session.create({ tokenHash: digest(token), userId, expiresAt: new Date(Date.now() + lifetimeMs) });
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetimeMs });
}

async function requireAuth(req, res, next) {
    try {
        const token = readToken(req);
        const session = token && await Session.findOne({ tokenHash: digest(token), expiresAt: { $gt: new Date() } });
        const user = session && await User.findById(session.userId);
        if (!user) return res.status(401).json({ msg: "Please log in" });
        req.user = user;
        req.session = session;
        next();
    } catch (error) {
        next(error);
    }
}

async function clearSession(req, res) {
    const token = readToken(req);
    if (token) await Session.deleteOne({ tokenHash: digest(token) });
    res.clearCookie(cookieName, cookieOptions);
}

module.exports = { hashPassword, verifyPassword, createSession, requireAuth, clearSession };
