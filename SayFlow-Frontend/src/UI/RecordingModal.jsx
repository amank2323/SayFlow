import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  Compass,
  Copy,
  Flag,
  Keyboard,
  MousePointerClick,
  Move,
  Presentation,
  Type,
} from "lucide-react";

const DEMO_STEPS = [
  { id: "s1", icon: Compass, before: "Click ", target: "Safari", after: " application", time: "00:00:02" },
  { id: "s2", icon: Copy, before: "Drag ", target: "Photo.jpg", after: " to desktop", time: "00:00:05" },
  { id: "s3", icon: Presentation, before: "Type ", target: "Project_Presentation.key", after: "", time: "00:00:08" },
  { id: "s4", icon: ArrowDown, before: "Scroll down on ", target: "Sales Report", after: "", time: "00:00:11" },
  { id: "s5", icon: MousePointerClick, before: "Click ", target: "Submit", after: " button", time: "00:00:14" },
];

const KIND_ICON = {
  clipboard: Copy,
  cursor: MousePointerClick,
  click: MousePointerClick,
  drag: Move,
  scroll: ArrowDown,
  type: Type,
  hotkey: Keyboard,
  window: Compass,
  checkpoint: Flag,
};

const BAR_HEIGHTS = [10, 18, 28, 20, 34, 24, 38, 26, 18, 30, 14, 22];
const COMPACT_BAR_HEIGHTS = [6, 11, 17, 13, 21, 15];

