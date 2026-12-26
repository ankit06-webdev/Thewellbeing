import { useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
} from 'framer-motion';
import { Menu, X, ArrowRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.jpg';

export const Navbar = () => {
  const { user, dbUser, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);
  const navigate = useNavigate();

  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const previous = lastScrollY.current;
    if (isMobileMenuOpen || latest <= 80) {
      setIsHidden(false);
    } else if (latest > previous && latest > 80) {
      setIsHidden(true);
    } else if (latest < previous) {
      setIsHidden(false);
    }
    lastScrollY.current = latest;
  });

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      const result = await logout();
      setIsMobileMenuOpen(false);
      if (result?.success !== false) {
        navigate('/');
      }
    } finally {
      setIsLoggingOut(false);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `px-3.5 py-2 rounded-full text-sm font-medium transition ${
      isActive
        ? 'bg-sage-100 text-sage-800 font-semibold'
        : 'text-ink-700 hover:bg-sand'
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `block w-full px-3 py-2.5 rounded-lg text-sm font-medium transition ${
      isActive
        ? 'bg-sage-100 text-sage-800 font-semibold'
        : 'text-ink-700 hover:bg-sand'
    }`;

  return (
    <motion.header
      initial={{ y: 0 }}
      animate={{ y: isHidden ? '-100%' : 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-40 bg-alabaster/95 backdrop-blur-md border-b border-ink-900/10 will-change-transform"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={() => setIsMobileMenuOpen(false)}
          className="flex items-center gap-3 group"
        >
          <img
            src={logo}
            alt="The Wellbeing Logo"
            className="w-11 h-11 rounded-full object-cover bg-white ring-1 ring-sage-700/20 shadow-sm group-hover:ring-sage-700/40 transition"
          />
          <div>
            <div className="font-serif text-lg font-medium leading-tight text-ink-900">
              The Wellbeing
            </div>
            <div className="text-[11px] text-ink-500 tracking-wide uppercase">
              Mental Health Clinic
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1.5">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/services" className={navLinkClass}>
            Services
          </NavLink>
          <NavLink to="/blog" className={navLinkClass}>
            Journal
          </NavLink>
          {user && (
            <NavLink to="/portal" className={navLinkClass}>
              Client Portal
            </NavLink>
          )}
          {dbUser?.role === 'admin' && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin CMS
            </NavLink>
          )}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          <Link
            to="/book"
            className="hidden sm:inline-flex items-center gap-1.5 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-5 py-2.5 rounded-full transition shadow-sm"
          >
            <span>Book a Session</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          {user ? (
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 px-4 py-2.5 rounded-full border border-ink-900/15 hover:border-sage-700/40 hover:bg-sand/60 transition cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" />
              <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex text-sm font-medium text-ink-700 hover:text-ink-900 px-4 py-2.5 rounded-full border border-ink-900/15 hover:border-sage-700/40 hover:bg-sand/60 transition"
            >
              Login
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg border border-ink-900/15 text-ink-900 hover:bg-sand transition cursor-pointer"
            aria-label="Toggle Menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence initial={false}>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden overflow-hidden border-t border-ink-900/10 bg-alabaster"
          >
            <div className="px-4 py-3 space-y-1">
              <NavLink to="/" end onClick={() => setIsMobileMenuOpen(false)} className={mobileLinkClass}>
                Home
              </NavLink>
              <NavLink to="/services" onClick={() => setIsMobileMenuOpen(false)} className={mobileLinkClass}>
                Services
              </NavLink>
              <NavLink to="/book" onClick={() => setIsMobileMenuOpen(false)} className={mobileLinkClass}>
                Book Session
              </NavLink>
              <NavLink to="/blog" onClick={() => setIsMobileMenuOpen(false)} className={mobileLinkClass}>
                Journal
              </NavLink>
              {user && (
                <NavLink to="/portal" onClick={() => setIsMobileMenuOpen(false)} className={mobileLinkClass}>
                  Client Portal
                </NavLink>
              )}
              {dbUser?.role === 'admin' && (
                <NavLink to="/admin" onClick={() => setIsMobileMenuOpen(false)} className={mobileLinkClass}>
                  Admin CMS
                </NavLink>
              )}
              <div className="pt-2 border-t border-ink-900/10">
                {user ? (
                  <button
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-terracotta-500 hover:bg-sand transition cursor-pointer disabled:opacity-60"
                  >
                    {isLoggingOut ? 'Logging out...' : 'Logout'}
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full px-3 py-2.5 rounded-lg text-sm font-semibold text-sage-700 hover:bg-sand transition"
                  >
                    Login
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
};
