import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useTransform,
  useMotionValue,
  useMotionValueEvent,
} from 'framer-motion';
import { ArrowRight, ArrowDown, Sparkles, Search, ShieldCheck } from 'lucide-react';
import scene1Img from '../assets/story-scene-1.jpg';
import scene2Img from '../assets/story-scene-2.jpg';
import scene4Img from '../assets/story-scene-4.jpg';
import scene5Img from '../assets/story-scene-5.jpg';

const SCENES = [
  {
    id: 0,
    short: '01',
    label: 'Overthinking',
    image: scene1Img,
    alt: 'Young man seated at a wooden desk at night in a dim cozy home, resting his forehead in quiet exhaustion',
    objectPosition: 'object-[46%_28%]',
    range: [0, 0.25],
    scaleFrom: 1.05,
    scaleTo: 1.15,
    xFrom: '0%',
    xTo: '-1.5%',
    yFrom: '0%',
    yTo: '-1%',
    darkMood: true,
  },
  {
    id: 1,
    short: '02',
    label: 'Searching',
    image: scene2Img,
    alt: 'Over-the-shoulder view of the young man typing on a softly glowing laptop at twilight looking for therapy',
    objectPosition: 'object-[42%_28%]',
    range: [0.25, 0.5],
    scaleFrom: 1.05,
    scaleTo: 1.18,
    xFrom: '1%',
    xTo: '-2.5%',
    yFrom: '0%',
    yTo: '-1.5%',
    darkMood: true,
  },
  {
    id: 2,
    short: '03',
    label: 'Discovery',
    image: scene2Img,
    alt: 'Over-the-shoulder view of the young man discovering The Wellbeing website and booking his session online',
    objectPosition: 'object-[42%_28%]',
    imageClass: 'brightness-110 contrast-[0.98] saturate-[1.08] sepia-[0.1]',
    warmOverlay: true,
    range: [0.5, 0.75],
    scaleFrom: 1.06,
    scaleTo: 1.16,
    xFrom: '-1%',
    xTo: '-3%',
    yFrom: '-0.5%',
    yTo: '-1.5%',
    darkMood: false,
  },
  {
    id: 3,
    short: '04',
    label: 'Connected',
    image: scene4Img,
    alt: 'Calm 1-on-1 therapy conversation between the young man and a warm psychologist in a sunlit arched room',
    objectPosition: 'object-[50%_26%]',
    range: [0.75, 0.92],
    scaleFrom: 1.05,
    scaleTo: 1.13,
    xFrom: '0%',
    xTo: '0%',
    yFrom: '0%',
    yTo: '-0.8%',
    darkMood: false,
  },
  {
    id: 4,
    short: '05',
    label: 'Clarity',
    image: scene5Img,
    alt: 'Young man standing calmly by a tall sunlit window in a serene home sanctuary with olive plants',
    objectPosition: 'object-[34%_12%] sm:object-[34%_20%]',
    range: [0.92, 1.0],
    scaleFrom: 1.12,
    scaleTo: 1.05,
    xFrom: '-1.5%',
    xTo: '0%',
    yFrom: '0%',
    yTo: '0%',
    darkMood: false,
  },
];

const DUST_PARTICLES = [
  { left: '14%', top: '28%', size: 4, delay: 0, dur: 6.5 },
  { left: '32%', top: '62%', size: 5, delay: 1.2, dur: 7.4 },
  { left: '54%', top: '34%', size: 3.5, delay: 0.6, dur: 6.8 },
  { left: '71%', top: '24%', size: 5, delay: 2.1, dur: 8.2 },
  { left: '84%', top: '52%', size: 4, delay: 1.5, dur: 7.0 },
  { left: '44%', top: '76%', size: 3.5, delay: 2.8, dur: 6.2 },
];

function getSceneIndex(p) {
  if (p < 0.25) return 0;
  if (p < 0.5) return 1;
  if (p < 0.75) return 2;
  if (p < 0.92) return 3;
  return 4;
}

