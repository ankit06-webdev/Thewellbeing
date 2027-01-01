import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { pageStagger, fadeUpItem } from '../utils/motionPresets';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Video,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatTimeRange12Hour } from '../utils/timeFormat';

const DRAFT_KEY = 'twb_booking_draft';
const PENDING_KEY = 'twb_pending_booking';

const STEPS = [
  { id: 1, label: 'Service' },
  { id: 2, label: 'Date & Slot' },
  { id: 3, label: 'Intake' },
  { id: 4, label: 'Confirm & Pay' },
];

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function getTodayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function getCurrentMinutesIST() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

function normalizeTime(timeStr) {
  if (typeof timeStr !== 'string') return '';
  const trimmed = timeStr.trim();
  if (HH_MM_REGEX.test(trimmed)) return trimmed;
  const parts = trimmed.split(':');
  if (parts.length === 2) {
    const h = String(parseInt(parts[0], 10)).padStart(2, '0');
    const m = String(parseInt(parts[1], 10)).padStart(2, '0');
    const normalized = `${h}:${m}`;
    if (HH_MM_REGEX.test(normalized)) return normalized;
  }
  return trimmed;
}

function isSlotInPastForToday(selectedDate, startTime) {
  const todayIST = getTodayIST();
  if (selectedDate < todayIST) return true;
  if (selectedDate > todayIST) return false;
  const norm = normalizeTime(startTime);
  if (!HH_MM_REGEX.test(norm)) return false;
  const [h, m] = norm.split(':').map(Number);
  return h * 60 + m <= getCurrentMinutesIST();
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T12:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatCountdown(secondsLeft) {
  const safe = Math.max(0, secondsLeft);
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function loadDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

function loadPendingBooking() {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.razorpayOrderId || !parsed?.lockExpiresAt) return null;
    // Keep slightly past lock expiry so we can still verify a payment completed near the deadline
    const expiryMs = new Date(parsed.lockExpiresAt).getTime();
    if (!Number.isFinite(expiryMs) || Date.now() > expiryMs + 10 * 60 * 1000) {
      sessionStorage.removeItem(PENDING_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function savePendingBooking(orderInfo) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(orderInfo));
  } catch {
    // Ignore storage errors
  }
}

function clearPendingBooking() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export default function BookSession() {
  const { user, dbUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const serviceQuery = searchParams.get('service') || '';

  const savedDraft = useMemo(() => loadDraft(), []);
  const today = useMemo(() => getTodayIST(), []);

  const [step, setStep] = useState(() => {
    if (savedDraft?.step && savedDraft.step >= 1 && savedDraft.step <= 4) {
      return savedDraft.step;
    }
    return 1;
  });

  // Categories & clinic settings
  const [categories, setCategories] = useState([]);
  const [clinicSettings, setClinicSettings] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState('');

  // Step 1 selection
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    location.state?.categoryId || savedDraft?.selectedCategoryId || ''
  );
  const [sessionMode, setSessionMode] = useState(savedDraft?.sessionMode || 'online');

  // Step 2 date & slots
  const [selectedDate, setSelectedDate] = useState(() => {
    if (savedDraft?.selectedDate && savedDraft.selectedDate >= today) {
      return savedDraft.selectedDate;
    }
    return today;
  });
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [slotsMessage, setSlotsMessage] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(savedDraft?.selectedSlot || null);

  // Step 3 intake answers keyed by questionText
  const [intakeAnswers, setIntakeAnswers] = useState(savedDraft?.intakeAnswers || {});
  const [generalNote, setGeneralNote] = useState(savedDraft?.generalNote || '');

  // Step 4 booking hold + Razorpay
  const [error, setError] = useState('');
  const [isInitiating, setIsInitiating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [pendingBooking, setPendingBooking] = useState(() => loadPendingBooking());
  const [lockSecondsLeft, setLockSecondsLeft] = useState(() => {
    if (!pendingBooking?.lockExpiresAt) return 0;
    const diffMs = new Date(pendingBooking.lockExpiresAt).getTime() - Date.now();
    return Math.max(0, Math.floor(diffMs / 1000));
  });
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const checkingStatusRef = useRef(false);
  const [isReleasingHold, setIsReleasingHold] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((c) => c._id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  // Fetch initial categories & clinic settings
  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      setLoadingInit(true);
      setInitError('');
      try {
        const [catRes, settingsRes] = await Promise.allSettled([
          api.get('/categories'),
          api.get('/clinic-settings'),
        ]);
        if (!active) return;

        if (catRes.status === 'fulfilled') {
          const raw = catRes.value.data?.data || catRes.value.data || [];
          const list = Array.isArray(raw)
            ? raw.filter((c) => c.isActive !== false && Number(c.priceINR) > 0)
            : [];
          setCategories(list);

          const matchedByQuery = serviceQuery
            ? list.find((c) => c.slug === serviceQuery || c._id === serviceQuery)
            : null;
          const preselected =
            matchedByQuery?._id || location.state?.categoryId || savedDraft?.selectedCategoryId;
          const chosenCat =
            (preselected && list.find((c) => c._id === preselected)) || list[0] || null;
          if (chosenCat) {
            setSelectedCategoryId(chosenCat._id);
            const allowed =
              Array.isArray(chosenCat.allowedModes) && chosenCat.allowedModes.length > 0
                ? chosenCat.allowedModes
                : ['online', 'offline'];
            setSessionMode((prev) => (allowed.includes(prev) ? prev : allowed[0]));
          }
        } else {
          setInitError('Unable to load therapy services right now. Please refresh.');
        }

        if (settingsRes.status === 'fulfilled') {
          setClinicSettings(settingsRes.value.data?.data || settingsRes.value.data || null);
        }
      } catch (err) {
        console.error(err);
        if (active) setInitError('Something went wrong while loading booking options.');
      } finally {
        if (active) setLoadingInit(false);
      }
    };

    fetchInitial();
    return () => {
      active = false;
    };
  }, [serviceQuery, location.state?.categoryId, savedDraft?.selectedCategoryId]);

  const releasePendingHold = useCallback(
    async (orderInfo = pendingBooking) => {
      const orderId = orderInfo?.razorpayOrderId;
      let alreadyConfirmed = false;
      if (user && orderId) {
        try {
          const res = await api.post(`/bookings/hold/${encodeURIComponent(orderId)}/release`);
          alreadyConfirmed = Boolean(res.data?.alreadyConfirmed);
        } catch {
          // Best-effort release; expired holds also clear automatically on the server
        }
      }
      if (!alreadyConfirmed) {
        clearPendingBooking();
        setPendingBooking(null);
        setLockSecondsLeft(0);
      }
      return { alreadyConfirmed };
    },
    [pendingBooking, user]
  );

  const pendingMatchesSelection = (orderInfo, categoryId, mode, dateStr, slotObj, intakeArr) => {
    const doc = orderInfo?.data;
    if (!doc) return false;
    const docCategoryId =
      typeof doc.category === 'object' ? doc.category?._id : doc.category;
    if (String(docCategoryId || '') !== String(categoryId || '')) return false;
    if (doc.sessionMode !== mode) return false;
    if (doc.bookingDate !== dateStr) return false;
    if (
      normalizeTime(doc.slotTime?.startTime) !== normalizeTime(slotObj?.startTime) ||
      normalizeTime(doc.slotTime?.endTime) !== normalizeTime(slotObj?.endTime)
    ) {
      return false;
    }
    const normIntake = (arr) =>
      JSON.stringify(
        (Array.isArray(arr) ? arr : []).map((item) => ({
          q: String(item?.questionText || '').trim(),
          a: String(item?.answer || '').trim(),
        }))
      );
    return normIntake(doc.intakeResponses) === normIntake(intakeArr);
  };

  const handleSelectCategory = (cat) => {
    if (cat._id !== selectedCategoryId && pendingBooking) {
      releasePendingHold(pendingBooking);
    }
    setSelectedCategoryId(cat._id);
    const allowed =
      Array.isArray(cat.allowedModes) && cat.allowedModes.length > 0
        ? cat.allowedModes
        : ['online', 'offline'];
    if (!allowed.includes(sessionMode)) {
      setSessionMode(allowed[0]);
    }
  };

  // Fetch available slots for chosen date (used for manual Refresh / 409 recovery)
  const fetchSlots = useCallback(async (dateValue) => {
    if (!dateValue) return;
    setSlotsLoading(true);
    setSlotsError('');
    setSlotsMessage('');
    try {
      const res = await api.get(`/bookings/available-slots?date=${encodeURIComponent(dateValue)}`);
      const payload = res.data?.data || res.data || {};
      const rawSlots = Array.isArray(payload.availableSlots)
        ? payload.availableSlots
        : Array.isArray(res.data?.availableSlots)
        ? res.data.availableSlots
        : [];

      const cleaned = rawSlots
        .map((s) => ({
          startTime: normalizeTime(s.startTime),
          endTime: normalizeTime(s.endTime),
        }))
        .filter((s) => HH_MM_REGEX.test(s.startTime) && HH_MM_REGEX.test(s.endTime))
        .filter((s) => !isSlotInPastForToday(dateValue, s.startTime));

      setSlots(cleaned);
      if (cleaned.length === 0) {
        setSlotsMessage(
          payload.message ||
            res.data?.message ||
            'No remaining slots are available on this date. Please try another day.'
        );
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Unable to load available time slots. Please try again.';
      setSlots([]);
      setSlotsError(msg);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedDate || step !== 2) return undefined;
    let active = true;
    const loadForDate = async () => {
      setSlotsLoading(true);
      setSlotsError('');
      setSlotsMessage('');
      try {
        const res = await api.get(
          `/bookings/available-slots?date=${encodeURIComponent(selectedDate)}`
        );
        if (!active) return;
        const payload = res.data?.data || res.data || {};
        const rawSlots = Array.isArray(payload.availableSlots)
          ? payload.availableSlots
          : Array.isArray(res.data?.availableSlots)
          ? res.data.availableSlots
          : [];

        const cleaned = rawSlots
          .map((s) => ({
            startTime: normalizeTime(s.startTime),
            endTime: normalizeTime(s.endTime),
          }))
          .filter((s) => HH_MM_REGEX.test(s.startTime) && HH_MM_REGEX.test(s.endTime))
          .filter((s) => !isSlotInPastForToday(selectedDate, s.startTime));

        setSlots(cleaned);
        if (cleaned.length === 0) {
          setSlotsMessage(
            payload.message ||
              res.data?.message ||
              'No remaining slots are available on this date. Please try another day.'
          );
        }
      } catch (err) {
        if (!active) return;
        const msg =
          err.response?.data?.message || 'Unable to load available time slots. Please try again.';
        setSlots([]);
        setSlotsError(msg);
      } finally {
        if (active) setSlotsLoading(false);
      }
    };
    loadForDate();
    return () => {
      active = false;
    };
  }, [selectedDate, step]);

  // Countdown timer for 10-minute slot reservation
  useEffect(() => {
    if (!pendingBooking?.lockExpiresAt || confirmedBooking) return undefined;

    const updateTimer = () => {
      const diffMs = new Date(pendingBooking.lockExpiresAt).getTime() - Date.now();
      setLockSecondsLeft(Math.max(0, Math.floor(diffMs / 1000)));
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [pendingBooking, confirmedBooking]);

  // Build intakeResponses array expected by backend
  const buildIntakeResponses = () => {
    const questions = selectedCategory?.customQuestionnaire || [];
    if (questions.length > 0) {
      return questions.map((q) => ({
        questionText: q.questionText,
        answer: (intakeAnswers[q.questionText] || '').trim() || 'Not specified',
      }));
    }
    return [
      {
        questionText: 'What brings you to therapy right now?',
        answer: generalNote.trim() || 'Prefer to discuss during the session',
      },
    ];
  };

  const saveDraft = (overrideStep = step) => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          step: overrideStep,
          selectedCategoryId,
          sessionMode,
          selectedDate,
          selectedSlot,
          intakeAnswers,
          generalNote,
        })
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleNextFromStep1 = () => {
    setError('');
    if (!selectedCategory) {
      setError('Please choose a therapy service to continue.');
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextFromStep2 = () => {
    setError('');
    if (!selectedDate || selectedDate < today) {
      setError('Please select today or a future date.');
      return;
    }
    if (!selectedSlot) {
      setError('Please choose an available time slot to continue.');
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const checkOrderStatus = useCallback(async (orderId) => {
    if (!orderId || checkingStatusRef.current) return false;
    checkingStatusRef.current = true;
    try {
      const res = await api.get(`/bookings/status/${encodeURIComponent(orderId)}`);
      const bookingDoc = res.data?.data || res.data;
      if (bookingDoc?.bookingStatus === 'confirmed') {
        clearDraft();
        clearPendingBooking();
        setConfirmedBooking(bookingDoc);
        setPendingBooking(null);
        setError('');
        setIsVerifying(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      checkingStatusRef.current = false;
    }
  }, []);

  // Re-check order status when returning from a mobile UPI app (GPay/PhonePe/Paytm) or page reload
  useEffect(() => {
    const orderId = pendingBooking?.razorpayOrderId;
    if (!user || !orderId || confirmedBooking) return;

    const initialTimerId = window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        checkOrderStatus(orderId);
      }
    }, 0);

    const handleReturn = () => {
      if (document.visibilityState === 'visible') {
        checkOrderStatus(orderId);
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkOrderStatus(orderId);
      }
    }, 3000);

    document.addEventListener('visibilitychange', handleReturn);
    window.addEventListener('focus', handleReturn);
    window.addEventListener('pageshow', handleReturn);

    return () => {
      window.clearTimeout(initialTimerId);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleReturn);
      window.removeEventListener('focus', handleReturn);
      window.removeEventListener('pageshow', handleReturn);
    };
  }, [user, pendingBooking?.razorpayOrderId, confirmedBooking, checkOrderStatus]);

  const handleNextFromStep3 = () => {
    setError('');
    const questions = selectedCategory?.customQuestionnaire || [];
    for (const q of questions) {
      if (q.isRequired && !(intakeAnswers[q.questionText] || '').trim()) {
        setError(`Please answer: "${q.questionText}"`);
        return;
      }
    }
    setStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRazorpayModal = (orderInfo) => {
    if (typeof window.Razorpay === 'undefined') {
      setError(
        'Secure payment script could not load. Please disable any ad-blocker or refresh this page.'
      );
      return;
    }

    const bookingDoc = orderInfo.data;
    const amountPaise = Math.round(
      Number(bookingDoc?.payment?.amountINR || selectedCategory?.priceINR || 0) * 100
    );

    const options = {
      key: orderInfo.keyId,
      amount: amountPaise,
      currency: 'INR',
      name: 'The Wellbeing',
      description: `${selectedCategory?.title || 'Therapy Session'} (${
        sessionMode === 'online' ? 'Online' : 'In-Clinic'
      })`,
      order_id: orderInfo.razorpayOrderId,
      prefill: {
        name: dbUser?.fullName || user?.displayName || '',
        email: dbUser?.email || user?.email || '',
        contact: dbUser?.phone || user?.phoneNumber || '',
      },
      theme: {
        color: '#BF9532', // Previous Sage theme: '#1D6A5B'
      },
      modal: {
        ondismiss: async () => {
          const confirmed = await checkOrderStatus(orderInfo.razorpayOrderId);
          if (!confirmed) {
            setError(
              'Payment window closed. Your slot is still reserved until the timer ends—click "Retry Payment" whenever you are ready.'
            );
          }
        },
      },
      handler: async (rzpResponse) => {
        setError('');
        setIsVerifying(true);
        try {
          const verifyRes = await api.post('/payment/verify', {
            razorpay_order_id: rzpResponse.razorpay_order_id,
            razorpay_payment_id: rzpResponse.razorpay_payment_id,
            razorpay_signature: rzpResponse.razorpay_signature,
          });
          const verified = verifyRes.data?.data || verifyRes.data || bookingDoc;
          clearDraft();
          clearPendingBooking();
          setConfirmedBooking(verified);
          setPendingBooking(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
          console.error('Payment verification error:', err);
          const confirmed = await checkOrderStatus(rzpResponse.razorpay_order_id);
          if (!confirmed) {
            setError(
              err.response?.data?.message ||
                'Payment was received, but confirmation verification failed. Please check your Client Portal or email before retrying.'
            );
          }
        } finally {
          setIsVerifying(false);
        }
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (failure) => {
      setError(
        failure?.error?.description ||
          'Payment could not be completed. Please try again with another payment method.'
      );
    });
    rzp.open();
  };

  const handlePayNow = async () => {
    setError('');
    if (!user) {
      saveDraft(4);
      navigate('/login', { state: { from: '/book' } });
      return;
    }

    const normalizedSlot = {
      startTime: normalizeTime(selectedSlot.startTime),
      endTime: normalizeTime(selectedSlot.endTime),
    };
    const intakePayload = buildIntakeResponses();

    // Reuse existing held order ONLY if lock is still active AND selection matches
    if (pendingBooking && lockSecondsLeft > 5) {
      if (
        pendingMatchesSelection(
          pendingBooking,
          selectedCategory._id,
          sessionMode,
          selectedDate,
          normalizedSlot,
          intakePayload
        )
      ) {
        openRazorpayModal(pendingBooking);
        return;
      }
    }

    setIsInitiating(true);
    try {
      // Release any stale held order before initiating a new booking
      if (pendingBooking) {
        const { alreadyConfirmed } = await releasePendingHold(pendingBooking);
        if (alreadyConfirmed) {
          await checkOrderStatus(pendingBooking.razorpayOrderId);
          return;
        }
      }

      const payload = {
        category: selectedCategory._id,
        sessionMode,
        bookingDate: selectedDate,
        slotTime: normalizedSlot,
        intakeResponses: intakePayload,
      };

      const res = await api.post('/bookings/initiate', payload);
      const bookingData = res.data?.data || res.data;
      const orderInfo = {
        data: bookingData,
        razorpayOrderId: res.data?.razorpayOrderId || bookingData?.payment?.orderId,
        keyId: res.data?.keyId,
        lockExpiresAt:
          bookingData?.lockExpiresAt || new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };

      setPendingBooking(orderInfo);
      savePendingBooking(orderInfo);
      openRazorpayModal(orderInfo);
    } catch (err) {
      console.error('Initiate booking failed:', err);
      const status = err.response?.status;
      if (status === 409) {
        setError('That time slot was just reserved by someone else. Please pick another slot.');
        setSelectedSlot(null);
        setPendingBooking(null);
        clearPendingBooking();
        setLockSecondsLeft(0);
        setStep(2);
        fetchSlots(selectedDate);
      } else if (status === 401) {
        saveDraft(4);
        navigate('/login', { state: { from: '/book' } });
      } else {
        setError(
          err.response?.data?.message ||
            'Could not reserve your slot right now. Please try again.'
        );
      }
    } finally {
      setIsInitiating(false);
    }
  };

  // Release backend slot hold cleanly when user chooses a different slot
  const handlePickDifferentSlot = async () => {
    if (isReleasingHold) return;
    setError('');
    if (pendingBooking) {
      setIsReleasingHold(true);
      try {
        const { alreadyConfirmed } = await releasePendingHold(pendingBooking);
        if (alreadyConfirmed) {
          await checkOrderStatus(pendingBooking.razorpayOrderId);
          return;
        }
      } finally {
        setIsReleasingHold(false);
      }
    } else {
      clearPendingBooking();
      setLockSecondsLeft(0);
    }
    setStep(2);
    if (selectedDate) {
      fetchSlots(selectedDate);
    }
  };

  // Confirmation view after successful Razorpay verification
  if (confirmedBooking) {
    const clinicAddress = clinicSettings?.clinicAddress;
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="bg-white rounded-3xl p-7 sm:p-10 border border-sage-200 shadow-xl text-center space-y-6"
        >
          <div className="w-16 h-16 rounded-full bg-sage-100 text-sage-700 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-widest text-sage-700">
              Booking Confirmed
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl text-ink-900">
              Your session is reserved.
            </h1>
            <p className="text-sm text-ink-700 max-w-md mx-auto leading-relaxed">
              A confirmation email with your session details has been sent to{' '}
              <span className="font-medium text-ink-900">{user?.email}</span>, along with automatic 24-hour and 1-hour reminders.
            </p>
          </div>

          <div className="bg-alabaster rounded-2xl p-5 border border-ink-900/10 text-left space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-ink-500">Service</span>
              <span className="font-medium text-ink-900 text-right">
                {selectedCategory?.title || confirmedBooking?.category?.title}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-ink-500">Format</span>
              <span className="font-medium text-ink-900">
                {(confirmedBooking?.sessionMode || sessionMode) === 'online'
                  ? 'Online via Google Meet'
                  : 'In-Clinic Visit'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-ink-500">Date &amp; Time</span>
              <span className="font-medium text-ink-900 text-right">
                {formatReadableDate(confirmedBooking?.bookingDate || selectedDate)} ·{' '}
                {formatTimeRange12Hour(
                  normalizeTime(confirmedBooking?.slotTime?.startTime || selectedSlot?.startTime),
                  normalizeTime(confirmedBooking?.slotTime?.endTime || selectedSlot?.endTime)
                )}{' '}
                IST
              </span>
            </div>
            <div className="flex justify-between gap-4 pt-3 border-t border-ink-900/10">
              <span className="text-ink-500">Amount Paid</span>
              <span className="font-semibold text-sage-800">
                ₹{Number(confirmedBooking?.payment?.amountINR || selectedCategory?.priceINR || 0).toLocaleString('en-IN')}
              </span>
            </div>
            {(confirmedBooking?.sessionMode || sessionMode) === 'offline' && clinicAddress?.fullAddress && (
              <div className="pt-3 border-t border-ink-900/10 text-xs text-ink-700 leading-relaxed">
                <span className="font-semibold text-ink-900">Clinic Address: </span>
                {clinicAddress.fullAddress}
                {clinicAddress.city ? `, ${clinicAddress.city}` : ''}
                {clinicAddress.landmark ? ` (Landmark: ${clinicAddress.landmark})` : ''}
              </div>
            )}
            {confirmedBooking?._id && (
              <div className="pt-2 text-[11px] text-ink-500">
                Reference ID: <span className="font-mono">{confirmedBooking._id}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/portal"
              className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-medium text-sm px-6 py-3 rounded-full transition-colors shadow-sm"
            >
              <span>View in Client Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-white hover:bg-sand text-ink-900 border border-ink-900/15 font-medium text-sm px-6 py-3 rounded-full transition-colors"
            >
              Return Home
            </Link>
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      {/* Header */}
      <motion.div
        variants={pageStagger}
        initial="hidden"
        animate="visible"
        className="text-center max-w-2xl mx-auto space-y-2"
      >
        <motion.div
          variants={fadeUpItem}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-sage-700"
        >
          <ShieldCheck className="w-4 h-4" /> Confidential Booking
        </motion.div>
        <motion.h1
          variants={fadeUpItem}
          className="font-serif text-3xl sm:text-4xl text-ink-900"
        >
          Book your therapy session
        </motion.h1>
        <motion.p variants={fadeUpItem} className="text-sm text-ink-500">
          Take your time. Slots are held for 10 minutes once you continue to payment.
        </motion.p>
      </motion.div>

      {/* Progress Stepper */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center justify-between gap-2 bg-white rounded-2xl p-3 sm:p-4 border border-ink-900/10 shadow-xs"
      >
        {STEPS.map((item, idx) => {
          const isCompleted = step > item.id;
          const isCurrent = step === item.id;
          return (
            <div key={item.id} className="flex items-center flex-1 last:flex-none">
              <button
                type="button"
                disabled={item.id > step}
                aria-label={`Step ${item.id}: ${item.label}${isCompleted ? ' (completed)' : isCurrent ? ' (current)' : ''}`}
                onClick={() => {
                  if (item.id < step) {
                    setError('');
                    setStep(item.id);
                  }
                }}
                className={`flex items-center gap-2 text-xs sm:text-sm font-medium transition-colors ${
                  item.id < step ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                    isCompleted
                      ? 'bg-sage-700 text-white'
                      : isCurrent
                      ? 'bg-sage-800 text-white ring-4 ring-sage-100'
                      : 'bg-sand text-ink-500'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : item.id}
                </span>
                <span
                  className={`hidden sm:inline ${
                    isCurrent ? 'text-ink-900 font-semibold' : 'text-ink-500'
                  }`}
                >
                  {item.label}
                </span>
              </button>
              {idx < STEPS.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-2 sm:mx-3 rounded-full transition-colors ${
                    step > item.id ? 'bg-sage-700' : 'bg-sand'
                  }`}
                />
              )}
            </div>
          );
        })}
      </motion.div>

      {/* Main Wizard Card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="bg-white rounded-3xl p-6 sm:p-8 border border-ink-900/10 shadow-sm"
      >
        {/* Global Alert Banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              role="alert"
              className="mb-6 flex items-start gap-2.5 p-3.5 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900"
            >
              <AlertCircle className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {loadingInit ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-ink-500 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-sage-700" />
            <span>Loading available services...</span>
          </div>
        ) : initError ? (
          <div className="py-12 text-center space-y-4">
            <p className="text-sm text-ink-700">{initError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 bg-sage-700 text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {/* STEP 1: SERVICE & MODE */}
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="space-y-7"
              >
                <div className="space-y-3">
                  <h2 className="font-serif text-2xl text-ink-900">1. Choose your area of support</h2>
                  {categories.length === 0 ? (
                    <p className="text-sm text-ink-500 bg-alabaster rounded-2xl p-6 text-center">
                      No therapy services are currently available. Please check back soon.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {categories.map((cat) => {
                        const isSelected = cat._id === selectedCategoryId;
                        return (
                          <button
                            key={cat._id}
                            type="button"
                            onClick={() => handleSelectCategory(cat)}
                            className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                              isSelected
                                ? 'border-sage-700 bg-sage-50/70 shadow-sm'
                                : 'border-ink-900/10 bg-alabaster/50 hover:border-sage-600/40'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="text-xs font-medium bg-sage-100 text-sage-800 px-2.5 py-0.5 rounded-full">
                                  {cat.durationMinutes || 50} mins
                                </span>
                                <span className="text-base font-semibold text-ink-900">
                                  ₹{Number(cat.priceINR).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <h3 className="font-serif text-lg text-ink-900 mb-1">{cat.title}</h3>
                              <p className="text-xs text-ink-700 leading-relaxed">{cat.description}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {selectedCategory && (
                  <div className="space-y-3 pt-4 border-t border-ink-900/10">
                    <h3 className="text-sm font-semibold text-ink-900">Preferred session format</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        {
                          value: 'online',
                          label: 'Online Session',
                          desc: 'Private video call via Google Meet',
                          Icon: Video,
                        },
                        {
                          value: 'offline',
                          label: 'In-Clinic Session',
                          desc: clinicSettings?.clinicAddress?.city
                            ? `In person at ${clinicSettings.clinicAddress.city}`
                            : 'In person at our quiet clinic',
                          Icon: MapPin,
                        },
                      ].map(({ value, label, desc, Icon }) => {
                        const allowed =
                          !selectedCategory.allowedModes?.length ||
                          selectedCategory.allowedModes.includes(value);
                        const active = sessionMode === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            disabled={!allowed}
                            onClick={() => {
                              if (value !== sessionMode && pendingBooking) {
                                releasePendingHold(pendingBooking);
                              }
                              setSessionMode(value);
                            }}
                            className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition-all ${
                              !allowed
                                ? 'opacity-45 cursor-not-allowed border-ink-900/10 bg-sand/30'
                                : active
                                ? 'border-sage-700 bg-sage-50/70 cursor-pointer'
                                : 'border-ink-900/10 hover:border-sage-600/40 cursor-pointer'
                            }`}
                          >
                            <span
                              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                active ? 'bg-sage-700 text-white' : 'bg-sage-100 text-sage-800'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div>
                              <div className="text-sm font-semibold text-ink-900">{label}</div>
                              <div className="text-xs text-ink-500 mt-0.5">
                                {allowed ? desc : 'Not available for this service'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={!selectedCategory}
                    onClick={handleNextFromStep1}
                    className="group inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-medium text-sm px-6 py-3 rounded-full transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <span>Choose Date &amp; Time</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 2: DATE & LIVE SLOT */}
            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div className="space-y-1">
                  <h2 className="font-serif text-2xl text-ink-900">2. Pick a date &amp; live time slot</h2>
                  <p className="text-xs text-ink-500">All times are shown in IST (12-hour AM/PM format).</p>
                </div>

                <div className="max-w-xs">
                  <label className="block text-xs font-medium text-ink-700 mb-1.5" htmlFor="bookingDate">
                    Preferred Date
                  </label>
                  <div className="relative">
                    <CalendarDays className="w-4 h-4 text-sage-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="bookingDate"
                      type="date"
                      min={today}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value !== selectedDate && pendingBooking) {
                          releasePendingHold(pendingBooking);
                        }
                        setSelectedDate(e.target.value);
                        setSelectedSlot(null);
                        setError('');
                      }}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/35 focus:border-sage-600"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-900">
                      Available slots for {formatReadableDate(selectedDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => fetchSlots(selectedDate)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sage-700 hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </button>
                  </div>

                  {slotsLoading ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-sm text-ink-500">
                      <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
                      <span>Checking live availability...</span>
                    </div>
                  ) : slotsError ? (
                    <div className="p-4 rounded-2xl bg-terracotta-500/10 text-sm text-ink-900 border border-terracotta-500/25">
                      {slotsError}
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-alabaster border border-ink-900/10 text-center text-sm text-ink-600">
                      {slotsMessage || 'No available slots on this date. Please select another day.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {slots.map((slot) => {
                        const isChosen =
                          selectedSlot?.startTime === slot.startTime &&
                          selectedSlot?.endTime === slot.endTime;
                        return (
                          <button
                            key={`${slot.startTime}-${slot.endTime}`}
                            type="button"
                            onClick={() => {
                              if (
                                pendingBooking &&
                                (slot.startTime !== selectedSlot?.startTime ||
                                  slot.endTime !== selectedSlot?.endTime)
                              ) {
                                releasePendingHold(pendingBooking);
                              }
                              setSelectedSlot(slot);
                              setError('');
                            }}
                            className={`py-3 px-3 rounded-xl border-2 text-sm font-medium transition-all cursor-pointer ${
                              isChosen
                                ? 'border-sage-700 bg-sage-700 text-white shadow-sm'
                                : 'border-ink-900/10 bg-alabaster/50 text-ink-900 hover:border-sage-600/50 hover:bg-sage-50'
                            }`}
                          >
                            {formatTimeRange12Hour(slot.startTime, slot.endTime)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-ink-900/10">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setStep(1);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 px-4 py-2.5 rounded-full hover:bg-sand/60 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSlot}
                    onClick={handleNextFromStep2}
                    className="group inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-medium text-sm px-6 py-3 rounded-full transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <span>Continue to Intake</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 3: CONFIDENTIAL INTAKE */}
            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div className="space-y-1.5">
                  <h2 className="font-serif text-2xl text-ink-900">3. Brief confidential intake</h2>
                  <p className="text-xs text-ink-600 inline-flex items-center gap-1.5 bg-sage-50 text-sage-800 px-3 py-1.5 rounded-full border border-sage-200">
                    <Lock className="w-3.5 h-3.5" />
                    Shared only with your psychologist prior to the session.
                  </p>
                </div>

                {selectedCategory?.customQuestionnaire?.length > 0 ? (
                  <div className="space-y-5">
                    {selectedCategory.customQuestionnaire.map((q) => (
                      <div key={q._id || q.questionText}>
                        <label className="block text-sm font-medium text-ink-900 mb-1.5">
                          {q.questionText}
                          {q.isRequired && <span className="text-terracotta-500 ml-1">*</span>}
                        </label>
                        <textarea
                          rows={3}
                          required={Boolean(q.isRequired)}
                          aria-required={Boolean(q.isRequired)}
                          value={intakeAnswers[q.questionText] || ''}
                          onChange={(e) =>
                            setIntakeAnswers((prev) => ({
                              ...prev,
                              [q.questionText]: e.target.value,
                            }))
                          }
                          placeholder="Share as much or as little as feels comfortable..."
                          className="w-full p-3.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/35 focus:border-sage-600"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="generalIntake"
                      className="block text-sm font-medium text-ink-900 mb-1.5"
                    >
                      What brings you to therapy right now? (Optional)
                    </label>
                    <textarea
                      id="generalIntake"
                      rows={4}
                      value={generalNote}
                      onChange={(e) => setGeneralNote(e.target.value)}
                      placeholder="You can share a few lines about what has felt heavy lately, or leave this blank to talk during the session."
                      className="w-full p-3.5 rounded-xl border border-ink-900/15 bg-alabaster/40 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-sage-600/35 focus:border-sage-600"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-ink-900/10">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 px-4 py-2.5 rounded-full hover:bg-sand/60 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextFromStep3}
                    className="group inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-medium text-sm px-6 py-3 rounded-full transition-colors shadow-sm cursor-pointer"
                  >
                    <span>Review &amp; Pay</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 4: REVIEW, 10-MIN HOLD & RAZORPAY */}
            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl text-ink-900">4. Review &amp; complete booking</h2>
                  {pendingBooking && lockSecondsLeft > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-full">
                      <Clock className="w-3.5 h-3.5" />
                      Slot held for {formatCountdown(lockSecondsLeft)}
                    </span>
                  )}
                </div>

                {/* Summary Box */}
                <div className="bg-alabaster rounded-2xl p-5 sm:p-6 border border-ink-900/10 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-ink-500">Service</span>
                    <span className="font-semibold text-ink-900 text-right">
                      {selectedCategory?.title}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-ink-500">Duration</span>
                    <span className="font-medium text-ink-900">
                      {selectedCategory?.durationMinutes || 50} minutes
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-ink-500">Format</span>
                    <span className="font-medium text-ink-900">
                      {sessionMode === 'online' ? 'Online via Google Meet' : 'In-Clinic Session'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-ink-500">Date &amp; Time</span>
                    <span className="font-medium text-ink-900 text-right">
                      {formatReadableDate(selectedDate)} ·{' '}
                      {formatTimeRange12Hour(selectedSlot?.startTime, selectedSlot?.endTime)} IST
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 pt-3 border-t border-ink-900/10 text-base">
                    <span className="font-medium text-ink-900">Total Fee</span>
                    <span className="font-serif text-2xl text-sage-800">
                      ₹{Number(selectedCategory?.priceINR || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {!user ? (
                  <div className="p-4 rounded-2xl bg-sage-50 border border-sage-200 text-sm text-ink-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      Please sign in first so we can send your confirmation and link this session to your Client Portal.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        saveDraft(4);
                        navigate('/login?redirect=/book', { state: { from: '/book' } });
                      }}
                      className="shrink-0 bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium px-5 py-2.5 rounded-full cursor-pointer"
                    >
                      Sign In to Continue
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-ink-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sage-700" />
                    Payments are processed securely via Razorpay. Booking confirms immediately after verification.
                  </p>
                )}

                {pendingBooking && lockSecondsLeft === 0 && (
                  <div className="p-3.5 rounded-2xl bg-terracotta-500/10 border border-terracotta-500/30 text-sm text-ink-900 flex flex-wrap items-center justify-between gap-2">
                    <span>Your 10-minute reservation expired. Please choose a fresh slot.</span>
                    <button
                      type="button"
                      onClick={handlePickDifferentSlot}
                      className="text-xs font-semibold text-sage-800 underline cursor-pointer"
                    >
                      Pick another slot
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-ink-900/10">
                  <button
                    type="button"
                    disabled={isInitiating || isVerifying}
                    onClick={handlePickDifferentSlot}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 px-4 py-2.5 rounded-full hover:bg-sand/60 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Change Slot</span>
                  </button>

                  {user && (
                    <button
                      type="button"
                      disabled={isInitiating || isVerifying}
                      onClick={handlePayNow}
                      className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-semibold text-sm px-7 py-3.5 rounded-full transition-colors shadow-md cursor-pointer disabled:opacity-60"
                    >
                      {isInitiating || isVerifying ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{isVerifying ? 'Confirming payment...' : 'Reserving slot...'}</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {pendingBooking && lockSecondsLeft > 5
                              ? `Retry Payment · ₹${Number(selectedCategory?.priceINR || 0).toLocaleString('en-IN')}`
                              : `Hold Slot & Pay ₹${Number(selectedCategory?.priceINR || 0).toLocaleString('en-IN')}`}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </motion.div>
    </section>
  );
}
