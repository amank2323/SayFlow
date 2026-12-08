import "./App.css";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Clipboard,
  Compass,
  FolderOpen,
  Image as ImageIcon,
  Keyboard,
  Mic,
  MousePointerClick,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Type,
} from "lucide-react";
import RecordingModal from "./RecordingModal";
import DashboardInsights from "./components/DashboardInsights";
import ExecutionRunner from "./components/ExecutionRunner";
import SaveFlowModal from "./components/SaveFlowModal";
import MarketplaceView from "./components/MarketplaceView";
import ActivityLogView from "./components/ActivityLogView";
import SettingsView from "./components/SettingsView";
import { GlowButton, RevealCard, ScrollPane, Sidebar, TopBar } from "./components/SharedUI";
import {
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITY,
  INITIAL_FLOWS,
  MARKETPLACE_FLOWS,
  upgradeStoredFlows,
} from "./data/defaultData";

const BROWSER_STORE_KEY = "sayflow-store-v1";

function shouldRequireApproval(step, settings) {
  if (!step?.risky) return false;
  const label = `${step.label ?? ""} ${step.detail ?? ""} ${step.riskReason ?? ""}`.toLowerCase();
  const isSend = label.includes("send") || label.includes("email") || label.includes("message");
  const isDeleteOrOverwrite =
    label.includes("delete") ||
    label.includes("trash") ||
    label.includes("overwrite") ||
    label.includes("remove");

  if (isSend) return settings.confirmExternalSends;
  if (isDeleteOrOverwrite) return settings.confirmDeletions;
  return true;
}

function getFolderLeaf(folderPath) {
  if (!folderPath) return "";
  const parts = folderPath.split(/[/\\]+/).filter(Boolean);
  return parts[parts.length - 1] || folderPath;
}

const DESKTOP_ACTION_SET = new Set([
  "focus_window",
  "mouse_click",
  "mouse_drag",
  "mouse_scroll",
  "key_type",
  "key_combo",
]);

function getFlowCategory(flow) {
  const types = (flow.steps ?? []).map((s) => s.action?.type).filter(Boolean);
  if (types.some((t) => t === "resize_images" || t === "scan_images")) {
    return {
      label: "Media",
      badgeClass:
        "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/20",
    };
  }
  if (types.some((t) => t === "scan_organize" || t === "backup_copy" || t === "trash_files")) {
    return {
      label: "Files",
      badgeClass:
        "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/20",
    };
  }
  if (types.some((t) => DESKTOP_ACTION_SET.has(t))) {
    return {
      label: "Desktop UI",
      badgeClass:
        "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/20",
    };
  }
  if (types.some((t) => t === "clipboard_write")) {
    return {
      label: "Clipboard",
      badgeClass:
        "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-400/20",
    };
  }
  return {
    label: "Workflow",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-slate-300 dark:border-white/10",
  };
}

function getMiniStepIcon(step) {
  const t = step?.action?.type;
  if (t === "resize_images" || t === "scan_images" || t === "write_resized_files") return ImageIcon;
  if (t === "snapshot_files" || t === "snapshot_desktop" || t === "backup_copy" || step?.checkpoint) return Camera;
  if (t === "scan_organize" || t === "organize_move") return FolderOpen;
  if (t === "trash_files" || t === "scan_temp_files") return Trash2;
  if (t === "clipboard_write") return Clipboard;
  if (t === "focus_window") return Compass;
  if (t === "mouse_click" || t === "mouse_drag" || t === "mouse_scroll") return MousePointerClick;
  if (t === "key_type") return Type;
  if (t === "key_combo") return Keyboard;
  return Play;
}

const FLOW_FILTERS = [
  { id: "all", label: "All" },
  { id: "voice", label: "Voice" },
  { id: "hotkey", label: "Hotkey" },
  { id: "files", label: "Files & Media" },
  { id: "desktop", label: "Desktop UI" },
  { id: "guarded", label: "Guarded" },
];

