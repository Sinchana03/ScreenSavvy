const router = require("express").Router();
const { requireAuth } = require("../auth");
const users = require("../controllers/UserController");
const { createLoginRateLimit } = require("../loginRateLimit");
const handle = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const limitAuth = createLoginRateLimit();

router.post("/signup", limitAuth, handle(users.signUp));
router.post("/login", limitAuth, handle(users.login));
router.post("/logout", handle(users.logout));
router.use(requireAuth);
router.get("/me", (req, res) => res.json({ user: { email: req.user.email, name: req.user.name } }));
router.put("/add", handle(users.addToWatchedList));
router.get("/get", users.getWatchedList);
router.delete("/remove", handle(users.removeFromWatchedList));
router.delete("/delete", handle(users.deleteAccount));
module.exports = router;
