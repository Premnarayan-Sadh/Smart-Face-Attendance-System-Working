import { Navigate, Outlet } from "react-router-dom";

export default function ProtectedRoute() {
  const token = localStorage.getItem("sfa_token");
  if (!token) return <Navigate to="/admin/login" replace />;
  return <Outlet />;
}
