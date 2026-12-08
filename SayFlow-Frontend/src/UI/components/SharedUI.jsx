import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bell,
  Camera,
  Keyboard,
  LayoutGrid,
  ListChecks,
  Mic,
  MicOff,
  Moon,
  PanelRight,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "My Flows", icon: LayoutGrid },
  { label: "Marketplace", icon: Store },
  { label: "Activity Log", icon: ListChecks },
  { label: "Settings", icon: Settings },
];

export function GlowButton({
  children,
  onClick,
  className = "",
  disabled = false,
  type = "button",
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group relative overflow-hidden rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 font-medium text-white shadow-[0_10px_24px_-8px_rgba(37,99,235,0.65)] ring-1 ring-inset ring-white/30 transition-all duration-150 hover:-translate-y-0.5 hover:from-sky-400 hover:via-blue-500 hover:to-indigo-500 hover:shadow-[0_14px_28px_-8px_rgba(37,99,235,0.75)] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:translate-y-0 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
      />
      {children}
    </button>
  );
}

export function Logo() {
  return (
    <div className="flex items-center justify-between px-2">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-500/25 ring-1 ring-slate-300/90 dark:ring-white/15">
          <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
            <defs>
              <linearGradient id="sf-logo" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#4f46e5" />
              </linearGradient>
              <linearGradient id="sf-logo-dark" x1="0" y1="0" x2="1" y2="1">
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
              className="dark:hidden"
            />
            <path
              d="M22 8c-1.5-2-4-3-7-3-4 0-7 2-7 5.5 0 7 14 3.5 14 11 0 3.5-3 5.5-7 5.5-3.5 0-6-1.2-8-3.5"
              fill="none"
              stroke="url(#sf-logo-dark)"
              strokeWidth="4"
              strokeLinecap="round"
              className="hidden dark:inline"
            />
          </svg>
        </div>
        <div>
          <span className="block text-xl font-semibold leading-none tracking-tight text-slate-900 dark:text-slate-50">
            Sayflow
          </span>
          <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wider text-sky-700 dark:text-sky-400/80">
            Desktop Guard
          </span>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ active, onSelect, pendingCount = 0, settings }) {
  return (
    <aside className="flex w-56 shrink-0 flex-col justify-between border-r border-slate-300/80 bg-[#e6ecf5]/90 px-3.5 py-5 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0b0f19]/90">
      <div className="space-y-7">
        <Logo />

        <nav className="flex flex-col gap-1" aria-label="Main">
          {NAV_ITEMS.map(({ label, icon: Icon }) => {
            const isActive = label === active;
            const showBadge = label === "Activity Log" && pendingCount > 0;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onSelect(label)}
                aria-current={isActive ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600/15 to-indigo-500/10 font-semibold text-blue-800 shadow-sm ring-1 ring-blue-500/25 dark:from-blue-500/20 dark:to-indigo-500/10 dark:text-blue-200 dark:shadow-none dark:ring-blue-400/25"
                    : "text-slate-600 hover:bg-slate-300/45 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r bg-blue-600 shadow-[0_0_10px_#3b82f6] dark:bg-blue-400" />
                )}
                <Icon
                  className={`h-4 w-4 ${
                    isActive
                      ? "text-blue-700 dark:text-blue-400"
                      : "text-slate-500 group-hover:text-slate-800 dark:group-hover:text-slate-300"
                  }`}
                  strokeWidth={1.8}
                />
                <span className="flex-1">{label}</span>
                {showBadge && (
                  <span className="rounded-full bg-orange-200/80 px-2 py-0.5 text-[11px] font-semibold text-orange-800 ring-1 ring-orange-500/25 dark:bg-orange-500/20 dark:text-orange-300 dark:ring-orange-400/30">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Live Engine Readiness Card */}
      {settings && (
        <button
          type="button"
          onClick={() => onSelect("Settings")}
          className="rounded-2xl border border-slate-300/80 bg-[#dde5f1]/90 p-3.5 text-left shadow-sm transition hover:border-slate-400/80 hover:bg-[#d5dfee] dark:border-white/[0.08] dark:bg-white/[0.03] dark:shadow-none dark:hover:border-white/15 dark:hover:bg-white/[0.05]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Engine Status
            </span>
            <span className="rounded-full bg-blue-600/15 px-2 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-500/15 dark:text-blue-300">
              {settings.planTier === "team" ? "Team" : "Solo"}
            </span>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-[11px]">
            <li className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Mic className="h-3 w-3 text-sky-700 dark:text-sky-400" />
                Voice
              </span>
              <span
                className={
                  settings.voiceEnabled
                    ? "font-semibold text-emerald-700 dark:text-emerald-400"
                    : "text-slate-500"
                }
              >
                {settings.voiceEnabled ? "Ready" : "Off"}
              </span>
            </li>
            <li className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Keyboard className="h-3 w-3 text-indigo-700 dark:text-indigo-400" />
                Hotkeys
              </span>
              <span
                className={
                  settings.globalHotkeysEnabled
                    ? "font-semibold text-emerald-700 dark:text-emerald-400"
                    : "text-slate-500"
                }
              >
                {settings.globalHotkeysEnabled ? "Synced" : "Off"}
              </span>
            </li>
            <li className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Camera className="h-3 w-3 text-amber-700 dark:text-amber-400" />
                Snapshots
              </span>
              <span
                className={
                  settings.autoSnapshotEveryStep
                    ? "font-semibold text-emerald-700 dark:text-emerald-400"
                    : "text-slate-600 dark:text-slate-400"
                }
              >
                {settings.autoSnapshotEveryStep ? "Auto" : "Manual"}
              </span>
            </li>
          </ul>
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-300/70 pt-2 text-[11px] font-medium text-emerald-800 dark:border-white/[0.06] dark:text-emerald-300/90">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Local &amp; rollback-ready</span>
          </div>
        </button>
      )}
    </aside>
  );
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onRecord,
  onVoiceCommand,
  voiceEnabled,
  pendingCount = 0,
  onOpenActivity,
  showActivityToggle = false,
  activityOpen = false,
  onToggleActivity,
  theme = "dark",
  onToggleTheme,
}) {
  const [commandInput, setCommandInput] = useState("");
  const [listening, setListening] = useState(false);

  const handleVoiceSubmit = (e) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) return;
    onVoiceCommand?.(trimmed);
    setCommandInput("");
  };

  const handleMicToggle = () => {
    if (!voiceEnabled) return;
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      document.getElementById("voice-command-input")?.focus();
      return;
    }

    if (listening) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setCommandInput(transcript);
        onVoiceCommand?.(transcript);
      }
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const isDark = theme !== "light";

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-slate-300/80 bg-[#e6ecf5]/80 px-6 py-3.5 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0b0f19]/60">
      <label className="relative min-w-[180px] max-w-[220px] flex-1">
        <span className="sr-only">Search flows</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search flows..."
          className="w-full rounded-xl border border-slate-300/90 bg-[#dce3ee] py-2 pl-9 pr-8 text-sm text-slate-900 placeholder-slate-500 outline-none transition focus:border-blue-500 focus:bg-[#eef2f8] focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-400/60 dark:focus:bg-white/[0.07] dark:focus:ring-blue-500/25"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>

      <form onSubmit={handleVoiceSubmit} className="relative flex min-w-[210px] max-w-sm flex-1 items-center">
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={!voiceEnabled}
          aria-label={listening ? "Listening for command" : "Speak voice command"}
          title={
            voiceEnabled
              ? 'Speak or type a command (e.g. "resize product photos")'
              : "Voice commands disabled in Settings"
          }
          className={`absolute left-1.5 flex h-7 w-7 items-center justify-center rounded-lg transition ${
            listening
              ? "animate-pulse bg-red-500/20 text-red-600 ring-1 ring-red-400/50 dark:bg-red-500/25 dark:text-red-300"
              : "text-blue-700 hover:bg-blue-200/70 disabled:opacity-40 dark:text-sky-400 dark:hover:bg-blue-500/15"
          }`}
        >
          {voiceEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        </button>
        <input
          id="voice-command-input"
          type="text"
          value={commandInput}
          disabled={!voiceEnabled}
          onChange={(e) => setCommandInput(e.target.value)}
          placeholder='Say or type command e.g. "resize product photos"'
          className="w-full rounded-xl border border-blue-300/80 bg-[#dce6f7] py-2 pl-10 pr-14 text-sm text-slate-900 placeholder-slate-500 outline-none transition focus:border-blue-500 focus:bg-[#eef2f8] focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 dark:border-blue-400/20 dark:bg-blue-500/[0.06] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-400/60 dark:focus:bg-blue-500/10 dark:focus:ring-blue-500/25"
        />
        <button
          type="submit"
          disabled={!voiceEnabled || !commandInput.trim()}
          className="absolute right-1.5 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-35 dark:bg-blue-500/30 dark:text-blue-100 dark:hover:bg-blue-500/45"
        >
          Run
        </button>
      </form>

      <div className="ml-auto flex items-center gap-2">
        <GlowButton
          onClick={onRecord}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-300 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-400" />
          </span>
          Record New Flow
        </GlowButton>

        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300/90 bg-[#dce3ee] p-1 text-xs font-medium transition hover:border-slate-400 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                isDark
                  ? "bg-blue-500/25 text-sky-300 ring-1 ring-blue-400/40"
                  : "text-slate-500"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
            </span>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                !isDark
                  ? "bg-[#f3f6fb] text-amber-600 shadow-sm ring-1 ring-slate-300"
                  : "text-slate-500"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
            </span>
          </button>
        )}

        {showActivityToggle && (
          <button
            type="button"
            onClick={onToggleActivity}
            aria-label="Toggle activity feed panel"
            title={activityOpen ? "Hide activity rail" : "Show activity rail"}
            className={`rounded-full border p-2 transition ${
              activityOpen
                ? "border-blue-400/60 bg-blue-600/15 text-blue-700 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300"
                : "border-slate-300/90 bg-[#dce3ee] text-slate-600 hover:bg-[#d1dbe9] hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-slate-100"
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenActivity}
          aria-label="Notifications"
          className="relative rounded-full border border-slate-300/90 bg-[#dce3ee] p-2 text-slate-600 transition hover:bg-[#d1dbe9] hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-slate-100"
        >
          <Bell className="h-4 w-4" strokeWidth={1.8} />
          {pendingCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold text-white">
              {pendingCount}
            </span>
          )}
        </button>

        <span
          aria-label="Account"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-300 text-xs font-semibold text-slate-800 ring-1 ring-slate-400/60 dark:bg-gradient-to-br dark:from-slate-700 dark:to-slate-800 dark:text-slate-100 dark:ring-white/15"
        >
          SF
        </span>
      </div>
    </header>
  );
}

/**
 * Scrollable view container with live top scroll progress bar, subtle parallax fade, and smooth scroll-to-top pill.
 */
export function ScrollPane({ children, ariaLabelledby, className = "" }) {
  const containerRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [showTopBtn, setShowTopBtn] = useState(false);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    const pct = maxScroll > 4 ? Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)) : 0;
    setProgress(pct);
    setShowTopBtn(el.scrollTop > 160);
  };

  useEffect(() => {
    handleScroll();
  }, [children]);

  const scrollToTop = () => {
    containerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
      {/* Animated Scroll Progress Indicator */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] overflow-hidden bg-transparent"
      >
        <div
          className="h-full bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%`, opacity: progress > 0 ? 1 : 0 }}
        />
      </div>

      <section
        ref={containerRef}
        onScroll={handleScroll}
        aria-labelledby={ariaLabelledby}
        className={`sf-scroll-smooth sf-view-enter min-w-0 flex-1 overflow-y-auto pr-1 ${className}`}
      >
        {children}
      </section>

      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Scroll back to top"
        className={`fixed bottom-6 right-8 z-30 inline-flex items-center gap-1.5 rounded-full border border-slate-300/90 bg-[#edf1f8]/95 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-lg backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400 hover:text-blue-700 dark:border-white/15 dark:bg-[#141b2d]/90 dark:text-slate-200 dark:hover:border-blue-400/50 dark:hover:text-sky-300 ${
          showTopBtn
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        <ArrowUp className="h-3.5 w-3.5" />
        Top
      </button>
    </div>
  );
}

/**
 * Reveals children smoothly with fade + upward glide when scrolled into view.
 */
export function RevealCard({ children, delayMs = 0, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  );

  useEffect(() => {
    if (visible) return undefined;
    const el = ref.current;
    if (!el) return undefined;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 60) {
      const t = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(t);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${Math.min(delayMs, 320)}ms` }}
      className={`transition-all duration-500 ease-out motion-reduce:transition-none ${
        visible ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-[0.985] opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}
