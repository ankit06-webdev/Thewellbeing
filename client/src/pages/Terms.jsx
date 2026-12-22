import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, ArrowLeft, AlertTriangle } from 'lucide-react';

const SECTIONS = [
  {
    title: '1. Scope of Services',
    items: [
      'The Wellbeing provides scheduled 1-on-1 psychological consultations offered online via Google Meet and in person at our clinic by prior appointment.',
      'Our services are designed for non-emergency mental health support, personal growth, and evidence-based psychotherapy.',
    ],
  },
  {
    title: '2. Booking & Temporary Slot Hold',
    items: [
      'When you select a live time slot and proceed to checkout, that slot is temporarily reserved for 10 minutes while you complete payment via Razorpay.',
      'A booking is confirmed only after payment verification succeeds. If the 10-minute hold expires before payment is completed, the slot is released back to other clients automatically.',
    ],
  },
  {
    title: '3. Fees & Payments',
    items: [
      'All consultation fees are listed transparently in Indian Rupees (INR) prior to payment confirmation.',
      'Payments are processed securely through Razorpay. Receipts and booking references are available immediately in your confirmation email and Client Portal.',
    ],
  },
  {
    title: '4. Rescheduling, Cancellations & Refunds',
    items: [
      'Rescheduling: You may request a one-time reschedule up to 24 hours before your scheduled session (IST) by replying to your confirmation email or using the Request Reschedule option in your Client Portal.',
      'Cancellations (> 24 hours): Cancellations requested more than 24 hours prior to the appointment are eligible for a full refund or free reschedule.',
      'Late Cancellations (< 24 hours) & No-Shows: Because your slot is exclusively reserved, cancellations within 24 hours or missed sessions may not be eligible for a refund, except in genuine emergencies reviewed on a case-by-case basis.',
      'Refund Processing: Approved refunds are initiated back to the original payment method via Razorpay and typically reflect within 5–7 business days depending on your bank or UPI provider.',
      'Clinic-Initiated Changes: If a session must be cancelled or moved by The Wellbeing, you will receive a priority reschedule or a 100% refund.',
    ],
  },
  {
    title: '5. Online Session Guidelines',
    items: [
      'Please join from a quiet, private location with a stable internet connection a few minutes before your scheduled start time.',
      'Recording audio or video of therapy sessions is not permitted without explicit prior consent from both you and your psychologist.',
    ],
  },
  {
    title: '6. Changes to These Terms',
    items: [
      'We may update these terms occasionally to reflect service or legal requirements. The latest version will always be available on this page.',
    ],
  },
];

export default function Terms() {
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
          <FileText className="w-3.5 h-3.5" />
          <span>Terms &amp; Refund Policy</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-ink-900">
          Terms of Service &amp; Cancellation Policy
        </h1>
        <p className="text-sm text-ink-500">
          Last updated: December 2026 · The Wellbeing Mental Health Clinic
        </p>
      </motion.div>

      <div className="bg-white rounded-3xl p-6 sm:p-9 border border-ink-900/10 shadow-xs space-y-8">
        <p className="text-sm text-ink-700 leading-relaxed">
          By creating an account or booking a session with <strong>The Wellbeing</strong>, you agree to the following clear, fair terms covering appointments, payments, rescheduling, and refunds.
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

        {/* Emergency Notice */}
        <div className="bg-terracotta-500/10 rounded-2xl p-5 border border-terracotta-500/30 flex items-start gap-3 text-sm text-ink-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-terracotta-500" />
          <div className="space-y-1">
            <div className="font-semibold">Not a Crisis or Emergency Service</div>
            <p className="text-xs leading-relaxed text-ink-700">
              If you are experiencing immediate distress or thoughts of self-harm, please call local emergency services or contact <strong>Tele-MANAS (24/7 Helpline: 14416)</strong> immediately.
            </p>
          </div>
        </div>
      </div>

      <p className="text-xs text-ink-500 text-center">
        Also review our{' '}
        <Link to="/privacy-policy" className="text-sage-700 underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </section>
  );
}