function FlowCard({ flow, onRun, onPickFolder, onChangeResizeMax, onRemove }) {
  const [expanded, setExpanded] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isVoice = flow.trigger === "voice";
  const TriggerIcon = isVoice ? Mic : Keyboard;
  const triggerText = isVoice
    ? flow.voicePhrase
      ? `Say "${flow.voicePhrase}"`
      : "Voice command"
    : flow.hotkey || "Hotkey";
  const hasApprovalGate = flow.steps?.some((s) => s.risky);
  const resizeStep = flow.steps?.find((s) => s.action?.type === "resize_images");
  const currentMaxDim = flow.resizeMaxDimension || resizeStep?.action?.maxDimension || 1200;
  const category = getFlowCategory(flow);

  return (
    <article className="group flex flex-col gap-3 rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-4 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-blue-400/60 dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none dark:hover:border-blue-400/25 dark:hover:bg-[#111726]/90">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-400/20">
            <TriggerIcon className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <span className="truncate text-xs text-slate-500 dark:text-slate-400" title={triggerText}>
            {triggerText}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${category.badgeClass}`}
          >
            {category.label}
          </span>
          {hasApprovalGate && (
            <span
              title="Pauses for approval on risky actions"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20"
            >
              <ShieldCheck className="h-3 w-3" />
              Guarded
            </span>
          )}
          {onRemove && !confirmRemove && (
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              aria-label={`Remove ${flow.name}`}
              title="Remove flow"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/15 dark:hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {confirmRemove && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs dark:border-red-400/30 dark:bg-red-500/10">
          <span className="text-red-700 dark:text-red-200">Remove this flow?</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmRemove(false)}
              className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 dark:bg-white/10 dark:text-slate-200 dark:ring-0 dark:hover:bg-white/15"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onRemove(flow.id)}
              className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-medium text-white transition hover:bg-red-500 dark:bg-red-500/80"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {flow.name}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {flow.lastRun} • {flow.steps?.length ?? 0} steps
        </p>
      </div>

      {/* Compact Visual Pipeline Nodes */}
      {flow.steps?.length > 0 && (
        <div className="flex items-center gap-1 rounded-xl border border-slate-300/70 bg-[#e2e8f2] px-2.5 py-2 dark:border-white/[0.06] dark:bg-black/20">
          {flow.steps.slice(0, 8).map((s, idx) => {
            const StepIcon = getMiniStepIcon(s);
            const nodeStyle = s.risky
              ? "bg-orange-100 text-orange-700 ring-orange-300 dark:bg-orange-500/20 dark:text-orange-300 dark:ring-orange-400/35"
              : s.checkpoint
              ? "bg-sky-100 text-sky-700 ring-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-400/35"
              : s.action
              ? "bg-blue-100 text-blue-700 ring-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-400/30"
              : "bg-slate-200 text-slate-600 ring-slate-300 dark:bg-white/10 dark:text-slate-400 dark:ring-white/10";
            return (
              <div key={s.id} className="flex items-center">
                <span
                  title={`${idx + 1}. ${s.label}`}
                  className={`flex h-6 w-6 items-center justify-center rounded-lg ring-1 ${nodeStyle}`}
                >
                  <StepIcon className="h-3 w-3" />
                </span>
                {idx < Math.min(flow.steps.length, 8) - 1 && (
                  <span className="mx-0.5 h-px w-2 bg-slate-300 dark:bg-white/15" aria-hidden="true" />
                )}
              </div>
            );
          })}
          {flow.steps.length > 8 && (
            <span className="ml-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
              +{flow.steps.length - 8}
            </span>
          )}
        </div>
      )}

      {flow.requiresFolder && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-300/70 bg-[#e2e8f2] px-2.5 py-1.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.02]">
          <span
            className="flex min-w-0 items-center gap-1.5 truncate text-slate-700 dark:text-slate-300"
            title={flow.targetFolder || "No target folder selected"}
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400" />
            <span className="truncate">
              {flow.targetFolder ? getFolderLeaf(flow.targetFolder) : "Folder not chosen"}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onPickFolder(flow.id)}
            className="shrink-0 rounded-full bg-[#edf1f8] px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-slate-300/90 transition hover:bg-blue-50 dark:bg-white/[0.06] dark:text-blue-300 dark:ring-0 dark:hover:bg-white/15"
          >
            {flow.targetFolder ? "Change" : "Choose"}
          </button>
        </div>
      )}

      {resizeStep && onChangeResizeMax && (
        <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-300/70 bg-[#e2e8f2] px-2.5 py-1.5 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-slate-300">
          <span>Max size</span>
          <select
            value={currentMaxDim}
            onChange={(e) => onChangeResizeMax(flow.id, Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-[#edf1f8] px-2 py-0.5 text-[11px] font-medium text-blue-700 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#0d111a] dark:text-blue-300 dark:focus:border-blue-400/50"
          >
            <option value={1200}>1200 px</option>
            <option value={800}>800 px</option>
            <option value={600}>600 px</option>
            <option value={400}>400 px</option>
          </select>
        </label>
      )}

      {flow.steps?.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-300"
          >
            {expanded ? "Hide pipeline" : "Inspect pipeline"}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {expanded && (
            <ol className="mt-2 space-y-1.5 rounded-xl border border-slate-300/70 bg-[#e2e8f2] p-2.5 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-black/25 dark:text-slate-300">
              {flow.steps.map((s, idx) => (
                <li key={s.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    <span className="mr-1 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                      {idx + 1}.
                    </span>
                    {s.label}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {s.checkpoint && (
                      <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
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
      )}

      <GlowButton
        onClick={() => onRun(flow)}
        className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20">
          <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
        </span>
        <span>Run {flow.name}</span>
      </GlowButton>
    </article>
  );
}

const ACTIVITY_STYLE = {
  success: {
    wrap: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    icon: <Check className="h-4 w-4" strokeWidth={2.5} />,
  },
  pending: {
    wrap: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400",
    icon: <Clock className="h-4 w-4" strokeWidth={2} />,
  },
  started: {
    wrap: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    icon: <Play className="h-4 w-4 fill-current" />,
  },
  rollback: {
    wrap: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    icon: <RotateCcw className="h-4 w-4" />,
  },
};

function ActivityPanel({ items, onApprove, onRollback, onViewAll }) {
  return (
    <aside className="flex w-72 shrink-0 flex-col self-start rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
      <div className="flex items-center justify-between border-b border-slate-300/80 px-4 py-3.5 dark:border-white/[0.08]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">Recent Activity</h2>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-medium text-blue-600 transition hover:text-blue-500 dark:text-sky-400 dark:hover:text-sky-300"
          >
            View all
          </button>
        )}
      </div>
      <ul className="divide-y divide-slate-200/70 px-4 dark:divide-white/[0.06]">
        {items.slice(0, 6).map((a) => {
          const style = ACTIVITY_STYLE[a.kind] ?? ACTIVITY_STYLE.started;
          return (
            <li key={a.id} className="flex items-center gap-3 py-3.5">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${style.wrap}`}
              >
                {style.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs leading-snug text-slate-700 dark:text-slate-200">
                  {a.text}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{a.time}</p>
              </div>
              {a.kind === "pending" && (
                <GlowButton onClick={() => onApprove(a.id)} className="px-2.5 py-1 text-[11px]">
                  Approve
                </GlowButton>
              )}
              {a.kind !== "pending" && a.canRollback && !a.rolledBack && (
                <button
                  type="button"
                  onClick={() => onRollback(a.id)}
                  title={`Rollback to ${a.checkpointLabel || "last checkpoint"}`}
                  className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-700 transition hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/* ---------- App ---------- */

function App() {
  const isRecordingWindow =
    new URLSearchParams(window.location.search).get("mode") === "recording";

  const [activeNav, setActiveNav] = useState("My Flows");
  const [flowFilter, setFlowFilter] = useState("all");
  const [showActivityRail, setShowActivityRail] = useState(
    () => typeof window !== "undefined" && window.innerWidth >= 1180
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [flows, setFlows] = useState(INITIAL_FLOWS);
  const [activity, setActivity] = useState(INITIAL_ACTIVITY);
  const [installedIds, setInstalledIds] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isRecording, setIsRecording] = useState(false);
  const [pendingSaveResult, setPendingSaveResult] = useState(null);
  const [activeRun, setActiveRun] = useState(null);

  const hydratedRef = useRef(false);
  const flowsRef = useRef(flows);
  const activeRunRef = useRef(activeRun);

  useEffect(() => {
    flowsRef.current = flows;
  }, [flows]);

  useEffect(() => {
    activeRunRef.current = activeRun;
  }, [activeRun]);

  // Sync Tailwind dark class & native color-scheme with settings.theme
  const activeTheme = settings.theme === "light" ? "light" : "dark";
  useEffect(() => {
    if (isRecordingWindow) return;
    const root = document.documentElement;
    root.classList.toggle("dark", activeTheme === "dark");
    root.style.colorScheme = activeTheme;
  }, [activeTheme, isRecordingWindow]);

  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === "light" ? "dark" : "light",
    }));
  }, []);

  // Hydrate persisted store on startup
  useEffect(() => {
    if (isRecordingWindow) return;
    let active = true;

    async function hydrate() {
      let stored = null;
      if (window.sayflow?.loadStore) {
        stored = await window.sayflow.loadStore();
      } else {
        try {
          const raw = localStorage.getItem(BROWSER_STORE_KEY);
          if (raw) stored = JSON.parse(raw);
        } catch {
          stored = null;
        }
      }

      if (!active) return;
      if (stored) {
        if (Array.isArray(stored.flows)) setFlows(upgradeStoredFlows(stored.flows));
        if (Array.isArray(stored.activity)) setActivity(stored.activity);
        if (Array.isArray(stored.installedIds)) setInstalledIds(stored.installedIds);
        if (stored.settings) setSettings({ ...DEFAULT_SETTINGS, ...stored.settings });
      }
      hydratedRef.current = true;
    }

    hydrate();
    return () => {
      active = false;
    };
  }, [isRecordingWindow]);

  // Save persisted store whenever state updates after hydration
  useEffect(() => {
    if (isRecordingWindow || !hydratedRef.current) return;
    const payload = { flows, activity, installedIds, settings };

    if (window.sayflow?.saveStore) {
      window.sayflow.saveStore(payload);
    } else {
      try {
        localStorage.setItem(BROWSER_STORE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors in browser mode
      }
    }
  }, [flows, activity, installedIds, settings, isRecordingWindow]);

  // Sync Electron global hotkeys
  useEffect(() => {
    if (isRecordingWindow) return;
    window.sayflow?.syncHotkeys?.({
      enabled: settings.globalHotkeysEnabled,
      flows,
    });
  }, [flows, settings.globalHotkeysEnabled, isRecordingWindow]);

  const handlePickFolderForFlow = useCallback(async (flowId) => {
    if (!window.sayflow?.pickFolder) return null;
    const chosen = await window.sayflow.pickFolder();
    if (!chosen) return null;
    setFlows((prev) => prev.map((f) => (f.id === flowId ? { ...f, targetFolder: chosen } : f)));
    return chosen;
  }, []);

  const handleChangeResizeMax = useCallback((flowId, maxDim) => {
    setFlows((prev) =>
      prev.map((f) => (f.id === flowId ? { ...f, resizeMaxDimension: maxDim } : f))
    );
  }, []);

  const startFlowRun = useCallback(
    async (flow, triggerLabel = "Manual Run") => {
      const steps = flow.steps ?? [];
      if (steps.length === 0) return;

      let flowToRun = flow;
      if (flow.requiresFolder && !flow.targetFolder && window.sayflow?.pickFolder) {
        const chosen = await handlePickFolderForFlow(flow.id);
        if (!chosen) return;
        flowToRun = { ...flow, targetFolder: chosen };
      }

      const runId = `run-${Date.now()}`;
      setActiveNav("My Flows");

      // Real Electron main-process execution
      if (window.sayflow?.runFlow) {
        const nextRun = {
          id: runId,
          flowId: flowToRun.id,
          flowName: flowToRun.name,
          targetFolder: flowToRun.targetFolder || "",
          triggerLabel,
          steps,
          stepDetails: {},
          currentIndex: 0,
          status: "running",
          autoSnapshot: settings.autoSnapshotEveryStep,
          lastCheckpointLabel: "Initial Snapshot",
          lastCheckpointIndex: 0,
          canRollback: false,
          rolledBackToIndex: 0,
          pendingActivityId: null,
          errorMessage: "",
          isElectronRun: true,
        };
        activeRunRef.current = nextRun;
        setActiveRun(nextRun);

        await window.sayflow.runFlow({ runId, flow: flowToRun, settings });
        return;
      }

      // Browser preview fallback simulation
      const firstStep = steps[0];
      const pauseAtStart = shouldRequireApproval(firstStep, settings);
      let pendingActivityId = null;

      if (pauseAtStart) {
        pendingActivityId = `act-pending-${Date.now()}`;
        setActivity((prev) => [
          {
            id: pendingActivityId,
            kind: "pending",
            flowId: flowToRun.id,
            flowName: flowToRun.name,
            runId,
            text: `Pending approval for '${firstStep.label}'`,
            detail: firstStep.riskReason || firstStep.detail,
            time: "just now",
            checkpointLabel: "Initial Snapshot",
            canRollback: false,
            rolledBack: false,
          },
          ...prev,
        ]);
      }

      setActiveRun({
        id: runId,
        flowId: flowToRun.id,
        flowName: flowToRun.name,
        targetFolder: flowToRun.targetFolder || "",
        triggerLabel,
        steps,
        stepDetails: {},
        currentIndex: 0,
        status: pauseAtStart ? "awaiting_approval" : "running",
        autoSnapshot: settings.autoSnapshotEveryStep,
        lastCheckpointLabel: "Initial Snapshot",
        lastCheckpointIndex: 0,
        canRollback: settings.autoSnapshotEveryStep,
        rolledBackToIndex: 0,
        pendingActivityId,
        errorMessage: "",
        isElectronRun: false,
      });
    },
    [handlePickFolderForFlow, settings]
  );

  // Listen for Electron flow execution events, recording stop & global hotkeys
  useEffect(() => {
    if (isRecordingWindow) return undefined;

    const unsubFlowEvent = window.sayflow?.onFlowEvent?.((evt) => {
      if (!evt?.runId) return;
      const current = activeRunRef.current;

      if (evt.type === "step-active") {
        setActiveRun((prev) =>
          prev && prev.id === evt.runId
            ? { ...prev, status: "running", currentIndex: evt.stepIndex }
            : prev
        );
        return;
      }

      if (evt.type === "approval-required") {
        const pendingId = `act-pending-${Date.now()}`;
        const flowName = current?.flowName || "Flow";
        const flowId = current?.flowId;
        setActivity((prev) => [
          {
            id: pendingId,
            kind: "pending",
            flowId,
            flowName,
            runId: evt.runId,
            text: `Pending approval for '${evt.step?.label}'`,
            detail: evt.step?.riskReason || evt.step?.detail,
            time: "just now",
            checkpointLabel: evt.checkpointLabel,
            canRollback: false,
            rolledBack: false,
          },
          ...prev,
        ]);
        setActiveRun((prev) =>
          prev && prev.id === evt.runId
            ? {
                ...prev,
                status: "awaiting_approval",
                currentIndex: evt.stepIndex,
                pendingActivityId: pendingId,
              }
            : prev
        );
        return;
      }

      if (evt.type === "step-done") {
        setActiveRun((prev) =>
          prev && prev.id === evt.runId
            ? {
                ...prev,
                stepDetails: { ...prev.stepDetails, [evt.stepIndex]: evt.detail },
                lastCheckpointLabel: evt.checkpointLabel || prev.lastCheckpointLabel,
                lastCheckpointIndex: evt.checkpointIndex ?? prev.lastCheckpointIndex,
                canRollback: Boolean(evt.canRollback),
              }
            : prev
        );
        return;
      }

      if (evt.type === "completed") {
        if (current && current.id === evt.runId) {
          setFlows((prev) =>
            prev.map((f) => (f.id === current.flowId ? { ...f, lastRun: "Last run: just now" } : f))
          );
          setActivity((prev) => [
            {
              id: `act-${Date.now()}`,
              kind: "success",
              runId: evt.runId,
              flowId: current.flowId,
              flowName: current.flowName,
              text: `${current.flowName} completed (${current.steps.length} steps)`,
              time: "just now",
              checkpointLabel: evt.checkpointLabel || current.lastCheckpointLabel,
              canRollback: Boolean(evt.canRollback),
              rolledBack: false,
            },
            ...prev,
          ]);
        }
        setActiveRun((prev) =>
          prev && prev.id === evt.runId
            ? {
                ...prev,
                status: "completed",
                currentIndex: prev.steps.length,
                lastCheckpointLabel: evt.checkpointLabel || prev.lastCheckpointLabel,
                canRollback: Boolean(evt.canRollback),
                pendingActivityId: null,
              }
            : prev
        );
        return;
      }

      if (evt.type === "error") {
        if (current && current.id === evt.runId) {
          setActivity((prev) => [
            {
              id: `act-err-${Date.now()}`,
              kind: "started",
              runId: evt.runId,
              flowId: current.flowId,
              flowName: current.flowName,
              text: `${current.flowName} stopped: ${evt.message}`,
              time: "just now",
              checkpointLabel: evt.checkpointLabel,
              canRollback: Boolean(evt.canRollback),
              rolledBack: false,
            },
            ...prev,
          ]);
        }
        setActiveRun((prev) =>
          prev && prev.id === evt.runId
            ? {
                ...prev,
                status: "error",
                currentIndex: evt.stepIndex,
                errorMessage: evt.message,
                canRollback: Boolean(evt.canRollback),
                pendingActivityId: null,
              }
            : prev
        );
      }
    });

    const unsubStop = window.sayflow?.onRecordingStopped?.((result) => {
      setIsRecording(false);
      if (result) {
        setPendingSaveResult(result);
      }
    });

    const unsubHotkey = window.sayflow?.onTriggerFlow?.((flowId) => {
      const target = flowsRef.current.find((f) => f.id === flowId);
      if (target) {
        startFlowRun(target, `Hotkey ${target.hotkey}`);
      }
    });

    return () => {
      unsubFlowEvent?.();
      unsubStop?.();
      unsubHotkey?.();
    };
  }, [isRecordingWindow, startFlowRun]);

  // Browser-only visible simulation fallback when not running inside Electron
  useEffect(() => {
    if (!activeRun || activeRun.isElectronRun || activeRun.status !== "running") return undefined;

    const currentStep = activeRun.steps[activeRun.currentIndex];
    if (!currentStep) return undefined;

    const timer = setTimeout(() => {
      const nextIndex = activeRun.currentIndex + 1;
      const reachedEnd = nextIndex >= activeRun.steps.length;
      const nextStep = activeRun.steps[nextIndex];
      const nextCheckpointLabel = currentStep.checkpoint
        ? currentStep.detail || currentStep.label
        : activeRun.autoSnapshot
        ? `Before step ${nextIndex + 1}`
        : activeRun.lastCheckpointLabel;
      const nextCheckpointIndex =
        currentStep.checkpoint || activeRun.autoSnapshot
          ? activeRun.currentIndex
          : activeRun.lastCheckpointIndex;

      if (reachedEnd) {
        setFlows((prev) =>
          prev.map((f) => (f.id === activeRun.flowId ? { ...f, lastRun: "Last run: just now" } : f))
        );
        setActivity((prev) => [
          {
            id: `act-${Date.now()}`,
            kind: "success",
            flowId: activeRun.flowId,
            flowName: activeRun.flowName,
            text: `${activeRun.flowName} completed (${activeRun.steps.length} steps)`,
            time: "just now",
            checkpointLabel: nextCheckpointLabel,
            canRollback: true,
            rolledBack: false,
          },
          ...prev,
        ]);
        setActiveRun((prev) =>
          prev
            ? {
                ...prev,
                currentIndex: nextIndex,
                status: "completed",
                lastCheckpointLabel: nextCheckpointLabel,
                lastCheckpointIndex: nextCheckpointIndex,
                canRollback: true,
              }
            : prev
        );
        return;
      }

      if (shouldRequireApproval(nextStep, settings)) {
        const pendingId = `act-pending-${Date.now()}`;
        setActivity((prev) => [
          {
            id: pendingId,
            kind: "pending",
            flowId: activeRun.flowId,
            flowName: activeRun.flowName,
            runId: activeRun.id,
            text: `Pending approval for '${nextStep.label}'`,
            detail: nextStep.riskReason || nextStep.detail,
            time: "just now",
            checkpointLabel: nextCheckpointLabel,
            canRollback: false,
            rolledBack: false,
          },
          ...prev,
        ]);
        setActiveRun((prev) =>
          prev
            ? {
                ...prev,
                currentIndex: nextIndex,
                status: "awaiting_approval",
                lastCheckpointLabel: nextCheckpointLabel,
                lastCheckpointIndex: nextCheckpointIndex,
                canRollback: true,
                pendingActivityId: pendingId,
              }
            : prev
        );
        return;
      }

      setActiveRun((prev) =>
        prev
          ? {
              ...prev,
              currentIndex: nextIndex,
              status: "running",
              lastCheckpointLabel: nextCheckpointLabel,
              lastCheckpointIndex: nextCheckpointIndex,
              canRollback: prev.canRollback || currentStep.checkpoint || prev.autoSnapshot,
            }
          : prev
      );
    }, settings.visiblePlaybackDelayMs);

    return () => clearTimeout(timer);
  }, [activeRun, settings]);

  const resolvePendingActivity = (pendingId, resolutionText, kind = "success") => {
    if (!pendingId) return;
    setActivity((prev) =>
      prev.map((a) =>
        a.id === pendingId ? { ...a, kind, text: resolutionText, detail: undefined, time: "just now" } : a
      )
    );
  };

  const handleResolvePausedStep = async (decision) => {
    if (!activeRun || activeRun.status !== "awaiting_approval") return;
    const step = activeRun.steps[activeRun.currentIndex];
    const actionLabel = decision === "approve" ? "Approved" : "Skipped";

    resolvePendingActivity(
      activeRun.pendingActivityId,
      `${actionLabel} '${step?.label ?? "step"}'`
    );

    if (activeRun.isElectronRun && window.sayflow?.resolveApproval) {
      setActiveRun((prev) =>
        prev ? { ...prev, status: "running", pendingActivityId: null } : prev
      );
      await window.sayflow.resolveApproval(activeRun.id, decision);
      return;
    }

    // Browser simulation advance
    const nextIndex = activeRun.currentIndex + 1;
    const reachedEnd = nextIndex >= activeRun.steps.length;
    const nextStep = activeRun.steps[nextIndex];

    if (reachedEnd) {
      setFlows((prev) =>
        prev.map((f) => (f.id === activeRun.flowId ? { ...f, lastRun: "Last run: just now" } : f))
      );
      setActivity((prev) => [
        {
          id: `act-${Date.now()}`,
          kind: "success",
          flowId: activeRun.flowId,
          flowName: activeRun.flowName,
          text: `${activeRun.flowName} completed (${activeRun.steps.length} steps)`,
          time: "just now",
          checkpointLabel: activeRun.lastCheckpointLabel,
          canRollback: true,
          rolledBack: false,
        },
        ...prev,
      ]);
      setActiveRun((prev) =>
        prev ? { ...prev, currentIndex: nextIndex, status: "completed", pendingActivityId: null } : prev
      );
      return;
    }

    if (shouldRequireApproval(nextStep, settings)) {
      const nextPendingId = `act-pending-${Date.now()}`;
      setActivity((prev) => [
        {
          id: nextPendingId,
          kind: "pending",
          flowId: activeRun.flowId,
          flowName: activeRun.flowName,
          runId: activeRun.id,
          text: `Pending approval for '${nextStep.label}'`,
          detail: nextStep.riskReason || nextStep.detail,
          time: "just now",
          checkpointLabel: activeRun.lastCheckpointLabel,
          canRollback: false,
          rolledBack: false,
        },
        ...prev,
      ]);
      setActiveRun((prev) =>
        prev
          ? {
              ...prev,
              currentIndex: nextIndex,
              status: "awaiting_approval",
              pendingActivityId: nextPendingId,
            }
          : prev
      );
      return;
    }

    setActiveRun((prev) =>
      prev ? { ...prev, currentIndex: nextIndex, status: "running", pendingActivityId: null } : prev
    );
  };

  const handleRollbackRun = async () => {
    if (!activeRun) return;
    let restoredSuffix = "";

    if (activeRun.isElectronRun && window.sayflow?.rollbackRun) {
      const res = await window.sayflow.rollbackRun(activeRun.id);
      if (res?.restoredCount) {
        restoredSuffix = ` (${res.restoredCount} file${res.restoredCount === 1 ? "" : "s"} restored)`;
      }
    }

    if (activeRun.pendingActivityId) {
      resolvePendingActivity(
        activeRun.pendingActivityId,
        `Rolled back '${activeRun.flowName}' to ${activeRun.lastCheckpointLabel}${restoredSuffix}`,
        "rollback"
      );
    } else {
      setActivity((prev) => [
        {
          id: `act-rb-${Date.now()}`,
          kind: "rollback",
          runId: activeRun.id,
          flowId: activeRun.flowId,
          flowName: activeRun.flowName,
          text: `Rolled back '${activeRun.flowName}' to ${activeRun.lastCheckpointLabel}${restoredSuffix}`,
          time: "just now",
          checkpointLabel: activeRun.lastCheckpointLabel,
          canRollback: false,
          rolledBack: true,
        },
        ...prev.map((a) => (a.runId === activeRun.id ? { ...a, rolledBack: true } : a)),
      ]);
    }

    setActiveRun((prev) =>
      prev
        ? {
            ...prev,
            status: "rolled_back",
            rolledBackToIndex: prev.lastCheckpointIndex,
            pendingActivityId: null,
          }
        : prev
    );
  };

  const handleActivityApprove = (activityId) => {
    const target = activity.find((a) => a.id === activityId);
    if (activeRun?.pendingActivityId === activityId) {
      handleResolvePausedStep("approve");
      return;
    }
    setActivity((prev) =>
      prev.map((a) =>
        a.id === activityId
          ? {
              ...a,
              kind: "success",
              text: `Approved ${target?.flowName ? `'${target.flowName}' action` : "action"}`,
              detail: undefined,
              time: "just now",
              canRollback: Boolean(a.runId),
            }
          : a
      )
    );
  };

  const handleActivityReject = (activityId) => {
    if (activeRun?.pendingActivityId === activityId) {
      handleRollbackRun();
      return;
    }
    setActivity((prev) =>
      prev.map((a) =>
        a.id === activityId
          ? {
              ...a,
              kind: "rollback",
              text: `Declined '${a.flowName || "pending"}' action`,
              detail: undefined,
              time: "just now",
            }
          : a
      )
    );
  };

  const handleActivityRollback = async (activityId) => {
    const target = activity.find((a) => a.id === activityId);
    if (!target || target.rolledBack) return;

    if (activeRun?.id && activeRun.id === target.runId) {
      await handleRollbackRun();
      return;
    }

    let restoredSuffix = "";
    if (target.runId && window.sayflow?.rollbackRun) {
      const res = await window.sayflow.rollbackRun(target.runId);
      if (res?.restoredCount) {
        restoredSuffix = ` (${res.restoredCount} file${res.restoredCount === 1 ? "" : "s"} restored)`;
      }
    }

    setActivity((prev) => [
      {
        id: `act-rb-${Date.now()}`,
        kind: "rollback",
        flowId: target.flowId,
        flowName: target.flowName,
        text: `Rolled back '${target.flowName || "flow"}' to ${target.checkpointLabel || "last checkpoint"}${restoredSuffix}`,
        time: "just now",
        checkpointLabel: target.checkpointLabel,
        canRollback: false,
        rolledBack: true,
      },
      ...prev.map((a) => (a.id === activityId ? { ...a, rolledBack: true } : a)),
    ]);
  };

  const handleVoiceCommand = (spokenText) => {
    const query = spokenText.toLowerCase();
    const match =
      flows.find((f) => f.voicePhrase && query.includes(f.voicePhrase.toLowerCase())) ||
      flows.find((f) => f.name.toLowerCase().includes(query) || query.includes(f.name.toLowerCase()));

    if (match) {
      startFlowRun(match, `Voice "${spokenText}"`);
    } else {
      setActivity((prev) => [
        {
          id: `act-nomatch-${Date.now()}`,
          kind: "started",
          text: `No flow matched voice command "${spokenText}"`,
          time: "just now",
          canRollback: false,
          rolledBack: false,
        },
        ...prev,
      ]);
    }
  };

  const handleRecord = () => {
    setIsRecording(true);
    window.sayflow?.setRecordingMode(true);
  };

  const handleBrowserStop = (result) => {
    setIsRecording(false);
    if (result) setPendingSaveResult(result);
  };

  const handleSaveNewFlow = (newFlow) => {
    setFlows((prev) => [newFlow, ...prev]);
    setActivity((prev) => [
      {
        id: `act-save-${Date.now()}`,
        kind: "success",
        flowId: newFlow.id,
        flowName: newFlow.name,
        text: `Saved '${newFlow.name}' (${newFlow.steps.length} steps)`,
        time: "just now",
        checkpointLabel: "Initial Snapshot",
        canRollback: false,
        rolledBack: false,
      },
      ...prev,
    ]);
    setPendingSaveResult(null);
    setActiveNav("My Flows");
  };

  const handleInstallMarketplace = (item) => {
    if (installedIds.includes(item.id)) return;
    const newFlow = {
      id: `flow-${item.id}-${Date.now()}`,
      marketplaceId: item.id,
      name: item.name,
      trigger: item.trigger,
      voicePhrase: item.voicePhrase,
      hotkey: item.hotkey,
      requiresFolder: Boolean(item.requiresFolder),
      targetFolder: "",
      lastRun: "Installed from Marketplace",
      steps: item.steps,
    };
    setFlows((prev) => [newFlow, ...prev]);
    setInstalledIds((prev) => [...prev, item.id]);
    setActivity((prev) => [
      {
        id: `act-mkt-${Date.now()}`,
        kind: "success",
        flowId: newFlow.id,
        flowName: newFlow.name,
        text: `Installed '${item.name}' from Marketplace`,
        time: "just now",
        canRollback: false,
        rolledBack: false,
      },
      ...prev,
    ]);
  };

  const handleRemoveFlow = useCallback((flowId) => {
    const target = flowsRef.current.find((f) => f.id === flowId);
    if (!target) return;

    setFlows((prev) => prev.filter((f) => f.id !== flowId));

    const mktId =
      target.marketplaceId ||
      (target.id?.startsWith("flow-mkt-") ? target.id.split("-").slice(1, 3).join("-") : null);
    if (mktId) {
      setInstalledIds((prev) => prev.filter((id) => id !== mktId));
    }

    setActivity((prev) => [
      {
        id: `act-del-${Date.now()}`,
        kind: "started",
        flowId: target.id,
        flowName: target.name,
        text: `Removed '${target.name}' from Active Flows`,
        time: "just now",
        canRollback: false,
        rolledBack: false,
      },
      ...prev,
    ]);
  }, []);

  if (isRecordingWindow) {
    return (
      <RecordingModal
        compact
        onStop={(result) => window.sayflow?.setRecordingMode(false, result)}
      />
    );
  }

  const isElectron = Boolean(window.sayflow?.setRecordingMode);
  const pendingCount = activity.filter((a) => a.kind === "pending").length;
  const q = searchQuery.trim().toLowerCase();
  const visibleFlows = flows.filter((f) => {
    const matchesSearch =
      !q ||
      f.name.toLowerCase().includes(q) ||
      (f.voicePhrase ?? "").toLowerCase().includes(q) ||
      (f.hotkey ?? "").toLowerCase().includes(q);
    if (!matchesSearch) return false;

    if (flowFilter === "voice") return f.trigger === "voice";
    if (flowFilter === "hotkey") return f.trigger === "hotkey";
    if (flowFilter === "files") {
      return Boolean(f.requiresFolder) || f.steps?.some((s) =>
        ["scan_images", "resize_images", "scan_organize", "backup_copy", "trash_files"].includes(
          s.action?.type
        )
      );
    }
    if (flowFilter === "desktop") {
      return f.steps?.some((s) => DESKTOP_ACTION_SET.has(s.action?.type));
    }
    if (flowFilter === "guarded") {
      return f.steps?.some((s) => s.risky);
    }
    return true;
  });

  return (
    <div
      className={`relative flex h-screen w-screen overflow-hidden bg-[#dce3ee] font-sans text-slate-900 dark:bg-[#090b11] dark:text-slate-200 ${
        activeTheme === "dark" ? "[color-scheme:dark]" : "[color-scheme:light]"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-48 -top-48 h-[28rem] w-[28rem] rounded-full bg-sky-400/20 blur-[110px] dark:bg-blue-600/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-32 h-[26rem] w-[26rem] rounded-full bg-indigo-400/20 blur-[110px] dark:bg-indigo-500/10"
      />

      <Sidebar
        active={activeNav}
        onSelect={setActiveNav}
        pendingCount={pendingCount}
        settings={settings}
      />

      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRecord={handleRecord}
          onVoiceCommand={handleVoiceCommand}
          voiceEnabled={settings.voiceEnabled}
          pendingCount={pendingCount}
          onOpenActivity={() => setActiveNav("Activity Log")}
          showActivityToggle={activeNav === "My Flows"}
          activityOpen={showActivityRail}
          onToggleActivity={() => setShowActivityRail((v) => !v)}
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
        />

        <main className="flex flex-1 gap-6 overflow-hidden px-6 py-6">
          {activeNav === "My Flows" && (
            <>
              <ScrollPane ariaLabelledby="flows-heading">
                <DashboardInsights
                  flows={flows}
                  activity={activity}
                  settings={settings}
                  onFilterCategory={(cat) => setFlowFilter(cat)}
                  onOpenActivity={() => setActiveNav("Activity Log")}
                />

                {pendingCount > 0 && !showActivityRail && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-2.5 text-xs dark:border-orange-400/30 dark:bg-orange-500/10">
                    <div className="flex items-center gap-2 text-orange-800 dark:text-orange-200">
                      <ShieldAlert className="h-4 w-4 text-orange-600 dark:text-orange-300" />
                      <span>
                        <strong>{pendingCount}</strong> pending approval{" "}
                        {pendingCount === 1 ? "action" : "actions"} waiting in Activity Log
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav("Activity Log")}
                      className="rounded-lg bg-orange-100 px-2.5 py-1 font-medium text-orange-800 transition hover:bg-orange-200 dark:bg-orange-500/20 dark:text-orange-200 dark:hover:bg-orange-500/30"
                    >
                      Review now
                    </button>
                  </div>
                )}

                <ExecutionRunner
                  run={activeRun}
                  onApproveStep={() => handleResolvePausedStep("approve")}
                  onSkipStep={() => handleResolvePausedStep("skip")}
                  onRollback={handleRollbackRun}
                  onOpenFolder={(folder) => window.sayflow?.openFolder?.(folder)}
                  onDismiss={() => setActiveRun(null)}
                />

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1
                      id="flows-heading"
                      className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50"
                    >
                      Your Active Flows
                    </h1>
                  </div>

                  <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-300/80 bg-[#d5dde9]/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
                    {FLOW_FILTERS.map((flt) => (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setFlowFilter(flt.id)}
                        className={`rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                          flowFilter === flt.id
                            ? "bg-[#edf1f8] text-blue-700 shadow-sm ring-1 ring-slate-300/80 dark:bg-blue-500/25 dark:text-blue-200 dark:shadow-none dark:ring-blue-400/40"
                            : "text-slate-600 hover:bg-white/40 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
                        }`}
                      >
                        {flt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleFlows.length === 0 ? (
                  <div className="rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-8 text-center text-sm text-slate-600 dark:border-white/10 dark:bg-[#0e131f]/80 dark:text-slate-400">
                    No flows match this filter{searchQuery ? ` or "${searchQuery}"` : ""}. Click{" "}
                    <strong>Record New Flow</strong> or browse the <strong>Marketplace</strong>.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                    {visibleFlows.map((f, idx) => (
                      <RevealCard key={f.id} delayMs={idx * 45} className="flex">
                        <div className="flex w-full [&>article]:w-full">
                          <FlowCard
                            flow={f}
                            onPickFolder={handlePickFolderForFlow}
                            onChangeResizeMax={handleChangeResizeMax}
                            onRemove={handleRemoveFlow}
                            onRun={(flow) => startFlowRun(flow, "Manual Run")}
                          />
                        </div>
                      </RevealCard>
                    ))}
                  </div>
                )}
              </ScrollPane>

              {showActivityRail && (
                <ActivityPanel
                  items={activity}
                  onApprove={handleActivityApprove}
                  onRollback={handleActivityRollback}
                  onViewAll={() => setActiveNav("Activity Log")}
                />
              )}
            </>
          )}

          {activeNav === "Marketplace" && (
            <MarketplaceView
              items={MARKETPLACE_FLOWS}
              installedIds={installedIds}
              searchQuery={searchQuery}
              onInstall={handleInstallMarketplace}
            />
          )}

          {activeNav === "Activity Log" && (
            <ActivityLogView
              items={activity}
              searchQuery={searchQuery}
              onApprove={handleActivityApprove}
              onReject={handleActivityReject}
              onRollback={handleActivityRollback}
            />
          )}

          {activeNav === "Settings" && (
            <SettingsView settings={settings} onUpdate={setSettings} />
          )}
        </main>
      </div>

      {isRecording && !isElectron && <RecordingModal onStop={handleBrowserStop} />}

      {pendingSaveResult && (
        <SaveFlowModal
          recordingResult={pendingSaveResult}
          onSave={handleSaveNewFlow}
          onCancel={() => setPendingSaveResult(null)}
        />
      )}
    </div>
  );
}

export default App;
