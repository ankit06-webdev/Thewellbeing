import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Clock,
  CalendarOff,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  Copy,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import api from '../../services/api';

const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function normalizeHHMM(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (HH_MM_REGEX.test(trimmed)) return trimmed;
  const parts = trimmed.split(':');
  if (parts.length === 2) {
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!Number.isNaN(h) && !Number.isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  return trimmed;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function fromMinutes(totalMins) {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, totalMins));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function toDateInputIST(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function buildDefaultSchedule() {
  return DAY_LABELS.map((_, dayOfWeek) => ({
    dayOfWeek,
    isWorkingDay: dayOfWeek !== 0, // Mon–Sat open by default
    slots:
      dayOfWeek !== 0
        ? [
            { startTime: '10:00', endTime: '10:50' },
            { startTime: '11:30', endTime: '12:20' },
          ]
        : [],
  }));
}

function mergeScheduleWithDefaults(rawSchedule) {
  const byDay = new Map();
  if (Array.isArray(rawSchedule)) {
    rawSchedule.forEach((d) => {
      if (d && typeof d.dayOfWeek === 'number') {
        byDay.set(d.dayOfWeek, d);
      }
    });
  }
  return DAY_LABELS.map((_, dayOfWeek) => {
    const existing = byDay.get(dayOfWeek);
    if (!existing) {
      return { dayOfWeek, isWorkingDay: false, slots: [] };
    }
    return {
      dayOfWeek,
      isWorkingDay: Boolean(existing.isWorkingDay),
      slots: Array.isArray(existing.slots)
        ? existing.slots.map((s) => ({
            startTime: normalizeHHMM(s.startTime || '09:00'),
            endTime: normalizeHHMM(s.endTime || '09:50'),
          }))
        : [],
    };
  });
}

function suggestNextSlot(existingSlots) {
  if (!existingSlots || existingSlots.length === 0) {
    return { startTime: '09:00', endTime: '09:50' };
  }
  const last = existingSlots[existingSlots.length - 1];
  const lastEnd = normalizeHHMM(last?.endTime);
  if (HH_MM_REGEX.test(lastEnd)) {
    const startMins = toMinutes(lastEnd) + 10;
    const endMins = startMins + 50;
    if (endMins <= 23 * 60 + 59) {
      return { startTime: fromMinutes(startMins), endTime: fromMinutes(endMins) };
    }
  }
  return { startTime: '14:00', endTime: '14:50' };
}

export default function AdminClinicSettingsTab() {
  const [clinicName, setClinicName] = useState('The Wellbeing');
  const [clinicAddress, setClinicAddress] = useState({
    fullAddress: '',
    city: '',
    landmark: '',
    googleMapsUrl: '',
  });
  const [weeklySchedule, setWeeklySchedule] = useState(() => buildDefaultSchedule());
  const [blockedDates, setBlockedDates] = useState([]);
  const [newBlockDate, setNewBlockDate] = useState('');
  const [newBlockReason, setNewBlockReason] = useState('');

  const [isUninitialized, setIsUninitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const showNotice = (msg) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const applySettingsData = useCallback((settings) => {
    setClinicName(settings.clinicName || 'The Wellbeing');
    setClinicAddress({
      fullAddress: settings.clinicAddress?.fullAddress || '',
      city: settings.clinicAddress?.city || '',
      landmark: settings.clinicAddress?.landmark || '',
      googleMapsUrl: settings.clinicAddress?.googleMapsUrl || '',
    });
    setWeeklySchedule(mergeScheduleWithDefaults(settings.weeklySchedule));
    setBlockedDates(
      Array.isArray(settings.blockedDates)
        ? settings.blockedDates
            .map((b) => ({
              date: toDateInputIST(b.date),
              reason: b.reason || '',
            }))
            .filter((b) => b.date)
            .sort((a, b) => a.date.localeCompare(b.date))
        : []
    );
    setIsUninitialized(false);
  }, []);

  const fetchSettings = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await api.get('/clinic-settings');
      const data = res.data?.data || res.data;
      if (data) applySettingsData(data);
    } catch (err) {
      if (err.response?.status === 404) {
        setIsUninitialized(true);
      } else {
        setError(err.response?.data?.message || 'Failed to load clinic settings.');
      }
    } finally {
      setRefreshing(false);
    }
  }, [applySettingsData]);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await api.get('/clinic-settings');
        if (!active) return;
        const data = res.data?.data || res.data;
        if (data) applySettingsData(data);
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setIsUninitialized(true);
        } else {
          setError(err.response?.data?.message || 'Failed to load clinic settings.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, [applySettingsData]);

  const toggleWorkingDay = (dayOfWeek) => {
    setWeeklySchedule((prev) =>
      prev.map((d) =>
        d.dayOfWeek === dayOfWeek
          ? {
              ...d,
              isWorkingDay: !d.isWorkingDay,
              slots:
                !d.isWorkingDay && d.slots.length === 0
                  ? [suggestNextSlot([])]
                  : d.slots,
            }
          : d
      )
    );
  };

  const addSlot = (dayOfWeek) => {
    setWeeklySchedule((prev) =>
      prev.map((d) =>
        d.dayOfWeek === dayOfWeek
          ? { ...d, slots: [...d.slots, suggestNextSlot(d.slots)] }
          : d
      )
    );
  };

  const updateSlot = (dayOfWeek, slotIdx, field, value) => {
    setWeeklySchedule((prev) =>
      prev.map((d) =>
        d.dayOfWeek === dayOfWeek
          ? {
              ...d,
              slots: d.slots.map((s, idx) =>
                idx === slotIdx ? { ...s, [field]: value } : s
              ),
            }
          : d
      )
    );
  };

  const removeSlot = (dayOfWeek, slotIdx) => {
    setWeeklySchedule((prev) =>
      prev.map((d) =>
        d.dayOfWeek === dayOfWeek
          ? { ...d, slots: d.slots.filter((_, idx) => idx !== slotIdx) }
          : d
      )
    );
  };

  const copySlotsToWorkingDays = (sourceDayOfWeek) => {
    const source = weeklySchedule.find((d) => d.dayOfWeek === sourceDayOfWeek);
    if (!source) return;
    const clonedSlots = source.slots.map((s) => ({
      startTime: normalizeHHMM(s.startTime),
      endTime: normalizeHHMM(s.endTime),
    }));
    setWeeklySchedule((prev) =>
      prev.map((d) =>
        d.isWorkingDay && d.dayOfWeek !== sourceDayOfWeek
          ? { ...d, slots: clonedSlots.map((s) => ({ ...s })) }
          : d
      )
    );
    showNotice(`Copied ${DAY_LABELS[sourceDayOfWeek]}'s slots to all working days.`);
  };

  const handleAddBlockedDate = () => {
    setError('');
    if (!newBlockDate || !/^\d{4}-\d{2}-\d{2}$/.test(newBlockDate)) {
      setError('Please pick a valid date to block.');
      return;
    }
    if (blockedDates.some((b) => b.date === newBlockDate)) {
      setError('That date is already in the blocked list.');
      return;
    }
    setBlockedDates((prev) =>
      [...prev, { date: newBlockDate, reason: newBlockReason.trim() }].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
    );
    setNewBlockDate('');
    setNewBlockReason('');
  };

  const handleRemoveBlockedDate = (date) => {
    setBlockedDates((prev) => prev.filter((b) => b.date !== date));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanName = clinicName.trim();
    const cleanFullAddress = clinicAddress.fullAddress.trim();
    const cleanCity = clinicAddress.city.trim();
    const cleanMapsUrl = clinicAddress.googleMapsUrl.trim();

    if (!cleanName || !cleanFullAddress || !cleanCity) {
      setError('Clinic name, full address, and city are required.');
      return;
    }

    if (cleanMapsUrl && !/^https?:\/\//i.test(cleanMapsUrl)) {
      setError('Google Maps URL must start with https:// or http://');
      return;
    }

    // Validate strict 2-digit HH:MM format across all working days
    const normalizedSchedule = [];
    for (const day of weeklySchedule) {
      const seenStarts = new Set();
      const cleanedSlots = [];

      for (const s of day.slots) {
        const startTime = normalizeHHMM(s.startTime);
        const endTime = normalizeHHMM(s.endTime);

        if (!HH_MM_REGEX.test(startTime) || !HH_MM_REGEX.test(endTime)) {
          setError(
            `${DAY_LABELS[day.dayOfWeek]} has an invalid time format. Use strict 2-digit HH:MM (e.g., 09:00).`
          );
          return;
        }
        if (toMinutes(endTime) <= toMinutes(startTime)) {
          setError(
            `${DAY_LABELS[day.dayOfWeek]}: End time (${endTime}) must be after start time (${startTime}).`
          );
          return;
        }
        if (seenStarts.has(startTime)) {
          setError(
            `${DAY_LABELS[day.dayOfWeek]} has duplicate slot start time ${startTime}.`
          );
          return;
        }
        seenStarts.add(startTime);
        cleanedSlots.push({ startTime, endTime });
      }

      cleanedSlots.sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
      normalizedSchedule.push({
        dayOfWeek: day.dayOfWeek,
        isWorkingDay: Boolean(day.isWorkingDay),
        slots: cleanedSlots,
      });
    }

    const payload = {
      clinicName: cleanName,
      clinicAddress: {
        fullAddress: cleanFullAddress,
        city: cleanCity,
        landmark: clinicAddress.landmark.trim(),
        googleMapsUrl: cleanMapsUrl,
      },
      weeklySchedule: normalizedSchedule,
      blockedDates: blockedDates.map((b) => ({
        // Store at midday IST so UTC conversions never shift the calendar day
        date: `${b.date}T12:00:00+05:30`,
        reason: b.reason.trim(),
      })),
    };

    setSaving(true);
    try {
      const res = await api.put('/clinic-settings', payload);
      const saved = res.data?.data || res.data;
      if (saved) applySettingsData(saved);
      showNotice('Clinic settings saved successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save clinic settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-ink-500">
        <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
        <span>Loading clinic settings...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Top Header Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-ink-900/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-serif text-xl sm:text-2xl text-ink-900">
            Clinic Settings &amp; Schedule
          </h2>
          <p className="text-xs text-ink-500">
            {isUninitialized
              ? 'Not initialized yet — complete the form below and save to activate live slots.'
              : 'All slot times are stored in strict 2-digit HH:MM format (IST).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchSettings}
            disabled={refreshing || saving}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 bg-alabaster hover:bg-sand px-4 py-2 rounded-full border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white text-sm font-semibold px-6 py-2 rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      {/* Notices & Errors */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-2 p-3.5 rounded-2xl bg-sage-50 border border-sage-200 text-sm text-sage-800"
          >
            <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0" />
            <span>{notice}</span>
          </motion.div>
        )}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="flex items-center gap-2 p-3.5 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
          >
            <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Section 1: Clinic Identity & Public Address */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-ink-900/10 shadow-xs space-y-5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sage-700">
          <MapPin className="w-4 h-4" />
          <span>Public Clinic Information</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-700 mb-1">
              Clinic Name <span className="text-terracotta-500">*</span>
            </label>
            <input
              type="text"
              required
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              placeholder="The Wellbeing"
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-700 mb-1">
              Full Street Address <span className="text-terracotta-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={clinicAddress.fullAddress}
              onChange={(e) =>
                setClinicAddress((prev) => ({ ...prev, fullAddress: e.target.value }))
              }
              placeholder="Suite / Floor, Building name, Street, Area"
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1">
              City <span className="text-terracotta-500">*</span>
            </label>
            <input
              type="text"
              required
              value={clinicAddress.city}
              onChange={(e) => setClinicAddress((prev) => ({ ...prev, city: e.target.value }))}
              placeholder="e.g., Bengaluru"
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1">
              Landmark (Optional)
            </label>
            <input
              type="text"
              value={clinicAddress.landmark}
              onChange={(e) => setClinicAddress((prev) => ({ ...prev, landmark: e.target.value }))}
              placeholder="e.g., Near Central Park Gate 2"
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-700 mb-1">
              Google Maps URL (Optional)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={clinicAddress.googleMapsUrl}
                onChange={(e) =>
                  setClinicAddress((prev) => ({ ...prev, googleMapsUrl: e.target.value }))
                }
                placeholder="https://maps.google.com/..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
              />
              {clinicAddress.googleMapsUrl && /^https?:\/\//i.test(clinicAddress.googleMapsUrl) && (
                <a
                  href={clinicAddress.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-sage-700 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-4 py-2.5 rounded-xl shrink-0"
                >
                  <span>Preview</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Weekly Schedule & HH:MM Slots */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-ink-900/10 shadow-xs space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sage-700">
            <Clock className="w-4 h-4" />
            <span>Weekly Schedule (IST · HH:MM)</span>
          </div>
          <p className="text-xs text-ink-500">
            Toggle open days and configure strict 2-digit 24-hour slots (e.g., 09:00 – 09:50).
          </p>
        </div>

        <div className="space-y-4">
          {weeklySchedule.map((day) => (
            <div
              key={day.dayOfWeek}
              className={`rounded-2xl p-4 sm:p-5 border transition-colors ${
                day.isWorkingDay
                  ? 'bg-alabaster/50 border-ink-900/10'
                  : 'bg-sand/30 border-ink-900/5 opacity-80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={day.isWorkingDay}
                    onChange={() => toggleWorkingDay(day.dayOfWeek)}
                    className="w-4 h-4 accent-sage-700 cursor-pointer"
                  />
                  <span className="font-serif text-lg text-ink-900">
                    {DAY_LABELS[day.dayOfWeek]}
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                      day.isWorkingDay
                        ? 'bg-sage-100 text-sage-800 border-sage-200'
                        : 'bg-sand text-ink-500 border-ink-900/10'
                    }`}
                  >
                    {day.isWorkingDay ? `${day.slots.length} slots` : 'Closed'}
                  </span>
                </label>

                {day.isWorkingDay && (
                  <div className="flex flex-wrap items-center gap-2">
                    {day.slots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => copySlotsToWorkingDays(day.dayOfWeek)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-700 hover:text-ink-900 bg-white hover:bg-sand/60 border border-ink-900/10 px-3 py-1.5 rounded-full cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy to open days</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addSlot(day.dayOfWeek)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sage-700 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-3 py-1.5 rounded-full cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Slot</span>
                    </button>
                  </div>
                )}
              </div>

              {day.isWorkingDay && (
                <div className="mt-4 space-y-2">
                  {day.slots.length === 0 ? (
                    <p className="text-xs text-ink-500 italic">
                      No slots configured for {DAY_LABELS[day.dayOfWeek]}. Click &ldquo;Add Slot&rdquo; above.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {day.slots.map((slot, slotIdx) => (
                        <div
                          key={slotIdx}
                          className="flex items-center gap-1.5 bg-white p-2 rounded-xl border border-ink-900/10"
                        >
                          <input
                            type="time"
                            value={slot.startTime}
                            onChange={(e) =>
                              updateSlot(day.dayOfWeek, slotIdx, 'startTime', e.target.value)
                            }
                            aria-label={`${DAY_LABELS[day.dayOfWeek]} slot ${slotIdx + 1} start`}
                            className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-ink-900/10 bg-alabaster/40 text-xs font-mono text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                          />
                          <span className="text-xs text-ink-400">–</span>
                          <input
                            type="time"
                            value={slot.endTime}
                            onChange={(e) =>
                              updateSlot(day.dayOfWeek, slotIdx, 'endTime', e.target.value)
                            }
                            aria-label={`${DAY_LABELS[day.dayOfWeek]} slot ${slotIdx + 1} end`}
                            className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-ink-900/10 bg-alabaster/40 text-xs font-mono text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                          />
                          <button
                            type="button"
                            onClick={() => removeSlot(day.dayOfWeek, slotIdx)}
                            aria-label="Remove slot"
                            className="p-1.5 rounded-lg text-terracotta-500 hover:bg-terracotta-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Blocked Dates / Holidays */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-ink-900/10 shadow-xs space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-terracotta-500">
            <CalendarOff className="w-4 h-4" />
            <span>Blocked Dates &amp; Holidays</span>
          </div>
          <p className="text-xs text-ink-500">
            Clients will see the reason below instead of bookable slots on blocked dates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="date"
            value={newBlockDate}
            onChange={(e) => setNewBlockDate(e.target.value)}
            aria-label="Date to block"
            className="px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
          />
          <input
            type="text"
            value={newBlockReason}
            onChange={(e) => setNewBlockReason(e.target.value)}
            placeholder="Reason (optional, e.g., Public Holiday)"
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
          />
          <button
            type="button"
            onClick={handleAddBlockedDate}
            className="inline-flex items-center justify-center gap-1.5 bg-ink-900 hover:bg-ink-700 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Block Date</span>
          </button>
        </div>

        {blockedDates.length === 0 ? (
          <p className="text-xs text-ink-500 bg-alabaster rounded-xl px-4 py-3 border border-ink-900/5">
            No blocked dates configured.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {blockedDates.map((b) => (
              <div
                key={b.date}
                className="flex items-center justify-between gap-2 bg-alabaster/70 px-3.5 py-2.5 rounded-xl border border-ink-900/10"
              >
                <div className="min-w-0">
                  <div className="text-sm font-mono font-medium text-ink-900">{b.date}</div>
                  {b.reason && (
                    <div className="text-xs text-ink-500 truncate">{b.reason}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveBlockedDate(b.date)}
                  aria-label={`Remove blocked date ${b.date}`}
                  className="p-1.5 rounded-lg text-terracotta-500 hover:bg-terracotta-500/10 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Save Button */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white text-sm font-semibold px-7 py-3 rounded-full shadow-md transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save Clinic Settings</span>
        </button>
      </div>
    </form>
  );
}
