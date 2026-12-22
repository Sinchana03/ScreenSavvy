const crypto = require("crypto");

// In-memory limits for the single-instance free deployment. Keys contain no
// email addresses, and expired entries are discarded before each request.
function createLoginRateLimit({ now = Date.now, windowMs = 15 * 60 * 1000,
    perEmail = 10, globalLimit = 120 } = {}) {
    let global = { count: 0, expires: 0 };
    const emails = new Map();
    return (req, res, next) => {
        const time = now();
        if (time >= global.expires) global = { count: 0, expires: time + windowMs };
        for (const [key, entry] of emails) {
            if (time >= entry.expires) emails.delete(key);
        }
        const email = typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase().slice(0, 254) : "";
        const key = crypto.createHash("sha256").update(email).digest("hex");
        const entry = emails.get(key) || { count: 0, expires: time + windowMs };
        if (global.count >= globalLimit || entry.count >= perEmail) {
            const expires = global.count >= globalLimit ? global.expires : entry.expires;
            res.set("Retry-After", String(Math.max(1, Math.ceil((expires - time) / 1000))));
            return res.status(429).json({ msg: "Too many attempts. Please try again later." });
        }
        global.count++;
        entry.count++;
        emails.set(key, entry);
        next();
    };
}

module.exports = { createLoginRateLimit };
