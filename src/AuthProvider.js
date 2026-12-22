import { useContext, createContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import backend from "./backend";
import { waitForBackend } from "./serviceHealth";

const AuthContext = createContext();

const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [serviceError, setServiceError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const navigate = useNavigate();

    useEffect(() => {
        const controller = new AbortController();
        const initialize = async () => {
            try {
                await waitForBackend(controller.signal);
                try {
                    const res = await backend.get("/user/me", { signal: controller.signal, timeout: 15000 });
                    if (!res.data?.user) throw new Error("Unexpected session response");
                    if (!controller.signal.aborted) setUser(res.data.user);
                } catch (error) {
                    if (error.response?.status !== 401) throw error;
                }
            } catch (error) {
                if (!controller.signal.aborted) setServiceError(true);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        };
        initialize();
        return () => controller.abort();
    }, [attempt]);

    const retryService = () => {
        setServiceError(false);
        setLoading(true);
        setAttempt(value => value + 1);
    };

    const loginAction = async data => {
        try {
            const res = await backend.post("/user/login", data);
            if (!res.data?.user) throw new Error("Unexpected login response");
            setUser(res.data.user);
            navigate("/");
        } catch (error) {
            alert(error.response?.data?.msg || "Unable to log in");
        }
    };

    const logOut = async () => {
        try {
            await backend.post("/user/logout");
            setUser(null);
            navigate("/login");
        } catch (error) {
            alert("Unable to log out. Please try again.");
        }
    };

    if (loading || serviceError) {
        return (
            <main className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center gap-4" role="status">
                {loading ? (
                    <p>Starting ScreenSavvy. The free server may take about a minute to wake up.</p>
                ) : (
                    <>
                        <p>ScreenSavvy is unavailable right now.</p>
                        <button className="rounded bg-green-600 px-4 py-2" onClick={retryService}>Retry</button>
                    </>
                )}
            </main>
        );
    }

    return (
        <AuthContext.Provider value={{ user, loading, loginAction, logOut }}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthProvider;
export const useAuth = () => useContext(AuthContext);
