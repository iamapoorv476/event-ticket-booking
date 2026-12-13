import type { ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { AdminEventsPage } from "./admin/AdminEventsPage";
import { useAuth } from "./auth/AuthContext";
import { AuthPage } from "./auth/AuthPage";
import { MyBookingsPage } from "./bookings/MyBookingsPage";
import { AppLayout } from "./components/AppLayout";
import { DiscoverPage } from "./events/DiscoverPage";

/** Every app screen requires a session (the API protects all event routes). */
function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

/** Hides admin screens from normal users; the API enforces this independently. */
function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user !== null) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><AuthPage key="login" mode="login" /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><AuthPage key="register" mode="register" /></PublicOnly>} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DiscoverPage />} />
          <Route path="/bookings" element={<MyBookingsPage />} />
          <Route path="/admin" element={<RequireAdmin><AdminEventsPage /></RequireAdmin>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}