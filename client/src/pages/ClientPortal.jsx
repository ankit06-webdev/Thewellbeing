import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { pageStagger, fadeUpItem, cardStagger, cardItem } from '../utils/motionPresets';
import {
  CalendarDays,
  Clock,
  Video,
  MapPin,
  ExternalLink,
  ReceiptText,
  ChevronDown,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  ArrowRight,
  Copy,
  Check,
  Mail,
  Loader2,
  FileText,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatTime12Hour, formatTimeRange12Hour } from '../utils/timeFormat';

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MEET_JOIN_WINDOW_MINUTES = 10;
const MEET_JOIN_WINDOW_MS = MEET_JOIN_WINDOW_MINUTES * 60 * 1000;

function getMeetWindowState(booking, nowMs) {
  const dateStr = booking?.bookingDate;
  const start = normalizeHHMM(booking?.slotTime?.startTime || '');
  const end = normalizeHHMM(booking?.slotTime?.endTime || '');
  if (!dateStr || !HH_MM_REGEX.test(start) || !HH_MM_REGEX.test(end)) {
    return { isOpen: false, isEnded: false, opensAtLabel: '', minutesUntilOpen: null };
  }

  const startMs = new Date(`${dateStr}T${start}:00+05:30`).getTime();
  const endMs = new Date(`${dateStr}T${end}:00+05:30`).getTime();
  const serverOpensAtMs = booking?.meetOpensAt ? new Date(booking.meetOpensAt).getTime() : NaN;
  const opensAtMs = Number.isFinite(serverOpensAtMs)
    ? serverOpensAtMs
    : startMs - MEET_JOIN_WINDOW_MS;

  const isEnded = nowMs > endMs;
  const isOpen = nowMs >= opensAtMs && !isEnded;
  const opensAtDate = new Date(opensAtMs);
  const opensAtLabel = Number.isNaN(opensAtDate.getTime())
    ? ''
    : opensAtDate.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
  const minutesUntilOpen = opensAtMs > nowMs ? Math.ceil((opensAtMs - nowMs) / 60000) : 0;

  return { isOpen, isEnded, opensAtLabel, minutesUntilOpen };
}

const STATUS_STYLES = {
  confirmed: {
    label: 'Confirmed',
    className: 'bg-sage-100 text-sage-800 border-sage-200',
  },
  completed: {
    label: 'Completed',
    className: 'bg-sand text-ink-700 border-ink-900/10',
  },
  awaiting_payment: {
    label: 'Awaiting Payment',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-terracotta-500/10 text-terracotta-500 border-terracotta-500/25',
  },
  expired: {
    label: 'Hold Expired',
    className: 'bg-sand text-ink-500 border-ink-900/10',
  },
};

const PAYMENT_STYLES = {
  paid: 'text-sage-800 bg-sage-50 border-sage-200',
  pending: 'text-amber-800 bg-amber-50 border-amber-200',
  failed: 'text-terracotta-500 bg-terracotta-500/10 border-terracotta-500/25',
  refunded: 'text-ink-700 bg-sand/70 border-ink-900/10',
};

function normalizeHHMM(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (HH_MM_REGEX.test(trimmed)) return trimmed;
  const parts = trimmed.split(':');
  if (parts.length === 2) {
    const candidate = `${String(parseInt(parts[0], 10)).padStart(2, '0')}:${String(
      parseInt(parts[1], 10)
    ).padStart(2, '0')}`;
    if (HH_MM_REGEX.test(candidate)) return candidate;
  }
  return trimmed;
}

