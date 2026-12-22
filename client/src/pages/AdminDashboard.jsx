import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarDays,
  Layers,
  Settings,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import AdminBookingsTab from '../components/admin/AdminBookingsTab';
import AdminServicesTab from '../components/admin/AdminServicesTab';
import { useAuth } from '../context/AuthContext';

const TABS = [
  { id: 'bookings', label: 'Bookings & Analytics', Icon: CalendarDays, ready: true },
  { id: 'services', label: 'Services', Icon: Layers, ready: true },
  { id: 'settings', label: 'Clinic Settings', Icon: Settings, ready: false },
  { id: 'journal', label: 'Journal CMS', Icon: BookOpen, ready: false },
];

export default function AdminDashboard() {
  const { dbUser, user } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings');

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-7">
      {/* Admin Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-sage-700">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Dashboard &amp; CMS</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-ink-900">
            Clinic Operations
          </h1>
          <p className="text-sm text-ink-500">
            Signed in as {dbUser?.fullName || user?.email || 'Admin'}. Manage appointments, private notes, services, and settings.
          </p>
        </div>
      </motion.div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-ink-900/10">
        {TABS.map(({ id, label, Icon, ready }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-sage-700 text-white shadow-sm'
                  : 'bg-white text-ink-700 border border-ink-900/10 hover:bg-sand/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {!ready && (
                <span
                  className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full ${
                    isActive ? 'bg-white/20 text-white' : 'bg-sand text-ink-500'
                  }`}
                >
                  Next
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'bookings' ? (
        <AdminBookingsTab />
      ) : activeTab === 'services' ? (
        <AdminServicesTab />
      ) : (
        <div className="bg-white rounded-3xl p-12 border border-ink-900/10 text-center space-y-2">
          <currentTab.Icon className="w-8 h-8 text-sage-700 mx-auto" />
          <h2 className="font-serif text-2xl text-ink-900">{currentTab.label}</h2>
          <p className="text-sm text-ink-500 max-w-md mx-auto">
            Ready to build this tab next once you review the Bookings &amp; Analytics tab.
          </p>
        </div>
      )}
    </section>
  );
}
