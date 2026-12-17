import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowRight,
    ShieldCheck,
    Clock,
    Video,
    MapPin,
    ChevronDown,
    ChevronUp,
    UserRound,
    CalendarClock,
} from 'lucide-react';
import api from '../services/api';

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
];

export default function Home() {
    const [categories, setCategories] = useState([]);
    const [clinicSettings, setClinicSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [openFaqIndex, setOpenFaqIndex] = useState(0);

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

    const startingPrice = categories.length
        ? Math.min(...categories.map((c) => Number(c.priceINR) || 0).filter(Boolean))
        : null;

    return (
        <div>
            {/* HERO SECTION */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20 ">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                    <div className="lg:col-span-7 space-y-6">
                        <div className="inline-flex items-center gap-2 bg-sage-100 text-sage-800 text-xs font-medium px-3.5 py-1.5 rounded-full">
                            <span className="w-2 h-2 rounded-full bg-sage-600 animate-pulse" />
                            Accepting New Clients · Online &amp; In-Clinic
                        </div>

                        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-ink-900 leading-[1.12] tracking-tight">
                            A calm, confidential space to breathe, unpack, and heal.
                        </h1>

                        <p className="text-base sm:text-lg text-ink-700 leading-relaxed max-w-xl">
                            Evidence-based therapy for anxiety, burnout, mood, and relationships—available online via Google Meet or in person at our peaceful clinic.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Link
                                to="/book"
                                className="inline-flex items-center gap-2 bg-sage-700 hover:bg-sage-800 text-white font-medium px-6 py-3.5 rounded-full transition shadow-sm"
                            >
                                <span>Book Your Session</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                            <a
                                href="#services"
                                className="inline-flex items-center gap-2 bg-white hover:bg-sand text-ink-900 border border-ink-900/15 font-medium px-6 py-3.5 rounded-full transition"
                            >
                                Explore Services &amp; Fees
                            </a>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-ink-500">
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
                        </div>
                    </div>

                    {/* Calm Visual Card */}
                    <div className="lg:col-span-5">
                        <div className="bg-sage-800 text-alabaster rounded-3xl p-7 sm:p-8 shadow-lg space-y-6">
                            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-sage-200 font-semibold">
                                <CalendarClock className="w-4 h-4" /> First-Time Friendly
                            </div>
                            <h2 className="font-serif text-2xl sm:text-3xl text-white leading-snug">
                                Start at your own pace—no referrals or long forms required.
                            </h2>
                            <div className="space-y-3 text-sm text-sage-100/90">
                                <div className="flex items-start gap-3 bg-white/10 rounded-2xl p-3.5">
                                    <span className="w-6 h-6 rounded-full bg-sage-200 text-sage-800 text-xs font-bold flex items-center justify-center shrink-0">1</span>
                                    <span>Choose your concern area and preferred mode (Online or In-Clinic).</span>
                                </div>
                                <div className="flex items-start gap-3 bg-white/10 rounded-2xl p-3.5">
                                    <span className="w-6 h-6 rounded-full bg-sage-200 text-sage-800 text-xs font-bold flex items-center justify-center shrink-0">2</span>
                                    <span>Pick a live time slot and share a brief confidential intake note.</span>
                                </div>
                                <div className="flex items-start gap-3 bg-white/10 rounded-2xl p-3.5">
                                    <span className="w-6 h-6 rounded-full bg-sage-200 text-sage-800 text-xs font-bold flex items-center justify-center shrink-0">3</span>
                                    <span>Confirm securely via Razorpay and get instant email reminders.</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* LIVE SERVICE CATEGORIES */}
            <section id="services" className="bg-white border-y border-ink-900/10 py-16">
                <div className="max-w-6xl mx-auto px-4 sm:px-6">
                    <div className="max-w-2xl mb-10">
                        <div className="text-xs font-semibold uppercase tracking-widest text-sage-700 mb-2">
                            Areas of Support
                        </div>
                        <h2 className="font-serif text-3xl sm:text-4xl text-ink-900 mb-3">
                            Focused therapy tailored to what you are carrying.
                        </h2>
                        <p className="text-ink-500 text-sm sm:text-base">
                            Transparent pricing with zero hidden charges. Choose a service to view live available slots.
                        </p>
                    </div>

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
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {categories.map((cat) => (
                                <div
                                    key={cat._id}
                                    className="group bg-alabaster hover:bg-sage-50/70 border border-ink-900/10 hover:border-sage-600/40 rounded-2xl p-6 transition flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <span className="text-xs font-medium bg-sage-100 text-sage-800 px-2.5 py-1 rounded-full">
                                                {cat.durationMins || cat.duration || 50} mins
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
                                            <span className="inline-flex items-center gap-1">
                                                <Video className="w-3.5 h-3.5" /> Online
                                            </span>
                                            <span>·</span>
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin className="w-3.5 h-3.5" /> In-Clinic
                                            </span>
                                        </div>
                                        <Link
                                            to="/book"
                                            state={{ categoryId: cat._id }}
                                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-700 group-hover:text-sage-800"
                                        >
                                            <span>Book Session</span>
                                            <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" />
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* THERAPIST & PUBLIC CLINIC ADDRESS */}
            <section className="bg-sand/70 border-b border-ink-900/10 py-16">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                    <div className="lg:col-span-7 bg-white rounded-3xl p-7 sm:p-8 border border-ink-900/10 flex flex-col sm:flex-row gap-6 items-start">
                        <div className="w-24 h-24 rounded-2xl bg-sage-100 text-sage-700 flex flex-col items-center justify-center shrink-0 border border-sage-200">
                            <UserRound className="w-10 h-10" />
                            <span className="text-[10px] uppercase tracking-wider mt-1 font-medium">Photo</span>
                        </div>
                        <div className="space-y-3">
                            <div className="text-xs font-semibold uppercase tracking-widest text-terracotta-500">
                                About Your Therapist
                            </div>
                            <h2 className="font-serif text-2xl sm:text-3xl text-ink-900">
                                [Therapist Full Name]
                            </h2>
                            <p className="text-xs font-medium text-sage-800 bg-sage-50 inline-block px-3 py-1 rounded-full border border-sage-200">
                                [Clinical Psychologist · Credentials]
                            </p>
                            <p className="text-sm text-ink-700 leading-relaxed">
                                Dedicated to offering warm, non-judgmental, evidence-based mental health support in a private setting. Replace this section with your client&apos;s real bio, languages spoken, and RCI details before launch.
                            </p>
                        </div>
                    </div>

                    <div className="lg:col-span-5 bg-sage-800 text-alabaster rounded-3xl p-7 sm:p-8 flex flex-col justify-between">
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
                                    className="inline-block text-xs text-sage-200 underline underline-offset-4 mt-2 hover:text-white"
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
                        <Link
                            to="/book"
                            className="mt-6 w-full text-center bg-alabaster hover:bg-white text-sage-800 font-semibold text-sm py-3 rounded-full transition"
                        >
                            Check Available Slots
                        </Link>
                    </div>
                </div>
            </section>

            {/* FAQ ACCORDION */}
            <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
                <div className="text-center mb-10">
                    <div className="text-xs font-semibold uppercase tracking-widest text-sage-700 mb-2">
                        Common Questions
                    </div>
                    <h2 className="font-serif text-3xl text-ink-900">Everything you might be wondering.</h2>
                </div>

                <div className="space-y-3">
                    {FAQS.map((faq, idx) => {
                        const isOpen = openFaqIndex === idx;
                        return (
                            <div key={faq.q} className="bg-white rounded-2xl border border-ink-900/10 overflow-hidden">
                                <button
                                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-ink-900 hover:bg-sage-50/50 transition cursor-pointer"
                                >
                                    <span className="text-sm sm:text-base">{faq.q}</span>
                                    {isOpen ? (
                                        <ChevronUp className="w-4 h-4 text-ink-500 shrink-0" />
                                    ) : (
                                        <ChevronDown className="w-4 h-4 text-ink-500 shrink-0" />
                                    )}
                                </button>
                                {isOpen && (
                                    <div className="px-5 pb-4 text-sm text-ink-700 leading-relaxed border-t border-ink-900/5 pt-3">
                                        {faq.a}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}