import { motion } from 'framer-motion';

export function RefreshProgressBar({ active }) {
  if (!active) return null;
  return (
    <div
      role="progressbar"
      aria-label="Refreshing data"
      className="h-0.5 w-full overflow-hidden rounded-full bg-sage-100/70"
    >
      <motion.div
        initial={{ x: '-100%' }}
        animate={{ x: '200%' }}
        transition={{ repeat: Infinity, duration: 1.15, ease: 'easeInOut' }}
        className="h-full w-1/2 rounded-full bg-gold-gradient"
      />
    </div>
  );
}

export function KpiValueSkeleton({ light = false, width = 'w-20' }) {
  return (
    <div
      aria-hidden="true"
      className={`h-8 sm:h-9 ${width} rounded-xl ${
        light ? 'skeleton-shimmer-light' : 'skeleton-shimmer'
      }`}
    />
  );
}

export function BookingsSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading bookings">
      <span className="sr-only">Loading bookings...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-5 border border-ink-900/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-2">
              <div className="h-5 w-20 rounded-full skeleton-shimmer" />
              <div className="h-5 w-16 rounded-full skeleton-shimmer" />
              <div className="h-5 w-24 rounded-full skeleton-shimmer hidden sm:block" />
            </div>
            <div className="h-6 w-48 sm:w-64 rounded-lg skeleton-shimmer" />
            <div className="flex flex-wrap items-center gap-3">
              <div className="h-3.5 w-28 rounded-md skeleton-shimmer" />
              <div className="h-3.5 w-32 rounded-md skeleton-shimmer" />
              <div className="h-3.5 w-24 rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
            <div className="space-y-1.5 md:items-end flex flex-col">
              <div className="h-4 w-16 rounded-md skeleton-shimmer" />
              <div className="h-3 w-12 rounded-md skeleton-shimmer" />
            </div>
            <div className="h-5 w-5 rounded-full skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ServicesSkeleton({ count = 4 }) {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 gap-5"
      role="status"
      aria-label="Loading services"
    >
      <span className="sr-only">Loading service categories...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-5 sm:p-6 border border-ink-900/10 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-16 rounded-full skeleton-shimmer" />
            <div className="h-6 w-20 rounded-lg skeleton-shimmer" />
          </div>
          <div className="space-y-2">
            <div className="h-6 w-2/3 rounded-lg skeleton-shimmer" />
            <div className="h-3 w-1/3 rounded-md skeleton-shimmer" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3.5 w-full rounded-md skeleton-shimmer" />
            <div className="h-3.5 w-5/6 rounded-md skeleton-shimmer" />
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="h-6 w-20 rounded-full skeleton-shimmer" />
            <div className="h-6 w-16 rounded-full skeleton-shimmer" />
            <div className="h-6 w-24 rounded-full skeleton-shimmer" />
          </div>
          <div className="pt-4 border-t border-ink-900/10 flex items-center justify-between">
            <div className="h-8 w-20 rounded-full skeleton-shimmer" />
            <div className="h-8 w-24 rounded-full skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ClinicSettingsSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading clinic settings">
      <span className="sr-only">Loading clinic settings...</span>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-60 rounded-lg skeleton-shimmer" />
          <div className="h-3.5 w-72 rounded-md skeleton-shimmer" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 rounded-full skeleton-shimmer" />
          <div className="h-9 w-32 rounded-full skeleton-shimmer" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-ink-900/10 space-y-4">
          <div className="h-4 w-44 rounded-md skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          <div className="h-16 w-full rounded-xl skeleton-shimmer" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="h-10 w-full rounded-xl skeleton-shimmer" />
            <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          </div>
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-ink-900/10 space-y-4">
          <div className="h-4 w-44 rounded-md skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          <div className="h-14 w-full rounded-xl skeleton-shimmer" />
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-ink-900/10 space-y-3">
        <div className="h-4 w-52 rounded-md skeleton-shimmer" />
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-16 w-full rounded-2xl skeleton-shimmer"
          />
        ))}
      </div>
    </div>
  );
}

export function JournalSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3.5" role="status" aria-label="Loading journal articles">
      <span className="sr-only">Loading journal articles...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-4 sm:p-5 border border-ink-900/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-4 flex-1 min-w-0">
            <div className="w-20 h-16 rounded-xl skeleton-shimmer hidden sm:block shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2">
                <div className="h-4 w-16 rounded-full skeleton-shimmer" />
                <div className="h-4 w-20 rounded-full skeleton-shimmer" />
                <div className="h-3.5 w-24 rounded-md skeleton-shimmer" />
              </div>
              <div className="h-5 w-3/4 rounded-lg skeleton-shimmer" />
              <div className="h-3 w-40 rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-8 w-20 rounded-full skeleton-shimmer" />
            <div className="h-8 w-16 rounded-full skeleton-shimmer" />
            <div className="h-8 w-8 rounded-full skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
