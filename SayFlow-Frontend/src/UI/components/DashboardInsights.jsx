import {
  Activity,
  Clock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

/**
 * Compute real metrics from saved flows, activity history, and safety settings.
 */
function computeMetrics(flows, activity, settings) {
  const totalFlows = flows.length;
  const voiceCount = flows.filter((f) => f.trigger === "voice").length;
  const hotkeyCount = flows.filter((f) => f.trigger === "hotkey").length;

  const guardedCount = flows.filter(
    (f) =>
      f.steps?.some((s) => s.risky || s.checkpoint) || settings.autoSnapshotEveryStep
  ).length;
  const safetyPct = totalFlows > 0 ? Math.round((guardedCount / totalFlows) * 100) : 100;

  const completed = activity.filter((a) => a.kind === "success").length;
  const pending = activity.filter((a) => a.kind === "pending").length;
  const rollback = activity.filter((a) => a.kind === "rollback").length;
  const started = activity.filter((a) => a.kind === "started").length;
  const totalEvents = Math.max(1, completed + pending + rollback + started);

  const totalSteps = flows.reduce((acc, f) => acc + (f.steps?.length ?? 0), 0);
  const estMinutesSaved = Math.max(0, completed * 4);

  return {
    totalFlows,
    voiceCount,
    hotkeyCount,
    guardedCount,
    safetyPct,
    completed,
    pending,
    rollback,
    started,
    totalEvents,
    totalSteps,
    estMinutesSaved,
  };
}

function SafetyRing({ percent }) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          className="text-slate-200 dark:text-white/10"
        />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="url(#sf-ring-grad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
        <defs>
          <linearGradient id="sf-ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-[10px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
        {percent}%
      </span>
    </div>
  );
}

function ActivitySparkline({ activity }) {
  const slice = [...activity].slice(0, 10).reverse();
  const points = (slice.length >= 2 ? slice : [{ kind: "success" }, { kind: "success" }]).map(
    (item, idx, arr) => {
      const x = (idx / Math.max(1, arr.length - 1)) * 100;
      const weight =
        item.kind === "success"
          ? 24
          : item.kind === "pending"
          ? 17
          : item.kind === "rollback"
          ? 14
          : 19;
      const jitter = ((idx * 7) % 5) - 2;
      const y = Math.max(4, Math.min(28, 30 - (weight + jitter)));
      return { x, y };
    }
  );

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L 100 32 L 0 32 Z`;

  return (
    <svg viewBox="0 0 100 32" className="h-8 w-24 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="sf-spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(14, 165, 233, 0.35)" />
          <stop offset="100%" stopColor="rgba(14, 165, 233, 0)" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#sf-spark)" />
      <path
        d={linePath}
        fill="none"
        stroke="#0ea5e9"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function DashboardInsights({
  flows,
  activity,
  settings,
  onFilterCategory,
  onOpenActivity,
}) {
  const m = computeMetrics(flows, activity, settings);
  const voiceWidth = m.totalFlows > 0 ? Math.round((m.voiceCount / m.totalFlows) * 100) : 50;
  const hotkeyWidth = 100 - voiceWidth;

  const successPct = Math.round((m.completed / m.totalEvents) * 100);
  const pendingPct = Math.round((m.pending / m.totalEvents) * 100);
  const rollbackPct = Math.round((m.rollback / m.totalEvents) * 100);

  return (
    <section
      aria-label="Automation overview"
      className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1: Active Flows & Trigger Mix */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-4 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-blue-400/60 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-blue-400/25">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Workflows
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <Zap className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
            {m.totalFlows}
          </span>
          <span className="text-xs text-slate-500">{m.totalSteps} total steps</span>
        </div>
        <div className="mt-3">
          <div className="flex h-1.5 overflow-hidden rounded-full bg-slate-300/70 dark:bg-white/10">
            <div
              className="bg-gradient-to-r from-sky-500 to-blue-600 transition-all dark:from-sky-400 dark:to-blue-500"
              style={{ width: `${voiceWidth}%` }}
              title={`${m.voiceCount} Voice flows`}
            />
            <div
              className="bg-indigo-500/80 transition-all dark:bg-indigo-400/80"
              style={{ width: `${hotkeyWidth}%` }}
              title={`${m.hotkeyCount} Hotkey flows`}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => onFilterCategory?.("voice")}
              className="hover:text-sky-600 dark:hover:text-sky-300"
            >
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-sky-500 dark:bg-sky-400" />
              {m.voiceCount} Voice
            </button>
            <button
              type="button"
              onClick={() => onFilterCategory?.("hotkey")}
              className="hover:text-indigo-600 dark:hover:text-indigo-300"
            >
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
              {m.hotkeyCount} Hotkey
            </button>
          </div>
        </div>
      </div>

      {/* Card 2: Guardrail & Checkpoint Coverage */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-4 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-emerald-400/60 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-emerald-400/25">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Safety &amp; Rollback
            </span>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {m.guardedCount}
              </span>
              <span className="text-xs text-slate-500">/ {m.totalFlows} guarded</span>
            </div>
          </div>
          <SafetyRing percent={m.safetyPct} />
        </div>
        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300/90">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {settings.autoSnapshotEveryStep
              ? "Pre-step snapshots enabled"
              : "Manual checkpoints only"}
          </span>
        </div>
      </div>

      {/* Card 3: Run Outcomes Distribution */}
      <button
        type="button"
        onClick={onOpenActivity}
        className="group relative overflow-hidden rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-4 text-left shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-orange-400/60 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-orange-400/25"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Run Health
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Activity className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
            {m.completed}
          </span>
          <span className="text-xs text-slate-500">
            runs completed{m.pending > 0 ? ` • ${m.pending} pending` : ""}
          </span>
        </div>
        <div className="mt-3">
          <div className="flex h-1.5 overflow-hidden rounded-full bg-slate-300/70 dark:bg-white/10">
            <div className="bg-emerald-500 dark:bg-emerald-400" style={{ width: `${successPct}%` }} />
            <div className="bg-orange-500 dark:bg-orange-400" style={{ width: `${pendingPct}%` }} />
            <div className="bg-amber-500 dark:bg-amber-400" style={{ width: `${rollbackPct}%` }} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{m.pending} Approval</span>
            <span>{m.rollback} Rollback</span>
          </div>
        </div>
      </button>

      {/* Card 4: Automation Cadence & Est. Time Saved */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-4 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-sky-400/60 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-sky-400/25">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Automation Pulse
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
            <Clock className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {m.estMinutesSaved}m
              </span>
              <span className="text-xs text-slate-500">est. saved</span>
            </div>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-300/90">
              <Sparkles className="h-3 w-3" />
              {settings.visiblePlaybackDelayMs} ms step pace
            </p>
          </div>
          <ActivitySparkline activity={activity} />
        </div>
      </div>
    </section>
  );
}
