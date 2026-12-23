import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  Clock,
  Video,
  MapPin,
  Search,
  RefreshCw,
  ChevronDown,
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
} from 'lucide-react';
import api from '../../services/api';

const STATUS_BADGES = {
  confirmed: 'bg-sage-100 text-sage-800 border-sage-200',
  completed: 'bg-sand text-ink-700 border-ink-900/10',
  awaiting_payment: 'bg-amber-50 text-amber-800 border-amber-200',
  cancelled: 'bg-terracotta-500/10 text-terracotta-500 border-terracotta-500/25',
};

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

function formatReadableDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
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

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Expanded row & local editable drafts keyed by booking._id
  const [expandedId, setExpandedId] = useState(null);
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

  // Live analytics derived from real booking records
  const stats = useMemo(() => {
    const paidBookings = bookings.filter((b) => b.payment?.status === 'paid');
    const revenue = paidBookings.reduce((sum, b) => sum + (Number(b.payment?.amountINR) || 0), 0);
    const confirmed = bookings.filter((b) => b.bookingStatus === 'confirmed').length;
    const completed = bookings.filter((b) => b.bookingStatus === 'completed').length;
    const online = bookings.filter((b) => b.sessionMode === 'online').length;
    const offline = bookings.filter((b) => b.sessionMode === 'offline').length;
    return { revenue, confirmed, completed, online, offline, total: bookings.length };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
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
  }, [bookings, statusFilter, dateFilter, searchQuery]);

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

  return (
    <div className="space-y-6">
      {/* Live Analytics KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden bg-gradient-to-br from-sage-800 to-sage-700 text-alabaster rounded-3xl p-5 shadow-sm hover:shadow-md transition-shadow space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-sage-100 uppercase tracking-wider font-semibold">
              Total Revenue
            </span>
            <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4 text-white" />
            </span>
          </div>
          <div className="font-serif text-2xl sm:text-3xl text-white">
            {loading ? '—' : `₹${stats.revenue.toLocaleString('en-IN')}`}
          </div>
          <div className="text-[11px] text-sage-100/80">Paid bookings only</div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-ink-900/10 shadow-xs hover:border-sage-600/35 hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">
              Confirmed
            </span>
            <span className="w-8 h-8 rounded-xl bg-sage-50 border border-sage-200/80 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-sage-700" />
            </span>
          </div>
          <div className="font-serif text-2xl sm:text-3xl text-ink-900">
            {loading ? '—' : stats.confirmed}
          </div>
          <div className="text-[11px] text-ink-500">Active upcoming &amp; open</div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-ink-900/10 shadow-xs hover:border-sage-600/35 hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">
              Completed
            </span>
            <span className="w-8 h-8 rounded-xl bg-sand/70 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-ink-700" />
            </span>
          </div>
          <div className="font-serif text-2xl sm:text-3xl text-ink-900">
            {loading ? '—' : stats.completed}
          </div>
          <div className="text-[11px] text-ink-500">Total records: {loading ? '—' : stats.total}</div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-ink-900/10 shadow-xs hover:border-sage-600/35 hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">
              Format Split
            </span>
            <span className="w-8 h-8 rounded-xl bg-terracotta-500/10 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4 text-terracotta-500" />
            </span>
          </div>
          <div className="font-serif text-2xl sm:text-3xl text-ink-900">
            {loading ? '—' : `${stats.online} / ${stats.offline}`}
          </div>
          <div className="text-[11px] text-ink-500">Online / In-Clinic</div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-ink-900/10 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client, email, service, ID..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="awaiting_payment">Awaiting Payment</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
          />

          {(statusFilter !== 'all' || dateFilter || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setDateFilter('');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-sage-700 hover:underline px-2 cursor-pointer self-center"
            >
              Clear
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={fetchBookings}
          disabled={refreshing || loading}
          className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-ink-700 bg-alabaster hover:bg-sand px-4 py-2.5 rounded-full border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
        >
          <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Bookings List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-ink-500">
          <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
          <span>Loading bookings...</span>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-ink-900/10 text-center space-y-2">
          <CalendarDays className="w-7 h-7 text-sage-700 mx-auto" />
          <h3 className="font-serif text-xl text-ink-900">No bookings match your filters</h3>
          <p className="text-sm text-ink-500">
            New appointments will appear here as soon as clients book.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredBookings.map((booking) => {
            const isExpanded = expandedId === booking._id;
            const startTime = normalizeHHMM(booking.slotTime?.startTime);
            const endTime = normalizeHHMM(booking.slotTime?.endTime);
            const isOnline = booking.sessionMode === 'online';
            const badgeStyle = STATUS_BADGES[booking.bookingStatus] || STATUS_BADGES.confirmed;
            const feedback = feedbackById[booking._id];

            return (
              <article
                key={booking._id}
                className="bg-white rounded-2xl border border-ink-900/10 shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : booking._id)}
                  aria-expanded={isExpanded}
                  className="w-full p-5 text-left hover:bg-alabaster/45 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border capitalize ${badgeStyle}`}
                      >
                        {booking.bookingStatus?.replace('_', ' ')}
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
                      {isOnline && booking.googleMeetLink && (
                        <span className="text-[10px] font-semibold text-sage-800 bg-sage-50 border border-sage-200 px-2 py-0.5 rounded-full">
                          Meet Link Set
                        </span>
                      )}
                    </div>

                    <div className="font-serif text-lg sm:text-xl text-ink-900 truncate">
                      {booking.client?.fullName || booking.client?.email || 'Client'}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-600">
                      <span>{booking.category?.title || 'Therapy Session'}</span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-sage-700" />
                        {formatReadableDate(booking.bookingDate)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-sage-700" />
                        {startTime} – {endTime} IST
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                    <div className="text-left md:text-right">
                      <div className="text-sm font-semibold text-ink-900">
                        ₹{Number(booking.payment?.amountINR || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] uppercase tracking-wider text-ink-500">
                        {booking.payment?.status || 'pending'}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-ink-500 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-sage-700' : ''
                      }`}
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-t border-ink-900/10 bg-alabaster/55"
                    >
                      <div className="p-5 sm:p-6 space-y-5">
                        {feedback && (
                          <div
                            className={`text-xs font-medium px-3.5 py-2 rounded-xl border ${
                              feedback.type === 'success'
                                ? 'bg-sage-50 text-sage-800 border-sage-200'
                                : 'bg-terracotta-500/10 text-terracotta-500 border-terracotta-500/30'
                            }`}
                          >
                            {feedback.message}
                          </div>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                          {/* Client Contact & Intake */}
                          <div className="space-y-4">
                            <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2 text-xs">
                              <div className="font-semibold uppercase tracking-wider text-ink-500">
                                Client Contact
                              </div>
                              <div className="flex items-center gap-2 text-ink-800">
                                <Mail className="w-3.5 h-3.5 text-sage-700" />
                                <span>{booking.client?.email || '—'}</span>
                              </div>
                              {booking.client?.phone && (
                                <div className="flex items-center gap-2 text-ink-800">
                                  <Phone className="w-3.5 h-3.5 text-sage-700" />
                                  <span>{booking.client.phone}</span>
                                </div>
                              )}
                              <div className="pt-2 border-t border-ink-900/5 text-[11px] text-ink-500 font-mono">
                                Ref: {booking._id}
                                {booking.payment?.paymentId ? ` · Pay: ${booking.payment.paymentId}` : ''}
                              </div>
                            </div>

                            <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2.5 text-xs">
                              <div className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-ink-500">
                                <FileText className="w-3.5 h-3.5 text-sage-700" />
                                <span>Intake Responses</span>
                              </div>
                              {booking.intakeResponses?.length > 0 ? (
                                booking.intakeResponses.map((item, idx) => (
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

                          {/* Status, Google Meet Link & Private Clinical Notes */}
                          <div className="space-y-4">
                            <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-3">
                              <div className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                                Session Management
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-ink-700 mb-1">
                                  Booking Status
                                </label>
                                <select
                                  value={statusDraft[booking._id] ?? booking.bookingStatus}
                                  onChange={(e) =>
                                    setStatusDraft((prev) => ({
                                      ...prev,
                                      [booking._id]: e.target.value,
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
                                <div>
                                  <label className="block text-xs font-medium text-ink-700 mb-1">
                                    Google Meet Link (visible in Client Portal)
                                  </label>
                                  <input
                                    type="url"
                                    value={meetDraft[booking._id] ?? ''}
                                    onChange={(e) =>
                                      setMeetDraft((prev) => ({
                                        ...prev,
                                        [booking._id]: e.target.value,
                                      }))
                                    }
                                    placeholder="https://meet.google.com/xxx-xxxx-xxx"
                                    className="w-full px-3 py-2 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                                  />
                                </div>
                              )}

                              <button
                                type="button"
                                disabled={savingDetailsId === booking._id}
                                onClick={() => handleSaveDetails(booking._id)}
                                className="inline-flex items-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white text-xs font-semibold px-4 py-2 rounded-full transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {savingDetailsId === booking._id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Save className="w-3.5 h-3.5" />
                                )}
                                <span>Save Status &amp; Link</span>
                              </button>
                            </div>

                            <div className="bg-white rounded-2xl p-4 border border-ink-900/10 space-y-2.5">
                              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-500">
                                <Lock className="w-3.5 h-3.5 text-terracotta-500" />
                                <span>Private Clinical Notes</span>
                              </div>
                              <textarea
                                rows={3}
                                value={notesDraft[booking._id] ?? ''}
                                onChange={(e) =>
                                  setNotesDraft((prev) => ({
                                    ...prev,
                                    [booking._id]: e.target.value,
                                  }))
                                }
                                placeholder="Private therapist notes (never visible to the client)..."
                                className="w-full p-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                              />
                              <button
                                type="button"
                                disabled={savingNotesId === booking._id}
                                onClick={() => handleSaveNotes(booking._id)}
                                className="inline-flex items-center gap-1.5 bg-ink-900 hover:bg-ink-700 text-white text-xs font-semibold px-4 py-2 rounded-full transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {savingNotesId === booking._id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Save className="w-3.5 h-3.5" />
                                )}
                                <span>Save Notes</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
