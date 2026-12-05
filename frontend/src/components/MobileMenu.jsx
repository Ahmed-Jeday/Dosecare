import { Link, useNavigate } from 'react-router-dom';
import { X, LogOut } from 'lucide-react';
import { NAV_LINKS } from '../data.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function MobileMenu({ onClose }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.full_name || user?.email;
  const dashboardPath = user?.role === 'doctor' ? '/d' : '/p';

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login');
    } finally {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/95 z-30 flex flex-col items-center justify-center gap-8 lg:hidden animate-fade-in">
      <button aria-label="Close menu" onClick={onClose} className="absolute top-6 right-6 text-white p-1">
        <X size={28} strokeWidth={1.5} />
      </button>
      {NAV_LINKS.map(({ label, to }) => (
        <Link
          key={label}
          to={to}
          onClick={onClose}
          className="text-2xl font-dm text-white hover:text-brand-green transition-colors duration-200"
        >
          {label}
        </Link>
      ))}

      {user ? (
        <div className="flex flex-col items-center gap-4 pt-4">
          <Link
            to={dashboardPath}
            onClick={onClose}
            className="text-lg text-white hover:text-brand-green transition-colors"
          >
            Mon espace
          </Link>
          <span className="max-w-[220px] truncate font-inter text-sm text-white/70">{displayName}</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-2 rounded-full bg-brand-green px-5 py-2 text-base font-medium text-black transition-colors hover:bg-brand-green/90"
          >
            <LogOut size={16} strokeWidth={2} />
            Logout
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4 pt-4">
          <Link
            to="/login"
            onClick={onClose}
            className="px-5 py-2 text-base font-medium text-white hover:text-brand-green transition-colors"
          >
            Login
          </Link>
          <Link
            to="/register"
            onClick={onClose}
            className="px-5 py-2 text-base font-medium bg-brand-green text-black rounded-full hover:bg-brand-green/90 transition-colors"
          >
            Sign up
          </Link>
        </div>
      )}
    </div>
  );
}
