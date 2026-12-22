import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Lock, ArrowLeft } from 'lucide-react';

const SECTIONS = [
  {
    title: '1. Information We Collect',
    items: [
      'Account details such as your full name, email address, and optional phone number when you sign in using Google or Email/Password via Firebase Authentication.',
      'Booking details including your selected therapy service, preferred mode (Online or In-Clinic), date, and IST time slot.',
      'Pre-session confidential intake responses that you voluntarily submit before your consultation.',
      'Payment reference metadata (Razorpay Order ID, Payment ID, status, and amount in INR). We never store card numbers, CVVs, UPI PINs, or banking credentials on our servers.',
    ],
  },
  {
    title: '2. How Your Information Is Used',
    items: [
      'To reserve and confirm your online or in-clinic therapy sessions.',
      'To send booking confirmations, Google Meet links (for online sessions), and automated 24-hour and 1-hour appointment reminders.',
      'To help your psychologist prepare thoughtfully for your consultation.',
      'To display your upcoming sessions, meeting links, and receipts inside your private Client Portal.',
    ],
  },
  {
    title: '3. Clinical Confidentiality',
    items: [
      'All session conversations, intake notes, and private clinical notes maintained by your psychologist are strictly confidential and never visible to other clients or third parties.',
      'Confidentiality may only be limited where required by law—specifically in situations involving imminent risk of serious harm to yourself or another person, or mandatory legal orders.',
    ],
  },
  {
    title: '4. Third-Party Service Providers',
    items: [
      'Firebase Authentication (Google): Used solely for secure user sign-in and identity verification.',
      'Razorpay: Processes session payments securely under PCI-DSS compliant standards.',
      'Google Calendar & Google Meet: Used to generate private meeting links and calendar invites for online sessions.',
      'Email Delivery Service: Used to dispatch booking confirmations and session reminders.',
    ],
  },
  {
    title: '5. Data Storage & Your Rights',
    items: [
      'We take reasonable technical and administrative safeguards to protect your personal and booking data against unauthorized access.',
      'You may request access to, correction of, or deletion of your account information by emailing us (subject to legal and clinical record-retention obligations).',
      'We do not sell, rent, or trade your personal information for marketing or advertising.',
    ],
  },
];

export default function PrivacyPolicy() {
  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-700 hover:text-sage-800"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Home</span>
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-3"
      >
        <div className="inline-flex items-center gap-1.5 bg-sage-100 text-sage-800 text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Privacy Policy</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-ink-900">
          Your privacy and confidentiality come first.
        </h1>
        <p className="text-sm text-ink-500">
          Last updated: December 2026 · The Wellbeing Mental Health Clinic
        </p>
      </motion.div>

      <div className="bg-white rounded-3xl p-6 sm:p-9 border border-ink-900/10 shadow-xs space-y-8">
        <p className="text-sm text-ink-700 leading-relaxed">
          This Privacy Policy explains how <strong>The Wellbeing</strong> collects, uses, and protects your personal information when you visit our website, create an account, or book an online or in-clinic therapy session.
        </p>

        {SECTIONS.map((sec) => (
          <div key={sec.title} className="space-y-3 pt-4 border-t border-ink-900/10 first:border-t-0 first:pt-0">
            <h2 className="font-serif text-xl text-ink-900">{sec.title}</h2>
            <ul className="space-y-2 text-sm text-ink-700 leading-relaxed list-disc pl-5">
              {sec.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}

        <div className="bg-sage-50 rounded-2xl p-5 border border-sage-200 flex items-start gap-3 text-sm text-sage-800">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-sage-700" />
          <div className="space-y-1">
            <div className="font-semibold">Questions about your privacy?</div>
            <p className="text-xs leading-relaxed text-ink-700">
              Please reach out by replying to your booking confirmation email or contacting{' '}
              <span className="font-medium text-ink-900">[clinic-email@example.com]</span>.
            </p>
          </div>
        </div>
      </div>

      <p className="text-xs text-ink-500 text-center">
        Also review our{' '}
        <Link to="/terms" className="text-sage-700 underline underline-offset-2">
          Terms of Service &amp; Refund Policy
        </Link>
        .
      </p>
    </section>
  );
}
