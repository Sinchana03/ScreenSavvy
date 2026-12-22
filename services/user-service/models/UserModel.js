const mongoose = require("mongoose");

// Keep the existing collection and field names for compatibility.
const userSchema = new mongoose.Schema({
    name: { type: String, required: true, maxlength: 25 },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
    watchedList: { type: Array, default: [] },
});

module.exports = mongoose.model("User", userSchema);
