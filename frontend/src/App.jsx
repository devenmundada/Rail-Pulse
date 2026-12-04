import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import Login from "./pages/Login";
import OperatorConsole from "./pages/OperatorConsole";
import OperatorHome from "./pages/OperatorHome";
import PassengerHome from "./pages/PassengerHome";
import StationBoard from "./pages/StationBoard";
import TrainView from "./pages/TrainView";

// Logged-in users only; `operator` routes also need the OPERATOR or ADMIN role.
function Protected({ children, operator = false }) {
  const { user, isOperator } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (operator && !isOperator) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Protected><PassengerHome /></Protected>} />
          <Route path="/train/:id" element={<Protected><TrainView /></Protected>} />
          <Route path="/station/:code" element={<Protected><StationBoard /></Protected>} />
          <Route path="/operator" element={<Protected operator><OperatorHome /></Protected>} />
          <Route path="/operator/run/:id" element={<Protected operator><OperatorConsole /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
