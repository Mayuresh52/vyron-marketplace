import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Plans from "./pages/Plans";
import Register from "./pages/Register";

const FRONT_DESK = ["owner", "receptionist"];

function RequireAuth({ children }) {
  const { session, loading } = useAuth();
  if (loading) return <p className="p-8 text-slate-400">Loading...</p>;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

// A convenience only: the backend is what really enforces roles.
function RequireRole({ roles, children }) {
  const { session } = useAuth();
  if (!roles.includes(session.role)) {
    return <p className="text-slate-400">You do not have access to this page.</p>;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route
          path="/plans"
          element={
            <RequireRole roles={FRONT_DESK}>
              <Plans />
            </RequireRole>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}