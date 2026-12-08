import { useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Keyboard,
  Mic,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { GlowButton, RevealCard, ScrollPane } from "./SharedUI";

const CATEGORIES = ["All", "Reporting", "Files", "Media", "System"];

export default function MarketplaceView({
  items,
  installedIds,
  searchQuery,
  onInstall,
}) {
  const [category, setCategory] = useState("All");
  const [expandedId, setExpandedId] = useState(null);
  const q = searchQuery.trim().toLowerCase();

  const filtered = items.filter((item) => {
    const matchesCategory = category === "All" || item.category === category;
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.author.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <ScrollPane ariaLabelledby="marketplace-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20">
            <Sparkles className="h-3 w-3" />
            Verified Macros
          </div>
          <h1 id="marketplace-heading" className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Workflow Marketplace
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Inspect every step before installing—every template supports visible playback and rollback.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-300/80 bg-[#d5dde9]/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? "bg-[#edf1f8] text-blue-700 shadow-sm ring-1 ring-slate-300/80 dark:bg-blue-500/25 dark:text-blue-200 dark:shadow-none dark:ring-blue-400/40"
                  : "text-slate-600 hover:bg-white/40 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-8 text-center text-sm text-slate-600 dark:border-white/10 dark:bg-[#0e131f]/80 dark:text-slate-400">
          No marketplace workflows match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item, idx) => {
            const isInstalled = installedIds.includes(item.id);
            const isVoice = item.trigger === "voice";
            const TriggerIcon = isVoice ? Mic : Keyboard;
            const hasApprovalGate = item.steps.some((s) => s.risky);
            const isExpanded = expandedId === item.id;

            return (
              <RevealCard key={item.id} delayMs={idx * 55} className="flex">
                <article className="flex w-full flex-col gap-3 rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-5 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-blue-400/60 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-blue-400/25 dark:hover:bg-[#111726]/90">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-400/20">
                      <TriggerIcon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {isVoice ? `"${item.voicePhrase}"` : item.hotkey}
                    </span>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                    {item.category}
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                    {item.name}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                  <span className="text-slate-700 dark:text-slate-300">{item.author}</span>
                  <span>•</span>
                  <span>{item.installs}</span>
                  <span>•</span>
                  <span>{item.steps.length} steps</span>
                  {hasApprovalGate && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Guarded
                    </span>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 transition hover:text-sky-600 dark:text-sky-300/90 dark:hover:text-sky-200"
                  >
                    {isExpanded ? "Hide step pipeline" : "Inspect step pipeline"}
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <ol className="mt-2.5 space-y-1.5 rounded-xl border border-slate-300/80 bg-[#e2e8f2] p-3 text-xs dark:border-white/[0.08] dark:bg-black/25">
                      {item.steps.map((s, idx) => (
                        <li key={s.id} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                          <span className="truncate">
                            <span className="mr-1.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                              {idx + 1}.
                            </span>
                            {s.label}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            {s.checkpoint && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                                <Camera className="h-2.5 w-2.5" />
                                Snap
                              </span>
                            )}
                            {s.risky && (
                              <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                                Gate
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="mt-auto pt-2">
                  {isInstalled ? (
                    <button
                      type="button"
                      disabled
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-100/80 py-2.5 text-sm font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                      Installed in My Flows
                    </button>
                  ) : (
                    <GlowButton
                      onClick={() => onInstall(item)}
                      className="flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm"
                    >
                      <Download className="h-4 w-4" />
                      One-Click Install
                    </GlowButton>
                  )}
                </div>
              </article>
              </RevealCard>
            );
          })}
        </div>
      )}
    </ScrollPane>
  );
}
