
import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthProvider";

const PrivateRoute = () => {
	const user = useAuth();
	if (user.loading) return <div>Loading...</div>;
	if (!user.user) return <Navigate to="/login" replace />;
	return <Outlet />;
};

export default PrivateRoute;
