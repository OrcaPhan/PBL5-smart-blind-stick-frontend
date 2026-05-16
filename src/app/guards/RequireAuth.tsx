import { Navigate } from "react-router-dom";
import { get_current_user } from "../../services/storage/auth";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const user = get_current_user();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

