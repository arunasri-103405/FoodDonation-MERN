import { Navigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading your workspace…</div>;
  return user ? children : <Navigate to="/login" replace />;
}
