# SayFlow — Project Context & Agent Guide

> Always read this file for product context, UX constraints, and repository conventions before designing or implementing features.

---

## 1. Product Vision & What Sayflow Is
- **One-line summary:** A lightweight desktop automation app that watches a workflow run once on screen, turns the sequence into a spoken command, and replays it with visible steps, approval prompts for risky actions, and one-tap checkpoint rollback.
- **Problem solved:** Power users burn hours every week on repetitive desktop chores—batch-resizing product photos, reformatting weekly reports, pulling dashboard numbers into emails. Scripting breaks on OS updates and hotkey tools stay brittle, so setup friction keeps daily chores unautomated.
- **Target users & GTM:** Non-scripting power users (first ~20 users from communities like `r/macapps`) and growing teams. Pricing starts at **$19/month** for solo users and scales with shared team workflow libraries.
- **Core differentiator & moat:**
  - Compared to Microsoft Power Automate Desktop and Apple Shortcuts, Sayflow's **visible step execution, confirmation prompts before destructive actions, and one-tap undo/rollback** make autonomous chains trustworthy.
  - Long-term moat: a **Marketplace** of user-recorded macros that turn saved chains into one-click installs—making automation background infrastructure anyone can speak to.

---

## 2. Version 1 Scope & Planned Behavior

### Recording Flows
- Watch a workflow run once on screen and capture:
  - Cursor movements and clicks through apps
  - Keypresses and copied data
  - Dragged files and moved windows
  - Active window/app context across applications
- **State snapshotting & checkpoints:** Snapshot state before each step (plus manual checkpoints) so rollback always has a safe landing spot.
- **Current UI behavior:**
  - Clicking **Record New Flow** hides the main `1000x1000` dashboard and opens a `200x300` frameless, always-on-top, draggable floating recording widget on the right edge of the active screen (`?mode=recording`).
  - Clicking **Stop & Save** (or closing the widget) restores the dashboard and sends the recorded session back via IPC.

### Replaying, Safety & Rollback
- **Triggers:** Spoken voice commands (e.g., *"resize product photos"*), global hotkeys, or manual **Run** from **My Flows**.
- **Visible execution:** Replay the chain with each step visible to the user.
- **Approval gates:** Pause before risky/destructive actions (e.g., file deletions, sending emails/messages) and require explicit user confirmation (surfaced in **Recent Activity** / approval prompts).
- **One-tap rollback:** When a step misfires, allow one-tap rollback to the last safe checkpoint.
- **OS compatibility note:** Tracking cursor movements, keypresses, and active windows across apps is sensitive to OS updates and requires dedicated compatibility testing/abstractions per OS release.

### Dashboard Views
- **My Flows:** Saved workflows showing trigger type (`Voice command` / `Hotkey`), last run, and **Run**.
- **Recent Activity:** Live execution feed and pending approval actions (e.g., `Approve`).
- **Marketplace:** Browse and one-click install workflows shared by power users and teams.
- **Activity Log & Settings:** Full run history, voice/hotkey configuration, safety/approval defaults, and team library sharing.

---

## 3. Repository Structure & Tech Stack
- `SayFlow-Frontend/` — Desktop client: **Electron** + **React** + **Vite** + **Tailwind CSS v4**
  - `src/electron/main.js` — Electron main process, window management, and IPC handlers
  - `src/electron/preload.cjs` — Safe `contextBridge` API exposed as `window.sayflow`
  - `src/electron/dev.js` — Starts Vite dev server and launches Electron together (`npm run dev`)
  - `src/UI/App.jsx` — Main dashboard & routing (`?mode=recording` renders the compact widget)
  - `src/UI/RecordingModal.jsx` — Full modal fallback and `200x300` compact floating widget UI
- `SayFlow-Backend/` — Backend service _(currently empty — will support flow storage, voice/command processing, team sync, and workflow marketplace)_

---

## 4. Development Commands (`SayFlow-Frontend`)
- **Run Vite + Electron in dev (recommended):** `npm run dev`
- **Run separately:** `npm run dev:react` and `npm run dev:electron`
- **Build production bundle:** `npm run build` (outputs to `dist-react/`)
- **Lint:** `npm run lint`

---

## 5. Preferences & Guidelines for the Agent
- Keep Electron IPC secure (`contextIsolation: true`, `nodeIntegration: false`, expose methods through `src/electron/preload.cjs`).
- Keep UI styling consistent with the existing dark glass aesthetic (`#0a0c12` / `#0c0f18`, blue glow primary actions, red recording state).
- Design automation, playback, and state-changing features with **visibility, approval prompts for risky actions, and checkpoint rollback** as first-class requirements.
