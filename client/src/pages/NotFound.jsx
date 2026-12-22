import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="max-w-xl mx-auto px-4 sm:px-6 py-24 text-center">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-5"
      >
        <div className="w-14 h-14 rounded-full bg-sage-100 text-sage-700 mx-auto flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <div className="text-xs font-semibold uppercase tracking-widest text-sage-700">
          404 · Page Not Found
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-ink-900">
          We could not find that page.
        </h1>
        <p className="text-sm text-ink-600 leading-relaxed">
          The link you followed may have moved or no longer exists. Let us guide you back to a calm place.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium px-6 py-3 rounded-full transition-colors shadow-sm"
          >
            <span>Return Home</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 bg-white hover:bg-sand text-ink-900 border border-ink-900/15 text-sm font-medium px-6 py-3 rounded-full transition-colors"
          >
            <span>Explore Services</span>
          </Link>
        </div>
      </motion.div>
    </section>
  );
}
