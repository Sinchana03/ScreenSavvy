const http = require("http");
const mongoose = require("mongoose");
const app = require("./express");
const port = Number(process.env.PORT || 5000);
const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/users";

// Listen immediately so readiness can be probed while Atlas access is configured.
const server = http.createServer(app).listen(port, "0.0.0.0", () => console.log(`Listening on ${port}`));
async function connect() {
    while (mongoose.connection.readyState !== 1) {
        try {
            await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
            console.log("MongoDB connected");
        } catch (error) {
            console.error("MongoDB unavailable; retrying");
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
}
connect();
process.on("SIGTERM", () => {
    server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
});
