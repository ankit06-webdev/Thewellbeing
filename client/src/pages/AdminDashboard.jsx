import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  Layers,
  Settings,
  BookOpen,
  ShieldCheck,
  ExternalLink,
  ArrowUpRight,
  ChevronRight,
} from 'lucide-react';
import AdminBookingsTab from '../components/admin/AdminBookingsTab';
import AdminServicesTab from '../components/admin/AdminServicesTab';
import AdminClinicSettingsTab from '../components/admin/AdminClinicSettingsTab';
import AdminJournalTab from '../components/admin/AdminJournalTab';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.jpg';

const TABS = [
  {
    id: 'bookings',
    label: 'Bookings & Analytics',
    shortLabel: 'Bookings',
    description: 'Revenue, appointments, Meet links & private notes',
    Icon: CalendarDays,
  },
  {
    id: 'services',
    label: 'Services',
    shortLabel: 'Services',
    description: 'Categories, fees, modes & intake questions',
    Icon: Layers,
  },
  {
    id: 'settings',
    label: 'Clinic Settings',
    shortLabel: 'Settings',
    description: 'Address, HH:MM schedule & blocked holidays',
    Icon: Settings,
  },
  {
    id: 'journal',
    label: 'Journal CMS',
    shortLabel: 'Journal',
    description: 'Write, edit & publish wellbeing articles',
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

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];
  const adminName = dbUser?.fullName || user?.displayName || 'Clinic Admin';
  const adminEmail = dbUser?.email || user?.email || '';
  const todayLabel = formatTodayIST();

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        {/* Desktop Sticky Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-72 shrink-0 lg:sticky lg:top-24 bg-white rounded-3xl border border-ink-900/10 shadow-xs overflow-hidden">
          {/* Clinic Brand Header */}
          <div className="p-6 bg-gold-gradient text-alabaster space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={logo}
                alt="The Wellbeing"
                className="w-11 h-11 rounded-full object-cover ring-2 ring-white/25 bg-white"
              />
              <div className="min-w-0">
                <div className="font-serif text-lg leading-tight text-white truncate">
                  The Wellbeing
                </div>
                <div className="inline-flex items-center gap-1.5 text-[11px] text-sage-100 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                  <span>Admin Console</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/15 space-y-0.5">
              <div className="text-xs font-semibold text-white truncate">{adminName}</div>
              {adminEmail && (
                <div className="text-[11px] text-sage-100/80 truncate">{adminEmail}</div>
              )}
            </div>
          </div>

          {/* Vertical Navigation */}
          <nav aria-label="Admin sections" className="p-3 space-y-1">
            {TABS.map(({ id, label, description, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative w-full text-left px-3.5 py-3 rounded-2xl transition-colors cursor-pointer flex items-start gap-3 ${
                    isActive
                      ? 'text-sage-800'
                      : 'text-ink-700 hover:bg-alabaster/80 hover:text-ink-900'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="adminSidebarActivePill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-2xl bg-sage-50 border border-sage-200/90"
                    />
                  )}
                  <span
                    className={`relative w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-gold-gradient text-white shadow-xs'
                        : 'bg-alabaster text-sage-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="relative min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-sm truncate ${
                          isActive ? 'font-semibold text-sage-800' : 'font-medium'
                        }`}
                      >
                        {label}
                      </span>
                      {isActive && <ChevronRight className="w-3.5 h-3.5 text-sage-700 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-ink-500 leading-snug mt-0.5 line-clamp-1">
                      {description}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Quick Shortcuts */}
          <div className="p-4 mt-1 border-t border-ink-900/10 bg-alabaster/50 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-500 px-2 pb-1">
              Quick Links
            </div>
            {[
              { to: '/', label: 'View Live Website' },
              { to: '/services', label: 'Public Services Page' },
              { to: '/blog', label: 'Public Journal' },
              { to: '/book', label: 'Preview Booking Flow' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-ink-700 hover:bg-white hover:text-sage-800 transition-colors"
              >
                <span>{item.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-ink-400" />
              </Link>
            ))}
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Mobile/Tablet Header + Compact Tab Bar */}
          <div className="lg:hidden space-y-4">
            <div className="bg-gold-gradient text-alabaster rounded-3xl p-5 flex items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={logo}
                  alt="The Wellbeing"
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white/25 bg-white shrink-0"
                />
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-sage-200">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Admin Console</span>
                  </div>
                  <div className="font-serif text-xl text-white truncate">{adminName}</div>
                </div>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-xs font-medium bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 rounded-full shrink-0"
              >
                <span>Site</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {TABS.map(({ id, shortLabel, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-sage-700 text-white shadow-sm'
                        : 'bg-white text-ink-700 border border-ink-900/10 hover:bg-sand/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Workspace Section Header */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-ink-900/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-sage-50 border border-sage-200/80 text-sage-700 flex items-center justify-center shrink-0">
                <currentTab.Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <h1 className="font-serif text-2xl sm:text-3xl text-ink-900 truncate">
                  {currentTab.label}
                </h1>
                <p className="text-xs sm:text-sm text-ink-500">
                  {currentTab.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700 bg-alabaster px-3.5 py-2 rounded-full border border-ink-900/10">
                <span className="w-1.5 h-1.5 rounded-full bg-sage-600" />
                {todayLabel} · IST
              </span>
            </div>
          </div>

          {/* Animated Tab Content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'bookings' && <AdminBookingsTab />}
              {activeTab === 'services' && <AdminServicesTab />}
              {activeTab === 'settings' && <AdminClinicSettingsTab />}
              {activeTab === 'journal' && <AdminJournalTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
