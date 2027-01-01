import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useMotionValueEvent,
} from 'framer-motion';
import {
  ArrowRight,
  ArrowUp,
  ShieldCheck,
  Clock,
  Video,
  MapPin,
  ChevronDown,
  UserRound,
  CalendarClock,
  Leaf,
  Languages,
  Award,
  Sparkles,
} from 'lucide-react';
import api from '../services/api';
import heroClinicImg from '../assets/hero-clinic.jpg';
import onlineSessionImg from '../assets/online-session.jpg';
import mindfulSpaceImg from '../assets/mindful-space.jpg';
import clinicNookImg from '../assets/clinic-nook.jpg';
import clinicRoomImg from '../assets/clinic-room.jpg';

const Journey3D = lazy(() => import('../components/Journey3D'));

const MARQUEE_ITEMS = [
  '100% Confidential',
  'Online via Google Meet',
  'Calm In-Clinic Sanctuary',
  'Evidence-Based Care',
  'No Commute Required',
  'Flexible Rescheduling',
  'First-Time Friendly',
];

const APPROACH_PILLARS = [
  {
    id: 'relationship',
    tag: 'In-Clinic Sanctuary',
    title: 'Relationship-first therapy',
    summary:
      'Meaningful change starts when you feel genuinely heard. We move slowly, build trust first, and create a room—physical or virtual—where you never have to perform.',
    detail: 'Private 1-on-1 consultations in a quiet, sunlit clinic or online.',
    image: clinicNookImg,
    alt: 'Warm psychologist listening attentively to a client during a private 1-on-1 in-clinic therapy conversation',
  },
  {
    id: 'evidence',
    tag: 'Mindful Reflection',
    title: 'Evidence-based care tailored to you',
    summary:
      'No cookie-cutter scripts. Sessions blend structured clinical methods—such as CBT, ACT, and mindfulness-based grounding—with warm, human conversation.',
    detail: 'Practical tools you can apply between sessions for lasting relief.',
    image: mindfulSpaceImg,
    alt: 'Calm woman seated beside a sunlit sheer-curtained window gazing peacefully outward with soft sage greenery',
  },
  {
    id: 'pace',
    tag: 'From Home',
    title: 'Flexible care at your own pace',
    summary:
      'Whether you join online via Google Meet from the comfort of home or step into our peaceful clinic, every session follows the same thoughtful, unhurried flow.',
    detail: 'Seamless online booking with automated 24-hour and 1-hour reminders.',
    image: onlineSessionImg,
    alt: 'Relaxed young man smiling warmly during a private online therapy session from a sunlit home corner',
  },
];

const MODALITIES = ['CBT', 'ACT', 'Mindfulness-Based', 'Trauma-Informed'];

const FAQS = [
  {
    q: 'Is everything I share completely confidential?',
    a: 'Yes. All sessions, pre-booking intake answers, and therapist clinical notes are strictly confidential and never shared with third parties, except where required by law for immediate physical safety.',
  },
  {
    q: 'Should I choose an Online or In-Clinic session?',
    a: 'Both formats follow the exact same structured therapy flow. Online sessions via Google Meet save travel time and offer home comfort, while In-Clinic sessions give you a quiet, dedicated space.',
  },
  {
    q: 'How does booking confirmation work?',
    a: 'Once you pick a slot, it is reserved for 10 minutes while you complete secure payment via Razorpay. You immediately receive a confirmation email plus automated 24-hour and 1-hour reminders.',
  },
  {
    q: 'What if I need to reschedule?',
    a: 'You can request a reschedule up to 24 hours before your scheduled time by replying to your confirmation email.',
  },
  {
    q: 'What if I do not know what to talk about in my first session?',
    a: 'That is completely normal. Your first session is a gentle, guided conversation about what brought you here, what has felt heavy lately, and what support looks like for you—no preparation needed.',
  },
];

