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
import { ClinicSettingsSkeleton, RefreshProgressBar } from './AdminSkeleton';
import { formatTime12Hour, formatTimeRange12Hour } from '../../utils/timeFormat';

const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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
  const [section, setSection] = useState('schedule'); // 'schedule' | 'address' | 'blocked'
  const [activeDay, setActiveDay] = useState(1); // Monday default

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
    showNotice(`Copied ${DAY_LABELS[sourceDayOfWeek]}'s slots to all open days.`);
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
      setSection('address');
      setError('Clinic name, full address, and city are required.');
      return;
    }

    if (cleanMapsUrl && !/^https?:\/\//i.test(cleanMapsUrl)) {
      setSection('address');
      setError('Google Maps URL must start with https:// or http://');
      return;
    }

    const normalizedSchedule = [];
    for (const day of weeklySchedule) {
      const seenStarts = new Set();
      const cleanedSlots = [];

      for (const s of day.slots) {
        const startTime = normalizeHHMM(s.startTime);
        const endTime = normalizeHHMM(s.endTime);

        if (!HH_MM_REGEX.test(startTime) || !HH_MM_REGEX.test(endTime)) {
          setSection('schedule');
          setActiveDay(day.dayOfWeek);
          setError(
            `${DAY_LABELS[day.dayOfWeek]} has an invalid time format. Please select a valid start and end time.`
          );
          return;
        }
        if (toMinutes(endTime) <= toMinutes(startTime)) {
          setSection('schedule');
          setActiveDay(day.dayOfWeek);
          setError(
            `${DAY_LABELS[day.dayOfWeek]}: End time (${formatTime12Hour(
              endTime
            )}) must be after start time (${formatTime12Hour(startTime)}).`
          );
          return;
        }
        if (seenStarts.has(startTime)) {
          setSection('schedule');
          setActiveDay(day.dayOfWeek);
          setError(
            `${DAY_LABELS[day.dayOfWeek]} has duplicate slot start time ${formatTime12Hour(
              startTime
            )}.`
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
    return <ClinicSettingsSkeleton />;
  }

  const openDaysCount = weeklySchedule.filter((d) => d.isWorkingDay).length;
  const totalSlotsCount = weeklySchedule.reduce(
    (sum, d) => sum + (d.isWorkingDay ? d.slots.length : 0),
    0
  );
  const currentDay = weeklySchedule.find((d) => d.dayOfWeek === activeDay) || weeklySchedule[1];

  return (
    <form onSubmit={handleSave} noValidate className="space-y-4">
      {/* Compact Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-ink-900">Clinic Settings</h2>
          <p className="text-xs text-ink-500 mt-0.5">
            {isUninitialized
              ? 'Not initialized yet — fill Clinic Address & Weekly Hours, then save.'
              : `${openDaysCount} open days · ${totalSlotsCount} weekly slots · ${blockedDates.length} blocked dates`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchSettings}
            disabled={refreshing || saving}
            aria-label="Refresh settings"
            className="p-2 rounded-full text-ink-700 bg-white hover:bg-sand border border-ink-900/10 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 bg-gold-gradient bg-gold-gradient-hover text-white text-xs sm:text-sm font-semibold px-5 py-2 rounded-full shadow-xs transition cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      {/* Compact Section Sub-Tab Bar */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-sand/70 border border-ink-900/5">
        {[
          { id: 'schedule', label: 'Weekly Hours', Icon: Clock },
          { id: 'address', label: 'Clinic Address', Icon: MapPin },
          { id: 'blocked', label: `Blocked Dates (${blockedDates.length})`, Icon: CalendarOff },
        ].map(({ id, label, Icon }) => {
          const isActive = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white text-ink-900 shadow-xs'
                  : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-sage-700' : 'text-ink-500'}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <RefreshProgressBar active={refreshing} />

      {/* Notices & Errors */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sage-50 border border-sage-200 text-xs sm:text-sm text-sage-800"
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
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta-500/10 border border-terracotta-500/30 text-xs sm:text-sm text-ink-900"
          >
            <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Sub-Section Content */}
      <AnimatePresence mode="wait">
        {section === 'schedule' && (
          <motion.div
            key="schedule"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="bg-white rounded-2xl border border-ink-900/10 overflow-hidden"
          >
            {/* 7-Day Selector Strip */}
            <div className="p-3 bg-alabaster/60 border-b border-ink-900/10 grid grid-cols-7 gap-1.5">
              {weeklySchedule.map((day) => {
                const isSelected = day.dayOfWeek === activeDay;
                return (
                  <button
                    key={day.dayOfWeek}
                    type="button"
                    onClick={() => setActiveDay(day.dayOfWeek)}
                    className={`relative rounded-xl py-2.5 px-1 text-center transition cursor-pointer border ${
                      isSelected
                        ? 'bg-gold-gradient text-white border-transparent shadow-xs'
                        : day.isWorkingDay
                        ? 'bg-white text-ink-900 border-ink-900/10 hover:border-sage-200'
                        : 'bg-sand/40 text-ink-500 border-transparent hover:bg-sand/70'
                    }`}
                  >
                    <div className="text-xs font-semibold">{DAY_SHORT[day.dayOfWeek]}</div>
                    <div
                      className={`text-[10px] mt-0.5 tabular-nums ${
                        isSelected ? 'text-white/90' : 'text-ink-500'
                      }`}
                    >
                      {day.isWorkingDay ? `${day.slots.length} slot${day.slots.length === 1 ? '' : 's'}` : 'Off'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Editor */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentDay.isWorkingDay}
                    onChange={() => toggleWorkingDay(currentDay.dayOfWeek)}
                    className="w-4 h-4 accent-sage-700 cursor-pointer"
                  />
                  <span className="font-serif text-xl text-ink-900">
                    {DAY_LABELS[currentDay.dayOfWeek]}
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      currentDay.isWorkingDay
                        ? 'bg-sage-100 text-sage-800 border-sage-200'
                        : 'bg-sand text-ink-500 border-ink-900/10'
                    }`}
                  >
                    {currentDay.isWorkingDay ? 'Open' : 'Closed'}
                  </span>
                </label>

                {currentDay.isWorkingDay && (
                  <div className="flex flex-wrap items-center gap-2">
                    {currentDay.slots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => copySlotsToWorkingDays(currentDay.dayOfWeek)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700 hover:text-ink-900 bg-alabaster hover:bg-sand/70 border border-ink-900/10 px-3 py-1.5 rounded-full cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy to all open days</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addSlot(currentDay.dayOfWeek)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sage-800 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-3.5 py-1.5 rounded-full cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Slot</span>
                    </button>
                  </div>
                )}
              </div>

              {!currentDay.isWorkingDay ? (
                <div className="rounded-xl bg-alabaster/60 border border-ink-900/5 px-4 py-6 text-center text-sm text-ink-500">
                  Clinic is closed on {DAY_LABELS[currentDay.dayOfWeek]}. Check the box above to open slots.
                </div>
              ) : currentDay.slots.length === 0 ? (
                <div className="rounded-xl bg-alabaster/60 border border-ink-900/5 px-4 py-6 text-center text-sm text-ink-500">
                  No time slots added yet for {DAY_LABELS[currentDay.dayOfWeek]}. Click{' '}
                  <span className="font-semibold text-sage-800">Add Slot</span> above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {currentDay.slots.map((slot, slotIdx) => (
                    <div
                      key={slotIdx}
                      className="flex flex-col gap-1 bg-alabaster/60 p-2 rounded-xl border border-ink-900/10"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={slot.startTime}
                          onChange={(e) =>
                            updateSlot(currentDay.dayOfWeek, slotIdx, 'startTime', e.target.value)
                          }
                          aria-label={`${DAY_LABELS[currentDay.dayOfWeek]} slot ${slotIdx + 1} start`}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-ink-900/10 bg-white text-xs font-mono text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                        />
                        <span className="text-xs text-ink-400">–</span>
                        <input
                          type="time"
                          value={slot.endTime}
                          onChange={(e) =>
                            updateSlot(currentDay.dayOfWeek, slotIdx, 'endTime', e.target.value)
                          }
                          aria-label={`${DAY_LABELS[currentDay.dayOfWeek]} slot ${slotIdx + 1} end`}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-ink-900/10 bg-white text-xs font-mono text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                        />
                        <button
                          type="button"
                          onClick={() => removeSlot(currentDay.dayOfWeek, slotIdx)}
                          aria-label="Remove slot"
                          className="p-1.5 rounded-lg text-terracotta-500 hover:bg-terracotta-500/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[10px] font-medium text-ink-500 px-1 tabular-nums">
                        Displays as: {formatTimeRange12Hour(slot.startTime, slot.endTime)} IST
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-ink-500 pt-2 border-t border-ink-900/5">
                Clients see all times in 12-hour AM/PM format (IST) — e.g.,{' '}
                <span className="font-medium text-ink-700">9:00 AM – 9:50 AM IST</span>. Remember to click{' '}
                <span className="font-semibold text-ink-700">Save Settings</span> to publish changes.
              </p>
            </div>
          </motion.div>
        )}

        {section === 'address' && (
          <motion.div
            key="address"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="bg-white rounded-2xl p-5 sm:p-6 border border-ink-900/10"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-ink-700 mb-1">
                  Clinic Name <span className="text-terracotta-500">*</span>
                </label>
                <input
                  type="text"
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
                  value={clinicAddress.city}
                  onChange={(e) =>
                    setClinicAddress((prev) => ({ ...prev, city: e.target.value }))
                  }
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
                  onChange={(e) =>
                    setClinicAddress((prev) => ({ ...prev, landmark: e.target.value }))
                  }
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
                      setClinicAddress((prev) => ({
                        ...prev,
                        googleMapsUrl: e.target.value,
                      }))
                    }
                    placeholder="https://maps.google.com/..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/30"
                  />
                  {clinicAddress.googleMapsUrl &&
                    /^https?:\/\//i.test(clinicAddress.googleMapsUrl) && (
                      <a
                        href={clinicAddress.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-sage-800 bg-sage-50 hover:bg-sage-100 border border-sage-200 px-4 py-2.5 rounded-xl shrink-0"
                      >
                        <span>Preview</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {section === 'blocked' && (
          <motion.div
            key="blocked"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="bg-white rounded-2xl p-5 sm:p-6 border border-ink-900/10 space-y-5"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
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
              <div className="rounded-xl bg-alabaster/60 border border-ink-900/5 px-4 py-8 text-center text-sm text-ink-500">
                No blocked dates configured. Clients will see slots for all open weekdays.
              </div>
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
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
