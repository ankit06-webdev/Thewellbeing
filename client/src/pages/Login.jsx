import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { motion, AnimatePresence } from 'framer-motion';
import { pageStagger, fadeUpItem } from '../utils/motionPresets';
import {
  Mail,
  Lock,
  UserRound,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { auth, provider } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import clinicRoomImg from '../assets/clinic-room.jpg';

const FRIENDLY_ERRORS = {
  'auth/invalid-credential': 'Incorrect email or password. Please try again.',
  'auth/user-not-found': 'No account found with this email. Try creating one.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/email-already-in-use': 'An account already exists with this email. Please sign in instead.',
  'auth/weak-password': 'Please choose a password with at least 6 characters.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/popup-closed-by-user': 'Sign-in popup was closed before completing.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Please allow popups and try again.',
  'auth/network-request-failed': 'Network error. Please check your internet connection.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
};

function getFriendlyError(error) {
  return FRIENDLY_ERRORS[error?.code] || error?.message || 'Authentication failed. Please try again.';
}

export default function Login() {
  const { user, dbUser, authLoading, syncDbUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectParam = new URLSearchParams(location.search).get('redirect') || '';
  const safeQueryRedirect =
    redirectParam.startsWith('/') && !redirectParam.startsWith('//') ? redirectParam : '';
  const explicitRedirect =
    location.state?.from?.pathname || location.state?.from || safeQueryRedirect || '';
  const redirectTarget =
    explicitRedirect || (dbUser?.role === 'admin' ? '/admin' : '/portal');

  const getPostLoginPath = (account) => {
    if (account?.role === 'admin') {
      if (explicitRedirect && explicitRedirect !== '/portal') return explicitRedirect;
      return '/admin';
    }
    return explicitRedirect || '/portal';
  };

  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (user && !authLoading && dbUser && !submitting && !googleLoading) {
      const target =
        dbUser.role === 'admin'
          ? explicitRedirect && explicitRedirect !== '/portal'
            ? explicitRedirect
            : '/admin'
          : explicitRedirect || '/portal';
      navigate(target, { replace: true });
    }
  }, [user, dbUser, authLoading, submitting, googleLoading, navigate, explicitRedirect]);

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, provider);
      const syncedUser = await syncDbUser(result.user);
      if (!syncedUser) {
        setError('Signed in, but could not verify your account role right now. Please try again.');
        return;
      }
      navigate(getPostLoginPath(syncedUser), { replace: true });
    } catch (err) {
      setError(getFriendlyError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Please enter your full name to create your account.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let syncedUser = null;
      if (mode === 'signin') {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        syncedUser = await syncDbUser(cred.user);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        syncedUser = await syncDbUser(cred.user, true);
      }
      if (!syncedUser) {
        setError('Signed in, but could not verify your account role right now. Please try again.');
        return;
      }
      navigate(getPostLoginPath(syncedUser), { replace: true });
    } catch (err) {
      setError(getFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your email address above first, then click Forgot Password.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password reset link sent. Please check your inbox and spam folder.');
    } catch (err) {
      setError(getFriendlyError(err));
    }
  };

  const isBusy = submitting || googleLoading;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white border border-ink-900/10 shadow-xl"
      >
        {/* Left Calm Editorial Panel */}
        <motion.div
          variants={pageStagger}
          initial="hidden"
          animate="visible"
          className="relative hidden lg:flex lg:col-span-5 flex-col justify-between p-9 text-alabaster overflow-hidden bg-sage-800"
        >
          <img
            src={clinicRoomImg}
            alt="Sunlit calm therapy sanctuary"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-sage-800 via-sage-800/75 to-sage-800/60"
          />

          <div className="relative space-y-2">
            <motion.div
              variants={fadeUpItem}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-sage-200"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Private Client Access</span>
            </motion.div>
            <motion.h2
              variants={fadeUpItem}
              className="font-serif text-3xl text-white leading-snug pt-2"
            >
              Your calm, confidential space starts here.
            </motion.h2>
          </div>

          <motion.div
            variants={fadeUpItem}
            className="relative space-y-4 text-sm text-sage-100/90 leading-relaxed"
          >
            <p>
              Sign in to book online or in-clinic therapy sessions, view Google Meet links, and manage your appointments privately.
            </p>
            <div className="pt-4 border-t border-white/15 space-y-2 text-xs text-sage-200">
              <div>• Protected with encrypted Firebase authentication</div>
              <div>• Never shared with third parties</div>
              <div>• Instant confirmation &amp; reminders</div>
            </div>
          </motion.div>
        </motion.div>

        {/* Right Auth Form Panel */}
        <motion.div
          variants={pageStagger}
          initial="hidden"
          animate="visible"
          className="lg:col-span-7 p-6 sm:p-10 space-y-6"
        >
          <motion.div variants={fadeUpItem} className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-widest text-sage-700">
              Welcome to The Wellbeing
            </div>
            <h1 className="font-serif text-3xl text-ink-900">
              {mode === 'signin' ? 'Sign in to your account' : 'Create your private account'}
            </h1>
            {redirectTarget === '/book' && (
              <p className="text-xs text-sage-700 bg-sage-50 border border-sage-200 rounded-xl px-3 py-2 mt-2 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Your booking selection is saved—sign in to continue to payment.</span>
              </p>
            )}
          </motion.div>

          {/* Mode Toggle Tabs */}
          <motion.div variants={fadeUpItem} className="grid grid-cols-2 p-1 rounded-full bg-sand/70 border border-ink-900/5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setNotice('');
              }}
              className={`py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white text-ink-900 shadow-sm'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
                setNotice('');
              }}
              className={`py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-ink-900 shadow-sm'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              Create Account
            </button>
          </motion.div>

          {/* Google Sign-In Button */}
          <motion.button
            variants={fadeUpItem}
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isBusy}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-full border border-ink-900/15 bg-white hover:bg-alabaster text-ink-900 text-sm font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-sage-700" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{googleLoading ? 'Connecting with Google...' : 'Continue with Google'}</span>
          </motion.button>

          <motion.div variants={fadeUpItem} className="relative flex items-center gap-3 text-xs text-ink-500">
            <span className="flex-1 h-px bg-ink-900/10" />
            <span>or use email</span>
            <span className="flex-1 h-px bg-ink-900/10" />
          </motion.div>

          {/* Alerts */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
              >
                <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}
            {notice && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-sage-50 border border-sage-200 text-sm text-sage-800"
              >
                <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Email / Password Form */}
          <motion.form variants={fadeUpItem} onSubmit={handleEmailSubmit} className="space-y-4">
            <AnimatePresence initial={false}>
              {mode === 'signup' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <label className="block text-xs font-medium text-ink-700 mb-1.5" htmlFor="fullName">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserRound className="w-4 h-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/35 focus:border-sage-600"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1.5" htmlFor="email">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/35 focus:border-sage-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-ink-700" htmlFor="password">
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-medium text-sage-700 hover:text-sage-800 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/35 focus:border-sage-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ink-500 hover:text-ink-900 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="group w-full flex items-center justify-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-medium text-sm py-3.5 rounded-full transition-colors shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </motion.form>

          <motion.p variants={fadeUpItem} className="text-[11px] text-ink-500 text-center leading-relaxed">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="text-sage-700 underline underline-offset-2">
              Terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy-policy" className="text-sage-700 underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </motion.p>
        </motion.div>
      </motion.div>
    </section>
  );
}
