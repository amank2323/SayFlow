import "./App.css";
import { useState } from "react";
import RecordingModal from "./RecordingModal";
import {
  Bell,
  Check,
  ChevronDown,
  Clock,
  Keyboard,
  LayoutGrid,
  ListChecks,
  Mic,
  Play,
  Search,
  Settings,
  Store,
} from "lucide-react";

/* ---------- Placeholder data (replace with IPC / API calls) ---------- */

const NAV = [
  { label: "My Flows", icon: LayoutGrid },
  { label: "Marketplace", icon: Store },
  { label: "Activity Log", icon: ListChecks },
  { label: "Settings", icon: Settings },
];

const FLOWS = [
  { id: "1", name: "Resize Product Photos", trigger: "voice", lastRun: "Last run: 10 mins ago" },
  { id: "2", name: "Weekly Report Pull", trigger: "hotkey", lastRun: "Last run: Yesterday" },
  { id: "3", name: "Daily Standup Prep", trigger: "voice", lastRun: "2 hours ago" },
  { id: "4", name: "Email Cleanup", trigger: "hotkey", lastRun: "3 days ago" },
  { id: "5", name: "Invoice Export", trigger: "voice", lastRun: "Last week" },
  { id: "6", name: "Backup Project Files", trigger: "hotkey", lastRun: "2 weeks ago" },
];

const ACTIVITY = [
  { id: "a1", kind: "success", text: "Successfully resized 10 photos", time: "10m ago" },
  { id: "a2", kind: "pending", text: "Pending approval for 'Delete Old Files'", time: "30m ago" },
  { id: "a3", kind: "started", text: "Weekly Report Pull started", time: "Yesterday" },
];

/* ---------- Small building blocks ---------- */

