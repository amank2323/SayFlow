import { Camera, HardDrive, Keyboard, Mic, Moon, ShieldCheck, Sun, Users } from "lucide-react";
import { RevealCard, ScrollPane } from "./SharedUI";

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
      <div>
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked
            ? "bg-blue-600 shadow-[0_0_12px_rgba(59,130,246,0.45)] dark:bg-blue-500"
            : "bg-slate-300 dark:bg-white/15"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}

export default function SettingsView({ settings, onUpdate }) {
  const update = (key, value) => onUpdate({ ...settings, [key]: value });
  const currentTheme = settings.theme === "light" ? "light" : "dark";

  const paceLabel =
    settings.visiblePlaybackDelayMs <= 500
      ? "Fast"
      : settings.visiblePlaybackDelayMs <= 1000
      ? "Balanced"
      : "Careful";

  return (
    <ScrollPane ariaLabelledby="settings-heading">
      <div className="mb-6">
        <h1 id="settings-heading" className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Configure appearance, voice commands, global hotkeys, pre-step snapshots, and approval gates.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Appearance */}
        <RevealCard delayMs={0} className="lg:col-span-2">
        <div className="rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-5 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-200/70 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                {currentTheme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Appearance
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Switch between Dark Glass and Shaded Light Mode for the SayFlow dashboard.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-300/80 bg-[#d5dde9]/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={() => update("theme", "dark")}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition ${
                  currentTheme === "dark"
                    ? "bg-[#edf1f8] text-blue-700 shadow-sm ring-1 ring-slate-300/80 dark:bg-blue-500/25 dark:text-blue-200 dark:shadow-none dark:ring-blue-400/40"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark Mode
              </button>
              <button
                type="button"
                onClick={() => update("theme", "light")}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition ${
                  currentTheme === "light"
                    ? "bg-[#edf1f8] text-blue-700 shadow-sm ring-1 ring-slate-300/80 dark:bg-blue-500/25 dark:text-blue-200 dark:shadow-none dark:ring-blue-400/40"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light Mode
              </button>
            </div>
          </div>
        </div>
        </RevealCard>

        {/* Triggers */}
        <RevealCard delayMs={60}>
        <div className="h-full rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-5 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
          <div className="mb-2 flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Mic className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold">Voice &amp; Hotkey Triggers</h2>
          </div>
          <div className="divide-y divide-slate-200/80 dark:divide-white/[0.08]">
            <ToggleRow
              title="Voice command triggers"
              description='Replay saved workflows by speaking commands like "resize product photos".'
              checked={settings.voiceEnabled}
              onChange={(v) => update("voiceEnabled", v)}
            />
            <ToggleRow
              title="Global desktop hotkeys"
              description="Register OS-level shortcuts for hotkey flows inside Electron."
              checked={settings.globalHotkeysEnabled}
              onChange={(v) => update("globalHotkeysEnabled", v)}
            />
          </div>
        </div>
        </RevealCard>

        {/* Safety & Checkpoints */}
        <RevealCard delayMs={120}>
        <div className="h-full rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-5 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
          <div className="mb-2 flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold">Safety &amp; Checkpoint Rollback</h2>
          </div>
          <div className="divide-y divide-slate-200/80 dark:divide-white/[0.08]">
            <ToggleRow
              title="Snapshot state before each step"
              description="Keep a safe rollback landing spot before every replayed step."
              checked={settings.autoSnapshotEveryStep}
              onChange={(v) => update("autoSnapshotEveryStep", v)}
            />
            <ToggleRow
              title="Confirm file deletions & overwrites"
              description="Pause execution and show an approval prompt before destructive file ops."
              checked={settings.confirmDeletions}
              onChange={(v) => update("confirmDeletions", v)}
            />
            <ToggleRow
              title="Confirm external sends & messages"
              description="Require explicit approval before sending emails or team messages."
              checked={settings.confirmExternalSends}
              onChange={(v) => update("confirmExternalSends", v)}
            />
          </div>
        </div>
        </RevealCard>

        {/* Visible Execution Speed */}
        <RevealCard delayMs={180}>
        <div className="h-full rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-5 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
          <div className="mb-3 flex items-center justify-between gap-2 text-slate-900 dark:text-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                <Camera className="h-4 w-4" />
              </span>
              <h2 className="text-base font-semibold">Visible Playback Speed</h2>
            </div>
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              {paceLabel}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Delay between visible steps during replay so you can monitor and intervene anytime.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <input
              type="range"
              min={300}
              max={1500}
              step={100}
              value={settings.visiblePlaybackDelayMs}
              onChange={(e) => update("visiblePlaybackDelayMs", Number(e.target.value))}
              className="flex-1 accent-blue-600 dark:accent-blue-500"
            />
            <span className="w-16 text-right font-mono text-xs text-slate-700 dark:text-slate-200">
              {settings.visiblePlaybackDelayMs} ms
            </span>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-300/80 bg-[#e2e8f2] p-3 text-xs text-slate-600 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
            <Keyboard className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
            <span>
              OS compatibility note: cross-app cursor/window hooks are tested per OS update.
            </span>
          </div>
        </div>
        </RevealCard>

        {/* Plan & Local Storage */}
        <RevealCard delayMs={240}>
        <div className="h-full rounded-2xl border border-slate-300/80 bg-[#edf1f8]/95 p-5 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0e131f]/80 dark:shadow-none">
          <div className="mb-3 flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold">Plan &amp; Shared Team Library</h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => update("planTier", "solo")}
              className={`rounded-xl border p-3 text-left transition ${
                settings.planTier === "solo"
                  ? "border-blue-500/60 bg-blue-100/70 dark:border-blue-400/50 dark:bg-blue-500/15"
                  : "border-slate-300/80 bg-[#e2e8f2] hover:bg-[#d8e1ee] dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/5"
              }`}
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Solo — $19/mo</p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Personal flows &amp; checkpoints
              </p>
            </button>
            <button
              type="button"
              onClick={() => update("planTier", "team")}
              className={`rounded-xl border p-3 text-left transition ${
                settings.planTier === "team"
                  ? "border-blue-500/60 bg-blue-100/70 dark:border-blue-400/50 dark:bg-blue-500/15"
                  : "border-slate-300/80 bg-[#e2e8f2] hover:bg-[#d8e1ee] dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/5"
              }`}
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Team Library</p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Shared macros &amp; sync
              </p>
            </button>
          </div>
          <div className="mt-3 border-t border-slate-300/80 pt-1 dark:border-white/[0.08]">
            <ToggleRow
              title="Sync shared team workflows"
              description="Requires SayFlow-Backend connection (saved locally until configured)."
              checked={settings.teamLibrarySync}
              onChange={(v) => update("teamLibrarySync", v)}
            />
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-300/80 bg-[#e2e8f2] px-3 py-2 text-[11px] text-slate-600 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>All flows and rollback snapshots stay locally on your device.</span>
          </div>
        </div>
        </RevealCard>
      </div>
    </ScrollPane>
  );
}