const easeCalm = [0.22, 1, 0.36, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: easeCalm },
  },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.09 },
  },
};

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [clinicSettings, setClinicSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePillarIndex, setActivePillarIndex] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Refs for scroll-linked parallax sections
  const heroRef = useRef(null);
  const clinicRef = useRef(null);

  // 1. Global top scroll progress bar & Back-to-Top visibility
  const { scrollY, scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 25,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setShowBackToTop(latest > 450);
  });

  // 2. Hero scroll-linked parallax, scale & fade
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroTextY = useTransform(heroScroll, [0, 1], [0, 40]);
  const heroCardY = useTransform(heroScroll, [0, 1], [0, -36]);
  const heroBgScale = useTransform(heroScroll, [0, 1], [1, 1.08]);
  const heroPhotoScale = useTransform(heroScroll, [0, 1], [1, 1.1]);
  const heroOpacity = useTransform(heroScroll, [0, 0.85], [1, 0.2]);
  const blobTopY = useTransform(heroScroll, [0, 1], [0, 90]);
  const blobBottomY = useTransform(heroScroll, [0, 1], [0, -65]);

  // 3. Therapist & Clinic Location dual-speed scroll parallax
  const { scrollYProgress: clinicScroll } = useScroll({
    target: clinicRef,
    offset: ['start end', 'end start'],
  });
  const therapistCardY = useTransform(clinicScroll, [0, 1], [28, -28]);
  const locationCardY = useTransform(clinicScroll, [0, 1], [52, -20]);

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const [catRes, settingsRes] = await Promise.allSettled([
          api.get('/categories'),
          api.get('/clinic-settings'),
        ]);

        if (catRes.status === 'fulfilled') {
          const list = catRes.value.data?.data || catRes.value.data || [];
          setCategories(Array.isArray(list) ? list : []);
        } else {
          setError('Unable to load consultation services right now. Please refresh.');
        }

        if (settingsRes.status === 'fulfilled') {
          setClinicSettings(settingsRes.value.data?.data || settingsRes.value.data || null);
        }
      } catch (err) {
        console.error(err);
        setError('Something went wrong while loading clinic details.');
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, []);

  const validPrices = categories
    .map((c) => Number(c.priceINR) || 0)
    .filter((price) => price > 0);
  const startingPrice = validPrices.length ? Math.min(...validPrices) : null;
  const activePillar = APPROACH_PILLARS[activePillarIndex];

  return (
    <div className="relative overflow-x-clip">
      {/* SCROLL PROGRESS BAR */}
      <motion.div
        style={{ scaleX: smoothProgress }}
        className="fixed top-0 left-0 right-0 h-1 bg-gold-gradient origin-left z-50 pointer-events-none"
      />

      {/* FULL-SCREEN 3D STORY INTRO — PLAYS FIRST ON LOAD */}
      <Suspense
        fallback={
          <section className="h-[100dvh] bg-[#1B2630] flex flex-col items-center justify-center gap-3 px-4 text-center">
            <div className="w-8 h-8 rounded-full border-2 border-sage-200/40 border-t-sage-200 animate-spin" />
            <p className="text-sm text-alabaster/80">Preparing your calm space...</p>
          </section>
        }
      >
        <Journey3D />
      </Suspense>

      {/* HERO SECTION */}
      <section
        id="hero-content"
        ref={heroRef}
        className="relative bg-gradient-to-br from-alabaster via-sage-50/70 to-sand/60 overflow-hidden"
      >
        {/* Subtle ambient photo backdrop */}
        <motion.div
          style={{ scale: heroBgScale }}
          className="pointer-events-none absolute inset-0 opacity-[0.12] will-change-transform"
        >
          <img
            src={clinicRoomImg}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover"
          />
        </motion.div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-alabaster/95 via-alabaster/80 to-sand/45"
        />

        {/* Scroll-moving ambient background glows */}
        <motion.div
          style={{ y: blobTopY }}
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-sage-200/35 blur-3xl"
        />
        <motion.div
          style={{ y: blobBottomY }}
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-terracotta-500/10 blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              style={{ y: heroTextY, opacity: heroOpacity }}
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="lg:col-span-6 space-y-6 will-change-transform"
            >
              <motion.div
                variants={fadeUp}
                className="inline-flex items-center gap-2 bg-sage-100/95 backdrop-blur-xs text-sage-800 text-xs font-medium px-3.5 py-1.5 rounded-full shadow-xs"
              >
                <span className="w-2 h-2 rounded-full bg-sage-600 animate-pulse" />
                Accepting New Clients · Online &amp; In-Clinic
              </motion.div>

              <motion.h1
                variants={fadeUp}
                className="font-serif text-4xl sm:text-5xl font-medium text-ink-900 leading-[1.12] tracking-tight"
              >
                A calm, confidential space to breathe, unpack, and heal.
              </motion.h1>

              <motion.p
                variants={fadeUp}
                className="text-base sm:text-lg text-ink-700 leading-relaxed max-w-xl"
              >
                Evidence-based therapy for anxiety, burnout, mood, and relationships—available online via Google Meet or in person at our peaceful clinic.
              </motion.p>

              <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-3 pt-1">
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    to="/book"
                    className="group inline-flex items-center gap-2 bg-gold-gradient bg-gold-gradient-hover text-white font-medium px-6 py-3.5 rounded-full transition duration-300 shadow-sm hover:shadow-md"
                  >
                    <span>Book Your Session</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </motion.div>
                <motion.a
                  href="#services"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="inline-flex items-center gap-2 bg-white/90 hover:bg-sand text-ink-900 border border-ink-900/15 font-medium px-6 py-3.5 rounded-full transition-colors duration-300 backdrop-blur-xs"
                >
                  Explore Services &amp; Fees
                </motion.a>
              </motion.div>

              <motion.div
                variants={fadeUp}
                className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-ink-500"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sage-700" /> 100% Confidential
                </span>
                {startingPrice && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-sage-700" /> Sessions from ₹{startingPrice.toLocaleString('en-IN')}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-sage-700" /> Online &amp; In-Clinic
                </span>
              </motion.div>
            </motion.div>

            {/* Layered Editorial Photo + 3-Step Onboarding Card */}
            <motion.div
              style={{ y: heroCardY }}
              initial={{ opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.12, ease: easeCalm }}
              className="lg:col-span-6 will-change-transform"
            >
              <div className="rounded-3xl overflow-hidden shadow-2xl border border-white/60 bg-sage-800">
                <div className="relative h-60 sm:h-72 overflow-hidden group">
                  <motion.div
                    style={{ scale: heroPhotoScale }}
                    className="w-full h-full will-change-transform"
                  >
                    <motion.img
                      src={heroClinicImg}
                      alt="Relaxed woman smiling warmly on a sunlit cream linen sofa during an online therapy session from home"
                      initial={{ scale: 1.08, opacity: 0.7 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 1.1, ease: easeCalm }}
                      className="w-full h-full object-cover object-[65%_25%]"
                    />
                  </motion.div>
                  <div className="absolute inset-0 bg-gradient-to-t from-sage-800 via-sage-800/20 to-transparent" />
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.45, ease: easeCalm }}
                    className="absolute top-4 left-4 inline-flex items-center gap-1.5 bg-alabaster/90 backdrop-blur-sm text-sage-800 text-[11px] font-semibold uppercase tracking-wider px-3 py-1.5 rounded-full shadow-sm"
                  >
                    <Leaf className="w-3.5 h-3.5 text-sage-600" />
                    Private · Unhurried · Safe
                  </motion.div>
                </div>

                <div className="text-alabaster px-6 sm:px-8 pt-2 pb-7 space-y-5">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-sage-200 font-semibold">
                      <CalendarClock className="w-4 h-4" /> First-Time Friendly
                    </div>
                    <h2 className="font-serif text-2xl text-white leading-snug">
                      Start at your own pace—no referrals or long forms required.
                    </h2>
                  </div>

                  <div className="space-y-2.5 text-sm text-sage-100/90">
                    {[
                      'Choose your concern area and preferred mode (Online or In-Clinic).',
                      'Pick a live time slot and share a brief confidential intake note.',
                      'Confirm securely via Razorpay and get instant email reminders.',
                    ].map((step, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.45, delay: 0.35 + index * 0.1, ease: easeCalm }}
                        whileHover={{ x: 4 }}
                        className="flex items-start gap-3 bg-white/10 hover:bg-white/15 rounded-2xl p-3 transition-colors duration-300"
                      >
                        <span className="w-6 h-6 rounded-full bg-sage-200 text-sage-800 text-xs font-bold flex items-center justify-center shrink-0">
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SOFT BENEFIT MARQUEE STRIP */}
      <div
        aria-label="Key clinic benefits"
        className="bg-gold-gradient text-white py-3.5 border-y border-sage-200/50 overflow-hidden select-none"
      >
        <div className="animate-marquee items-center">
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              aria-hidden={dupIndex === 1}
              className="flex items-center shrink-0 gap-8 pr-8"
            >
              {MARQUEE_ITEMS.map((item) => (
                <span
                  key={`${dupIndex}-${item}`}
                  className="inline-flex items-center gap-8 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] whitespace-nowrap"
                >
                  <span>{item}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-terracotta-500/80" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* LIVE SERVICE CATEGORIES */}
      <section id="services" className="relative bg-white border-y border-ink-900/10 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            variants={fadeUp}
            className="max-w-2xl mb-10"
          >
            <div className="text-xs font-semibold uppercase tracking-widest text-sage-700 mb-2">
              Areas of Support
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-ink-900 mb-3">
              Focused therapy tailored to what you are carrying.
            </h2>
            <p className="text-ink-500 text-sm sm:text-base">
              Transparent pricing with zero hidden charges. Choose a service to view live available slots.
            </p>
          </motion.div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((n) => (
                <div key={n} className="h-48 rounded-2xl bg-sand/70 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="p-5 rounded-2xl bg-terracotta-500/10 text-ink-900 text-sm border border-terracotta-500/30">
              {error}
            </div>
          ) : categories.length === 0 ? (
            <div className="p-8 rounded-2xl bg-alabaster text-center text-sm text-ink-500 border border-ink-900/10">
              No consultation services are currently listed. Please check back soon.
            </div>
          ) : (
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              {categories.map((cat) => {
                const allowed =
                  Array.isArray(cat.allowedModes) && cat.allowedModes.length > 0
                    ? cat.allowedModes
                    : ['online', 'offline'];
                return (
                <motion.div
                  key={cat._id}
                  variants={fadeUp}
                  whileHover={{ y: -5 }}
                  transition={{ duration: 0.28, ease: easeCalm }}
                  className="group bg-alabaster hover:bg-sage-50/75 border border-ink-900/10 hover:border-sage-600/40 rounded-2xl p-6 transition-colors duration-300 hover:shadow-lg flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-medium bg-sage-100 text-sage-800 px-2.5 py-1 rounded-full">
                        {cat.durationMinutes || cat.durationMins || cat.duration || 50} mins
                      </span>
                      <span className="text-base font-semibold text-ink-900">
                        ₹{Number(cat.priceINR).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl text-ink-900 mb-2">{cat.title}</h3>
                    <p className="text-sm text-ink-700 leading-relaxed">
                      {cat.description || 'Personalized 1-on-1 therapeutic consultation tailored to your goals.'}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-ink-900/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-ink-500">
                      {allowed.includes('online') && (
                        <span className="inline-flex items-center gap-1">
                          <Video className="w-3.5 h-3.5" /> Online
                        </span>
                      )}
                      {allowed.includes('online') && allowed.includes('offline') && <span>·</span>}
                      {allowed.includes('offline') && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> In-Clinic
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/book?service=${encodeURIComponent(cat.slug || cat._id)}`}
                      state={{ categoryId: cat._id }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-700 group-hover:text-sage-800"
                    >
                      <span>Book Session</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </div>
                </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>
      </section>

      {/* INTERACTIVE APPROACH & SPACES ACCORDION */}
      <section className="relative bg-alabaster py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            variants={fadeUp}
            className="text-center max-w-2xl mx-auto mb-12"
          >
            <div className="text-xs font-semibold uppercase tracking-widest text-sage-700 mb-2">
              How We Work Together
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-ink-900 mb-3">
              Thoughtful care shaped around real life.
            </h2>
            <p className="text-sm sm:text-base text-ink-500">
              Select a pillar below to preview our approach and the spaces designed to help you slow down.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Cross-fading Space Photograph */}
            <div className="lg:col-span-6 space-y-4">
              <div className="relative aspect-[4/3] rounded-3xl overflow-hidden shadow-xl border border-ink-900/10 bg-sand/60">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activePillar.id}
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.45, ease: easeCalm }}
                    className="absolute inset-0"
                  >
                    <img
                      src={activePillar.image}
                      alt={activePillar.alt}
                      className="w-full h-full object-cover object-[50%_20%]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-900/65 via-ink-900/10 to-transparent" />
                    <div className="absolute top-4 left-4 text-[11px] font-semibold uppercase tracking-wider bg-alabaster/90 backdrop-blur-xs text-sage-800 px-3 py-1.5 rounded-full shadow-xs">
                      {activePillar.tag}
                    </div>
                    <div className="absolute bottom-5 left-5 right-5 text-white">
                      <p className="text-sm font-medium leading-snug">
                        {activePillar.detail}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Thumbnail Quick Switcher */}
              <div className="grid grid-cols-3 gap-3">
                {APPROACH_PILLARS.map((pillar, idx) => {
                  const isActive = idx === activePillarIndex;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      onClick={() => setActivePillarIndex(idx)}
                      aria-label={`View ${pillar.title}`}
                      aria-pressed={isActive}
                      className={`group relative aspect-[16/10] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        isActive
                          ? 'border-sage-700 shadow-md scale-[1.02]'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={pillar.image}
                        alt={pillar.tag}
                        loading="lazy"
                        className="w-full h-full object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-105"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Pillars List */}
            <div className="lg:col-span-6 space-y-3.5">
              {APPROACH_PILLARS.map((pillar, idx) => {
                const isActive = idx === activePillarIndex;
                return (
                  <div
                    key={pillar.id}
                    className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                      isActive
                        ? 'bg-white border-sage-600/45 shadow-md ring-1 ring-sage-600/10'
                        : 'bg-white/65 border-ink-900/10 hover:bg-white hover:border-sage-600/30'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePillarIndex(idx)}
                      aria-expanded={isActive}
                      className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-sage-700 text-white'
                              : 'bg-sage-100 text-sage-800'
                          }`}
                        >
                          0{idx + 1}
                        </span>
                        <h3 className="font-serif text-xl text-ink-900">
                          {pillar.title}
                        </h3>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-300 ${
                          isActive ? 'rotate-180 text-sage-700' : 'text-ink-500'
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          key="pillar-body"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: easeCalm }}
                          className="overflow-hidden"
                        >
                          <div className="px-6 pb-5 pl-[4.5rem] text-sm text-ink-700 leading-relaxed">
                            {pillar.summary}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}

              <div className="pt-3">
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="inline-block">
                  <Link
                    to="/book"
                    className="group inline-flex items-center gap-2 bg-gold-gradient bg-gold-gradient-hover text-white text-sm font-medium px-6 py-3 rounded-full transition shadow-sm"
                  >
                    <span>Book Your First Session</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THERAPIST & PUBLIC CLINIC ADDRESS WITH SCROLL PARALLAX */}
      <section
        ref={clinicRef}
        className="relative bg-sand/70 border-y border-ink-900/10 py-20 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <motion.div
            style={{ y: therapistCardY }}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: easeCalm }}
            className="lg:col-span-7 bg-white rounded-3xl p-7 sm:p-9 border border-ink-900/10 shadow-sm hover:shadow-md transition-shadow duration-300 will-change-transform flex flex-col justify-between gap-6"
          >
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              {/* Portrait-ready headshot slot */}
              <div className="w-28 h-36 sm:w-32 sm:h-40 rounded-2xl bg-gradient-to-br from-sage-100 to-sand/80 text-sage-700 flex flex-col items-center justify-center shrink-0 border border-sage-200 shadow-inner">
                <UserRound className="w-11 h-11" />
                <span className="text-[10px] uppercase tracking-wider mt-1.5 font-semibold text-sage-800/80">
                  Portrait Slot
                </span>
              </div>

              <div className="space-y-3 flex-1">
                <div className="text-xs font-semibold uppercase tracking-widest text-terracotta-500">
                  About Your Therapist
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl text-ink-900">
                  [Therapist Full Name]
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sage-800 bg-sage-50 px-3 py-1 rounded-full border border-sage-200">
                    <Award className="w-3.5 h-3.5 text-sage-700" />
                    [Clinical Psychologist · RCI Reg.]
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700 bg-alabaster px-3 py-1 rounded-full border border-ink-900/10">
                    <Languages className="w-3.5 h-3.5 text-sage-700" />
                    [English · Hindi]
                  </span>
                </div>
                <p className="text-sm text-ink-700 leading-relaxed">
                  Dedicated to offering warm, non-judgmental, evidence-based mental health support in a private setting. Replace this section with your client&apos;s real bio, experience, and RCI registration details before launch.
                </p>
              </div>
            </div>

            <div className="space-y-4 pt-5 border-t border-ink-900/10">
              <blockquote className="font-serif italic text-base sm:text-lg text-ink-900/90 leading-relaxed border-l-2 border-sage-600 pl-4">
                &ldquo;Therapy is not about fixing what is broken—it is about creating a steady, compassionate space where you can understand yourself more clearly.&rdquo;
              </blockquote>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider font-semibold text-ink-500 mr-1">
                  <Sparkles className="w-3.5 h-3.5 text-terracotta-500" /> Modalities:
                </span>
                {MODALITIES.map((mod) => (
                  <span
                    key={mod}
                    className="text-xs font-medium bg-sage-50 text-sage-800 border border-sage-200/80 px-2.5 py-1 rounded-full"
                  >
                    {mod}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>

          <motion.div
            style={{ y: locationCardY }}
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, delay: 0.1, ease: easeCalm }}
            className="lg:col-span-5 bg-sage-800 text-alabaster rounded-3xl overflow-hidden shadow-md flex flex-col justify-between will-change-transform group"
          >
            <div className="relative h-36 overflow-hidden">
              <img
                src={clinicRoomImg}
                alt="Sunlit arched clinic sanctuary nook with a cream chair and olive plant"
                loading="lazy"
                className="w-full h-full object-cover object-center opacity-85 transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-sage-800 via-sage-800/45 to-transparent" />
            </div>

            <div className="px-7 sm:px-8 pb-7 sm:pb-8 pt-2 flex-1 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-sage-200 font-semibold mb-3">
                  <MapPin className="w-4 h-4" /> Visit In-Clinic
                </div>
                <h3 className="font-serif text-2xl text-white mb-3">Clinic Location</h3>
                <p className="text-sm text-sage-100 leading-relaxed">
                  {clinicSettings?.clinicAddress?.fullAddress
                    ? `${clinicSettings.clinicAddress.fullAddress}${clinicSettings.clinicAddress.city ? `, ${clinicSettings.clinicAddress.city}` : ''}`
                    : '[Clinic Address — configure in Admin Clinic Settings]'}
                </p>
                {clinicSettings?.clinicAddress?.landmark && (
                  <p className="text-xs text-sage-200/80 mt-1">
                    Landmark: {clinicSettings.clinicAddress.landmark}
                  </p>
                )}
                {clinicSettings?.clinicAddress?.googleMapsUrl && (
                  <a
                    href={clinicSettings.clinicAddress.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs text-sage-200 underline underline-offset-4 mt-2 hover:text-white transition-colors"
                  >
                    Open in Google Maps →
                  </a>
                )}
                <div className="mt-5 pt-4 border-t border-white/15 space-y-2 text-xs text-sage-100">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-sage-200" /> Online consultations via Google Meet
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-sage-200" /> Private 1-on-1 appointment-only visits
                  </div>
                </div>
              </div>
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="mt-6">
                <Link
                  to="/book"
                  className="block w-full text-center bg-alabaster hover:bg-white text-sage-800 font-semibold text-sm py-3 rounded-full transition-colors duration-300 shadow-sm"
                >
                  Check Available Slots
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FAQ ACCORDION */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.25 }}
          variants={fadeUp}
          className="text-center mb-10"
        >
          <div className="text-xs font-semibold uppercase tracking-widest text-sage-700 mb-2">
            Common Questions
          </div>
          <h2 className="font-serif text-3xl text-ink-900">Everything you might be wondering.</h2>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="space-y-3"
        >
          {FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <motion.div
                key={faq.q}
                variants={fadeUp}
                className={`bg-white rounded-2xl border overflow-hidden shadow-xs transition-colors duration-300 ${
                  isOpen
                    ? 'border-sage-600/40 ring-1 ring-sage-600/10'
                    : 'border-ink-900/10 hover:border-sage-600/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-ink-900 hover:bg-sage-50/50 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-ink-500 shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180 text-sage-700' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="content"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: easeCalm }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 text-sm text-ink-700 leading-relaxed border-t border-ink-900/5 pt-3">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* EMOTIONAL CLOSING CTA BANNER */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: easeCalm }}
          className="relative rounded-3xl overflow-hidden bg-sage-800 text-alabaster px-6 py-14 sm:px-12 sm:py-16 text-center shadow-xl"
        >
          <img
            src={clinicRoomImg}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-sage-800/85 via-sage-700/80 to-sage-600/80"
          />

          <div className="relative max-w-2xl mx-auto space-y-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-sage-200">
              <Leaf className="w-3.5 h-3.5" /> Ready When You Are
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-white leading-tight">
              Taking the first step can feel heavy—you do not have to carry it alone.
            </h2>
            <p className="text-sm sm:text-base text-sage-100/90 max-w-xl mx-auto leading-relaxed">
              Reserve a calm, confidential online or in-clinic session whenever the timing feels right for you.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  to="/book"
                  className="group inline-flex items-center gap-2 bg-alabaster hover:bg-white text-sage-800 font-semibold text-sm sm:text-base px-7 py-3.5 rounded-full transition-colors shadow-md"
                >
                  <span>Book Your Session</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </motion.div>
            </div>
            <p className="text-xs text-sage-200/80 pt-1">
              No referrals required · Instant confirmation &amp; reminders
            </p>
          </div>
        </motion.div>
      </section>

      {/* FLOATING BACK TO TOP BUTTON */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            initial={{ opacity: 0, y: 20, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.85 }}
            whileHover={{ y: -3, scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to top"
            className="fixed bottom-5 right-4 sm:bottom-6 sm:right-6 z-40 w-11 h-11 rounded-full bg-gold-gradient bg-gold-gradient-hover text-white shadow-lg flex items-center justify-center transition cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