function GlowButton({ children, onClick, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 font-medium text-white shadow-[0_6px_20px_-6px_rgba(59,130,246,0.6)] ring-1 ring-inset ring-white/20 transition hover:from-blue-400 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:translate-y-px ${className}`}
    >
      {children}
    </button>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2 px-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <defs>
          <linearGradient id="sf-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <path
          d="M22 8c-1.5-2-4-3-7-3-4 0-7 2-7 5.5 0 7 14 3.5 14 11 0 3.5-3 5.5-7 5.5-3.5 0-6-1.2-8-3.5"
          fill="none"
          stroke="url(#sf-logo)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-2xl font-semibold tracking-tight text-slate-50">Sayflow</span>
    </div>
  );
}

function Sidebar({ active, onSelect }) {
  return (
    <aside className="flex w-60 shrink-0 flex-col gap-8 border-r border-white/10 bg-white/[0.02] px-4 py-6">
      <Logo />
      <nav className="flex flex-col gap-1" aria-label="Main">
        {NAV.map(({ label, icon: Icon }) => {
          const isActive = label === active;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSelect(label)}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                isActive
                  ? "bg-blue-500/15 font-medium text-blue-300"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
              }`}
            >
              {isActive && (
                <span className="absolute -left-4 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r bg-blue-400" />
              )}
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              {label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

function TopBar({ onRecord }) {
  return (
    <header className="flex items-center gap-4 border-b border-white/10 px-8 py-4">
      <label className="relative max-w-md flex-1">
        <span className="sr-only">Search flows</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          placeholder="Search"
          className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-blue-400/60 focus:bg-white/10 focus:ring-2 focus:ring-blue-500/30"
        />
      </label>

      <div className="ml-auto flex items-center gap-4">
        <GlowButton onClick={onRecord} className="px-5 py-2.5 text-sm">
          Record New Flow
        </GlowButton>
        <button
          type="button"
          aria-label="Notifications"
          className="rounded-full p-2 text-slate-400 transition hover:bg-white/5 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <Bell className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          aria-label="Account menu"
          className="flex items-center gap-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-700 text-sm font-medium text-slate-100 ring-1 ring-white/10">
            SF
          </span>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </button>
      </div>
    </header>
  );
}

function FlowCard({ flow, onRun }) {
  const isVoice = flow.trigger === "voice";
  const TriggerIcon = isVoice ? Mic : Keyboard;

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-white/20 hover:bg-white/[0.06]">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/15 text-blue-400">
          <TriggerIcon className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <span className="text-[15px] text-slate-400">{isVoice ? "Voice command" : "Hotkey"}</span>
      </div>

      <div className="mt-1">
        <h3 className="text-xl font-semibold tracking-tight text-slate-50">{flow.name}</h3>
        <p className="mt-1 text-sm text-slate-500">{flow.lastRun}</p>
      </div>

      <GlowButton onClick={() => onRun(flow)} className="mt-auto w-full py-2.5 text-sm">
        <span className="sr-only">Run {flow.name}</span>
        <span aria-hidden="true">Run</span>
      </GlowButton>
    </article>
  );
}

const ACTIVITY_STYLE = {
  success: {
    wrap: "bg-emerald-500/15 text-emerald-400",
    icon: <Check className="h-4 w-4" strokeWidth={2.5} />,
  },
  pending: {
    wrap: "bg-orange-500/15 text-orange-400",
    icon: <Clock className="h-4 w-4" strokeWidth={2} />,
  },
  started: {
    wrap: "bg-blue-500/15 text-blue-400",
    icon: <Play className="h-4 w-4 fill-current" />,
  },
};

function ActivityPanel({ items, onApprove }) {
  return (
    <aside className="w-80 shrink-0 self-start rounded-2xl border border-white/10 bg-white/[0.04]">
      <h2 className="border-b border-white/10 px-5 py-4 text-lg font-semibold text-slate-50">
        Recent Activity
      </h2>
      <ul className="divide-y divide-white/10 px-5">
        {items.map((a) => {
          const style = ACTIVITY_STYLE[a.kind];
          return (
            <li key={a.id} className="flex items-center gap-3 py-4">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${style.wrap}`}
              >
                {style.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug text-slate-200">{a.text}</p>
                <p className="mt-0.5 text-sm text-slate-500">({a.time})</p>
              </div>
              {a.kind === "pending" && (
                <GlowButton onClick={() => onApprove(a.id)} className="px-3 py-1.5 text-xs">
                  Approve
                </GlowButton>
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
  const [activeNav, setActiveNav] = useState("My Flows");
  const [activity, setActivity] = useState(ACTIVITY);
  const [isRecording, setIsRecording] = useState(false);

  // Wire these to your Electron preload bridge, e.g. window.sayflow.runFlow(id)
  const handleRun = (flow) => console.log("run", flow.id);
  const handleRecord = () => setIsRecording(true);
  const handleStop = (result) => {
    // result = { seconds, steps }. Save it via your preload bridge / POST /api/workflows
    console.log("saved", result);
    setIsRecording(false);
  };
  const handleApprove = (id) =>
    setActivity((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, kind: "success", text: "Approved 'Delete Old Files'", time: "just now" }
          : a
      )
    );

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#0a0c12] font-sans text-slate-200 [color-scheme:dark]">
      {/* faint ambient glow, purely decorative */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/10 blur-3xl"
      />

      <Sidebar active={activeNav} onSelect={setActiveNav} />

      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar onRecord={handleRecord} />

        <main className="flex flex-1 gap-8 overflow-hidden px-8 py-8">
          <section className="min-w-0 flex-1 overflow-y-auto pr-2" aria-labelledby="flows-heading">
            <h1 id="flows-heading" className="mb-6 text-3xl font-semibold tracking-tight text-slate-50">
              Your Active Flows
            </h1>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {FLOWS.map((f) => (
                <FlowCard key={f.id} flow={f} onRun={handleRun} />
              ))}
            </div>
          </section>

          <ActivityPanel items={activity} onApprove={handleApprove} />
        </main>
      </div>

      {isRecording && <RecordingModal onStop={handleStop} />}
    </div>
  );
}

export default App;