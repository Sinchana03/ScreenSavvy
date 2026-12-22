const express = require("express");
const mongoose = require("mongoose");
const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
// A non-simple header prevents cross-site form submissions. No cross-origin
// credentialed CORS is enabled. The frontend and API share one origin.
app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("X-Requested-With") !== "XMLHttpRequest") {
        return res.status(403).json({ msg: "Invalid request" });
    }
    next();
});
app.get("/api/health", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable" });
});
app.use("/api/user", require("./routes/UserRoutes"));
app.use("/api/tmdb", require("./auth").requireAuth, require("./routes/TmdbRoutes"));
// Express 4 does not automatically forward rejected async handlers.
app.use((error, req, res, next) => {
    console.error("Request failed:", error.name);
    if (res.headersSent) return next(error);
    res.status(error.status === 400 ? 400 : 500).json({ msg: "Request failed" });
});
module.exports = app;
