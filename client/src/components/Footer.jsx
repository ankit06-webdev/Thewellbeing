import { Link } from 'react-router-dom';

export const Footer = () => {
  return (
    <footer className="bg-sage-800 text-sage-100 mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="font-serif text-xl text-white mb-2">The Wellbeing</div>
          <p className="text-sm text-sage-200/90 leading-relaxed max-w-xs">
            A calm, confidential solo mental health practice offering evidence-based online and in-clinic therapy sessions.
          </p>
        </div>

        <div>
          <div className="text-xs uppercase tracking-wider text-sage-200/75 font-semibold mb-3">
            Consultations
          </div>
          <p className="text-sm text-sage-100">Online via Google Meet</p>
          <p className="text-sm text-sage-200/80 mt-1">In-Clinic by Appointment</p>
          <p className="text-sm text-sage-200/80 mt-1">Mon – Sat · IST</p>
        </div>

        <div>
          <div className="text-xs uppercase tracking-wider text-sage-200/75 font-semibold mb-3">
            Quick Links
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <Link to="/" className="hover:underline underline-offset-4 text-sage-100">Home</Link>
            <Link to="/services" className="hover:underline underline-offset-4 text-sage-100">Services</Link>
            <Link to="/book" className="hover:underline underline-offset-4 text-sage-100">Book Session</Link>
            <Link to="/blog" className="hover:underline underline-offset-4 text-sage-100">Journal</Link>
            <Link to="/portal" className="hover:underline underline-offset-4 text-sage-100">Client Portal</Link>
          </div>
          <div className="flex flex-wrap gap-4 text-xs mt-3 text-sage-200/85">
            <Link to="/privacy-policy" className="hover:text-white hover:underline underline-offset-4">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-white hover:underline underline-offset-4">
              Terms &amp; Refund Policy
            </Link>
          </div>
          <p className="text-xs text-sage-200/70 mt-4 leading-relaxed">
            If you are in immediate distress, please contact local emergency services or Tele-MANAS (24/7 Helpline: 14416).
          </p>
        </div>
      </div>
    </footer>
  );
};