import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function AuthStatus({ message, onRetry }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6 text-center">
      <div>
        <p role="alert">{message}</p>
        {onRetry && (
          <button type="button" className="mt-4 underline" onClick={onRetry}>
            Réessayer
          </button>
        )}
      </div>
    </main>
  );
}

export function PublicOnly({ children }) {
  const { user, loading, profileError, refreshUser } = useAuth();

  if (loading) return <AuthStatus message="Chargement de votre session…" />;
  if (profileError) {
    return <AuthStatus message={profileError.message} onRetry={refreshUser} />;
  }
  if (user) return <Navigate to={user.role === 'doctor' ? '/d' : '/p'} replace />;
  return children;
}

export default function RequireAuth({ children, role }) {
  const { user, loading, profileError, refreshUser } = useAuth();
  const location = useLocation();

  if (loading) return <AuthStatus message="Chargement de votre session…" />;
  if (profileError) {
    return <AuthStatus message={profileError.message} onRetry={refreshUser} />;
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'doctor' ? '/d' : '/p'} replace />;
  }
  return children;
}
