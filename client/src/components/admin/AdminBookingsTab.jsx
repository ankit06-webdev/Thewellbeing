import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  Clock,
  Video,
  MapPin,
  Search,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  IndianRupee,
  Users,
  FileText,
  Lock,
  Mail,
  Phone,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api from '../../services/api';
import {
  BookingsSkeleton,
  KpiValueSkeleton,
  RefreshProgressBar,
} from './AdminSkeleton';
import { formatTime12Hour, formatTimeRange12Hour } from '../../utils/timeFormat';

const STATUS_BADGES = {
  confirmed: 'bg-sage-100 text-sage-800 border-sage-200',
  completed: 'bg-white text-ink-700 border-ink-900/15',
  awaiting_payment: 'bg-sand text-sage-800 border-sage-200',
  cancelled: 'bg-terracotta-500/10 text-terracotta-500 border-terracotta-500/25',
  expired: 'bg-sand/70 text-ink-500 border-ink-900/10',
};

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const PAGE_SIZE = 10;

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

const getTodayIST = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

function isSessionEndedIST(booking) {
  if (!booking?.bookingDate) return false;
  const endTime = normalizeHHMM(
    booking.slotTime?.endTime || booking.slotTime?.startTime || '23:59'
  );
  if (!HH_MM_REGEX.test(endTime)) return false;
  const endMs = new Date(`${booking.bookingDate}T${endTime}:00+05:30`).getTime();
  return Number.isFinite(endMs) && Date.now() > endMs;
}

function getMeetInactiveReason(booking, effectiveStatus) {
  const status = effectiveStatus || booking?.bookingStatus;
  if (status === 'completed') return 'Session completed — Google Meet link closed.';
  if (status === 'cancelled') return 'Session cancelled — Google Meet link disabled.';
  if (status === 'expired') return 'Hold expired — Google Meet link disabled.';
  if (status === 'awaiting_payment')
    return 'Awaiting payment — Google Meet link opens once confirmed.';
  if (isSessionEndedIST(booking)) return 'Session time has ended — Google Meet link closed.';
  return '';
}

function isMeetLinkActive(booking, effectiveStatus) {
  const status = effectiveStatus || booking?.bookingStatus;
  return (
    booking?.sessionMode === 'online' &&
    status === 'confirmed' &&
    !isSessionEndedIST(booking)
  );
}

function formatCompactDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminBookingsTab() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Filters & pagination
  const [scheduleFilter, setScheduleFilter] = useState('all'); // 'all' | 'today' | 'upcoming'
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Selected booking drawer & local editable drafts keyed by booking._id
  const [selectedId, setSelectedId] = useState(null);
  const [notesDraft, setNotesDraft] = useState({});
  const [meetDraft, setMeetDraft] = useState({});
  const [statusDraft, setStatusDraft] = useState({});
  const [savingNotesId, setSavingNotesId] = useState(null);
  const [savingDetailsId, setSavingDetailsId] = useState(null);
  const [feedbackById, setFeedbackById] = useState({});

  const seedDrafts = useCallback((list) => {
    const nDraft = {};
    const mDraft = {};
    const sDraft = {};
    list.forEach((b) => {
      nDraft[b._id] = b.adminPrivateNotes || '';
      mDraft[b._id] = b.googleMeetLink || '';
      sDraft[b._id] = b.bookingStatus || 'confirmed';
    });
    setNotesDraft(nDraft);
    setMeetDraft(mDraft);
    setStatusDraft(sDraft);
  }, []);

  const fetchBookings = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await api.get('/bookings/admin/all');
      const raw = res.data?.data || res.data || [];
      const list = Array.isArray(raw) ? raw : [];
      setBookings(list);
      seedDrafts(list);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load bookings right now.');
    } finally {
      setRefreshing(false);
    }
  }, [seedDrafts]);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await api.get('/bookings/admin/all');
        if (!active) return;
        const raw = res.data?.data || res.data || [];
        const list = Array.isArray(raw) ? raw : [];
        setBookings(list);
        seedDrafts(list);
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || 'Unable to load bookings right now.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, [seedDrafts]);

  // Lock background scroll cleanly when the booking drawer is open
  useEffect(() => {
    if (!selectedId) return undefined;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !savingDetailsId && !savingNotesId) {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedId, savingDetailsId, savingNotesId]);

  const todayIST = useMemo(() => getTodayIST(), []);

  const stats = useMemo(() => {
    const paidBookings = bookings.filter((b) => b.payment?.status === 'paid');
    const revenue = paidBookings.reduce((sum, b) => sum + (Number(b.payment?.amountINR) || 0), 0);
    const confirmed = bookings.filter((b) => b.bookingStatus === 'confirmed').length;
    const completed = bookings.filter((b) => b.bookingStatus === 'completed').length;
    const online = bookings.filter((b) => b.sessionMode === 'online').length;
    const offline = bookings.filter((b) => b.sessionMode === 'offline').length;
    const todayCount = bookings.filter(
      (b) => b.bookingDate === todayIST && b.bookingStatus === 'confirmed'
    ).length;
    const upcomingCount = bookings.filter(
      (b) => b.bookingDate && b.bookingDate >= todayIST && b.bookingStatus === 'confirmed'
    ).length;
    return {
      revenue,
      confirmed,
      completed,
      online,
      offline,
      total: bookings.length,
      todayCount,
      upcomingCount,
    };
  }, [bookings, todayIST]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (scheduleFilter === 'today') {
        if (b.bookingDate !== todayIST || b.bookingStatus !== 'confirmed') return false;
      } else if (scheduleFilter === 'upcoming') {
        if (!b.bookingDate || b.bookingDate < todayIST || b.bookingStatus !== 'confirmed') {
          return false;
        }
      }
      if (statusFilter !== 'all' && b.bookingStatus !== statusFilter) return false;
      if (dateFilter && b.bookingDate !== dateFilter) return false;
      if (!q) return true;
      return (
        b.client?.fullName?.toLowerCase().includes(q) ||
        b.client?.email?.toLowerCase().includes(q) ||
        b.category?.title?.toLowerCase().includes(q) ||
        b._id?.toLowerCase().includes(q)
      );
    });

    if (scheduleFilter === 'today' || scheduleFilter === 'upcoming') {
      return [...list].sort((a, b) => {
        const keyA = `${a.bookingDate || ''} ${normalizeHHMM(a.slotTime?.startTime)}`;
        const keyB = `${b.bookingDate || ''} ${normalizeHHMM(b.slotTime?.startTime)}`;
        return keyA.localeCompare(keyB);
      });
    }
    return list;
  }, [bookings, scheduleFilter, statusFilter, dateFilter, searchQuery, todayIST]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBookings = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredBookings.slice(start, start + PAGE_SIZE);
  }, [filteredBookings, safePage]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b._id === selectedId) || null,
    [bookings, selectedId]
  );

  const resetPageAnd = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const setRowFeedback = (id, type, message) => {
    setFeedbackById((prev) => ({ ...prev, [id]: { type, message } }));
    window.setTimeout(() => {
      setFeedbackById((prev) => {
        if (prev[id]?.message !== message) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 3500);
  };

  const handleSaveNotes = async (bookingId) => {
    setSavingNotesId(bookingId);
    try {
      const res = await api.patch(`/bookings/admin/${bookingId}/notes`, {
        adminPrivateNotes: notesDraft[bookingId] ?? '',
      });
      const updated = res.data?.data || res.data;
      setBookings((prev) =>
        prev.map((b) =>
          b._id === bookingId
            ? { ...b, adminPrivateNotes: updated?.adminPrivateNotes ?? notesDraft[bookingId] }
            : b
        )
      );
      setRowFeedback(bookingId, 'success', 'Private notes saved.');
    } catch (err) {
      setRowFeedback(
        bookingId,
        'error',
        err.response?.data?.message || 'Failed to save private notes.'
      );
    } finally {
      setSavingNotesId(null);
    }
  };

  const handleSaveDetails = async (bookingId) => {
    const link = (meetDraft[bookingId] || '').trim();
    if (link && !/^https?:\/\//i.test(link)) {
      setRowFeedback(bookingId, 'error', 'Google Meet link must start with https:// or http://');
      return;
    }

    setSavingDetailsId(bookingId);
    try {
      const res = await api.patch(`/bookings/admin/${bookingId}/details`, {
        googleMeetLink: link,
        bookingStatus: statusDraft[bookingId],
      });
      const updated = res.data?.data || res.data;
      setBookings((prev) =>
        prev.map((b) => (b._id === bookingId ? { ...b, ...updated } : b))
      );
      setRowFeedback(bookingId, 'success', 'Booking details & link updated.');
    } catch (err) {
      setRowFeedback(
        bookingId,
        'error',
        err.response?.data?.message || 'Failed to update booking details.'
      );
    } finally {
      setSavingDetailsId(null);
    }
  };

  const hasActiveFilters =
    scheduleFilter !== 'all' || statusFilter !== 'all' || Boolean(dateFilter) || Boolean(searchQuery);

  return (
    <div className="space-y-4">
      {/* Compact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-gold-gradient text-white rounded-2xl px-4 py-3.5 shadow-xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-white/90 uppercase tracking-wider font-semibold">
              Revenue
            </div>
            <div className="font-serif text-xl sm:text-2xl text-white tabular-nums mt-0.5 truncate">
              {loading ? (
                <KpiValueSkeleton light width="w-24" />
              ) : (
                `₹${stats.revenue.toLocaleString('en-IN')}`
              )}
            </div>
          </div>
          <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <IndianRupee className="w-4 h-4 text-white" />
          </span>
        </div>

        <div className="bg-white rounded-2xl px-4 py-3.5 border border-ink-900/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-ink-500 uppercase tracking-wider font-semibold">
              Confirmed
            </div>
            <div className="font-serif text-xl sm:text-2xl text-ink-900 tabular-nums mt-0.5">
              {loading ? <KpiValueSkeleton width="w-10" /> : stats.confirmed}
            </div>
          </div>
          <span className="w-8 h-8 rounded-xl bg-sage-50 border border-sage-200/80 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-sage-700" />
          </span>
        </div>

        <div className="bg-white rounded-2xl px-4 py-3.5 border border-ink-900/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-ink-500 uppercase tracking-wider font-semibold">
              Completed
            </div>
            <div className="font-serif text-xl sm:text-2xl text-ink-900 tabular-nums mt-0.5">
              {loading ? <KpiValueSkeleton width="w-10" /> : stats.completed}
            </div>
          </div>
          <span className="w-8 h-8 rounded-xl bg-sand/70 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-ink-700" />
          </span>
        </div>

        <div className="bg-white rounded-2xl px-4 py-3.5 border border-ink-900/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-ink-500 uppercase tracking-wider font-semibold">
              Online / Clinic
            </div>
            <div className="font-serif text-xl sm:text-2xl text-ink-900 tabular-nums mt-0.5">
              {loading ? (
                <KpiValueSkeleton width="w-16" />
              ) : (
                `${stats.online} / ${stats.offline}`
              )}
            </div>
          </div>
          <span className="w-8 h-8 rounded-xl bg-sage-50 border border-sage-200/80 flex items-center justify-center shrink-0">
            <Video className="w-4 h-4 text-sage-700" />
          </span>
        </div>
      </div>

      {/* Single-Row Compact Filter Toolbar */}
      <div className="bg-white rounded-2xl p-2.5 sm:p-3 border border-ink-900/10 flex flex-col lg:flex-row lg:items-center gap-2.5">
        {/* Segmented Schedule Pills */}
        <div className="inline-flex items-center gap-0.5 p-1 rounded-full bg-sand/70 border border-ink-900/5 shrink-0 self-start lg:self-auto">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'today', label: `Today (${stats.todayCount})` },
            { id: 'upcoming', label: `Upcoming (${stats.upcomingCount})` },
          ].map((pill) => {
            const isActive = scheduleFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => resetPageAnd(setScheduleFilter)(pill.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-ink-900 shadow-xs'
                    : 'text-ink-600 hover:text-ink-900'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Inputs */}
        <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => resetPageAnd(setSearchQuery)(e.target.value)}
              placeholder="Search client, service, ID..."
              className="w-full pl-8.5 pr-3 py-1.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-xs sm:text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => resetPageAnd(setStatusFilter)(e.target.value)}
            aria-label="Filter by status"
            className="px-2.5 py-1.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-xs sm:text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30 shrink-0"
          >
            <option value="all">All Status</option>
            <option value="confirmed">Confirmed</option>
            <option value="awaiting_payment">Awaiting</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => resetPageAnd(setDateFilter)(e.target.value)}
            aria-label="Filter by date"
            className="px-2.5 py-1.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-xs sm:text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30 shrink-0"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setScheduleFilter('all');
                setStatusFilter('all');
                setDateFilter('');
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="text-xs font-semibold text-sage-800 hover:underline px-1.5 cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={fetchBookings}
            disabled={refreshing || loading}
            title="Refresh bookings"
            aria-label="Refresh bookings"
            className="p-2 rounded-xl text-ink-700 bg-alabaster hover:bg-sand border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <RefreshProgressBar active={refreshing} />

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
        >
          <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Dense Bookings Table / Compact Mobile List */}
      {loading ? (
        <BookingsSkeleton count={4} />
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-ink-900/10 text-center space-y-2">
          <CalendarDays className="w-6 h-6 text-sage-700 mx-auto" />
          <h3 className="font-serif text-xl text-ink-900">No bookings match your filters</h3>
          <p className="text-xs sm:text-sm text-ink-500">
            New appointments will appear here as soon as clients book.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-ink-900/10 overflow-hidden">
          {/* Desktop Compact Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-alabaster/70 border-b border-ink-900/10 text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-3">Service</th>
                  <th className="py-2.5 px-3">Date &amp; Time (IST)</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Fee</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-900/8 text-sm">
                {paginatedBookings.map((booking) => {
                  const startTime = normalizeHHMM(booking.slotTime?.startTime);
                  const endTime = normalizeHHMM(booking.slotTime?.endTime);
                  const isOnline = booking.sessionMode === 'online';
                  const badgeStyle =
                    STATUS_BADGES[booking.bookingStatus] || STATUS_BADGES.confirmed;
                  const hasValidMeet =
                    isMeetLinkActive(booking) &&
                    /^https?:\/\//i.test((booking.googleMeetLink || '').trim());

                  return (
                    <tr
                      key={booking._id}
                      onClick={() => setSelectedId(booking._id)}
                      className="hover:bg-alabaster/60 transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 px-4 max-w-[200px]">
                        <div className="font-medium text-ink-900 truncate group-hover:text-sage-800 transition-colors">
                          {booking.client?.fullName || booking.client?.email || 'Client'}
                        </div>
                        {booking.client?.email && booking.client?.fullName && (
                          <div className="text-[11px] text-ink-500 truncate">
                            {booking.client.email}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3 max-w-[190px]">
                        <div className="text-xs font-medium text-ink-800 truncate">
                          {booking.category?.title || 'Therapy Session'}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] text-ink-500 mt-0.5">
                          {isOnline ? (
                            <>
                              <Video className="w-3 h-3 text-sage-700" /> Online
                            </>
                          ) : (
                            <>
                              <MapPin className="w-3 h-3 text-sage-700" /> In-Clinic
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-ink-900 tabular-nums">
                          {formatCompactDate(booking.bookingDate)}
                        </div>
                        <div className="text-[11px] text-ink-500 tabular-nums">
                          {formatTimeRange12Hour(startTime, endTime)}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2.5 py-0.5 rounded-full border capitalize ${badgeStyle}`}
                        >
                          {booking.bookingStatus?.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="text-xs font-semibold text-ink-900 tabular-nums">
                          ₹{Number(booking.payment?.amountINR || 0).toLocaleString('en-IN')}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-ink-500">
                          {booking.payment?.status || 'pending'}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div
                          className="inline-flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {hasValidMeet && (
                            <a
                              href={booking.googleMeetLink.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Join Google Meet"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage-800 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-2.5 py-1 rounded-full transition-colors"
                            >
                              <Video className="w-3 h-3 text-sage-700" />
                              <span>Meet</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedId(booking._id)}
                            className="text-[11px] font-semibold text-ink-700 hover:text-ink-900 bg-white hover:bg-sand/70 border border-ink-900/15 px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                          >
                            Manage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Compact Mobile List */}
          <div className="md:hidden divide-y divide-ink-900/10">
            {paginatedBookings.map((booking) => {
              const startTime = normalizeHHMM(booking.slotTime?.startTime);
              const isOnline = booking.sessionMode === 'online';
              const badgeStyle =
                STATUS_BADGES[booking.bookingStatus] || STATUS_BADGES.confirmed;

              return (
                <button
                  key={booking._id}
                  type="button"
                  onClick={() => setSelectedId(booking._id)}
                  className="w-full px-4 py-3 text-left hover:bg-alabaster/50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink-900 truncate">
                        {booking.client?.fullName || booking.client?.email || 'Client'}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize shrink-0 ${badgeStyle}`}
                      >
                        {booking.bookingStatus?.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-500 flex items-center gap-2 truncate tabular-nums">
                      <span>
                        {formatCompactDate(booking.bookingDate)} · {formatTime12Hour(startTime)}
                      </span>
                      <span>· {isOnline ? 'Online' : 'In-Clinic'}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-semibold text-ink-900 tabular-nums">
                      ₹{Number(booking.payment?.amountINR || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-sage-800 font-medium">Manage →</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="px-4 py-2.5 border-t border-ink-900/10 bg-alabaster/50 flex items-center justify-between gap-3 text-xs text-ink-600">
              <span className="tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredBookings.length)} of{' '}
                {filteredBookings.length}
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-ink-900/10 hover:bg-sand/60 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="px-2 font-medium text-ink-900 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-ink-900/10 hover:bg-sand/60 disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slide-Over Booking Detail Drawer */}
      <AnimatePresence>
        {selectedBooking && (() => {
          const isOnline = selectedBooking.sessionMode === 'online';
          const startTime = normalizeHHMM(selectedBooking.slotTime?.startTime);
          const endTime = normalizeHHMM(selectedBooking.slotTime?.endTime);
          const feedback = feedbackById[selectedBooking._id];
          const draftMeet = (
            meetDraft[selectedBooking._id] ??
            selectedBooking.googleMeetLink ??
            ''
          ).trim();
          const effectiveStatus =
            statusDraft[selectedBooking._id] ?? selectedBooking.bookingStatus;
          const meetIsActive = isMeetLinkActive(selectedBooking, effectiveStatus);
          const meetInactiveReason = getMeetInactiveReason(
            selectedBooking,
            effectiveStatus
          );

          return (
            <motion.div
              key="booking-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => {
                if (
                  e.target === e.currentTarget &&
                  !savingDetailsId &&
                  !savingNotesId
                ) {
                  setSelectedId(null);
                }
              }}
              role="dialog"
              aria-modal="true"
              aria-label="Manage booking details"
              className="fixed inset-0 z-50 bg-ink-900/45 backdrop-blur-xs flex justify-end"
            >
              <motion.aside
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="w-full max-w-lg h-full bg-alabaster shadow-2xl border-l border-ink-900/10 flex flex-col overflow-hidden"
              >
                {/* Sticky Drawer Header */}
                <div className="px-5 py-4 bg-gold-soft-gradient border-b border-sage-200/70 flex items-start justify-between gap-3 shrink-0">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${
                          STATUS_BADGES[selectedBooking.bookingStatus] ||
                          STATUS_BADGES.confirmed
                        }`}
                      >
                        {selectedBooking.bookingStatus?.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-ink-600 font-medium">
                        {isOnline ? 'Online' : 'In-Clinic'}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl text-ink-900 truncate">
                      {selectedBooking.client?.fullName ||
                        selectedBooking.client?.email ||
                        'Client'}
                    </h3>
                    <div className="text-xs text-ink-600 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                      <span>{selectedBooking.category?.title || 'Therapy Session'}</span>
                      <span>· {formatCompactDate(selectedBooking.bookingDate)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-sage-700" />
                        {formatTimeRange12Hour(startTime, endTime)} IST
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    disabled={Boolean(savingDetailsId || savingNotesId)}
                    aria-label="Close drawer"
                    className="p-2 rounded-full text-ink-500 hover:text-ink-900 hover:bg-white/70 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Scrollable Drawer Body */}
                <div className="p-5 overflow-y-auto space-y-4 flex-1">
                  {feedback && (
                    <div
                      className={`text-xs font-medium px-3.5 py-2.5 rounded-xl border ${
                        feedback.type === 'success'
                          ? 'bg-sage-50 text-sage-800 border-sage-200'
                          : 'bg-terracotta-500/10 text-terracotta-500 border-terracotta-500/30'
                      }`}
                    >
                      {feedback.message}
                    </div>
                  )}

                  {/* Session Management */}
                  <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      Session Management
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-700 mb-1">
                        Booking Status
                      </label>
                      <select
                        value={statusDraft[selectedBooking._id] ?? selectedBooking.bookingStatus}
                        onChange={(e) =>
                          setStatusDraft((prev) => ({
                            ...prev,
                            [selectedBooking._id]: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                      >
                        <option value="awaiting_payment">Awaiting Payment</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>

                    {isOnline && (
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-ink-700">
                          Google Meet Link {meetIsActive ? '(visible in Client Portal)' : '(closed)'}
                        </label>
                        {meetIsActive ? (
                          <>
                            <input
                              type="url"
                              value={meetDraft[selectedBooking._id] ?? ''}
                              onChange={(e) =>
                                setMeetDraft((prev) => ({
                                  ...prev,
                                  [selectedBooking._id]: e.target.value,
                                }))
                              }
                              placeholder="https://meet.google.com/xxx-xxxx-xxx"
                              className="w-full px-3 py-2 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                            />
                            {/^https?:\/\//i.test(draftMeet) && (
                              <a
                                href={draftMeet}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-800 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-3.5 py-2 rounded-full transition-colors"
                              >
                                <Video className="w-3.5 h-3.5 text-sage-700" />
                                <span>Join Google Meet</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-sand/50 border border-ink-900/10 text-xs text-ink-600">
                            <Lock className="w-3.5 h-3.5 text-ink-500 shrink-0" />
                            <span>{meetInactiveReason}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={savingDetailsId === selectedBooking._id}
                      onClick={() => handleSaveDetails(selectedBooking._id)}
                      className="inline-flex items-center gap-1.5 bg-gold-gradient bg-gold-gradient-hover text-white text-xs font-semibold px-4 py-2 rounded-full transition shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      {savingDetailsId === selectedBooking._id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Save Status &amp; Link</span>
                    </button>
                  </div>

                  {/* Private Clinical Notes */}
                  <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                      <Lock className="w-3.5 h-3.5 text-terracotta-500" />
                      <span>Private Clinical Notes</span>
                    </div>
                    <textarea
                      rows={3}
                      value={notesDraft[selectedBooking._id] ?? ''}
                      onChange={(e) =>
                        setNotesDraft((prev) => ({
                          ...prev,
                          [selectedBooking._id]: e.target.value,
                        }))
                      }
                      placeholder="Private therapist notes (never visible to the client)..."
                      className="w-full p-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                    />
                    <button
                      type="button"
                      disabled={savingNotesId === selectedBooking._id}
                      onClick={() => handleSaveNotes(selectedBooking._id)}
                      className="inline-flex items-center gap-1.5 bg-ink-900 hover:bg-ink-700 text-white text-xs font-semibold px-4 py-2 rounded-full transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {savingNotesId === selectedBooking._id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Save Notes</span>
                    </button>
                  </div>

                  {/* Client Contact & Payment */}
                  <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2 text-xs">
                    <div className="font-semibold uppercase tracking-wider text-ink-500 text-[11px]">
                      Client Contact &amp; Payment
                    </div>
                    <div className="flex items-center gap-2 text-ink-800">
                      <Mail className="w-3.5 h-3.5 text-sage-700" />
                      <span>{selectedBooking.client?.email || '—'}</span>
                    </div>
                    {selectedBooking.client?.phone && (
                      <div className="flex items-center gap-2 text-ink-800">
                        <Phone className="w-3.5 h-3.5 text-sage-700" />
                        <span>{selectedBooking.client.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t border-ink-900/5 text-xs">
                      <span className="text-ink-500">Fee ({selectedBooking.payment?.status || 'pending'})</span>
                      <span className="font-semibold text-ink-900 tabular-nums">
                        ₹{Number(selectedBooking.payment?.amountINR || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-500 font-mono break-all">
                      Ref: {selectedBooking._id}
                      {selectedBooking.payment?.paymentId
                        ? ` · Pay: ${selectedBooking.payment.paymentId}`
                        : ''}
                    </div>
                  </div>

                  {/* Intake Responses */}
                  <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2.5 text-xs">
                    <div className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-ink-500 text-[11px]">
                      <FileText className="w-3.5 h-3.5 text-sage-700" />
                      <span>Intake Responses</span>
                    </div>
                    {selectedBooking.intakeResponses?.length > 0 ? (
                      selectedBooking.intakeResponses.map((item, idx) => (
                        <div key={item._id || idx} className="space-y-0.5">
                          <div className="font-medium text-ink-900">{item.questionText}</div>
                          <div className="text-ink-600 leading-relaxed">{item.answer}</div>
                        </div>
                      ))
                    ) : (
                      <p className="text-ink-500">No intake responses provided.</p>
                    )}
                  </div>
                </div>
              </motion.aside>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
