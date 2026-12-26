import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  Layers,
  Settings,
  BookOpen,
  ArrowUpRight,
} from 'lucide-react';
import AdminBookingsTab from '../components/admin/AdminBookingsTab';
import AdminServicesTab from '../components/admin/AdminServicesTab';
import AdminClinicSettingsTab from '../components/admin/AdminClinicSettingsTab';
import AdminJournalTab from '../components/admin/AdminJournalTab';
import { useAuth } from '../context/AuthContext';

const TABS = [
  {
    id: 'bookings',
    label: 'Bookings',
    Icon: CalendarDays,
  },
  {
    id: 'services',
    label: 'Services',
    Icon: Layers,
  },
  {
    id: 'settings',
    label: 'Clinic Settings',
    Icon: Settings,
  },
  {
    id: 'journal',
    label: 'Journal',
    Icon: BookOpen,
  },
];

function formatTodayIST() {
  return new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminDashboard() {
  const { dbUser, user } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings');

  const adminName = dbUser?.fullName || user?.displayName || 'Admin';
  const todayLabel = formatTodayIST();

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Clean Single-Row Console Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-ink-500">
            <span className="inline-flex items-center gap-1.5 text-sage-800 uppercase tracking-[0.16em] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-sage-600" />
              Admin Console
            </span>
            <span aria-hidden="true" className="text-ink-900/20">•</span>
            <span>{todayLabel} · IST</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-ink-900 tracking-tight">
            Welcome back, {adminName.split(' ')[0]}
          </h1>
        </div>

        {/* Subtle Quick Links */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { to: '/services', label: 'Services' },
            { to: '/blog', label: 'Journal' },
            { to: '/book', label: 'Booking Flow' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-700 hover:text-sage-800 bg-white hover:bg-sand/60 border border-ink-900/10 hover:border-sage-200 px-3 py-1.5 rounded-full transition-colors"
            >
              <span>{item.label}</span>
              <ArrowUpRight className="w-3 h-3 text-ink-500" />
            </Link>
          ))}
        </div>
      </header>

      {/* Sleek Underline Tab Navigation (Linear / Stripe style) */}
      <nav
        aria-label="Admin sections"
        className="border-b border-ink-900/10 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-3 text-sm whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                isActive
                  ? 'text-ink-900 font-semibold'
                  : 'text-ink-500 hover:text-ink-900 font-medium'
              }`}
            >
              <Icon
                className={`w-4 h-4 transition-colors ${
                  isActive ? 'text-sage-700' : 'text-ink-500'
                }`}
              />
              <span>{label}</span>
              {isActive && (
                <motion.span
                  layoutId="adminTabUnderline"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-gold-gradient"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Spacious Full-Width Tab Workspace */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'bookings' && <AdminBookingsTab />}
          {activeTab === 'services' && <AdminServicesTab />}
          {activeTab === 'settings' && <AdminClinicSettingsTab />}
          {activeTab === 'journal' && <AdminJournalTab />}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
