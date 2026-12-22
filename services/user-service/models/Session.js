const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema({
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

module.exports = mongoose.model("Session", sessionSchema);
