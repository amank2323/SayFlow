import { useState } from "react";
import { Check, Keyboard, Mic, ShieldAlert, X } from "lucide-react";
import { GlowButton } from "./SharedUI";

function formatStepLabel(step) {
  return `${step.before ?? ""}"${step.target ?? ""}"${step.after ?? ""}`.trim();
}

export default function SaveFlowModal({ recordingResult, onSave, onCancel }) {
  const rawSteps = recordingResult?.steps ?? [];
  const [name, setName] = useState("New Recorded Flow");
  const [trigger, setTrigger] = useState("voice");
  const [voicePhrase, setVoicePhrase] = useState("");
  const [hotkey, setHotkey] = useState("CommandOrControl+Shift+R");
  const [riskyIds, setRiskyIds] = useState(
    () => new Set((recordingResult?.steps ?? []).filter((s) => s.risky).map((s) => s.id))
  );

  const toggleRisky = (id) => {
    setRiskyIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim() || "Untitled Flow";
    const steps = rawSteps.map((s, idx) => ({
      id: s.id || `step-${idx + 1}`,
      label: formatStepLabel(s) || `Recorded step ${idx + 1}`,
      detail: s.checkpoint ? "Manual checkpoint snapshot" : `Captured at ${s.time || "00:00:00"}`,
      checkpoint: Boolean(s.checkpoint),
      risky: riskyIds.has(s.id),
      riskReason: riskyIds.has(s.id)
        ? s.riskReason || "Marked for confirmation before replay"
        : "",
      ...(s.action ? { action: s.action } : {}),
    }));

    if (steps.length === 0) {
      steps.push({
        id: `step-${Date.now()}`,
        label: `Replay "${cleanName}"`,
        detail: "Captured session",
        checkpoint: true,
        risky: false,
      });
    }

    onSave({
      id: `flow-${Date.now()}`,
      name: cleanName,
      trigger,
      voicePhrase: trigger === "voice" ? voicePhrase.trim() || cleanName.toLowerCase() : "",
      hotkey: trigger === "hotkey" ? hotkey.trim() || "CommandOrControl+Shift+R" : "",
      lastRun: "Just recorded",
      steps,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md dark:bg-black/65">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-flow-title"
        className="w-full max-w-lg rounded-3xl border border-slate-300 bg-[#edf1f8] p-6 text-slate-800 shadow-2xl dark:border-white/15 dark:bg-[#10131c]/95 dark:text-slate-200 dark:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/10">
          <div>
            <h2 id="save-flow-title" className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Save Recorded Flow
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {rawSteps.length} captured {rawSteps.length === 1 ? "step" : "steps"} • Turn into a
              spoken command or hotkey
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Discard recording"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Flow Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-[#dce3ee] px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-[#eef2f8] focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:focus:border-blue-400/60 dark:focus:ring-blue-500/30"
            />
          </label>

          <div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Trigger Type</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTrigger("voice")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-sm font-medium transition ${
                  trigger === "voice"
                    ? "border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-400/50 dark:bg-blue-500/15 dark:text-blue-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Mic className="h-4 w-4" />
                Voice Command
              </button>
              <button
                type="button"
                onClick={() => setTrigger("hotkey")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-sm font-medium transition ${
                  trigger === "hotkey"
                    ? "border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-400/50 dark:bg-blue-500/15 dark:text-blue-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Keyboard className="h-4 w-4" />
                Global Hotkey
              </button>
            </div>
          </div>

          {trigger === "voice" ? (
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Spoken Command Phrase
              </span>
              <input
                type="text"
                value={voicePhrase}
                onChange={(e) => setVoicePhrase(e.target.value)}
                placeholder="Leave blank to use flow name (e.g. open notepad)"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-[#dce3ee] px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-[#eef2f8] focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:focus:border-blue-400/60 dark:focus:ring-blue-500/30"
              />
            </label>
          ) : (
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Electron Hotkey Accelerator
              </span>
              <input
                type="text"
                value={hotkey}
                onChange={(e) => setHotkey(e.target.value)}
                placeholder="CommandOrControl+Shift+R"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-[#dce3ee] px-3.5 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-[#eef2f8] focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:focus:border-blue-400/60 dark:focus:ring-blue-500/30"
              />
            </label>
          )}

          {rawSteps.length > 0 && (
            <div>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Captured Steps (toggle approval gate for risky actions)
              </span>
              <ul className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {rawSteps.map((step) => {
                  const isRisky = riskyIds.has(step.id);
                  return (
                    <li
                      key={step.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">
                        {formatStepLabel(step)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRisky(step.id)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                          isRisky
                            ? "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300"
                            : "bg-slate-200/80 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10"
                        }`}
                      >
                        <ShieldAlert className="h-3 w-3" />
                        {isRisky ? "Approval Gate" : "Auto-run"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-slate-300 bg-[#e2e8f2] px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-[#d5dfee] dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            Discard
          </button>
          <GlowButton type="submit" className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm">
            <Check className="h-4 w-4" />
            Save Flow
          </GlowButton>
        </div>
      </form>
    </div>
  );
}
