export const INITIAL_FLOWS = [
  {
    id: "1",
    name: "Resize Product Photos",
    trigger: "voice",
    voicePhrase: "resize product photos",
    hotkey: "",
    requiresFolder: true,
    targetFolder: "",
    lastRun: "Last run: 10 mins ago",
    steps: [
      {
        id: "f1-1",
        label: "Scan product photos (.jpg, .png)",
        detail: "Reads chosen folder",
        action: { type: "scan_images" },
      },
      {
        id: "f1-2",
        label: "Snapshot originals to checkpoint",
        detail: "Checkpoint #1 saved",
        checkpoint: true,
        action: { type: "snapshot_files" },
      },
      {
        id: "f1-3",
        label: "Resize images to max 1200px",
        detail: "Stages resized copies",
        action: { type: "resize_images", maxDimension: 1200, quality: 85 },
      },
      {
        id: "f1-4",
        label: "Overwrite resized photos in target folder",
        detail: "Writes resized images to disk",
        risky: true,
        riskReason: "Overwrites original image files in the selected folder (reversible via Rollback)",
        action: { type: "write_resized_files" },
      },
    ],
  },
  {
    id: "2",
    name: "Weekly Report Pull",
    trigger: "hotkey",
    voicePhrase: "",
    hotkey: "CommandOrControl+Shift+W",
    requiresFolder: false,
    targetFolder: "",
    lastRun: "Last run: Yesterday",
    steps: [
      { id: "f2-1", label: "Focus Analytics Dashboard window", detail: "Chrome" },
      {
        id: "f2-2",
        label: "Copy KPI summary table to clipboard",
        detail: "Revenue, Churn, MRR",
        action: {
          type: "clipboard_write",
          text: "Weekly KPI Summary — MRR: $18,400 | Active Users: 968 | Churn: 1.8%",
        },
      },
      { id: "f2-3", label: "Paste & reformat into Weekly_Report.xlsx", detail: "Checkpoint #1 saved", checkpoint: true },
    ],
  },
  {
    id: "3",
    name: "Daily Standup Prep",
    trigger: "voice",
    voicePhrase: "daily standup prep",
    hotkey: "",
    requiresFolder: false,
    targetFolder: "",
    lastRun: "Last run: 2 hours ago",
    steps: [
      { id: "f3-1", label: "Gather completed tasks from Linear", detail: "Last 24h" },
      { id: "f3-2", label: "Format standup bullet points", detail: "Checkpoint #1 saved", checkpoint: true },
      {
        id: "f3-3",
        label: "Copy formatted update to clipboard",
        detail: "Writes to system clipboard",
        action: {
          type: "clipboard_write",
          text: "Yesterday: Built SayFlow real file runner\nToday: Test photo resize & checkpoint rollback\nBlockers: None",
        },
      },
    ],
  },
  {
    id: "4",
    name: "Clean Old Files",
    trigger: "hotkey",
    voicePhrase: "",
    hotkey: "CommandOrControl+Shift+E",
    requiresFolder: true,
    targetFolder: "",
    lastRun: "Last run: 3 days ago",
    steps: [
      {
        id: "f4-1",
        label: "Scan for .tmp, .log, .bak, .old files",
        detail: "Reads chosen folder",
        action: { type: "scan_temp_files", extensions: [".tmp", ".log", ".bak", ".old"] },
      },
      {
        id: "f4-2",
        label: "Snapshot matched files to checkpoint",
        detail: "Checkpoint #1 saved",
        checkpoint: true,
        action: { type: "snapshot_files" },
      },
      {
        id: "f4-3",
        label: "Move old temp files to OS Trash",
        detail: "Reversible via checkpoint",
        risky: true,
        riskReason: "Moves matched .tmp/.log/.bak/.old files to the Recycle Bin / Trash",
        action: { type: "trash_files" },
      },
    ],
  },
  {
    id: "5",
    name: "Invoice Export",
    trigger: "voice",
    voicePhrase: "invoice export",
    hotkey: "",
    requiresFolder: false,
    targetFolder: "",
    lastRun: "Last week",
    steps: [
      { id: "f5-1", label: "Download monthly Stripe payout PDFs", detail: "Billing portal" },
      { id: "f5-2", label: "Move PDFs to Finance/2026/", detail: "Checkpoint #1 saved", checkpoint: true },
      { id: "f5-3", label: "Send summary email to Finance team", detail: "External send", risky: true, riskReason: "Sends email to finance@company.com" },
    ],
  },
  {
    id: "6",
    name: "Backup Project Files",
    trigger: "hotkey",
    voicePhrase: "",
    hotkey: "CommandOrControl+Shift+B",
    requiresFolder: true,
    targetFolder: "",
    lastRun: "2 weeks ago",
    steps: [
      {
        id: "f6-1",
        label: "Snapshot active folder state",
        detail: "Checkpoint #1 saved",
        checkpoint: true,
        action: { type: "snapshot_files" },
      },
      {
        id: "f6-2",
        label: "Copy files into timestamped SayFlow_Backup folder",
        detail: "Creates local backup copy",
        action: { type: "backup_copy" },
      },
    ],
  },
];