function formatTime(total) {
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/* ---------- Pieces ---------- */

function Wave({ flip = false, compact = false }) {
  const source = compact ? COMPACT_BAR_HEIGHTS : BAR_HEIGHTS;
  const bars = flip ? [...source].reverse() : source;
  const last = bars.length - 1;
  return (
    <div
      className={`flex items-center ${compact ? "h-6 gap-[3px]" : "h-12 gap-1"}`}
      aria-hidden="true"
    >
      {bars.map((h, i) => {
        const t = flip ? last - i : i;
        return (
          <span
            key={i}
            className="sf-anim w-0.5 origin-center rounded-full bg-red-400"
            style={{
              height: h,
              opacity: 0.25 + (0.75 * t) / last,
              animation: `sf-wave 1.1s ease-in-out ${i * 0.09}s infinite`,
            }}
          />
        );
      })}
    </div>
  );
}

function RecordOrb({ time, compact = false }) {
  if (compact) {
    return (
      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-red-500/20 motion-reduce:animate-none" />
        <span className="absolute inset-1 rounded-full bg-red-500/20" />
        <div
          role="timer"
          className="relative flex h-12 w-12 flex-col items-center justify-center rounded-full bg-gradient-to-b from-red-400 to-red-600 text-white shadow-[0_0_24px_4px_rgba(239,68,68,0.45)] ring-1 ring-inset ring-white/30"
        >
          <span className="text-[10px] font-semibold leading-none tabular-nums">{time}</span>
          <span className="mt-0.5 text-[7px] font-medium uppercase tracking-widest text-red-100/90">
            Rec
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
      <span className="absolute inset-0 animate-ping rounded-full bg-red-500/20 motion-reduce:animate-none" />
      <span className="absolute inset-3 rounded-full bg-red-500/20" />
      <div
        role="timer"
        className="relative flex h-28 w-28 flex-col items-center justify-center rounded-full bg-gradient-to-b from-red-400 to-red-600 text-white shadow-[0_0_40px_6px_rgba(239,68,68,0.45)] ring-1 ring-inset ring-white/30"
      >
        <span className="text-xl font-semibold tabular-nums">{time}</span>
        <span className="text-xs text-red-100">Recording</span>
      </div>
    </div>
  );
}

function StepList({ steps, endRef, compact = false }) {
  if (steps.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-2 text-center text-[11px] leading-relaxed text-slate-500">
        Watching clicks, keys, windows &amp; clipboard...
      </div>
    );
  }

  return (
    <ol
      className={`overflow-y-auto ${compact ? "sf-scroll h-full pr-0.5" : "max-h-64 pr-1"}`}
      aria-label="Recorded steps"
    >
      {steps.map((s, i) => {
        const Icon = s.icon ?? KIND_ICON[s.kind] ?? MousePointerClick;
        const isLast = i === steps.length - 1;
        return (
          <li key={s.id} className={`relative ${isLast ? "" : compact ? "pb-2" : "pb-4"}`}>
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute w-px bg-blue-400/25 ${
                  compact
                    ? "-bottom-[3px] left-[3.5px] top-[12px]"
                    : "-bottom-[5px] left-[6px] top-[19px]"
                }`}
              />
            )}
            <div className={`flex items-center ${compact ? "gap-2" : "gap-3"}`}>
              <span
                className={`relative z-10 shrink-0 rounded-full bg-gradient-to-b shadow-[0_0_8px_rgba(56,189,248,0.6)] ${
                  s.checkpoint
                    ? "from-amber-300 to-orange-500"
                    : "from-sky-300 to-blue-500"
                } ${compact ? "h-2 w-2" : "h-3.5 w-3.5"}`}
              />
              <span
                className={`min-w-0 flex-1 truncate text-slate-400 ${
                  compact ? "text-[11px] leading-tight" : "text-[15px]"
                }`}
              >
                {s.before}
                <strong className="font-semibold text-slate-50">
                  {"\u201C"}
                  {s.target}
                  {"\u201D"}
                </strong>
                {s.after}
              </span>
              {compact ? (
                <span className="shrink-0 text-[9px] tabular-nums text-slate-500">
                  {s.time.slice(-5)}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-sm tabular-nums text-slate-500">
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {s.time}
                </span>
              )}
            </div>
          </li>
        );
      })}
      <li ref={endRef} aria-hidden="true" />
    </ol>
  );
}

/* ---------- Modal ---------- */

export default function RecordingModal({
  onStop,
  compact = false,
  initialSeconds = 0,
  initialSteps,
}) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [steps, setSteps] = useState(() => {
    if (initialSteps) return initialSteps;
    if (compact) {
      return [
        {
          id: "cp-init",
          checkpoint: true,
          kind: "checkpoint",
          icon: Flag,
          before: "Snapshot ",
          target: "Initial state",
          after: "",
          time: "00:00:00",
          action: { type: "snapshot_desktop" },
        },
      ];
    }
    return DEMO_STEPS;
  });
  const stopRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    stopRef.current?.focus();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [steps]);

  useEffect(() => {
    return window.sayflow?.onRecordingStep?.((captured) => {
      if (!captured) return;
      setSteps((prev) => [
        ...prev,
        {
          ...captured,
          icon: KIND_ICON[captured.kind] ?? MousePointerClick,
        },
      ]);
    });
  }, []);

  const handleCheckpoint = async () => {
    const n = steps.filter((s) => s.checkpoint).length;
    await window.sayflow?.createCheckpoint?.(seconds);
    setSteps((prev) => [
      ...prev,
      {
        id: `cp-${Date.now()}`,
        checkpoint: true,
        kind: "checkpoint",
        icon: Flag,
        before: "Checkpoint ",
        target: `#${n}`,
        after: " saved",
        time: formatTime(seconds),
        action: { type: "snapshot_desktop" },
      },
    ]);
  };

  const handleStop = () => {
    const serializableSteps = steps.map(
      ({ id, kind, checkpoint, before, target, after, time, risky, riskReason, action }) => ({
        id,
        kind,
        checkpoint: Boolean(checkpoint),
        before,
        target,
        after,
        time,
        risky: Boolean(risky),
        riskReason: riskReason || "",
        ...(action ? { action } : {}),
      })
    );
    onStop?.({ seconds, steps: serializableSteps });
  };

  const sharedStyles = (
    <style>{`
      @keyframes sf-wave { 0%, 100% { transform: scaleY(.35); } 50% { transform: scaleY(1); } }
      @keyframes sf-pop { from { opacity: 0; transform: scale(.96); } to { opacity: 1; transform: scale(1); } }
      @media (prefers-reduced-motion: reduce) { .sf-anim { animation: none !important; } }
      .sf-drag { -webkit-app-region: drag; }
      .sf-no-drag { -webkit-app-region: no-drag; }
      .sf-scroll::-webkit-scrollbar { width: 3px; }
      .sf-scroll::-webkit-scrollbar-track { background: transparent; }
      .sf-scroll::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.25); border-radius: 9999px; }
    `}</style>
  );

  if (compact) {
    return (
      <div className="relative flex h-screen w-screen select-none flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c0f18]/95 p-2.5 font-sans text-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.85)] [color-scheme:dark]">
        {sharedStyles}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 rounded-t-2xl bg-gradient-to-b from-red-500/10 via-blue-500/5 to-transparent"
        />

        <header className="sf-drag relative flex h-4 shrink-0 items-center justify-between px-1">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.9)]" />
            <span className="text-[9px] font-bold tracking-[0.14em] text-red-300/90">REC</span>
          </span>
          <span className="h-1 w-7 rounded-full bg-white/15" aria-hidden="true" />
          <span className="text-[9px] font-medium text-slate-500">Sayflow</span>
        </header>

        <div className="sf-drag relative mt-1.5 flex shrink-0 items-center justify-center gap-2.5 py-0.5">
          <Wave compact />
          <RecordOrb time={formatTime(seconds)} compact />
          <Wave flip compact />
        </div>

        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rec-title"
          className="sf-no-drag relative mt-2 min-h-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2"
        >
          <h2 id="rec-title" className="sr-only">
            Recording in progress
          </h2>
          <StepList steps={steps} endRef={endRef} compact />
        </div>

        <div className="sf-no-drag relative mt-2 flex shrink-0 flex-col gap-1.5">
          <button
            ref={stopRef}
            type="button"
            onClick={handleStop}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 text-xs font-medium text-white shadow-[0_6px_18px_-4px_rgba(59,130,246,0.7)] ring-1 ring-inset ring-white/20 transition hover:from-blue-400 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:translate-y-px"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/90 text-blue-600">
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            </span>
            Stop &amp; Save
          </button>
          <button
            type="button"
            onClick={handleCheckpoint}
            className="flex h-7 w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-medium text-slate-300 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 active:translate-y-px"
          >
            <Flag className="h-3 w-3" strokeWidth={1.75} />
            Checkpoint
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      {sharedStyles}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rec-title"
        className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#10131c]/90 p-8 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl"
        style={{ animation: "sf-pop 180ms ease-out" }}
      >
        <h2 id="rec-title" className="sr-only">
          Recording in progress
        </h2>

        <div className="flex items-center justify-center gap-5">
          <Wave />
          <RecordOrb time={formatTime(seconds)} />
          <Wave flip />
        </div>

        <div className="mt-8">
          <StepList steps={steps} endRef={endRef} />
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4">
          <button
            ref={stopRef}
            type="button"
            onClick={handleStop}
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 py-3.5 font-medium text-white shadow-[0_8px_24px_-6px_rgba(59,130,246,0.65)] ring-1 ring-inset ring-white/20 transition hover:from-blue-400 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:translate-y-px"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-blue-600">
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </span>
            Stop &amp; Save
          </button>
          <button
            type="button"
            onClick={handleCheckpoint}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 py-3.5 font-medium text-slate-200 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 active:translate-y-px"
          >
            <Flag className="h-4 w-4" strokeWidth={1.75} />
            Checkpoint
          </button>
        </div>
      </div>
    </div>
  );
}