function SceneLayer({ scene, progress, isFirst, isLast, tiltX, tiltY, enable3DTilt }) {
  const [start, end] = scene.range;
  const fade = 0.055;

  const opacity = useTransform(
    progress,
    isFirst
      ? [0, Math.max(0.01, end - fade), Math.min(1, end + fade)]
      : isLast
      ? [Math.max(0, start - fade), Math.min(1, start + fade), 1]
      : [Math.max(0, start - fade), start + fade * 0.4, end - fade * 0.4, Math.min(1, end + fade)],
    isFirst ? [1, 1, 0] : isLast ? [0, 1, 1] : [0, 1, 1, 0]
  );

  // Continuous 3D-feel Ken Burns push-in / pull-out across the scene window
  const scale = useTransform(
    progress,
    [Math.max(0, start - fade), Math.min(1, end + fade)],
    [scene.scaleFrom, scene.scaleTo]
  );
  const x = useTransform(progress, [start, end], [scene.xFrom, scene.xTo]);
  const y = useTransform(progress, [start, end], [scene.yFrom, scene.yTo]);

  return (
    <motion.div
      style={{ opacity }}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <motion.div
        style={{
          scale,
          x,
          y,
          ...(enable3DTilt
            ? {
                rotateX: tiltX,
                rotateY: tiltY,
                transformStyle: 'preserve-3d',
                willChange: 'transform',
              }
            : {}),
        }}
        className="w-full h-full"
      >
        <img
          src={scene.image}
          alt={scene.alt}
          className={`w-full h-full object-cover ${scene.objectPosition} ${scene.imageClass || ''} select-none`}
          loading="eager"
          decoding="async"
        />
        {scene.warmOverlay && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-alabaster/35 via-sage-100/20 to-amber-100/35 mix-blend-soft-light"
          />
        )}
      </motion.div>
    </motion.div>
  );
}

function CompactBubble({
  label,
  children,
  variant = 'thought',
  tailSide = 'left',
  className = '',
}) {
  const isSpeech = variant === 'speech';
  const tailClass =
    tailSide === 'right'
      ? 'right-5'
      : tailSide === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-5';

  return (
    <div
      className={`relative px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl shadow-xl backdrop-blur-md border max-w-[230px] sm:max-w-[268px] ${
        isSpeech
          ? 'bg-sage-800/93 text-alabaster border-sage-200/35'
          : 'bg-white/92 text-ink-900 border-ink-900/12'
      } ${className}`}
    >
      {label && (
        <div
          className={`text-[10px] font-semibold uppercase tracking-[0.14em] mb-1 ${
            isSpeech ? 'text-sage-200' : 'text-sage-700'
          }`}
        >
          {label}
        </div>
      )}
      <p className="text-[12.5px] sm:text-[13.5px] font-medium leading-snug">{children}</p>
      <span
        className={`hidden sm:block absolute -bottom-1.5 ${tailClass} w-3 h-3 rotate-45 border-r border-b ${
          isSpeech
            ? 'bg-sage-800/93 border-sage-200/35'
            : 'bg-white/92 border-ink-900/12'
        }`}
      />
    </div>
  );
}

