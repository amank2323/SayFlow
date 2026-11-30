import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  Compass,
  Copy,
  Flag,
  MousePointerClick,
  Presentation,
} from "lucide-react";

/* ---------- Placeholder steps (replace with events streamed from the main process via IPC) ---------- */

const DEMO_STEPS = [
  { id: "s1", icon: Compass, before: "Click ", target: "Safari", after: " application", time: "00:12:33" },
  { id: "s2", icon: Copy, before: "Drag ", target: "Photo.jpg", after: " to desktop", time: "00:12:37" },
  { id: "s3", icon: Presentation, before: "Type ", target: "Project_Presentation.key", after: "", time: "00:12:38" },
  { id: "s4", icon: ArrowDown, before: "Scroll down on ", target: "Sales Report", after: "", time: "00:12:41" },
  { id: "s5", icon: MousePointerClick, before: "Click ", target: "Submit", after: " button", time: "00:12:44" },
];

const BAR_HEIGHTS = [10, 18, 28, 20, 34, 24, 38, 26, 18, 30, 14, 22];

function formatTime(total) {
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/* ---------- Pieces ---------- */

function Wave({ flip = false }) {
  const bars = flip ? [...BAR_HEIGHTS].reverse() : BAR_HEIGHTS;
  const last = bars.length - 1;
  return (
    <div className="flex h-12 items-center gap-1" aria-hidden="true">
      {bars.map((h, i) => {
        // fade toward the outer edge of each side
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

function RecordOrb({ time }) {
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

function StepList({ steps, endRef }) {
  return (
    <ol className="max-h-64 overflow-y-auto pr-1" aria-label="Recorded steps">
      {steps.map((s, i) => {
        const Icon = s.icon;
        const isLast = i === steps.length - 1;
        return (
          <li key={s.id} className={`relative ${isLast ? "" : "pb-4"}`}>
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute -bottom-[5px] left-[6px] top-[19px] w-px bg-blue-400/25"
              />
            )}
            <div className="flex items-center gap-3">
              <span className="relative z-10 h-3.5 w-3.5 shrink-0 rounded-full bg-gradient-to-b from-sky-300 to-blue-500 shadow-[0_0_8px_rgba(56,189,248,0.6)]" />
              <span className="min-w-0 flex-1 truncate text-[15px] text-slate-400">
                {s.before}
                <strong className="font-semibold text-slate-50">
                  {"\u201C"}
                  {s.target}
                  {"\u201D"}
                </strong>
                {s.after}
              </span>
              <span className="flex items-center gap-2 text-sm tabular-nums text-slate-500">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
                {s.time}
              </span>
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
  initialSeconds = 765, // set to match the mockup (00:12:45); use 0 for a real recording
  initialSteps = DEMO_STEPS,
}) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [steps, setSteps] = useState(initialSteps);
  const stopRef = useRef(null);
  const endRef = useRef(null);

  // tick the timer
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // focus the primary action on open
  useEffect(() => {
    stopRef.current?.focus();
  }, []);

  // keep the newest step in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [steps]);

  const handleCheckpoint = () => {
    const n = steps.filter((s) => s.checkpoint).length + 1;
    setSteps((prev) => [
      ...prev,
      {
        id: `cp-${Date.now()}`,
        checkpoint: true,
        icon: Flag,
        before: "Checkpoint ",
        target: `#${n}`,
        after: " saved",
        time: formatTime(seconds),
      },
    ]);
    // Also tell the main process to snapshot state here, e.g. window.sayflow.checkpoint()
  };

  const handleStop = () => onStop?.({ seconds, steps });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <style>{`
        @keyframes sf-wave { 0%, 100% { transform: scaleY(.35); } 50% { transform: scaleY(1); } }
        @keyframes sf-pop { from { opacity: 0; transform: scale(.96); } to { opacity: 1; transform: scale(1); } }
        @media (prefers-reduced-motion: reduce) { .sf-anim { animation: none !important; } }
      `}</style>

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