import {
  AlertTriangle,
  Camera,
  Check,
  Clipboard,
  Compass,
  FolderOpen,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  MousePointerClick,
  Move,
  Play,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Type,
  X,
  XCircle,
} from "lucide-react";
import { GlowButton } from "./SharedUI";

function getStepActionIcon(step) {
  const t = step?.action?.type;
  switch (t) {
    case "scan_images":
    case "resize_images":
    case "write_resized_files":
      return ImageIcon;
    case "snapshot_files":
    case "snapshot_desktop":
    case "backup_copy":
      return Camera;
    case "scan_organize":
    case "organize_move":
      return FolderOpen;
    case "scan_temp_files":
    case "trash_files":
      return Trash2;
    case "clipboard_write":
      return Clipboard;
    case "focus_window":
      return Compass;
    case "mouse_click":
      return MousePointerClick;
    case "mouse_drag":
      return Move;
    case "key_type":
      return Type;
    case "key_combo":
      return Keyboard;
    default:
      return Play;
  }
}

export default function ExecutionRunner({
  run,
  onApproveStep,
  onSkipStep,
  onRollback,
  onOpenFolder,
  onDismiss,
}) {
  if (!run) return null;

  const isRunning = run.status === "running";
  const isPaused = run.status === "awaiting_approval";
  const isRolledBack = run.status === "rolled_back";
  const isCompleted = run.status === "completed";
  const isError = run.status === "error";
  const currentStep = run.steps[run.currentIndex];

  const totalSteps = Math.max(1, run.steps.length);
  const doneSteps = isCompleted
    ? totalSteps
    : isRolledBack
    ? Math.max(0, run.rolledBackToIndex)
    : Math.min(totalSteps, run.currentIndex);
  const progressPct = Math.round((doneSteps / totalSteps) * 100);

  const statusLabel = {
    running: `Running step ${Math.min(run.currentIndex + 1, totalSteps)} of ${totalSteps}...`,
    awaiting_approval: "Paused — waiting for your confirmation",
    completed: "Completed safely",
    rolled_back: `Rolled back to ${run.lastCheckpointLabel}`,
    error: run.errorMessage || "Execution stopped due to an error",
  }[run.status];

  const progressBarColor = isError
    ? "from-red-500 to-rose-400"
    : isPaused
    ? "from-orange-500 to-amber-400"
    : isRolledBack
    ? "from-amber-500 to-yellow-400"
    : isCompleted
    ? "from-emerald-500 to-teal-400"
    : "from-blue-500 to-sky-400";

  return (
    <section
      aria-label="Live flow execution"
      className="mb-6 overflow-hidden rounded-2xl border border-slate-300/90 bg-[#edf1f8]/95 shadow-[0_14px_32px_-16px_rgba(15,23,42,0.22)] backdrop-blur-xl dark:border-white/15 dark:bg-[#0e1422]/90 dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]"
    >
      {/* Top Progress Bar */}
      <div className="h-1 w-full bg-slate-300/70 dark:bg-white/[0.06]">
        <div
          className={`h-full bg-gradient-to-r ${progressBarColor} transition-all duration-300`}
          style={{ width: `${Math.max(isRunning ? 8 : 0, progressPct)}%` }}
        />
      </div>

      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300/80 pb-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${
                isPaused
                  ? "bg-orange-50 text-orange-600 ring-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:ring-orange-400/30"
                  : isError
                  ? "bg-red-50 text-red-600 ring-red-200 dark:bg-red-500/20 dark:text-red-300 dark:ring-red-400/30"
                  : isRolledBack
                  ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/30"
                  : isCompleted
                  ? "bg-emerald-50 text-emerald-600 ring-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/30"
                  : "bg-blue-50 text-blue-600 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-400/30"
              }`}
            >
              {isRunning && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPaused && <ShieldAlert className="h-4 w-4" />}
              {isError && <XCircle className="h-4 w-4" />}
              {isCompleted && <Check className="h-4 w-4" strokeWidth={2.5} />}
              {isRolledBack && <RotateCcw className="h-4 w-4" />}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  {run.flowName}
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600 dark:bg-white/5 dark:text-slate-400">
                  {progressPct}%
                </span>
              </div>
              <p className={`text-xs ${isError ? "text-red-600 dark:text-red-300" : "text-slate-500 dark:text-slate-400"}`}>
                {statusLabel}
                {run.triggerLabel ? ` • ${run.triggerLabel}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {run.targetFolder && onOpenFolder && (
              <button
                type="button"
                onClick={() => onOpenFolder(run.targetFolder)}
                className="flex items-center gap-1.5 rounded-full border border-slate-300 bg-[#e2e8f2] px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-[#d5dfee] dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <FolderOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                Open Folder
              </button>
            )}
            {run.canRollback && !isRolledBack && (
              <button
                type="button"
                onClick={onRollback}
                className="flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-100/80 px-3 py-1.5 text-xs font-medium text-amber-900 transition hover:bg-amber-200/80 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Rollback to {run.lastCheckpointLabel}
              </button>
            )}
            {!isRunning && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close execution panel"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Connected Pipeline Steps */}
        <ol className="relative mt-4 space-y-2.5">
          {run.steps.map((step, index) => {
            const StepIcon = getStepActionIcon(step);
            const stepResult = run.stepDetails?.[index];
            const isDone =
              isCompleted ||
              index < run.currentIndex ||
              (isRolledBack && index < run.rolledBackToIndex);
            const isCurrent = !isCompleted && !isRolledBack && index === run.currentIndex;
            const isWaiting = isCurrent && isPaused;
            const isFailedStep = isCurrent && isError;
            const isLast = index === run.steps.length - 1;

            return (
              <li key={step.id} className="relative">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[22px] top-10 h-3 w-px ${
                      isDone
                        ? "bg-emerald-400/60 dark:bg-emerald-400/40"
                        : "bg-slate-200 dark:bg-white/10"
                    }`}
                  />
                )}
                <div
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                    isFailedStep
                      ? "border-red-300 bg-red-50 dark:border-red-400/40 dark:bg-red-500/10"
                      : isWaiting
                      ? "border-orange-300 bg-orange-50 dark:border-orange-400/45 dark:bg-orange-500/10 dark:shadow-[0_0_24px_-12px_rgba(251,146,60,0.6)]"
                      : isCurrent
                      ? "border-blue-300 bg-blue-50 dark:border-blue-400/45 dark:bg-blue-500/10 dark:shadow-[0_0_24px_-12px_rgba(59,130,246,0.6)]"
                      : isDone
                      ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/20 dark:bg-emerald-500/[0.04]"
                      : "border-slate-300/70 bg-[#e4eaf4]/80 opacity-75 dark:border-white/[0.06] dark:bg-white/[0.02] dark:opacity-60"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                        isFailedStep
                          ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                          : isDone
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : isWaiting
                          ? "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300"
                          : isCurrent
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-300"
                          : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400"
                      }`}
                    >
                      {isFailedStep ? (
                        <X className="h-3.5 w-3.5" />
                      ) : isDone ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      ) : isWaiting ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <StepIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {step.label}
                      </p>
                      <p
                        className={`truncate text-xs ${
                          isFailedStep
                            ? "text-red-600 dark:text-red-300"
                            : isDone
                            ? "text-emerald-700 dark:text-emerald-200/80"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {isFailedStep ? run.errorMessage : stepResult || step.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {(step.checkpoint || run.autoSnapshot) && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-2 py-0.5 text-[11px] text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                        <Camera className="h-3 w-3" />
                        Snapshot
                      </span>
                    )}
                    {step.risky && (
                      <span className="rounded-md bg-orange-100 px-2 py-0.5 text-[11px] font-medium text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                        Approval gate
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Approval Prompt */}
        {isPaused && currentStep && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 dark:border-orange-400/40 dark:bg-orange-500/10">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-orange-800 dark:text-orange-200">
                Confirm risky action before continuing
              </p>
              <p className="mt-0.5 text-xs text-orange-700 dark:text-orange-100/80">
                {currentStep.riskReason || currentStep.detail || currentStep.label}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSkipStep}
                className="rounded-full border border-slate-300 bg-[#edf1f8] px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-[#e1e7f2] dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                Skip Step
              </button>
              <GlowButton onClick={onApproveStep} className="rounded-full px-4 py-2 text-xs">
                Approve &amp; Continue
              </GlowButton>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
