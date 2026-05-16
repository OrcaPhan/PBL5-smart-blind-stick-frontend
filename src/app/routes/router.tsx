import { Navigate, createBrowserRouter } from "react-router-dom";
import { RegisterPage } from "../../pages/register/RegisterPage";
import { LoginPage } from "../../pages/login/LoginPage";
import { DashboardPage } from "../../pages/dashboard/DashboardPage";
import { DevicesPage } from "../../pages/devices/DevicesPage";
import { AlertsPage } from "../../pages/alerts/AlertsPage";
import { MapPage } from "../../pages/map/MapPage";
import { HistoryPage } from "../../pages/history/HistoryPage";
import { SettingsPage } from "../../pages/settings/SettingsPage";
import { RequireAuth } from "../guards/RequireAuth";

export const app_router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/login" replace />
  },
  {
    path: "/register",
    element: <RegisterPage />
  },
  {
    path: "/login",
    element: <LoginPage />
  },
  {
    path: "/dashboard",
    element: (
      <RequireAuth>
        <DashboardPage />
      </RequireAuth>
    )
  },
  {
    path: "/devices",
    element: <DevicesPage />
  },
  {
    path: "/alerts",
    element: <AlertsPage />
  },
  {
    path: "/map",
    element: <MapPage />
  },
  {
    path: "/history",
    element: (
      <RequireAuth>
        <HistoryPage />
      </RequireAuth>
    )
  },
  {
    path: "/settings",
    element: (
      <RequireAuth>
        <SettingsPage />
      </RequireAuth>
    )
  }
]);
