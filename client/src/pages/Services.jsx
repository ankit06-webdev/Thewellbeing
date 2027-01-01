import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { pageStagger, fadeUpItem } from '../utils/motionPresets';
import {
  ArrowRight,
  Clock,
  MapPin,
  Video,
  ShieldCheck,
  Search,
  RefreshCw,
  AlertCircle,
  CalendarClock,
  Sparkles,
  Loader2,
} from 'lucide-react';
import api from '../services/api';
import clinicRoomImg from '../assets/clinic-room.jpg';

const MODE_FILTERS = [
  { id: 'all', label: 'All Services' },
  { id: 'online', label: 'Online (Google Meet)' },
  { id: 'offline', label: 'In-Clinic' },
];

export default function Services() {
  const [categories, setCategories] = useState([]);
  const [clinicSettings, setClinicSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const [catRes, settingsRes] = await Promise.allSettled([
          api.get('/categories'),
          api.get('/clinic-settings'),
        ]);
        if (!active) return;

        if (catRes.status === 'fulfilled') {
          const raw = catRes.value.data?.data || catRes.value.data || [];
          setCategories(Array.isArray(raw) ? raw.filter((c) => c.isActive !== false) : []);
        } else {
          setError('Unable to load therapy services right now. Please try again.');
        }

        if (settingsRes.status === 'fulfilled') {
          setClinicSettings(settingsRes.value.data?.data || settingsRes.value.data || null);
        }
      } catch (err) {
        console.error(err);
        if (active) setError('Something went wrong while loading services.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((cat) => {
      const allowed =
        Array.isArray(cat.allowedModes) && cat.allowedModes.length > 0
          ? cat.allowedModes
          : ['online', 'offline'];
      const matchesMode = modeFilter === 'all' || allowed.includes(modeFilter);
      const matchesQuery =
        !q ||
        cat.title?.toLowerCase().includes(q) ||
        cat.description?.toLowerCase().includes(q);
      return matchesMode && matchesQuery;
    });
  }, [categories, modeFilter, query]);

  const clinicAddress = clinicSettings?.clinicAddress;

  return (
    <div className="space-y-12 pb-8">
      {/* Header Banner */}
      <section className="relative bg-gradient-to-br from-alabaster via-sage-50/70 to-sand/60 border-b border-ink-900/10 overflow-hidden">
        <img
          src={clinicRoomImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.1]"
        />
        <motion.div
          variants={pageStagger}
          initial="hidden"
          animate="visible"
          className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-5"
        >
          <motion.div
            variants={fadeUpItem}
            className="inline-flex items-center gap-1.5 bg-sage-100 text-sage-800 text-xs font-semibold uppercase tracking-widest px-3.5 py-1.5 rounded-full"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Therapy Services &amp; Fees</span>
          </motion.div>
          <motion.h1
            variants={fadeUpItem}
            className="font-serif text-4xl sm:text-5xl text-ink-900 max-w-2xl leading-[1.12]"
          >
            Focused, confidential care paced around what you need.
          </motion.h1>
          <motion.p
            variants={fadeUpItem}
            className="text-base text-ink-700 max-w-xl leading-relaxed"
          >
            Transparent session pricing with no hidden fees. Choose any area of support below to view live availability and book online or in clinic.
          </motion.p>
          <motion.div
            variants={fadeUpItem}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-600 pt-1"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sage-700" /> 100% Confidential
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Video className="w-4 h-4 text-sage-700" /> Online via Google Meet
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-sage-700" /> In-Clinic by Appointment
            </span>
          </motion.div>
        </motion.div>
      </section>

      {/* Filter & Search Bar */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            {MODE_FILTERS.map((f) => {
              const active = modeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setModeFilter(f.id)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-sage-700 text-white shadow-sm'
                      : 'bg-white text-ink-700 border border-ink-900/10 hover:bg-sand/70'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search services..."
              aria-label="Search services"
              className="w-full pl-10 pr-4 py-2.5 rounded-full border border-ink-900/15 bg-white text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600"
            />
          </div>
        </motion.div>

        {/* Services Grid */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-ink-500">
            <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
            <span>Loading consultation services...</span>
          </div>
        ) : error ? (
          <div className="bg-terracotta-500/10 border border-terracotta-500/30 rounded-2xl p-6 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-terracotta-500 mx-auto" />
            <p className="text-sm text-ink-900">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 bg-sage-700 text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-ink-900/10 text-center space-y-3">
            <p className="font-serif text-xl text-ink-900">No matching services found</p>
            <p className="text-sm text-ink-500">
              Try clearing your search or switching the session format filter.
            </p>
            {(modeFilter !== 'all' || query) && (
              <button
                type="button"
                onClick={() => {
                  setModeFilter('all');
                  setQuery('');
                }}
                className="text-sm font-semibold text-sage-700 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCategories.map((cat, idx) => {
              const allowed =
                Array.isArray(cat.allowedModes) && cat.allowedModes.length > 0
                  ? cat.allowedModes
                  : ['online', 'offline'];
              const duration = cat.durationMinutes || cat.durationMins || cat.duration || 50;
              return (
                <motion.article
                  key={cat._id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: Math.min(idx * 0.06, 0.3) }}
                  className="group bg-white hover:bg-sage-50/40 rounded-3xl p-6 sm:p-7 border border-ink-900/10 hover:border-sage-600/40 shadow-xs hover:shadow-lg transition-all flex flex-col justify-between gap-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-sage-100 text-sage-800 px-3 py-1 rounded-full">
                        <Clock className="w-3.5 h-3.5" />
                        {duration} mins
                      </span>
                      <span className="font-serif text-2xl text-ink-900">
                        ₹{Number(cat.priceINR).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <h2 className="font-serif text-2xl text-ink-900">{cat.title}</h2>
                    <p className="text-sm text-ink-700 leading-relaxed">{cat.description}</p>
                  </div>

                  <div className="pt-4 border-t border-ink-900/10 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-600">
                      {allowed.includes('online') && (
                        <span className="inline-flex items-center gap-1 bg-alabaster px-2.5 py-1 rounded-full border border-ink-900/10">
                          <Video className="w-3.5 h-3.5 text-sage-700" /> Online
                        </span>
                      )}
                      {allowed.includes('offline') && (
                        <span className="inline-flex items-center gap-1 bg-alabaster px-2.5 py-1 rounded-full border border-ink-900/10">
                          <MapPin className="w-3.5 h-3.5 text-sage-700" /> In-Clinic
                        </span>
                      )}
                    </div>

                    <Link
                      to={`/book?service=${encodeURIComponent(cat.slug || cat._id)}`}
                      state={{ categoryId: cat._id }}
                      className="inline-flex items-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium px-5 py-2.5 rounded-full transition-colors shadow-xs"
                    >
                      <span>Book Session</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}

        {/* How Booking Works + Clinic Info Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
          <div className="lg:col-span-7 bg-sand/60 rounded-3xl p-6 sm:p-8 border border-ink-900/10 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sage-800">
              <CalendarClock className="w-4 h-4" /> Simple 4-Step Booking
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              {[
                { n: '01', title: 'Pick Service & Mode', desc: 'Choose online via Google Meet or in-clinic.' },
                { n: '02', title: 'Select a Live Slot', desc: 'Reserved for 10 minutes while you review.' },
                { n: '03', title: 'Confirm Securely', desc: 'Instant Razorpay receipt & reminder emails.' },
              ].map((step) => (
                <div key={step.n} className="bg-white/90 rounded-2xl p-4 border border-ink-900/5 space-y-1">
                  <div className="text-xs font-bold text-sage-700">{step.n}</div>
                  <div className="font-semibold text-ink-900">{step.title}</div>
                  <p className="text-xs text-ink-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-sage-800 text-alabaster rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-sage-200">
                <MapPin className="w-4 h-4" /> In-Clinic Visits
              </div>
              <h3 className="font-serif text-2xl text-white">Quiet, appointment-only care</h3>
              <p className="text-sm text-sage-100/90 leading-relaxed">
                {clinicAddress?.fullAddress
                  ? `${clinicAddress.fullAddress}${clinicAddress.city ? `, ${clinicAddress.city}` : ''}`
                  : 'Online consultations across India and private in-clinic visits by appointment.'}
              </p>
              {clinicAddress?.landmark && (
                <p className="text-xs text-sage-200/80">Landmark: {clinicAddress.landmark}</p>
              )}
            </div>
            <Link
              to="/book"
              className="inline-flex items-center justify-center gap-2 bg-alabaster hover:bg-white text-sage-800 font-semibold text-sm py-3 rounded-full transition-colors"
            >
              <span>Check Available Slots</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
