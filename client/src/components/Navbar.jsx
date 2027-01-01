import { useEffect, useRef, useState } from 'react';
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

  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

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
    `block w-full text-center px-4 py-3.5 rounded-2xl font-serif text-lg tracking-tight transition ${
      isActive
        ? 'bg-sage-100 text-sage-800 font-semibold'
        : 'text-ink-900/85 hover:bg-sand hover:text-ink-900'
    }`;

  const drawerListVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.06,
        delayChildren: 0.12,
      },
    },
    exit: {
      transition: {
        staggerChildren: 0.03,
        staggerDirection: -1,
      },
    },
  };

  const drawerItemVariants = {
    hidden: { opacity: 0, y: -18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
    },
    exit: {
      opacity: 0,
      y: -10,
      transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
    },
  };

  const mobileLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/services', label: 'Services' },
    { to: '/book', label: 'Book Session' },
    { to: '/blog', label: 'Journal' },
    ...(user ? [{ to: '/portal', label: 'Client Portal' }] : []),
    ...(dbUser?.role === 'admin' ? [{ to: '/admin', label: 'Admin CMS' }] : []),
  ];

  return (
    <>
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
      </motion.header>

      {/* Mobile Right-Side Drawer (rendered outside transformed header so fixed positioning spans full viewport) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              key="mobile-menu-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-[2px] lg:hidden"
            />

            {/* Sliding Sidebar Panel */}
            <motion.aside
              key="mobile-menu-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 right-0 z-50 w-[min(82vw,20rem)] h-[100dvh] bg-alabaster border-l border-ink-900/10 shadow-2xl flex flex-col lg:hidden"
            >
              <div className="h-20 px-4 flex items-center justify-between border-b border-ink-900/10 shrink-0">
                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <img
                    src={logo}
                    alt="The Wellbeing Logo"
                    className="w-9 h-9 rounded-full object-cover bg-white ring-1 ring-sage-700/20"
                  />
                  <div>
                    <div className="font-serif text-base font-medium leading-tight text-ink-900">
                      The Wellbeing
                    </div>
                    <div className="text-[10px] text-ink-500 tracking-wide uppercase">
                      Mental Health Clinic
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close Menu"
                  className="p-2 rounded-lg border border-ink-900/15 text-ink-900 hover:bg-sand transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <motion.nav
                variants={drawerListVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="flex-1 overflow-y-auto px-5 py-6 flex flex-col items-center justify-start gap-2"
              >
                {mobileLinks.map((item) => (
                  <motion.div
                    key={item.to}
                    variants={drawerItemVariants}
                    whileTap={{ scale: 0.96 }}
                    className="w-full"
                  >
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={mobileLinkClass}
                    >
                      {item.label}
                    </NavLink>
                  </motion.div>
                ))}
              </motion.nav>

              <div className="p-4 border-t border-ink-900/10 space-y-2.5 shrink-0 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <Link
                  to="/book"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-1.5 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-4 py-2.5 rounded-full transition shadow-sm"
                >
                  <span>Book a Session</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {user ? (
                  <button
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full border border-terracotta-500/25 text-sm font-medium text-terracotta-500 hover:bg-terracotta-500/10 transition cursor-pointer disabled:opacity-60"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center px-3 py-2.5 rounded-full border border-ink-900/15 text-sm font-semibold text-sage-700 hover:bg-sand transition"
                  >
                    Login
                  </Link>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
