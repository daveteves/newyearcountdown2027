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

const TEST_DURATION_SECONDS = 13;

// Count down to the upcoming New Year, celebrating through January 1 and
// rolling over to the following year starting January 2.
function getTargetYear(date: Date): number {
  const year = date.getFullYear();
  return date.getMonth() === 0 && date.getDate() === 1 ? year : year + 1;
}

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const pad = (num: number) => String(num).padStart(2, "0");

const ZERO_TIME_LEFT: TimeLeft = {
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
  totalSeconds: 0,
};

function computeTimeLeft(now: number, endTime: number): TimeLeft {
  const diff = endTime - now;
  if (diff <= 0) return ZERO_TIME_LEFT;

  const totalSeconds = Math.ceil(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds / 3600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}

const emptySubscribe = () => () => {};

export default function NewYearCountdown() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);
  const [today, setToday] = useState<{ label: string; iso: string } | null>(
    null
  );
  const [timeZone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "your timezone";
    } catch {
      return "your timezone";
    }
  });
  const [targetYear, setTargetYear] = useState<number | null>(null);
  const [isNewYear, setIsNewYear] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [testEndTime, setTestEndTime] = useState<number | null>(null);

  const confettiFiredRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const lastDisplayRef = useRef<string>("");
  const lastDateKeyRef = useRef<string>("");
  const soundEnabledRef = useRef(false);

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
  }, [getAudioContext]);

  const toggleSound = () => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    if (next) {
      getAudioContext();
      playTick(true, 10);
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
    confettiFiredRef.current = false;
    lastTickRef.current = null;
    setIsNewYear(false);
    if (soundEnabledRef.current) {
      getAudioContext();
    }
    setTestEndTime(Date.now() + TEST_DURATION_SECONDS * 1000);
  };

  useEffect(() => {
    let timer: number | null = null;
    let rolloverTimer: number | null = null;
    let finished = false;
    let activeTargetYear = targetYear ?? getTargetYear(new Date());
    let targetTimestamp = new Date(activeTargetYear, 0, 1).getTime();
    lastTickRef.current = null;
    lastDisplayRef.current = "";

    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const rollOver = (nowDate: Date) => {
      const nextTargetYear = getTargetYear(nowDate);
      if (nextTargetYear === activeTargetYear) return false;

      activeTargetYear = nextTargetYear;
      targetTimestamp = new Date(nextTargetYear, 0, 1).getTime();
      confettiFiredRef.current = false;
      lastTickRef.current = null;
      lastDisplayRef.current = "";
      if (testEndTime !== null) setTestEndTime(null);
      setIsNewYear(false);
      setTimeLeft(
        computeTimeLeft(nowDate.getTime(), targetTimestamp)
      );
      setTargetYear(nextTargetYear);
      return true;
    };

    const scheduleRollover = (nowDate: Date) => {
      // After the New Year celebration, resume counting down at local
      // midnight on January 2 toward the following year.
      if (nowDate.getMonth() !== 0 || nowDate.getDate() !== 1) return;
      const nextJan2 = new Date(nowDate.getFullYear(), 0, 2).getTime();
      rolloverTimer = window.setTimeout(() => {
        rolloverTimer = null;
        const nextDate = new Date();
        if (!rollOver(nextDate)) {
          scheduleRollover(nextDate);
        }
      }, Math.max(0, nextJan2 - nowDate.getTime()));
    };

    const update = () => {
      const now = Date.now();
      const nowDate = new Date(now);
      if (rollOver(nowDate)) return;

      const year = nowDate.getFullYear();
      const month = nowDate.getMonth() + 1;
      const day = nowDate.getDate();
      const dateKey = `${year}-${month}-${day}`;
      if (dateKey !== lastDateKeyRef.current) {
        lastDateKeyRef.current = dateKey;
        setToday({
          label: DATE_FORMATTER.format(nowDate),
          iso: `${year}-${pad(month)}-${pad(day)}`,
        });
      }

      const endTime = testEndTime ?? targetTimestamp;
      const remaining = endTime - now;

      if (remaining <= 0) {
        if (!confettiFiredRef.current) {
          confettiFiredRef.current = true;
          setIsNewYear(true);
          fireCelebration();
          playMidnightChime();
        }
        if (lastDisplayRef.current !== "0:0:0:0") {
          lastDisplayRef.current = "0:0:0:0";
          setTimeLeft(ZERO_TIME_LEFT);
        }
        // Stop polling once the countdown has finished; a new test
        // countdown restarts this effect via state change.
        finished = true;
        stop();
        if (testEndTime === null) {
          scheduleRollover(nowDate);
        }
        return;
      }

      const next = computeTimeLeft(now, endTime);

      if (next.totalSeconds !== lastTickRef.current && next.totalSeconds <= 60) {
        lastTickRef.current = next.totalSeconds;
        playTick(next.totalSeconds <= 10, next.totalSeconds);
      }

      // Only re-render when the displayed second actually changes
      const displayKey = `${next.days}:${next.hours}:${next.minutes}:${next.seconds}`;
      if (displayKey !== lastDisplayRef.current) {
        lastDisplayRef.current = displayKey;
        setTimeLeft(next);
      }
    };

    const start = () => {
      if (targetYear === null) setTargetYear(activeTargetYear);
      if (rollOver(new Date())) return;
      if (timer !== null || finished) return;
      update();
      if (!finished) {
        timer = window.setInterval(update, 250);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stop();
      if (rolloverTimer !== null) {
        window.clearTimeout(rolloverTimer);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    targetYear,
    testEndTime,
    fireCelebration,
    playTick,
    playMidnightChime,
  ]);

  const current = timeLeft ?? ZERO_TIME_LEFT;

  const isFinalMinute =
    !isNewYear && current.totalSeconds <= 60 && current.totalSeconds > 10;
  const isFinalTen =
    !isNewYear && current.totalSeconds <= 10 && current.totalSeconds > 0;

  // Progressively drop higher units as the countdown closes in:
  // < 1 day hides Days, < 1 hour hides Hours, and the last minute
  // is already handled by the dedicated final-minute view.
  const showDays = current.days > 0;
  const showHours = showDays || current.hours > 0;
  const showMinutes = showHours || current.minutes > 0;
  const units = [
    ...(showDays ? [{ label: "Days", value: pad(current.days) }] : []),
    ...(showHours ? [{ label: "Hours", value: pad(current.hours) }] : []),
    ...(showMinutes ? [{ label: "Minutes", value: pad(current.minutes) }] : []),
    { label: "Seconds", value: pad(current.seconds) },
  ];
  const isCompact = units.length < 4;
  const gridClass =
    units.length === 4
      ? "grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 md:gap-6"
      : units.length === 3
      ? "grid-cols-3 gap-2 sm:gap-5 md:gap-6"
      : "grid-cols-2 gap-3 sm:gap-5 md:gap-6 max-w-xl mx-auto";
  const digitClass =
    units.length === 4
      ? "text-4xl sm:text-6xl md:text-7xl"
      : units.length === 3
      ? "text-3xl sm:text-5xl md:text-6xl"
      : "text-5xl sm:text-7xl md:text-8xl";

  if (!mounted || targetYear === null || timeLeft === null || today === null) {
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
          <span>Test {TEST_DURATION_SECONDS}s</span>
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
              HAPPY NEW YEAR {targetYear}!!!
            </h1>

            <p className="animate-new-year-entrance [animation-delay:120ms] mt-5 sm:mt-6 max-w-md sm:max-w-xl mx-auto text-sm sm:text-lg text-slate-300 px-2">
              Wishing you fresh chapters, bold ideas, and bright moments all year long.
            </p>

            {testEndTime !== null && (
              <div className="animate-new-year-entrance [animation-delay:280ms] mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => {
                    setTestEndTime(null);
                    setIsNewYear(false);
                    confettiFiredRef.current = false;
                  }}
                  className="glass-card rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 transition active:scale-95 cursor-pointer touch-manipulation"
                >
                  Back to Live Countdown
                </button>
              </div>
            )}
          </div>
        ) : isFinalTen ? (
          <div className="relative py-4 sm:py-8 flex flex-col items-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-40 w-40 sm:h-64 sm:w-64 rounded-full border border-amber-400/30 animate-shockwave"
            />
            <div
              key={current.totalSeconds}
              className="animate-digit-pop font-mono text-[9rem] sm:text-[13rem] md:text-[16rem] font-black leading-none tracking-tighter bg-gradient-to-b from-amber-200 via-yellow-400 to-rose-400 bg-clip-text text-transparent tabular-nums drop-shadow-[0_0_45px_rgba(251,191,36,0.45)]"
            >
              {current.totalSeconds}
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
                key={current.totalSeconds}
                className="animate-digit-pop font-mono text-8xl sm:text-[10rem] md:text-[12rem] font-bold leading-none tracking-tighter bg-gradient-to-b from-white to-amber-200 bg-clip-text text-transparent tabular-nums"
              >
                {pad(current.totalSeconds)}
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

            <div
              className={`mt-8 sm:mt-12 grid ${gridClass} ${
                isCompact ? "transition-all duration-500" : ""
              }`}
            >
              {units.map((unit, i) => (
                <div
                  key={unit.label}
                  className={`glass-card group relative overflow-hidden rounded-2xl sm:rounded-3xl transition duration-300 sm:hover:-translate-y-1.5 hover:border-amber-300/35 active:scale-[0.98] ${
                    isCompact ? "py-5 px-3 sm:p-6 md:p-7" : "py-5 px-3 sm:p-7 md:p-8"
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: `${i * 0.9}s` }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer"
                  />

                  <div
                    key={unit.value}
                    className={`animate-digit-pop font-mono ${digitClass} font-bold tracking-tighter bg-gradient-to-b from-white to-slate-300 bg-clip-text text-transparent tabular-nums leading-none`}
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

        {/* Current Date + Local Timezone Pill */}
        <div className="mt-8 sm:mt-12 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-slate-500">
          <span>
            Today:{" "}
            <time dateTime={today.iso} className="text-slate-400">
              {today.label}
            </time>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>Synced to {timeZone}</span>
        </div>
      </div>
    </main>
  );
}