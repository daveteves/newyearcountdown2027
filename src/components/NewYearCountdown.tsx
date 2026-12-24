"use client";

import {
  useEffect,
  useState,
  useRef,
  useCallback,
  useSyncExternalStore,
} from "react";
import confetti from "canvas-confetti";
import {
  Sparkles,
  Volume2,
  VolumeX,
  PartyPopper,
  Timer,
  Music,
} from "lucide-react";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

const SPARKLES = [
  { top: "10%", left: "14%", delay: "0s", size: "h-2 w-2", color: "bg-amber-300" },
  { top: "18%", right: "16%", delay: "0.7s", size: "h-2.5 w-2.5", color: "bg-rose-300" },
  { bottom: "16%", left: "20%", delay: "1.2s", size: "h-1.5 w-1.5", color: "bg-yellow-200" },
  { bottom: "22%", right: "14%", delay: "1.9s", size: "h-2 w-2", color: "bg-amber-400" },
  { top: "48%", left: "8%", delay: "2.4s", size: "h-1.5 w-1.5", color: "bg-fuchsia-300" },
  { top: "42%", right: "9%", delay: "0.4s", size: "h-2 w-2", color: "bg-sky-200" },
];

// Auld Lang Syne melody (F major) — [frequency Hz, duration in beats]
const AULD_LANG_SYNE: Array<[number, number]> = [
  [261.63, 1],
  [349.23, 1.5], [349.23, 0.5], [349.23, 1], [440.0, 1],
  [392.0, 1.5], [349.23, 0.5], [392.0, 1], [440.0, 1],
  [349.23, 1.5], [349.23, 0.5], [440.0, 1], [523.25, 1],
  [587.33, 3],
  [698.46, 1],
  [523.25, 1.5], [440.0, 0.5], [440.0, 1], [349.23, 1],
  [392.0, 1.5], [349.23, 0.5], [392.0, 1], [440.0, 1],
  [349.23, 1.5], [293.66, 0.5], [293.66, 1], [261.63, 1],
  [349.23, 3],
  [523.25, 1],
  [523.25, 1.5], [440.0, 0.5], [440.0, 1], [349.23, 1],
  [392.0, 1.5], [349.23, 0.5], [392.0, 1], [587.33, 1],
  [523.25, 1.5], [440.0, 0.5], [440.0, 1], [523.25, 1],
  [587.33, 3], [698.46, 1],
  [523.25, 1.5], [440.0, 0.5], [440.0, 1], [349.23, 1],
  [392.0, 1.5], [349.23, 0.5], [392.0, 1], [440.0, 1],
  [349.23, 1.5], [293.66, 0.5], [293.66, 1], [261.63, 1],
  [349.23, 4],
];

const emptySubscribe = () => () => {};

