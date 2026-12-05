import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut } from 'lucide-react';
import { NAV_LINKS } from '../data.js';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';

export default function Navbar({ menuOpen, onToggleMenu }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.full_name?.split(' ')[0] || user?.email;
  const dashboardPath = user?.role === 'doctor' ? '/d' : '/p';

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <nav className="relative z-20 flex items-center justify-between px-6 sm:px-10 lg:px-16 py-6 animate-fade-in">
      {/* Logo */}
      <Logo className="animate-slide-left delay-200 text-white" />

      {/* Desktop links */}
      <div className="hidden lg:flex items-center gap-8 animate-fade-in delay-400">
        {NAV_LINKS.map(({ label, to }) => (
          <Link
            key={label}
            to={to}
            className={`font-inter text-sm transition-colors duration-200 ${
              label === 'Home'
                ? 'text-brand-green font-semibold border-b-2 border-brand-green pb-1'
                : 'text-white/80 hover:text-white font-medium'
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {/* Right icons */}
      <div className="flex items-center gap-4 sm:gap-5 animate-slide-right delay-300 text-white">
        {/* Session Supabase : utilisateur connecté ou boutons Login / Sign up */}
        {user ? (
          <div className="hidden sm:flex items-center gap-3">
            <Link to={dashboardPath} className="text-sm text-white/80 hover:text-white">
              Mon espace
            </Link>
            <span className="max-w-[140px] truncate font-inter text-sm text-white/80" title={user.email}>
              {displayName}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 rounded-full bg-brand-green px-4 py-1.5 text-sm font-medium text-black transition-colors hover:bg-brand-green/90"
            >
              <LogOut size={15} strokeWidth={2} />
              Logout
            </button>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2">
            <Link
              to="/login"
              className="px-3 py-1.5 text-sm font-medium text-white hover:text-brand-green transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="px-4 py-1.5 text-sm font-medium bg-brand-green text-black rounded-full hover:bg-brand-green/90 transition-colors"
            >
              Sign up
            </Link>
          </div>
        )}

        <button
          aria-label="Menu"
          onClick={onToggleMenu}
          className="lg:hidden hover:text-brand-green transition-colors"
        >
          {menuOpen ? <X size={24} strokeWidth={1.5} /> : <Menu size={24} strokeWidth={1.5} />}
        </button>
      </div>
    </nav>
  );
}
