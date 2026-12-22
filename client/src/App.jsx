import { Routes, Route } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ScrollToTop } from './components/ScrollToTop';
import Login from './pages/Login';
import Home from './pages/Home';
import Services from './pages/Services';
import BookSession from './pages/BookSession';
import ClientPortal from './pages/ClientPortal';
import AdminDashboard from './pages/AdminDashboard';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Terms from './pages/Terms';
import NotFound from './pages/NotFound';

const ComingSoon = ({ title }) => (
  <div className="max-w-4xl mx-auto px-4 py-20 text-center">
    <h1 className="font-serif text-3xl text-ink-900 mb-2">{title}</h1>
    <p className="text-sm text-ink-500">Building this page next...</p>
  </div>
);

function App() {
  return (
    <div className="min-h-screen flex flex-col bg-alabaster text-ink-900">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home title="The Wellbeing — Home" />} />
          <Route path="/services" element={<Services />} />
          <Route path="/login" element={<Login />} />
          <Route path="/book" element={<BookSession />} />
          <Route path="/blog" element={<ComingSoon title="Wellbeing Journal" />} />
          <Route path="/blog/:slug" element={<ComingSoon title="Article Reader" />} />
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
      </main>
      <Footer />
    </div>
  );
}

export default App;
