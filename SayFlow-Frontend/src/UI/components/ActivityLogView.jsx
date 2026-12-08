import { useState } from "react";
import { Check, Clock, Play, RotateCcw, ShieldAlert, X } from "lucide-react";
import { GlowButton, RevealCard, ScrollPane } from "./SharedUI";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending Approval" },
  { id: "success", label: "Completed" },
  { id: "rollback", label: "Rolled Back" },
];

const KIND_META = {
  success: {
    wrap: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-400/25",
    icon: <Check className="h-4 w-4" strokeWidth={2.5} />,
    badge: "Completed",
    badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  pending: {
    wrap: "bg-orange-100 text-orange-700 ring-1 ring-orange-300 dark:bg-orange-500/15 dark:text-orange-400 dark:ring-orange-400/25",
    icon: <Clock className="h-4 w-4" strokeWidth={2} />,
    badge: "Needs Approval",
    badgeClass: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  },
  started: {
    wrap: "bg-blue-100 text-blue-700 ring-1 ring-blue-300 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-400/25",
    icon: <Play className="h-4 w-4 fill-current" />,
    badge: "Event",
    badgeClass: "bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
  },
  rollback: {
    wrap: "bg-amber-100 text-amber-700 ring-1 ring-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25",
    icon: <RotateCcw className="h-4 w-4" />,
    badge: "Rolled Back",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

export default function ActivityLogView({
  items,
  searchQuery,
  onApprove,
  onReject,
  onRollback,
}) {
  const [filter, setFilter] = useState("all");
  const q = searchQuery.trim().toLowerCase();

  const total = items.length;
  const completedCount = items.filter((i) => i.kind === "success").length;
  const pendingCount = items.filter((i) => i.kind === "pending").length;
  const rollbackCount = items.filter((i) => i.kind === "rollback").length;

  const filtered = items.filter((item) => {
    const matchesFilter = filter === "all" || item.kind === filter;
    const matchesSearch =
      !q ||
      item.text.toLowerCase().includes(q) ||
      (item.flowName ?? "").toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  return (
    <ScrollPane ariaLabelledby="activity-log-heading">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="activity-log-heading" className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Activity &amp; Checkpoints
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Audit every run, approve pending gates, or roll back to a pre-step snapshot.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-300/80 bg-[#d5dde9]/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                filter === f.id
                  ? "bg-[#edf1f8] text-blue-700 shadow-sm ring-1 ring-slate-300/80 dark:bg-blue-500/25 dark:text-blue-200 dark:shadow-none dark:ring-blue-400/40"
                  : "text-slate-600 hover:bg-white/40 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Run & Checkpoint Summary Strip */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 px-4 py-3 shadow-sm dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Total Events</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {total}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-300/80 bg-emerald-100/60 px-4 py-3 dark:border-emerald-500/15 dark:bg-emerald-500/[0.04]">
          <p className="text-[11px] text-emerald-800 dark:text-emerald-300/80">Completed</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
            {completedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-orange-300/80 bg-orange-100/60 px-4 py-3 dark:border-orange-500/15 dark:bg-orange-500/[0.04]">
          <p className="text-[11px] text-orange-800 dark:text-orange-300/80">Pending Approval</p>
          <p className="mt-1 flex items-center gap-1.5 text-xl font-semibold tabular-nums text-orange-800 dark:text-orange-300">
            {pendingCount}
            {pendingCount > 0 && <ShieldAlert className="h-4 w-4" />}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-300/80 bg-amber-100/60 px-4 py-3 dark:border-amber-500/15 dark:bg-amber-500/[0.04]">
          <p className="text-[11px] text-amber-800 dark:text-amber-300/80">Rolled Back</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-amber-800 dark:text-amber-300">
            {rollbackCount}
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-8 text-center text-sm text-slate-600 dark:border-white/10 dark:bg-[#0e131f]/80 dark:text-slate-400">
          No activity entries match this filter.
        </div>
      ) : (
        <ul className="relative space-y-3">
          {filtered.map((item, idx) => {
            const meta = KIND_META[item.kind] ?? KIND_META.started;
            const isLast = idx === filtered.length - 1;
            return (
              <li key={item.id} className="relative">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[35px] top-14 h-5 w-px bg-slate-300 dark:bg-white/10"
                  />
                )}
                <RevealCard delayMs={Math.min(idx * 35, 210)}>
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-4 shadow-sm backdrop-blur-xl transition hover:border-slate-400/80 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-white/15">
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.wrap}`}
                    >
                      {meta.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.text}
                        </p>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}>
                          {meta.badge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.flowName ? `${item.flowName} • ` : ""}
                        {item.time}
                        {item.checkpointLabel ? ` • Snapshot: ${item.checkpointLabel}` : ""}
                      </p>
                      {item.detail && (
                        <p className="mt-1 text-xs text-orange-700 dark:text-orange-200/85">
                          {item.detail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.kind === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => onReject(item.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-[#e2e8f2] px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-[#d5dfee] dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          <X className="h-3.5 w-3.5" />
                          Decline
                        </button>
                        <GlowButton onClick={() => onApprove(item.id)} className="rounded-full px-3.5 py-1.5 text-xs">
                          Approve
                        </GlowButton>
                      </>
                    )}
                    {item.canRollback && !item.rolledBack && item.kind !== "pending" && (
                      <button
                        type="button"
                        onClick={() => onRollback(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-100/80 px-3 py-1.5 text-xs font-medium text-amber-900 transition hover:bg-amber-200/80 dark:border-amber-400/35 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Rollback
                      </button>
                    )}
                  </div>
                </div>
                </RevealCard>
              </li>
            );
          })}
        </ul>
      )}
    </ScrollPane>
  );
}