export default function NewYearCountdown() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [targetYear, setTargetYear] = useState(2027);
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalSeconds: 999999,
  });
  const [isNewYear, setIsNewYear] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const [testEndTime, setTestEndTime] = useState<number | null>(null);

  const confettiFiredRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const songTimeoutRef = useRef<number[]>([]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const stopAuldLangSyne = useCallback(() => {
    songTimeoutRef.current.forEach((id) => window.clearTimeout(id));
    songTimeoutRef.current = [];
    setIsPlayingSong(false);
  }, []);

  const getAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playTick = useCallback(
    (isUrgent: boolean, remaining: number) => {
      if (!soundEnabledRef.current) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const freq = isUrgent ? 660 + (10 - remaining) * 45 : 420;
      osc.type = isUrgent ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.06);

      const peakGain = isUrgent ? 0.14 : 0.045;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    },
    [getAudioContext]
  );

  const playAuldLangSyne = useCallback(() => {
    const ctx = getAudioContext();
    if (!ctx) return;

    stopAuldLangSyne();
    setIsPlayingSong(true);

    const beatDuration = 0.52;
    let currentTime = ctx.currentTime + 0.08;

    AULD_LANG_SYNE.forEach(([freq, beats]) => {
      const dur = beats * beatDuration;

      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, currentTime);

      harmonic.type = "triangle";
      harmonic.frequency.setValueAtTime(freq * 2, currentTime);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.18, currentTime);

      gain.gain.setValueAtTime(0.0001, currentTime);
      gain.gain.linearRampToValueAtTime(0.11, currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, currentTime + dur * 0.98);

      osc.connect(gain);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(currentTime);
      harmonic.start(currentTime);
      osc.stop(currentTime + dur + 0.05);
      harmonic.stop(currentTime + dur + 0.05);

      currentTime += dur;
    });

    const totalMs = (currentTime - ctx.currentTime) * 1000;
    const endTimer = window.setTimeout(() => {
      setIsPlayingSong(false);
    }, totalMs + 100);
    songTimeoutRef.current.push(endTimer);
  }, [getAudioContext, stopAuldLangSyne]);

  const playMidnightChime = useCallback(() => {
    if (!soundEnabledRef.current) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];

    notes.forEach((freq, idx) => {
      const startTime = now + idx * 0.12;
      const osc = ctx.createOscillator();
      const shimmer = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      shimmer.type = "triangle";
      shimmer.frequency.setValueAtTime(freq * 2, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.11, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.2);

      osc.connect(gain);
      shimmer.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      shimmer.start(startTime);
      osc.stop(startTime + 2.3);
      shimmer.stop(startTime + 2.3);
    });

    const songStartTimer = window.setTimeout(() => {
      if (soundEnabledRef.current) {
        playAuldLangSyne();
      }
    }, 1800);
    songTimeoutRef.current.push(songStartTimer);
  }, [getAudioContext, playAuldLangSyne]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    if (next) {
      getAudioContext();
      playTick(true, 10);
    } else {
      stopAuldLangSyne();
    }
  };

  const fireCelebration = useCallback(() => {
    const duration = 12 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 34, spread: 360, ticks: 70, zIndex: 50 };

    const randomInRange = (min: number, max: number) =>
      Math.random() * (max - min) + min;

    confetti({
      particleCount: 110,
      spread: 100,
      origin: { y: 0.55 },
      colors: ["#fde68a", "#fbbf24", "#fb7185", "#c084fc", "#ffffff"],
      zIndex: 50,
    });

    const interval = window.setInterval(() => {
      const timeRemaining = animationEnd - Date.now();
      if (timeRemaining <= 0) {
        return clearInterval(interval);
      }
      const particleCount = 48 * (timeRemaining / duration);
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
      });
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
      });
    }, 280);
  }, []);

  const startTestCountdown = () => {
    stopAuldLangSyne();
    confettiFiredRef.current = false;
    lastTickRef.current = null;
    setIsNewYear(false);
    if (soundEnabledRef.current) {
      getAudioContext();
    }
    setTestEndTime(Date.now() + 13 * 1000);
  };

  useEffect(() => {
    return () => {
      stopAuldLangSyne();
    };
  }, [stopAuldLangSyne]);

  useEffect(() => {
    const calculateTimeLeft = (): TimeLeft => {
      const now = Date.now();

      if (testEndTime !== null) {
        const diff = testEndTime - now;
        if (diff <= 0) {
          setIsNewYear(true);
          if (!confettiFiredRef.current) {
            confettiFiredRef.current = true;
            fireCelebration();
            playMidnightChime();
          }
          return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
        }
        const totalSeconds = Math.ceil(diff / 1000);
        if (totalSeconds !== lastTickRef.current && totalSeconds <= 60) {
          lastTickRef.current = totalSeconds;
          playTick(totalSeconds <= 10, totalSeconds);
        }
        return {
          days: 0,
          hours: 0,
          minutes: Math.floor(totalSeconds / 60),
          seconds: totalSeconds % 60,
          totalSeconds,
        };
      }

      const nowDate = new Date(now);
      const currentYear = nowDate.getFullYear();
      const nextYear = 2027;
      setTargetYear(nextYear);

      const targetDate = new Date(`January 1, ${nextYear} 00:00:00`);
      const difference = targetDate.getTime() - now;

      if (difference <= 0 || currentYear >= 2027) {
        setIsNewYear(true);
        if (!confettiFiredRef.current) {
          confettiFiredRef.current = true;
          fireCelebration();
          playMidnightChime();
        }
        return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
      }

      const totalSeconds = Math.ceil(difference / 1000);
      if (totalSeconds !== lastTickRef.current && totalSeconds <= 60) {
        lastTickRef.current = totalSeconds;
        playTick(totalSeconds <= 10, totalSeconds);
      }

      return {
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
        totalSeconds,
      };
    };

    const initialTimer = window.setTimeout(() => {
      setTimeLeft(calculateTimeLeft());
    }, 0);

    const timer = window.setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 200);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [testEndTime, fireCelebration, playTick, playMidnightChime]);

  const pad = (num: number) => String(num).padStart(2, "0");

  const units = [
    { label: "Days", value: pad(timeLeft.days) },
    { label: "Hours", value: pad(timeLeft.hours) },
    { label: "Minutes", value: pad(timeLeft.minutes) },
    { label: "Seconds", value: pad(timeLeft.seconds) },
  ];

  const isFinalMinute =
    !isNewYear && timeLeft.totalSeconds <= 60 && timeLeft.totalSeconds > 10;
  const isFinalTen =
    !isNewYear && timeLeft.totalSeconds <= 10 && timeLeft.totalSeconds > 0;

  if (!mounted) {
    return (
      <div className="min-h-dvh bg-[#050816] flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
      </div>
    );
  }

  return (
    <main className="relative min-h-dvh w-full overflow-x-hidden bg-[#050816] text-white flex flex-col items-center justify-center px-4 sm:px-6 pt-20 pb-10 selection:bg-amber-400/30 selection:text-amber-200">
      {/* Ambient Aurora Background Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -left-24 h-64 w-64 sm:h-[32rem] sm:w-[32rem] rounded-full bg-indigo-600/25 blur-[80px] sm:blur-[120px] animate-float-slow"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 -right-24 h-72 w-72 sm:h-[34rem] sm:w-[34rem] rounded-full bg-amber-500/20 blur-[90px] sm:blur-[130px] animate-float-delayed"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[80px] sm:blur-[120px] transition-all duration-1000 ${
          isNewYear
            ? "h-[28rem] w-[28rem] sm:h-[42rem] sm:w-[42rem] bg-amber-400/25"
            : "h-56 w-56 sm:h-[24rem] sm:w-[24rem] bg-fuchsia-600/15"
        }`}
      />

      {/* Touch-Friendly Top Controls */}
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-20 flex items-center gap-2">
        <button
          onClick={startTestCountdown}
          className="glass-card flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-sky-200 hover:bg-white/10 transition active:scale-90 cursor-pointer touch-manipulation"
          title="Test Final Countdown"
        >
          <Timer className="h-3.5 w-3.5" />
          <span>Test 13s</span>
        </button>

        <button
          onClick={fireCelebration}
          className="glass-card flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-white/10 transition active:scale-90 cursor-pointer touch-manipulation"
          title="Test Fireworks"
        >
          <PartyPopper className="h-3.5 w-3.5 animate-bounce" />
          <span className="hidden xs:inline">
            {isNewYear ? "Celebrate" : "Confetti"}
          </span>
        </button>

        <button
          onClick={toggleSound}
          className={`glass-card flex h-9 w-9 items-center justify-center rounded-full transition active:scale-90 cursor-pointer touch-manipulation ${
            soundEnabled
              ? "text-amber-300 border-amber-300/40"
              : "text-slate-300 hover:text-white hover:bg-white/10"
          }`}
          aria-label="Toggle Sound"
          title={soundEnabled ? "Mute countdown sound" : "Enable countdown sound"}
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4 text-amber-300" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-4xl text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-amber-200 mb-5 sm:mb-6 backdrop-blur-md transition-transform duration-500 hover:scale-105">
          <Sparkles className="h-3.5 w-3.5 shrink-0 animate-pulse" />
          <span>
            {isNewYear
              ? "Celebration Live"
              : isFinalTen
              ? "Final Seconds"
              : isFinalMinute
              ? "Final Minute"
              : `Countdown to ${targetYear}`}
          </span>
        </div>

        {/* --- PHASE 4: CELEBRATION (0s) --- */}
        {isNewYear ? (
          <div className="relative py-8 sm:py-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-44 w-44 sm:h-72 sm:w-72 rounded-full border border-amber-300/40 animate-shockwave"
            />
            <div
              aria-hidden="true"
              style={{ animationDelay: "1.2s" }}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-44 w-44 sm:h-72 sm:w-72 rounded-full border border-rose-300/35 animate-shockwave"
            />

            {SPARKLES.map((s, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                style={{
                  top: s.top,
                  left: s.left,
                  right: s.right,
                  bottom: s.bottom,
                  animationDelay: s.delay,
                }}
                className={`pointer-events-none fixed sm:absolute rounded-full ${s.size} ${s.color} animate-sparkle-drift shadow-[0_0_12px_currentColor]`}
              />
            ))}

            <h1 className="animate-new-year-entrance text-4xl sm:text-7xl md:text-8xl font-black leading-[1.08] bg-gradient-to-r from-amber-200 via-yellow-300 via-rose-300 to-amber-200 bg-clip-text text-transparent animate-aurora-text px-2 drop-shadow-[0_0_36px_rgba(251,191,36,0.35)]">
              HAPPY NEW YEAR 2027!!!
            </h1>

            <p className="animate-new-year-entrance [animation-delay:180ms] mt-5 sm:mt-6 max-w-md sm:max-w-xl mx-auto text-sm sm:text-lg text-slate-300 px-2">
              Wishing you fresh chapters, bold ideas, and bright moments all year long.
            </p>

            <div className="animate-new-year-entrance [animation-delay:280ms] mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => {
                  if (isPlayingSong) {
                    stopAuldLangSyne();
                  } else {
                    setSoundEnabled(true);
                    soundEnabledRef.current = true;
                    playAuldLangSyne();
                  }
                }}
                className={`glass-card inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium transition active:scale-95 cursor-pointer touch-manipulation ${
                  isPlayingSong
                    ? "text-amber-300 border-amber-300/40"
                    : "text-amber-200 hover:bg-white/10"
                }`}
              >
                <Music className={`h-4 w-4 ${isPlayingSong ? "animate-pulse" : ""}`} />
                <span>
                  {isPlayingSong
                    ? "Playing Auld Lang Syne... (Stop)"
                    : "Play Auld Lang Syne"}
                </span>
              </button>

              {testEndTime !== null && (
                <button
                  onClick={() => {
                    stopAuldLangSyne();
                    setTestEndTime(null);
                    setIsNewYear(false);
                  }}
                  className="glass-card rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 transition active:scale-95 cursor-pointer touch-manipulation"
                >
                  Back to Live Countdown
                </button>
              )}
            </div>
          </div>
        ) : isFinalTen ? (
          <div className="relative py-4 sm:py-8 flex flex-col items-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-40 w-40 sm:h-64 sm:w-64 rounded-full border border-amber-400/30 animate-shockwave"
            />
            <div
              key={timeLeft.totalSeconds}
              className="animate-digit-pop font-mono text-[9rem] sm:text-[13rem] md:text-[16rem] font-black leading-none tracking-tighter bg-gradient-to-b from-amber-200 via-yellow-400 to-rose-400 bg-clip-text text-transparent tabular-nums drop-shadow-[0_0_45px_rgba(251,191,36,0.45)]"
            >
              {timeLeft.totalSeconds}
            </div>
            <p className="mt-2 text-xs sm:text-sm uppercase tracking-[0.35em] text-amber-200/85 animate-pulse">
              Seconds to {targetYear}
            </p>
          </div>
        ) : isFinalMinute ? (
          <div className="py-4 sm:py-8">
            <div className="glass-card relative overflow-hidden inline-flex flex-col items-center justify-center rounded-3xl px-12 py-8 sm:px-20 sm:py-12 border-amber-300/25">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-shimmer"
              />
              <div
                key={timeLeft.totalSeconds}
                className="animate-digit-pop font-mono text-8xl sm:text-[10rem] md:text-[12rem] font-bold leading-none tracking-tighter bg-gradient-to-b from-white to-amber-200 bg-clip-text text-transparent tabular-nums"
              >
                {pad(timeLeft.totalSeconds)}
              </div>
              <div className="mt-4 text-xs sm:text-sm font-medium uppercase tracking-[0.3em] text-amber-200/85">
                Seconds Left
              </div>
            </div>
          </div>
        ) : (
          <>
            <h1 className="animate-new-year-entrance text-3xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.1] px-2">
              <span className="text-slate-100">Stepping into </span>
              <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-300 bg-clip-text text-transparent animate-aurora-text">
                {targetYear}
              </span>
            </h1>

            <p className="mt-3 sm:mt-4 max-w-md sm:max-w-xl mx-auto text-sm sm:text-base text-slate-400 px-2">
              Every second counts. Get ready to welcome a brand new year.
            </p>

            <div className="mt-8 sm:mt-12 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
              {units.map((unit, i) => (
                <div
                  key={unit.label}
                  className="glass-card group relative overflow-hidden rounded-2xl sm:rounded-3xl py-5 px-3 sm:p-7 md:p-8 transition duration-300 sm:hover:-translate-y-1.5 hover:border-amber-300/35 active:scale-[0.98]"
                >
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: `${i * 0.9}s` }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer"
                  />

                  <div
                    key={unit.value}
                    className="animate-digit-pop font-mono text-4xl sm:text-6xl md:text-7xl font-bold tracking-tighter bg-gradient-to-b from-white to-slate-300 bg-clip-text text-transparent tabular-nums leading-none"
                  >
                    {unit.value}
                  </div>

                  <div className="mt-2.5 sm:mt-3 text-[10px] sm:text-xs md:text-sm font-medium uppercase tracking-[0.2em] text-slate-400 group-hover:text-amber-200/90 transition">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Local Timezone Pill */}
        <div className="mt-8 sm:mt-12 text-[11px] sm:text-xs text-slate-500">
          Synced to {Intl.DateTimeFormat().resolvedOptions().timeZone}
        </div>
      </div>
    </main>
  );
}