export const MARKETPLACE_FLOWS = [
  {
    id: "mkt-1",
    name: "Dashboard Metrics to Email",
    author: "@ops_alex",
    category: "Reporting",
    installs: "1.4k installs",
    trigger: "voice",
    voicePhrase: "send weekly metrics",
    hotkey: "",
    requiresFolder: false,
    description: "Pulls MRR, active users, and churn from your browser dashboard into a clean weekly update email.",
    steps: [
      { id: "m1-1", label: "Copy metrics table from Analytics tab", detail: "Browser" },
      { id: "m1-2", label: "Format numbers into executive summary", detail: "Checkpoint #1 saved", checkpoint: true },
      { id: "m1-3", label: "Send weekly metrics email to leadership", detail: "External send", risky: true, riskReason: "Sends email to external recipients" },
    ],
  },
  {
    id: "mkt-2",
    name: "Downloads Auto-Organizer",
    author: "@clean_desk",
    category: "Files",
    installs: "2.1k installs",
    trigger: "hotkey",
    voicePhrase: "",
    hotkey: "CommandOrControl+Shift+D",
    requiresFolder: true,
    description: "Sorts PDFs, product images, spreadsheets, and archives into subfolders with one-tap rollback.",
    steps: [
      {
        id: "m2-1",
        label: "Scan top-level files in folder",
        detail: "Group by file type",
        action: { type: "scan_organize" },
      },
      {
        id: "m2-2",
        label: "Snapshot folder layout before moving",
        detail: "Checkpoint #1 saved",
        checkpoint: true,
        action: { type: "snapshot_files" },
      },
      {
        id: "m2-3",
        label: "Move files into Images, Documents, Archives",
        detail: "Organized subfolders",
        action: { type: "organize_move" },
      },
    ],
  },
  {
    id: "mkt-3",
    name: "E-commerce Photo Optimizer",
    author: "@maya_studio",
    category: "Media",
    installs: "1.8k installs",
    trigger: "voice",
    voicePhrase: "optimize store photos",
    hotkey: "",
    requiresFolder: true,
    description: "Batch-resizes and optimizes product shots to max 1024px with pre-write checkpoint rollback.",
    steps: [
      {
        id: "m3-1",
        label: "Scan folder for storefront photos",
        detail: ".jpg, .jpeg, .png",
        action: { type: "scan_images" },
      },
      {
        id: "m3-2",
        label: "Snapshot original assets",
        detail: "Checkpoint #1 saved",
        checkpoint: true,
        action: { type: "snapshot_files" },
      },
      {
        id: "m3-3",
        label: "Resize images to max 1024px",
        detail: "85% quality",
        action: { type: "resize_images", maxDimension: 1024, quality: 85 },
      },
      {
        id: "m3-4",
        label: "Overwrite optimized storefront assets",
        detail: "Writes to target folder",
        risky: true,
        riskReason: "Overwrites existing storefront images",
        action: { type: "write_resized_files" },
      },
    ],
  },
  {
    id: "mkt-4",
    name: "Clean Stale Temp Files",
    author: "@devflow",
    category: "System",
    installs: "920 installs",
    trigger: "voice",
    voicePhrase: "clean temp files",
    hotkey: "",
    requiresFolder: true,
    description: "Finds .tmp, .log, .bak, and .old files in a folder and pauses for confirmation before trashing.",
    steps: [
      {
        id: "m4-1",
        label: "Scan folder for stale temp files",
        detail: ".tmp, .log, .bak, .old",
        action: { type: "scan_temp_files", extensions: [".tmp", ".log", ".bak", ".old"] },
      },
      {
        id: "m4-2",
        label: "Create restore checkpoint snapshot",
        detail: "Checkpoint #1 saved",
        checkpoint: true,
        action: { type: "snapshot_files" },
      },
      {
        id: "m4-3",
        label: "Move stale temp files to Trash",
        detail: "Disk cleanup",
        risky: true,
        riskReason: "Moves matched temp files to OS Trash",
        action: { type: "trash_files" },
      },
    ],
  },
];

const TEMPLATE_BY_ID = new Map(
  [...INITIAL_FLOWS, ...MARKETPLACE_FLOWS].map((f) => [f.id, f])
);

/**
 * Upgrade older stored flows in userData so starter templates receive real action payloads.
 */
export function upgradeStoredFlows(storedFlows) {
  if (!Array.isArray(storedFlows)) return INITIAL_FLOWS;
  return storedFlows.map((flow) => {
    const template = TEMPLATE_BY_ID.get(flow.id);
    if (!template) return flow;
    const hasActions = flow.steps?.some((s) => Boolean(s.action));
    if (hasActions) return flow;
    return {
      ...template,
      targetFolder: flow.targetFolder ?? "",
      resizeMaxDimension: flow.resizeMaxDimension,
      lastRun: flow.lastRun ?? template.lastRun,
    };
  });
}

export const INITIAL_ACTIVITY = [
  {
    id: "a1",
    kind: "success",
    flowId: "1",
    flowName: "Resize Product Photos",
    text: "Successfully resized 10 photos",
    time: "10m ago",
    checkpointLabel: "Checkpoint #1",
    canRollback: false,
    rolledBack: false,
  },
  {
    id: "a2",
    kind: "pending",
    flowId: "4",
    flowName: "Clean Old Files",
    text: "Pending approval for 'Delete Old Files'",
    detail: "Moves matched .tmp/.log/.bak/.old files to the Recycle Bin / Trash",
    time: "30m ago",
    checkpointLabel: "Checkpoint #1",
    canRollback: false,
    rolledBack: false,
  },
  {
    id: "a3",
    kind: "started",
    flowId: "2",
    flowName: "Weekly Report Pull",
    text: "Weekly Report Pull completed (3 steps)",
    time: "Yesterday",
    checkpointLabel: "Checkpoint #1",
    canRollback: false,
    rolledBack: false,
  },
];

export const DEFAULT_SETTINGS = {
  theme: "dark",
  voiceEnabled: true,
  globalHotkeysEnabled: true,
  autoSnapshotEveryStep: true,
  confirmDeletions: true,
  confirmExternalSends: true,
  visiblePlaybackDelayMs: 800,
  planTier: "solo",
  teamLibrarySync: false,
};
