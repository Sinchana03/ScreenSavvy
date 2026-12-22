import axios from "axios";

export default function createApiClient(baseURL) {
    const client = axios.create({
        baseURL,
        timeout: 115000,
        headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    // Render's loading page can arrive as HTML with a successful HTTP status.
    // Treat it as unavailable so mutations never appear to have succeeded.
    client.interceptors.response.use(response => {
        if (!response.data || typeof response.data !== "object") {
            return Promise.reject(new Error("Unexpected API response"));
        }
        return response;
    });
    return client;
}