export default function Journey3D() {
  const wrapperRef = useRef(null);
  const [activeScene, setActiveScene] = useState(0);
  const [enable3DTilt] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );

  // Subtle interactive 3D pointer tilt on desktop
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const tiltY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-1.8, 1.8]), {
    stiffness: 90,
    damping: 22,
  });
  const tiltX = useSpring(useTransform(pointerY, [-0.5, 0.5], [1.4, -1.4]), {
    stiffness: 90,
    damping: 22,
  });

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start start', 'end end'],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 85,
    damping: 26,
    restDelta: 0.0005,
  });

  // Subtle floating dust particles appear smoothly in calm scenes (3-5)
  const dustOpacity = useTransform(smoothScroll, [0.48, 0.72, 1], [0, 0.85, 0.9]);
  // Soft progress rail line fill
  const railScale = useTransform(smoothScroll, [0, 1], [0, 1]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const next = getSceneIndex(latest);
    if (next !== activeScene) {
      setActiveScene(next);
    }
  });

  const handlePointerMove = (e) => {
    if (!enable3DTilt || !wrapperRef.current) return;
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const jumpToScene = (idx) => {
    if (!wrapperRef.current) return;
    const targets = [0.08, 0.36, 0.62, 0.83, 0.985];
    const rect = wrapperRef.current.getBoundingClientRect();
    const sectionTop = window.scrollY + rect.top;
    const scrollableDistance = Math.max(wrapperRef.current.offsetHeight - window.innerHeight, 1);
    window.scrollTo({
      top: sectionTop + scrollableDistance * targets[idx],
      behavior: 'smooth',
    });
  };

  const skipToWebsite = () => {
    const el = document.getElementById('hero-content') || document.getElementById('services');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToServices = () => {
    const el = document.getElementById('services');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const isDark = SCENES[activeScene].darkMood;

  return (
    <section
      ref={wrapperRef}
      aria-label="Interactive visual therapy journey"
      className="relative h-[430vh] sm:h-[460vh] bg-[#1C262E]"
    >
      <div
        onPointerMove={enable3DTilt ? handlePointerMove : undefined}
        onPointerLeave={enable3DTilt ? handlePointerLeave : undefined}
        style={enable3DTilt ? { perspective: '1200px' } : undefined}
        className="sticky top-0 h-[100lvh] sm:h-screen w-full overflow-hidden"
      >
        {/* Full-bleed cross-fading cinematic scenes with continuous 3D depth zoom */}
        {SCENES.map((scene, idx) => (
          <SceneLayer
            key={scene.id}
            scene={scene}
            progress={smoothScroll}
            isFirst={idx === 0}
            isLast={idx === SCENES.length - 1}
            tiltX={tiltX}
            tiltY={tiltY}
            enable3DTilt={enable3DTilt}
          />
        ))}

        {/* Adaptive cinematic vignette for effortless readability */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
            isDark
              ? 'bg-gradient-to-b from-ink-900/45 via-transparent to-ink-900/55 opacity-100'
              : 'bg-gradient-to-b from-ink-900/20 via-transparent to-ink-900/35 opacity-75'
          }`}
        />

        {/* Subtle warm floating light motes during calm scenes (3–5) */}
        <motion.div
          style={{ opacity: dustOpacity }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {DUST_PARTICLES.map((pt, i) => (
            <motion.span
              key={i}
              animate={{ y: [-8, 12, -8], opacity: [0.35, 0.85, 0.35] }}
              transition={{
                duration: pt.dur,
                delay: pt.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{
                left: pt.left,
                top: pt.top,
                width: pt.size,
                height: pt.size,
              }}
              className="absolute rounded-full bg-alabaster/90 shadow-[0_0_12px_rgba(255,244,214,0.8)]"
            />
          ))}
        </motion.div>

        {/* Interactive UI overlay sized to dynamic viewport so controls never clip behind mobile URL bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[100dvh] sm:h-full z-20">
        {/* Top-left scene pill */}
        <div className="pointer-events-none absolute top-4 sm:top-6 left-3.5 sm:left-8 z-20 flex flex-col gap-1.5">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md border transition-colors duration-500 ${
              isDark
                ? 'bg-ink-900/55 text-alabaster border-white/15'
                : 'bg-alabaster/85 text-sage-800 border-ink-900/10'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>
              Scene {SCENES[activeScene].short} · {SCENES[activeScene].label}
            </span>
          </div>

          <AnimatePresence>
            {activeScene === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="inline-flex items-center gap-1 text-[11px] text-alabaster/85 pl-1 drop-shadow-xs"
              >
                <ArrowDown className="w-3 h-3 animate-bounce" />
                <span>Scroll to follow the story</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Top-right Skip button */}
        <button
          type="button"
          onClick={skipToWebsite}
          className={`pointer-events-auto absolute top-3.5 sm:top-6 right-3.5 sm:right-8 z-20 inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-full text-xs sm:text-[11px] font-medium backdrop-blur-md border transition-all cursor-pointer ${
            isDark
              ? 'bg-ink-900/55 hover:bg-ink-900/75 text-alabaster border-white/20'
              : 'bg-alabaster/85 hover:bg-white text-ink-900 border-ink-900/15'
          }`}
        >
          <span>Skip</span>
          <span className="hidden sm:inline">to Website</span>
          <ArrowDown className="w-3 h-3" />
        </button>

        {/* ===== SCENE-BY-SCENE COMPACT THOUGHT & SPEECH BUBBLES ===== */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* Scene 1: Overthinking */}
          <AnimatePresence>
            {activeScene === 0 && (
              <motion.div
                key="s1-bubbles"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-3.5 bottom-40 flex flex-col gap-2 sm:inset-0 sm:block"
              >
                <div className="self-start sm:absolute sm:top-[20%] sm:left-[16%] lg:left-[22%] xl:left-[25%]">
                  <CompactBubble label="Thought" tailSide="right" className="max-w-[230px] sm:max-w-[240px]">
                    My mind just won&apos;t slow down...
                  </CompactBubble>
                </div>
                <div className="self-end sm:absolute sm:top-[25%] sm:right-[14%] lg:right-[20%] xl:right-[24%]">
                  <CompactBubble label="Thought" tailSide="left" className="max-w-[245px] sm:max-w-[258px]">
                    Everyone thinks I&apos;m fine, but everything feels too heavy right now.
                  </CompactBubble>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scene 2: Searching Online */}
          <AnimatePresence>
            {activeScene === 1 && (
              <motion.div
                key="s2-bubbles"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-3.5 bottom-40 flex flex-col gap-2 sm:inset-0 sm:block"
              >
                <div className="self-start sm:absolute sm:top-[20%] sm:right-[14%] lg:right-[20%]">
                  <CompactBubble label="Thought" tailSide="left" className="max-w-[245px] sm:max-w-[260px]">
                    I need to talk to someone... Will it be safe and private?
                  </CompactBubble>
                </div>
                <div className="self-end sm:absolute sm:bottom-[19%] sm:right-[9%] lg:right-[12%] inline-flex items-center gap-1.5 bg-ink-900/80 backdrop-blur-md text-alabaster border border-sage-200/35 rounded-full px-3.5 py-2 shadow-lg">
                  <Search className="w-3.5 h-3.5 text-sage-200 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-medium whitespace-nowrap">
                    confidential therapy online
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scene 3: Discovering The Wellbeing (OTS live website booking preview) */}
          <AnimatePresence>
            {activeScene === 2 && (
              <motion.div
                key="s3-bubbles"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0"
              >
                {/* Thought bubble safely below top bar on mobile, beside client on desktop */}
                <div className="absolute left-3.5 right-3.5 top-16 flex justify-start sm:right-auto sm:top-[20%] sm:left-[12%] lg:left-[16%]">
                  <CompactBubble label="Thought" tailSide="right" className="max-w-[245px] sm:max-w-[260px]">
                    100% confidential. Online or in-clinic... and I can book at my own pace.
                  </CompactBubble>
                </div>

                {/* Crisp interactive miniature browser preview centered on mobile, near laptop on desktop */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-auto absolute inset-x-3.5 bottom-40 flex justify-center sm:inset-x-auto sm:bottom-[17%] sm:right-[7%] lg:right-[10%]"
                >
                  <div className="w-full max-w-[275px] sm:w-[300px] sm:max-w-none rounded-2xl overflow-hidden bg-alabaster/96 backdrop-blur-md border border-sage-700/25 shadow-2xl">
                    {/* Browser top chrome */}
                    <div className="flex items-center gap-1.5 px-3 py-2 bg-sand/80 border-b border-ink-900/10">
                      <span className="w-2 h-2 rounded-full bg-terracotta-500/80" />
                      <span className="w-2 h-2 rounded-full bg-amber-400/90" />
                      <span className="w-2 h-2 rounded-full bg-sage-600/80" />
                      <div className="ml-2 flex-1 bg-white/80 rounded-full px-2.5 py-0.5 text-[9px] text-ink-500 font-medium truncate">
                        thewellbeing.web.app
                      </div>
                    </div>

                    {/* Mini The Wellbeing Website View */}
                    <div className="p-3.5 sm:p-4 space-y-2.5 text-left">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-sage-700 text-white text-[9px] font-serif flex items-center justify-center shrink-0">
                          W
                        </span>
                        <span className="font-serif text-sm font-semibold text-ink-900">
                          The Wellbeing
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1 bg-sage-100 text-sage-800 text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        <span>100% Confidential</span>
                      </div>

                      <p className="font-serif text-sm sm:text-base text-ink-900 leading-tight">
                        A calm space to breathe, unpack, and heal.
                      </p>

                      <div className="relative pt-1">
                        <Link
                          to="/book"
                          className="group relative inline-flex w-full items-center justify-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white text-[11px] sm:text-xs font-semibold px-3.5 py-2 rounded-full shadow-md transition-colors"
                        >
                          <span>Book Your Session</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                        </Link>
                        {/* Subtle animated click ripple cue */}
                        <motion.span
                          animate={{ scale: [0.95, 1.35, 0.95], opacity: [0.75, 0, 0.75] }}
                          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                          aria-hidden="true"
                          className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-terracotta-500/80"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scene 4: Connecting with the Psychologist */}
          <AnimatePresence>
            {activeScene === 3 && (
              <motion.div
                key="s4-bubbles"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-3.5 bottom-40 flex flex-col gap-2 sm:inset-0 sm:block"
              >
                {/* Above Client (left side on desktop, stacked cleanly on mobile) */}
                <div className="self-start sm:absolute sm:top-[16%] sm:left-[13%] lg:left-[18%]">
                  <CompactBubble label="Client · Thought" tailSide="center" className="max-w-[235px] sm:max-w-[255px]">
                    For the first time in months... I actually feel heard.
                  </CompactBubble>
                </div>
                {/* Above Psychologist (right side on desktop, stacked cleanly on mobile) */}
                <div className="self-end sm:absolute sm:top-[15%] sm:right-[11%] lg:right-[15%]">
                  <CompactBubble
                    variant="speech"
                    label="Psychologist · The Wellbeing"
                    tailSide="center"
                    className="max-w-[245px] sm:max-w-[265px]"
                  >
                    Take a deep breath. We&apos;ll go completely at your pace.
                  </CompactBubble>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Scene 5: Clarity & Next Step — Clean Glassmorphic Card */}
        <AnimatePresence>
          {activeScene === 4 && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto absolute inset-x-4 bottom-40 sm:bottom-24 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:left-auto md:right-10 lg:right-16 z-30 flex justify-center md:justify-end"
            >
              <div className="max-w-sm lg:max-w-md w-full bg-alabaster/85 backdrop-blur-xl rounded-3xl p-5 sm:p-7 border border-white/75 shadow-2xl text-center md:text-left space-y-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sage-700">
                  Clarity &amp; Next Step
                </div>
                <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl text-ink-900 leading-snug">
                  A calm, confidential space to breathe, unpack, and heal.
                </h2>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
                  <Link
                    to="/book"
                    className="group inline-flex items-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white font-medium text-xs sm:text-sm px-5 py-2.5 rounded-full transition-colors shadow-md"
                  >
                    <span>Book Your Session</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                  <button
                    type="button"
                    onClick={scrollToServices}
                    className="inline-flex items-center gap-1 bg-white/85 hover:bg-white text-ink-900 border border-ink-900/15 font-medium text-xs sm:text-sm px-4 py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    <span>Explore Services</span>
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom compact interactive 5-scene stepper */}
        <div className="pointer-events-auto absolute bottom-[5.75rem] sm:bottom-4 inset-x-3 z-20 flex flex-col items-center gap-1.5">
          <div className="w-40 sm:w-56 h-0.5 rounded-full bg-white/25 overflow-hidden">
            <motion.div
              style={{ scaleX: railScale, transformOrigin: '0% 50%' }}
              className="h-full bg-sage-200"
            />
          </div>
          <div
            className={`inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-full backdrop-blur-md border shadow-md transition-colors duration-500 max-w-full overflow-x-auto ${
              isDark
                ? 'bg-ink-900/60 border-white/15'
                : 'bg-alabaster/88 border-ink-900/10'
            }`}
          >
            {SCENES.map((s) => {
              const isCurrent = s.id === activeScene;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpToScene(s.id)}
                  aria-label={`Jump to scene ${s.short}: ${s.label}`}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1 rounded-full text-[11px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isCurrent
                      ? 'bg-sage-700 text-white shadow-sm'
                      : isDark
                      ? 'text-alabaster/75 hover:text-white hover:bg-white/10'
                      : 'text-ink-700 hover:text-ink-900 hover:bg-sand/70'
                  }`}
                >
                  <span className="font-semibold">{s.short}</span>
                  <span className="hidden sm:inline ml-1">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
