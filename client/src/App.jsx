import { Routes, Route } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './pages/Login';
import Home from './pages/Home';
import Services from './pages/Services';

const ComingSoon = ({ title }) => (
  <div className="max-w-4xl mx-auto px-4 py-20 text-center">
    <h1 className="font-serif text-3xl text-ink-900 mb-2">{title}</h1>
    <p className="text-sm text-ink-500">Building this page next...</p>
  </div>
);

function App() {
  return (
    <div className="min-h-screen flex flex-col bg-alabaster text-ink-900">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home title="The Wellbeing — Home" />} />
          <Route path="/login" element={<Login />} />
          <Route path="/book" element={<Services />} />
          <Route path="/blog" element={<ComingSoon title="Wellbeing Journal" />} />
          <Route path="/blog/:slug" element={<ComingSoon title="Article Reader" />} />
          <Route
            path="/portal"
            element={
              <ProtectedRoute>
                <ComingSoon title="Client Portal" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly={true}>
                <ComingSoon title="Admin Dashboard & CMS" />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default App;