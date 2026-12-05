import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import RepoDiffs from "./pages/RepoDiffs";
import DiffDetail from "./pages/DiffDetail";
import AppBackground from "./components/AppBackground";
import { useAuth } from "./context/AuthContext";

export default function App() {
  const { user } = useAuth();
  return (
    <>
    {user && <AppBackground />}
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/repos/:id/diffs"
        element={
          <ProtectedRoute>
            <RepoDiffs />
          </ProtectedRoute>
        }
      />
      <Route
        path="/repos/:id/diffs/:diffId"
        element={
          <ProtectedRoute>
            <DiffDetail />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
    </>
  );
}