function getBookingEndTimestampIST(booking) {
  const dateStr = booking?.bookingDate;
  const end = normalizeHHMM(booking?.slotTime?.endTime || booking?.slotTime?.startTime || '23:59');
  if (!dateStr || !HH_MM_REGEX.test(end)) return 0;
  const parsed = new Date(`${dateStr}T${end}:00+05:30`).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDate(dateStr) {
  if (!dateStr) return 'Date unavailable';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getHoursUntilSessionIST(booking) {
  const dateStr = booking?.bookingDate;
  const start = normalizeHHMM(booking?.slotTime?.startTime || '00:00');
  if (!dateStr || !HH_MM_REGEX.test(start)) return null;
  const startMs = new Date(`${dateStr}T${start}:00+05:30`).getTime();
  if (Number.isNaN(startMs)) return null;
  return (startMs - Date.now()) / (1000 * 60 * 60);
}

function safeBucketBookings(bookings) {
  const nowMs = Date.now();
  const upcoming = [];
  const pending = [];
  const past = [];

  bookings.forEach((b) => {
    if (b.bookingStatus === 'awaiting_payment') {
      const lockMs = b.lockExpiresAt ? new Date(b.lockExpiresAt).getTime() : 0;
      if (lockMs > nowMs) {
        pending.push(b);
      } else {
        past.push({ ...b, _expiredHold: true });
      }
      return;
    }

    if (
      b.bookingStatus === 'cancelled' ||
      b.bookingStatus === 'completed' ||
      b.bookingStatus === 'expired'
    ) {
      past.push(b);
      return;
    }

    const endMs = getBookingEndTimestampIST(b);
    if (b.bookingStatus === 'confirmed' && endMs >= nowMs) {
      upcoming.push(b);
    } else {
      past.push(b);
    }
  });

  // Sort upcoming soonest first
  upcoming.sort((a, b) => getBookingEndTimestampIST(a) - getBookingEndTimestampIST(b));
  return { upcoming, pending, past };
}

export default function ClientPortal() {
  const { user, dbUser } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [clinicSettings, setClinicSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('upcoming');
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const autoRefetchedIdsRef = useRef(new Set());

  const loadPortalData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const [bookingsRes, settingsRes] = await Promise.allSettled([
        api.get('/bookings/my-bookings'),
        api.get('/clinic-settings'),
      ]);

      if (bookingsRes.status === 'fulfilled') {
        const raw = bookingsRes.value.data?.data || bookingsRes.value.data || [];
        setBookings(Array.isArray(raw) ? raw : []);
      } else {
        const msg =
          bookingsRes.reason?.response?.data?.message ||
          'Unable to load your sessions right now. Please try again.';
        setError(msg);
      }

      if (settingsRes.status === 'fulfilled') {
        setClinicSettings(settingsRes.value.data?.data || settingsRes.value.data || null);
      }
    } catch (err) {
      console.error(err);
      setError('Something went wrong while loading your Client Portal.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      try {
        const [bookingsRes, settingsRes] = await Promise.allSettled([
          api.get('/bookings/my-bookings'),
          api.get('/clinic-settings'),
        ]);
        if (!active) return;

        if (bookingsRes.status === 'fulfilled') {
          const raw = bookingsRes.value.data?.data || bookingsRes.value.data || [];
          setBookings(Array.isArray(raw) ? raw : []);
        } else {
          const msg =
            bookingsRes.reason?.response?.data?.message ||
            'Unable to load your sessions right now. Please try again.';
          setError(msg);
        }

        if (settingsRes.status === 'fulfilled') {
          setClinicSettings(settingsRes.value.data?.data || settingsRes.value.data || null);
        }
      } catch (err) {
        console.error(err);
        if (active) setError('Something went wrong while loading your Client Portal.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchInitial();
    return () => {
      active = false;
    };
  }, []);

  // Refresh clock every 15s so the 10-minute Google Meet window unlocks live without manual reload
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const shouldRefetch = bookings.some((b) => {
      if (b.sessionMode !== 'online' || b.bookingStatus !== 'confirmed') return false;
      if (b.googleMeetLink || autoRefetchedIdsRef.current.has(b._id)) return false;
      if (b.hasMeetLinkAssigned === false) return false;
      const win = getMeetWindowState(b, nowMs);
      if (win.isOpen) {
        autoRefetchedIdsRef.current.add(b._id);
        return true;
      }
      return false;
    });
    if (shouldRefetch) {
      loadPortalData(true);
    }
  }, [bookings, nowMs, loadPortalData]);

  const { upcoming, pending, past } = useMemo(() => safeBucketBookings(bookings), [bookings]);

  const displayedBookings = useMemo(() => {
    if (activeTab === 'upcoming') return upcoming;
    if (activeTab === 'pending') return pending;
    return past;
  }, [activeTab, upcoming, pending, past]);

  const handleCopyRef = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const displayName =
    dbUser?.fullName || user?.displayName || user?.email?.split('@')[0] || 'Client';
  const clinicAddress = clinicSettings?.clinicAddress;

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
    ...(pending.length > 0 ? [{ id: 'pending', label: 'Pending Payment', count: pending.length }] : []),
    { id: 'past', label: 'Past & Receipts', count: past.length },
  ];

  const completedCount = past.filter(
    (b) => b.bookingStatus === 'completed' || (b.bookingStatus === 'confirmed' && !b._expiredHold)
  ).length;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      {/* Header Banner */}
      <motion.div
        variants={pageStagger}
        initial="hidden"
        animate="visible"
        className="bg-white rounded-3xl p-6 sm:p-8 border border-ink-900/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5"
      >
        <div className="space-y-1.5">
          <motion.div
            variants={fadeUpItem}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-sage-700"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private Client Portal</span>
          </motion.div>
          <motion.h1
            variants={fadeUpItem}
            className="font-serif text-3xl sm:text-4xl text-ink-900"
          >
            Welcome back, {displayName}
          </motion.h1>
          <motion.p variants={fadeUpItem} className="text-sm text-ink-500">
            View your upcoming appointments, meeting links, clinic directions, and session receipts.
          </motion.p>
        </div>

        <motion.div
          variants={fadeUpItem}
          className="flex flex-wrap items-center gap-2.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => loadPortalData(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 bg-alabaster hover:bg-sand px-4 py-2.5 rounded-full border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/book"
            className="group inline-flex items-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium px-5 py-2.5 rounded-full transition-colors shadow-sm"
          >
            <span>Book Session</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
      </motion.div>

      {/* Quick Summary Stats */}
      <motion.div
        variants={cardStagger}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        {[
          { label: 'Upcoming Sessions', value: upcoming.length, accent: 'text-sage-800 bg-sage-50 border-sage-200' },
          { label: 'Completed Sessions', value: completedCount, accent: 'text-ink-900 bg-white border-ink-900/10' },
          { label: 'Total Bookings', value: bookings.length, accent: 'text-ink-900 bg-white border-ink-900/10' },
        ].map((stat) => (
          <motion.div
            key={stat.label}
            variants={cardItem}
            className={`rounded-2xl p-5 border shadow-xs ${stat.accent}`}
          >
            <div className="text-xs font-medium uppercase tracking-wider text-ink-500">
              {stat.label}
            </div>
            <div className="font-serif text-3xl mt-1">{loading ? '—' : stat.value}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-900/10 pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-sage-700 text-white shadow-sm'
                  : 'bg-white text-ink-700 hover:bg-sand/70 border border-ink-900/10'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-white/20 text-white' : 'bg-alabaster text-ink-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="flex items-start gap-2.5 p-4 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
          >
            <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-ink-500">
          <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
          <span>Loading your sessions...</span>
        </div>
      ) : displayedBookings.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 sm:p-12 border border-ink-900/10 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-sage-50 text-sage-700 mx-auto flex items-center justify-center">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-serif text-2xl text-ink-900">
              {activeTab === 'upcoming'
                ? 'No upcoming sessions yet'
                : activeTab === 'pending'
                ? 'No pending payments'
                : 'No past sessions yet'}
            </h2>
            <p className="text-sm text-ink-500 max-w-md mx-auto">
              {activeTab === 'upcoming'
                ? 'Whenever you feel ready, pick a live slot for an online or in-clinic session.'
                : 'Completed appointments and payment receipts will appear here.'}
            </p>
          </div>
          {activeTab === 'upcoming' && (
            <Link
              to="/book"
              className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium px-6 py-3 rounded-full transition-colors shadow-sm"
            >
              <span>Book Your Session</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedBookings.map((booking) => {
            const isExpanded = expandedId === booking._id;
            const statusCfg = booking._expiredHold
              ? { label: 'Hold Expired', className: 'bg-sand text-ink-500 border-ink-900/10' }
              : STATUS_STYLES[booking.bookingStatus] || STATUS_STYLES.confirmed;
            const paymentStatus = booking.payment?.status || 'pending';
            const paymentBadge = PAYMENT_STYLES[paymentStatus] || PAYMENT_STYLES.pending;
            const startTime = normalizeHHMM(booking.slotTime?.startTime);
            const endTime = normalizeHHMM(booking.slotTime?.endTime);
            const isOnline = booking.sessionMode === 'online';
            const hoursUntil = getHoursUntilSessionIST(booking);
            const canRequestReschedule =
              booking.bookingStatus === 'confirmed' && hoursUntil !== null && hoursUntil > 24;
            const hasMeetLink = Boolean(booking.googleMeetLink && booking.googleMeetLink.trim());
            const meetWindow = isOnline ? getMeetWindowState(booking, nowMs) : null;
            const canJoinMeetNow = isOnline && hasMeetLink && meetWindow?.isOpen;
            const rescheduleMailto = `mailto:?subject=${encodeURIComponent(
              `Reschedule Request — Ref ${booking._id}`
            )}&body=${encodeURIComponent(
              `Hello,\n\nI would like to request a reschedule for my upcoming session:\n- Service: ${
                booking.category?.title || 'Therapy Session'
              }\n- Current Date: ${booking.bookingDate} (${formatTimeRange12Hour(
                startTime,
                endTime
              )} IST)\n- Reference ID: ${
                booking._id
              }\n\nPreferred alternative dates/times:\n`
            )}`;

            return (
              <motion.article
                key={booking._id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl border border-ink-900/10 shadow-xs overflow-hidden"
              >
                <div className="p-5 sm:p-6 space-y-4">
                  {/* Top Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${statusCfg.className}`}
                        >
                          {statusCfg.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-600 bg-alabaster px-2.5 py-0.5 rounded-full border border-ink-900/10">
                          {isOnline ? (
                            <>
                              <Video className="w-3 h-3 text-sage-700" /> Online
                            </>
                          ) : (
                            <>
                              <MapPin className="w-3 h-3 text-sage-700" /> In-Clinic
                            </>
                          )}
                        </span>
                        {booking.category?.durationMinutes && (
                          <span className="text-[11px] text-ink-500">
                            {booking.category.durationMinutes} mins
                          </span>
                        )}
                      </div>
                      <h2 className="font-serif text-xl sm:text-2xl text-ink-900">
                        {booking.category?.title || 'Therapy Consultation'}
                      </h2>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="text-base font-semibold text-ink-900">
                        ₹{Number(booking.payment?.amountINR || booking.category?.priceINR || 0).toLocaleString('en-IN')}
                      </div>
                      <span
                        className={`inline-block mt-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${paymentBadge}`}
                      >
                        {paymentStatus}
                      </span>
                    </div>
                  </div>

                  {/* Date & Time Row */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-700">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="w-4 h-4 text-sage-700" />
                      {formatDate(booking.bookingDate)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-sage-700" />
                      {formatTimeRange12Hour(startTime, endTime)} IST
                    </span>
                  </div>

                  {/* Session Location / Google Meet Action Bar */}
                  {booking.bookingStatus === 'confirmed' && activeTab === 'upcoming' && (
                    <div className="bg-alabaster rounded-2xl p-4 border border-ink-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {isOnline ? (
                        canJoinMeetNow ? (
                          <>
                            <div className="text-xs text-ink-700">
                              <div className="font-semibold text-ink-900 mb-0.5">
                                Online Session Link Ready
                              </div>
                              <span>
                                Join quietly a few minutes before {formatTime12Hour(startTime)} IST.
                              </span>
                            </div>
                            <a
                              href={booking.googleMeetLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white text-xs sm:text-sm font-medium px-4 py-2.5 rounded-full transition-colors shadow-xs shrink-0"
                            >
                              <Video className="w-4 h-4" />
                              <span>Join Google Meet</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </>
                        ) : meetWindow && !meetWindow.isOpen && !meetWindow.isEnded ? (
                          <div className="text-xs text-ink-700 flex items-start gap-2">
                            <Clock className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-ink-900">
                                Join link unlocks {MEET_JOIN_WINDOW_MINUTES} minutes before your session
                              </strong>
                              {meetWindow.opensAtLabel ? ` (${meetWindow.opensAtLabel} IST).` : '.'}
                              {meetWindow.minutesUntilOpen <= 60 && meetWindow.minutesUntilOpen > 0
                                ? ` Opens in ${meetWindow.minutesUntilOpen} min.`
                                : ''}
                            </span>
                          </div>
                        ) : (
                          <div className="text-xs text-ink-700 flex items-start gap-2">
                            <Video className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
                            <span>
                              {meetWindow?.isEnded
                                ? 'This session has ended, so the Google Meet link is now closed.'
                                : 'Your Google Meet link will appear here 10 minutes before the session and will also be included in your reminder email.'}
                            </span>
                          </div>
                        )
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                          <div className="text-xs text-ink-700 leading-relaxed">
                            <div className="font-semibold text-ink-900 mb-0.5">
                              In-Clinic Appointment
                            </div>
                            <span>
                              {clinicAddress?.fullAddress
                                ? `${clinicAddress.fullAddress}${clinicAddress.city ? `, ${clinicAddress.city}` : ''}`
                                : 'Clinic address will be shared in your confirmation email.'}
                              {clinicAddress?.landmark ? ` · Landmark: ${clinicAddress.landmark}` : ''}
                            </span>
                          </div>
                          {clinicAddress?.googleMapsUrl && (
                            <a
                              href={clinicAddress.googleMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-sand text-ink-900 border border-ink-900/15 text-xs font-medium px-4 py-2 rounded-full transition-colors shrink-0"
                            >
                              <MapPin className="w-3.5 h-3.5 text-sage-700" />
                              <span>Open Maps</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-ink-900/5">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : booking._id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-700 hover:text-sage-800 cursor-pointer"
                      >
                        <ReceiptText className="w-3.5 h-3.5" />
                        <span>{isExpanded ? 'Hide Details & Receipt' : 'View Details & Receipt'}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {canRequestReschedule && (
                        <a
                          href={rescheduleMailto}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600 hover:text-ink-900"
                        >
                          <Mail className="w-3.5 h-3.5 text-sage-700" />
                          <span>Request Reschedule</span>
                        </a>
                      )}
                    </div>

                    {booking.bookingStatus === 'confirmed' &&
                      activeTab === 'upcoming' &&
                      hoursUntil !== null &&
                      hoursUntil <= 24 && (
                        <span className="text-[11px] text-ink-500">
                          Reschedule requests close 24h before session.
                        </span>
                      )}

                    {booking.bookingStatus === 'awaiting_payment' && !booking._expiredHold && (
                      <Link
                        to="/book"
                        state={{ categoryId: booking.category?._id }}
                        className="text-xs font-semibold text-amber-800 underline underline-offset-2"
                      >
                        Continue booking →
                      </Link>
                    )}
                  </div>
                </div>

                {/* Expandable Details & Receipt */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-t border-ink-900/10 bg-alabaster/60"
                    >
                      <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                        {/* Payment Receipt */}
                        <div className="space-y-2.5">
                          <div className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-ink-500">
                            <ReceiptText className="w-3.5 h-3.5 text-sage-700" />
                            <span>Payment Receipt</span>
                          </div>
                          <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-ink-500">Booking Ref</span>
                              <button
                                type="button"
                                onClick={() => handleCopyRef(booking._id)}
                                className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-900 hover:text-sage-700 cursor-pointer"
                              >
                                <span>{booking._id.slice(-8)}</span>
                                {copiedId === booking._id ? (
                                  <Check className="w-3 h-3 text-sage-700" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-ink-500">Payment ID</span>
                              <span className="font-mono text-[11px] text-ink-900">
                                {booking.payment?.paymentId || '—'}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-ink-500">Order ID</span>
                              <span className="font-mono text-[11px] text-ink-900">
                                {booking.payment?.orderId || '—'}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-ink-500">Paid On</span>
                              <span className="text-ink-900">
                                {formatDateTime(booking.payment?.paidAt)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 pt-2 border-t border-ink-900/10 font-semibold text-ink-900">
                              <span>Total</span>
                              <span>
                                ₹{Number(booking.payment?.amountINR || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Submitted Confidential Intake */}
                        <div className="space-y-2.5">
                          <div className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-ink-500">
                            <FileText className="w-3.5 h-3.5 text-sage-700" />
                            <span>Your Intake Note</span>
                          </div>
                          <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-3">
                            {booking.intakeResponses?.length > 0 ? (
                              booking.intakeResponses.map((item, idx) => (
                                <div key={item._id || idx} className="space-y-0.5">
                                  <div className="font-medium text-ink-900">
                                    {item.questionText}
                                  </div>
                                  <div className="text-ink-600 leading-relaxed">{item.answer}</div>
                                </div>
                              ))
                            ) : (
                              <p className="text-ink-500">No intake note submitted.</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
