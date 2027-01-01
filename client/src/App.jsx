import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ScrollToTop } from './components/ScrollToTop';
import { RouteTitleManager } from './components/RouteTitleManager';
import Home from './pages/Home';

const Services = lazy(() => import('./pages/Services'));
const Login = lazy(() => import('./pages/Login'));
const BookSession = lazy(() => import('./pages/BookSession'));
const ClientPortal = lazy(() => import('./pages/ClientPortal'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const Terms = lazy(() => import('./pages/Terms'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogDetail = lazy(() => import('./pages/BlogDetail'));

const RouteFallback = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-sm text-ink-500 bg-alabaster">
    <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
    <span>Loading page...</span>
  </div>
);

function App() {
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-alabaster text-ink-900">
      <ScrollToTop />
      <RouteTitleManager />
      <Navbar />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{
              opacity: 1,
              y: 0,
              transitionEnd: { transform: 'none' },
            }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<RouteFallback />}>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Services />} />
                <Route path="/login" element={<Login />} />
                <Route path="/book" element={<BookSession />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogDetail />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<Terms />} />
                <Route
                  path="/portal"
                  element={
                    <ProtectedRoute>
                      <ClientPortal />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute adminOnly={true}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}

export default App;
