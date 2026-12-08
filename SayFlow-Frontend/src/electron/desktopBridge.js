import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'

const CAPTURE_CSHARP = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

public static class SayFlowInputHook {
  public delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

  [StructLayout(LayoutKind.Sequential)]
  public struct POINT { public int x; public int y; }

  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

  [StructLayout(LayoutKind.Sequential)]
  public struct MSLLHOOKSTRUCT {
    public POINT pt;
    public uint mouseData;
    public uint flags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct KBDLLHOOKSTRUCT {
    public uint vkCode;
    public uint scanCode;
    public uint flags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);
  [DllImport("user32.dll")] public static extern bool UnhookWindowsHookEx(IntPtr hhk);
  [DllImport("user32.dll")] public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
  [DllImport("kernel32.dll", CharSet = CharSet.Auto)] public static extern IntPtr GetModuleHandle(string lpModuleName);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT pt);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern short GetKeyState(int nVirtKey);
  [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
  [DllImport("user32.dll")] public static extern bool GetKeyboardState(byte[] lpKeyState);
  [DllImport("user32.dll")] public static extern IntPtr GetKeyboardLayout(uint idThread);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int ToUnicodeEx(uint wVirtKey, uint wScanCode, byte[] lpKeyState, StringBuilder pwszBuff, int cchBuff, uint wFlags, IntPtr dwhkl);

  public static ConcurrentQueue<string> Queue = new ConcurrentQueue<string>();
  public static uint IgnorePid = 0;

  private static IntPtr _mouseHook = IntPtr.Zero;
  private static IntPtr _kbdHook = IntPtr.Zero;
  private static HookProc _mouseProc;
  private static HookProc _kbdProc;

  private static int _downX = 0;
  private static int _downY = 0;
  private static string _downBtn = "";
  private static bool _isDown = false;
  private static string _downProc = "";
  private static string _downTitle = "";
  private static bool _downIsDesktop = false;
  private static bool _downHasRect = false;
  private static RECT _downRect = new RECT();
  private static IntPtr _lastHwnd = IntPtr.Zero;

  private static string Esc(string s) {
    if (string.IsNullOrEmpty(s)) return "";
    return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", "").Replace("\n", " ");
  }

  private static void GetWindowInfo(IntPtr hwnd, out uint pid, out string procName, out string title, out string clsName) {
    pid = 0;
    procName = "";
    title = "";
    clsName = "";
    if (hwnd == IntPtr.Zero) return;
    GetWindowThreadProcessId(hwnd, out pid);
    var sb = new StringBuilder(256);
    GetWindowText(hwnd, sb, 256);
    title = sb.ToString();
    var cb = new StringBuilder(128);
    GetClassName(hwnd, cb, 128);
    clsName = cb.ToString();
    try {
      if (pid != 0) procName = Process.GetProcessById((int)pid).ProcessName;
    } catch {}
  }

  private static bool IsDesktopClass(string clsName) {
    return clsName == "Progman" || clsName == "WorkerW" || clsName == "Shell_TrayWnd";
  }

  private static bool IsSelfWindowAtPoint(POINT pt) {
    if (IgnorePid == 0) return false;
    IntPtr w = WindowFromPoint(pt);
    if (w == IntPtr.Zero) return false;
    IntPtr root = GetAncestor(w, 2);
    if (root != IntPtr.Zero) w = root;
    uint pid;
    GetWindowThreadProcessId(w, out pid);
    return pid == IgnorePid;
  }

  public static void PollForeground() {
    IntPtr fg = GetForegroundWindow();
    if (fg == IntPtr.Zero || fg == _lastHwnd) return;
    uint pid; string proc; string title; string cls;
    GetWindowInfo(fg, out pid, out proc, out title, out cls);
    if (pid == IgnorePid || string.IsNullOrWhiteSpace(title) || IsDesktopClass(cls)) {
      _lastHwnd = fg;
      return;
    }
    _lastHwnd = fg;
    Queue.Enqueue(string.Format(
      "{{\"kind\":\"window\",\"appName\":\"{0}\",\"title\":\"{1}\"}}",
      Esc(proc), Esc(title)
    ));
  }

  private static IntPtr MouseCallback(int nCode, IntPtr wParam, IntPtr lParam) {
    if (nCode >= 0) {
      int msg = wParam.ToInt32();
      var info = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));
      if ((info.flags & 0x01) == 0) { // Ignore injected events
        if (msg == 0x0201 || msg == 0x0204) { // LBUTTONDOWN / RBUTTONDOWN
          if (!IsSelfWindowAtPoint(info.pt)) {
            IntPtr targetHwnd = WindowFromPoint(info.pt);
            IntPtr rootHwnd = targetHwnd != IntPtr.Zero ? GetAncestor(targetHwnd, 2) : IntPtr.Zero;
            if (rootHwnd == IntPtr.Zero) rootHwnd = GetForegroundWindow();
            uint pid; string proc; string title; string cls;
            GetWindowInfo(rootHwnd, out pid, out proc, out title, out cls);
            if (pid != IgnorePid) {
              _isDown = true;
              _downX = info.pt.x;
              _downY = info.pt.y;
              _downBtn = (msg == 0x0204) ? "right" : "left";
              _downProc = proc;
              _downTitle = title;
              _downIsDesktop = cls == "Progman" || cls == "WorkerW";
              _downHasRect = !_downIsDesktop && rootHwnd != IntPtr.Zero && GetWindowRect(rootHwnd, out _downRect);
            } else {
              _isDown = false;
            }
          } else {
            _isDown = false;
          }
        } else if ((msg == 0x0202 || msg == 0x0205) && _isDown) { // LBUTTONUP / RBUTTONUP
          string btn = (msg == 0x0205) ? "right" : "left";
          if (btn == _downBtn) {
            _isDown = false;
            if (!IsSelfWindowAtPoint(info.pt)) {
              int relX = _downHasRect ? info.pt.x - _downRect.Left : 0;
              int relY = _downHasRect ? info.pt.y - _downRect.Top : 0;
              int fromRight = _downHasRect ? _downRect.Right - info.pt.x : 0;
              int dx = info.pt.x - _downX;
              int dy = info.pt.y - _downY;
              double dist = Math.Sqrt(dx * dx + dy * dy);
              if (btn == "left" && dist >= 16) {
                Queue.Enqueue(string.Format(
                  "{{\"kind\":\"drag\",\"fromX\":{0},\"fromY\":{1},\"toX\":{2},\"toY\":{3},\"appName\":\"{4}\",\"title\":\"{5}\"}}",
                  _downX, _downY, info.pt.x, info.pt.y, Esc(_downProc), Esc(_downTitle)
                ));
              } else {
                Queue.Enqueue(string.Format(
                  "{{\"kind\":\"click\",\"button\":\"{0}\",\"x\":{1},\"y\":{2},\"appName\":\"{3}\",\"title\":\"{4}\",\"isDesktop\":{5},\"hasRect\":{6},\"relX\":{7},\"relY\":{8},\"fromRight\":{9}}}",
                  btn, info.pt.x, info.pt.y, Esc(_downProc), Esc(_downTitle),
                  _downIsDesktop ? "true" : "false",
                  _downHasRect ? "true" : "false",
                  relX, relY, fromRight
                ));
              }
            }
          }
        } else if (msg == 0x020A) { // MOUSEWHEEL
          if (!IsSelfWindowAtPoint(info.pt)) {
            short delta = (short)((info.mouseData >> 16) & 0xFFFF);
            if (delta != 0) {
              uint pid; string proc; string title; string cls;
              GetWindowInfo(GetForegroundWindow(), out pid, out proc, out title, out cls);
              if (pid != IgnorePid) {
                Queue.Enqueue(string.Format(
                  "{{\"kind\":\"scroll\",\"x\":{0},\"y\":{1},\"delta\":{2},\"appName\":\"{3}\",\"title\":\"{4}\"}}",
                  info.pt.x, info.pt.y, delta, Esc(proc), Esc(title)
                ));
              }
            }
          }
        }
      }
    }
    return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
  }

  private static bool IsModifierVk(uint vk) {
    return vk == 0x10 || vk == 0x11 || vk == 0x12 || vk == 0x5B || vk == 0x5C ||
           (vk >= 0xA0 && vk <= 0xA5);
  }

  private static IntPtr KbdCallback(int nCode, IntPtr wParam, IntPtr lParam) {
    if (nCode >= 0) {
      int msg = wParam.ToInt32();
      if (msg == 0x0100 || msg == 0x0104) { // WM_KEYDOWN / WM_SYSKEYDOWN
        var info = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
        if ((info.flags & 0x10) == 0 && !IsModifierVk(info.vkCode)) {
          IntPtr fg = GetForegroundWindow();
          uint pid; string proc; string title; string cls;
          GetWindowInfo(fg, out pid, out proc, out title, out cls);
          if (pid != IgnorePid) {
            bool ctrl = (GetAsyncKeyState(0x11) & 0x8000) != 0;
            bool alt = (GetAsyncKeyState(0x12) & 0x8000) != 0;
            bool shift = (GetAsyncKeyState(0x10) & 0x8000) != 0;
            bool win = (GetAsyncKeyState(0x5B) & 0x8000) != 0 || (GetAsyncKeyState(0x5C) & 0x8000) != 0;

            string text = "";
            if (!ctrl && !alt && !win) {
              byte[] kState = new byte[256];
              if (shift) kState[0x10] = 0x80;
              if ((GetKeyState(0x14) & 0x0001) != 0) kState[0x14] = 0x01; // CapsLock
              uint dummyPid;
              uint tid = GetWindowThreadProcessId(fg, out dummyPid);
              IntPtr layout = GetKeyboardLayout(tid);
              var sb = new StringBuilder(8);
              int rc = ToUnicodeEx(info.vkCode, info.scanCode, kState, sb, sb.Capacity, 0, layout);
              if (rc > 0) text = sb.ToString();
            }

            Queue.Enqueue(string.Format(
              "{{\"kind\":\"key\",\"vk\":{0},\"ctrl\":{1},\"alt\":{2},\"shift\":{3},\"win\":{4},\"text\":\"{5}\",\"appName\":\"{6}\",\"title\":\"{7}\"}}",
              info.vkCode,
              ctrl ? "true" : "false",
              alt ? "true" : "false",
              shift ? "true" : "false",
              win ? "true" : "false",
              Esc(text),
              Esc(proc),
              Esc(title)
            ));
          }
        }
      }
    }
    return CallNextHookEx(_kbdHook, nCode, wParam, lParam);
  }

  public static void Run(uint ignorePid) {
    SetProcessDPIAware();
    IgnorePid = ignorePid;
    _mouseProc = MouseCallback;
    _kbdProc = KbdCallback;
    using (var curProcess = Process.GetCurrentProcess())
    using (var curModule = curProcess.MainModule) {
      IntPtr hMod = GetModuleHandle(curModule.ModuleName);
      _mouseHook = SetWindowsHookEx(14, _mouseProc, hMod, 0);
      _kbdHook = SetWindowsHookEx(13, _kbdProc, hMod, 0);
      if (_mouseHook == IntPtr.Zero || _kbdHook == IntPtr.Zero) {
        Console.Error.WriteLine("Failed to install global input hook (mouse=" + _mouseHook + ", kbd=" + _kbdHook + ")");
      }
    }

    var timer = new Timer();
    timer.Interval = 45;
    timer.Tick += (s, e) => {
      PollForeground();
      string item;
      while (Queue.TryDequeue(out item)) {
        Console.WriteLine(item);
      }
      Console.Out.Flush();
    };
    timer.Start();

    var ctx = new ApplicationContext();
    var readerThread = new System.Threading.Thread(() => {
      try {
        string line;
        while ((line = Console.In.ReadLine()) != null) {
          if (line.Trim() == "QUIT") break;
        }
      } catch {}
      try { ctx.ExitThread(); } catch {}
    });
    readerThread.IsBackground = true;
    readerThread.Start();

    Console.WriteLine("{\"kind\":\"ready\"}");
    Console.Out.Flush();
    Application.Run(ctx);

    timer.Stop();
    if (_mouseHook != IntPtr.Zero) UnhookWindowsHookEx(_mouseHook);
    if (_kbdHook != IntPtr.Zero) UnhookWindowsHookEx(_kbdHook);
  }
}
"@ -ReferencedAssemblies System.Windows.Forms
[SayFlowInputHook]::Run(__IGNORE_PID__)
`

const REPLAY_CSHARP = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class SayFlowInputReplay {
  [StructLayout(LayoutKind.Sequential)]
  public struct INPUT {
    public uint type;
    public INPUTUNION u;
  }

  [StructLayout(LayoutKind.Explicit)]
  public struct INPUTUNION {
    [FieldOffset(0)] public MOUSEINPUT mi;
    [FieldOffset(0)] public KEYBDINPUT ki;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct MOUSEINPUT {
    public int dx;
    public int dy;
    public uint mouseData;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct KEYBDINPUT {
    public ushort wVk;
    public ushort wScan;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct POINT { public int x; public int y; }

  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT lpPoint);
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();

  public static void Init() {
    SetProcessDPIAware();
  }

  public static int[] CursorPos() {
    POINT p;
    GetCursorPos(out p);
    return new int[] { p.x, p.y };
  }

  public static void MoveTo(int x, int y) {
    SetCursorPos(x, y);
  }

  private static void SendChecked(INPUT[] arr) {
    uint sent = SendInput((uint)arr.Length, arr, Marshal.SizeOf(typeof(INPUT)));
    if (sent == 0) {
      int err = Marshal.GetLastWin32Error();
      throw new Exception("Windows blocked simulated input (err " + err + "). Ensure the desktop is unlocked and target app is not running as Administrator.");
    }
  }

  private static void SendMouseFlag(uint flag, uint data = 0) {
    var inp = new INPUT[1];
    inp[0].type = 0;
    inp[0].u.mi.dwFlags = flag;
    inp[0].u.mi.mouseData = data;
    SendChecked(inp);
  }

  public static void Click(int x, int y, string button, int clicks) {
    SetCursorPos(x, y);
    Thread.Sleep(35);
    uint down = button == "right" ? 0x0008u : 0x0002u;
    uint up = button == "right" ? 0x0010u : 0x0004u;
    for (int i = 0; i < Math.Max(1, clicks); i++) {
      SendMouseFlag(down);
      Thread.Sleep(25);
      SendMouseFlag(up);
      if (i + 1 < clicks) Thread.Sleep(70);
    }
  }

  public static void Drag(int fromX, int fromY, int toX, int toY) {
    SetCursorPos(fromX, fromY);
    Thread.Sleep(40);
    SendMouseFlag(0x0002u); // LEFTDOWN
    int steps = 14;
    for (int i = 1; i <= steps; i++) {
      int cx = fromX + (int)Math.Round((toX - fromX) * (i / (double)steps));
      int cy = fromY + (int)Math.Round((toY - fromY) * (i / (double)steps));
      SetCursorPos(cx, cy);
      Thread.Sleep(14);
    }
    Thread.Sleep(30);
    SendMouseFlag(0x0004u); // LEFTUP
  }

  public static void Scroll(int x, int y, int delta) {
    SetCursorPos(x, y);
    Thread.Sleep(25);
    SendMouseFlag(0x0800u, unchecked((uint)delta));
  }

  public static void TypeText(string text) {
    if (string.IsNullOrEmpty(text)) return;
    var inputs = new List<INPUT>();
    foreach (char ch in text) {
      var down = new INPUT();
      down.type = 1;
      down.u.ki.wScan = ch;
      down.u.ki.dwFlags = 0x0004; // KEYEVENTF_UNICODE
      inputs.Add(down);

      var up = new INPUT();
      up.type = 1;
      up.u.ki.wScan = ch;
      up.u.ki.dwFlags = 0x0004 | 0x0002; // UNICODE | KEYUP
      inputs.Add(up);
    }
    var arr = inputs.ToArray();
    SendChecked(arr);
  }

  public static void KeyCombo(ushort[] vks) {
    if (vks == null || vks.Length == 0) return;
    var inputs = new List<INPUT>();
    for (int i = 0; i < vks.Length; i++) {
      var down = new INPUT();
      down.type = 1;
      down.u.ki.wVk = vks[i];
      inputs.Add(down);
    }
    for (int i = vks.Length - 1; i >= 0; i--) {
      var up = new INPUT();
      up.type = 1;
      up.u.ki.wVk = vks[i];
      up.u.ki.dwFlags = 0x0002; // KEYUP
      inputs.Add(up);
    }
    var arr = inputs.ToArray();
    SendChecked(arr);
  }

  public static bool IsDesktopActive() {
    IntPtr fg = GetForegroundWindow();
    if (fg == IntPtr.Zero) return false;
    var cb = new StringBuilder(128);
    GetClassName(fg, cb, 128);
    string cls = cb.ToString();
    return cls == "Progman" || cls == "WorkerW";
  }

  public static string FocusWindow(string appName, string title, uint ignorePid) {
    int[] rect;
    return FocusWindowWait(appName, title, ignorePid, 0, out rect);
  }

  public static string FocusWindowWait(string appName, string title, uint ignorePid, int waitMs, out int[] rectArr) {
    rectArr = null;
    IntPtr target = IntPtr.Zero;
    string matchedTitle = "";
    string appLow = (appName ?? "").ToLowerInvariant();
    string titleLow = (title ?? "").ToLowerInvariant();

    int elapsed = 0;
    while (true) {
      IntPtr foundByTitle = IntPtr.Zero;
      IntPtr foundByProc = IntPtr.Zero;
      string foundTitle = "";
      string foundProcTitle = "";

      EnumWindows((hwnd, lp) => {
        if (!IsWindowVisible(hwnd)) return true;
        var sb = new StringBuilder(256);
        GetWindowText(hwnd, sb, 256);
        string wTitle = sb.ToString();
        if (string.IsNullOrWhiteSpace(wTitle)) return true;
        uint pid;
        GetWindowThreadProcessId(hwnd, out pid);
        if (pid == ignorePid) return true;
        string pName = "";
        try { pName = Process.GetProcessById((int)pid).ProcessName; } catch {}

        if (!string.IsNullOrEmpty(titleLow) && wTitle.ToLowerInvariant().Contains(titleLow)) {
          foundByTitle = hwnd;
          foundTitle = wTitle;
          return false;
        }
        if (foundByProc == IntPtr.Zero && !string.IsNullOrEmpty(appLow) && pName.ToLowerInvariant().Contains(appLow)) {
          foundByProc = hwnd;
          foundProcTitle = wTitle;
        }
        return true;
      }, IntPtr.Zero);

      target = foundByTitle != IntPtr.Zero ? foundByTitle : foundByProc;
      matchedTitle = foundByTitle != IntPtr.Zero ? foundTitle : foundProcTitle;
      if (target != IntPtr.Zero || elapsed >= waitMs) break;
      Thread.Sleep(150);
      elapsed += 150;
    }

    if (target == IntPtr.Zero) return "";

    if (IsIconic(target)) ShowWindow(target, 9); // SW_RESTORE
    IntPtr fg = GetForegroundWindow();
    uint fgPid = 0;
    uint fgTid = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out fgPid) : 0;
    uint curTid = GetCurrentThreadId();
    if (fgTid != 0 && fgTid != curTid) AttachThreadInput(curTid, fgTid, true);
    BringWindowToTop(target);
    SetForegroundWindow(target);
    if (fgTid != 0 && fgTid != curTid) AttachThreadInput(curTid, fgTid, false);
    Thread.Sleep(160);

    RECT r;
    if (GetWindowRect(target, out r)) {
      rectArr = new int[] { r.Left, r.Top, r.Right, r.Bottom };
    }
    return matchedTitle;
  }
}
"@
[SayFlowInputReplay]::Init()
[Console]::WriteLine('{"ready":true}')
[Console]::Out.Flush()
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line -or $line.Trim() -eq 'QUIT') { break }
  if ([string]::IsNullOrWhiteSpace($line)) { continue }
  $id = ""
  try {
    $cmd = $line | ConvertFrom-Json
    $id = [string]$cmd.id
    $detail = ""
    switch ([string]$cmd.op) {
      "cursor_pos" {
        $pt = [SayFlowInputReplay]::CursorPos()
        $out = @{ id = $id; ok = $true; x = $pt[0]; y = $pt[1] } | ConvertTo-Json -Compress
        [Console]::WriteLine($out)
        [Console]::Out.Flush()
        continue
      }
      "move_cursor" {
        [SayFlowInputReplay]::MoveTo([int]$cmd.x, [int]$cmd.y)
        $detail = "Restored cursor to $($cmd.x), $($cmd.y)"
      }
      "focus_window" {
        $matched = [SayFlowInputReplay]::FocusWindow([string]$cmd.appName, [string]$cmd.title, [uint32]$cmd.ignorePid)
        if ([string]::IsNullOrEmpty($matched)) {
          $detail = "Target window not found (continuing)"
        } else {
          $detail = "Focused $matched"
        }
      }
      "mouse_click" {
        $tx = [int]$cmd.x
        $ty = [int]$cmd.y
        $isDesktop = [bool]$cmd.isDesktop -or ([string]::IsNullOrEmpty([string]$cmd.appName) -and [string]::IsNullOrEmpty([string]$cmd.title))
        if ($isDesktop) {
          if (-not [SayFlowInputReplay]::IsDesktopActive()) {
            $shellApp = New-Object -ComObject Shell.Application
            $shellApp.MinimizeAll()
            Start-Sleep -Milliseconds 260
          }
        } elseif (-not [string]::IsNullOrEmpty([string]$cmd.title) -or -not [string]::IsNullOrEmpty([string]$cmd.appName)) {
          $rect = $null
          $matched = [SayFlowInputReplay]::FocusWindowWait([string]$cmd.appName, [string]$cmd.title, [uint32]$cmd.ignorePid, 2200, [ref]$rect)
          if ($null -ne $rect -and [bool]$cmd.hasRect) {
            $fromRight = [int]$cmd.fromRight
            $relX = [int]$cmd.relX
            $relY = [int]$cmd.relY
            if ($fromRight -ge 0 -and $fromRight -le 160 -and $relY -ge 0 -and $relY -le 60) {
              $tx = $rect[2] - $fromRight
              $ty = $rect[1] + $relY
            } else {
              $tx = $rect[0] + $relX
              $ty = $rect[1] + $relY
            }
          }
        }
        [SayFlowInputReplay]::Click($tx, $ty, [string]$cmd.button, [int]$cmd.clicks)
        $detail = if ([int]$cmd.clicks -ge 2) { "Double-clicked at $tx, $ty" } else { "Clicked $($cmd.button) at $tx, $ty" }
      }
      "mouse_drag" {
        [SayFlowInputReplay]::Drag([int]$cmd.fromX, [int]$cmd.fromY, [int]$cmd.toX, [int]$cmd.toY)
        $detail = "Dragged ($($cmd.fromX), $($cmd.fromY)) -> ($($cmd.toX), $($cmd.toY))"
      }
      "mouse_scroll" {
        [SayFlowInputReplay]::Scroll([int]$cmd.x, [int]$cmd.y, [int]$cmd.delta)
        $detail = "Scrolled at $($cmd.x), $($cmd.y)"
      }
      "key_type" {
        [SayFlowInputReplay]::TypeText([string]$cmd.text)
        $preview = [string]$cmd.text
        if ($preview.Length -gt 28) { $preview = $preview.Substring(0, 28) + "..." }
        $detail = "Typed '$preview'"
      }
      "key_combo" {
        [uint16[]]$vks = @($cmd.vks | ForEach-Object { [uint16]$_ })
        [SayFlowInputReplay]::KeyCombo($vks)
        $detail = "Pressed $($cmd.label)"
      }
      default {
        throw "Unknown op: $($cmd.op)"
      }
    }
    $res = @{ id = $id; ok = $true; detail = $detail } | ConvertTo-Json -Compress
    [Console]::WriteLine($res)
    [Console]::Out.Flush()
  } catch {
    $errRes = @{ id = $id; ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
    [Console]::WriteLine($errRes)
    [Console]::Out.Flush()
  }
}
`

const VK_NAME_BY_CODE = new Map([
  [0x08, 'Backspace'],
  [0x09, 'Tab'],
  [0x0d, 'Enter'],
  [0x1b, 'Escape'],
  [0x20, 'Space'],
  [0x21, 'PageUp'],
  [0x22, 'PageDown'],
  [0x23, 'End'],
  [0x24, 'Home'],
  [0x25, 'Left'],
  [0x26, 'Up'],
  [0x27, 'Right'],
  [0x28, 'Down'],
  [0x2d, 'Insert'],
  [0x2e, 'Delete'],
])

for (let i = 1; i <= 12; i += 1) {
  VK_NAME_BY_CODE.set(0x6f + i, `F${i}`)
}

const KEY_CODE_BY_NAME = new Map([
  ['ctrl', 0x11],
  ['control', 0x11],
  ['shift', 0x10],
  ['alt', 0x12],
  ['win', 0x5b],
  ['meta', 0x5b],
  ['backspace', 0x08],
  ['tab', 0x09],
  ['enter', 0x0d],
  ['return', 0x0d],
  ['escape', 0x1b],
  ['esc', 0x1b],
  ['space', 0x20],
  ['pageup', 0x21],
  ['pagedown', 0x22],
  ['end', 0x23],
  ['home', 0x24],
  ['left', 0x25],
  ['up', 0x26],
  ['right', 0x27],
  ['down', 0x28],
  ['insert', 0x2d],
  ['delete', 0x2e],
  ['del', 0x2e],
])

for (let i = 1; i <= 12; i += 1) {
  KEY_CODE_BY_NAME.set(`f${i}`, 0x6f + i)
}
for (let c = 65; c <= 90; c += 1) {
  KEY_CODE_BY_NAME.set(String.fromCharCode(c).toLowerCase(), c)
}
for (let d = 48; d <= 57; d += 1) {
  KEY_CODE_BY_NAME.set(String.fromCharCode(d), d)
}

function getKeyLabel(vk) {
  if (VK_NAME_BY_CODE.has(vk)) return VK_NAME_BY_CODE.get(vk)
  if (vk >= 0x41 && vk <= 0x5a) return String.fromCharCode(vk)
  if (vk >= 0x30 && vk <= 0x39) return String.fromCharCode(vk)
  return `Key(${vk})`
}

function isRiskyCombo(keys) {
  const joined = keys.join('+').toLowerCase()
  return (
    joined === 'delete' ||
    joined === 'shift+delete' ||
    joined === 'alt+f4' ||
    joined === 'ctrl+w'
  )
}

function keysToVks(keys) {
  const vks = []
  for (const key of keys) {
    const code = KEY_CODE_BY_NAME.get(String(key).toLowerCase())
    if (code) vks.push(code)
  }
  return vks
}

function formatAppLabel(appName, title) {
  const shortTitle = (title || '').trim()
  if (shortTitle && shortTitle.length <= 32) return shortTitle
  if (appName) return appName
  return shortTitle.slice(0, 32) || 'Desktop'
}

function spawnPowerShellScript(scriptText, label = 'worker') {
  const scriptPath = path.join(
    os.tmpdir(),
    `sayflow-${label}-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.ps1`
  )
  fs.writeFileSync(scriptPath, scriptText, 'utf8')
  const child = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-OutputFormat',
      'Text',
      '-STA',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      scriptPath,
    ],
    {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    }
  )
  child.once('exit', () => {
    fs.promises.unlink(scriptPath).catch(() => {})
  })
  return child
}

/**
 * Start capturing real global mouse, keyboard, and active window events on Windows.
 * Coalesces typed characters, double-clicks, drags, and scroll bursts into clean SayFlow steps.
 */
export function startInputCapture({ ignorePid = process.pid, getElapsed, onStep, onError }) {
  if (process.platform !== 'win32') {
    onError?.(new Error('Global desktop input capture currently supports Windows only.'))
    return { flush: () => {}, stop: () => {} }
  }

  const script = CAPTURE_CSHARP.replace('__IGNORE_PID__', String(ignorePid >>> 0))
  const child = spawnPowerShellScript(script, 'capture')
  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity })

  let stopped = false
  let collectFlushed = null
  let pendingText = ''
  let pendingTextMeta = null
  let textTimer = null

  let pendingClick = null
  let clickTimer = null

  let pendingScroll = null
  let scrollTimer = null

  let lastWindowKey = ''

  const emitStep = (step) => {
    if (stopped) return
    const fullStep = {
      ...step,
      time: getElapsed ? getElapsed() : '00:00:00',
    }
    if (collectFlushed) {
      collectFlushed.push(fullStep)
      return
    }
    onStep?.(fullStep)
  }

  const flushText = () => {
    if (textTimer) {
      clearTimeout(textTimer)
      textTimer = null
    }
    if (!pendingText) return
    const text = pendingText
    const meta = pendingTextMeta || {}
    pendingText = ''
    pendingTextMeta = null
    const preview = text.length > 26 ? `${text.slice(0, 26)}…` : text
    emitStep({
      id: `type-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'type',
      before: 'Type ',
      target: preview,
      after: '',
      risky: false,
      riskReason: '',
      action: {
        type: 'key_type',
        text,
        appName: meta.appName || '',
        title: meta.title || '',
      },
    })
  }

  const flushClick = () => {
    if (clickTimer) {
      clearTimeout(clickTimer)
      clickTimer = null
    }
    if (!pendingClick) return
    const c = pendingClick
    pendingClick = null
    const isDouble = c.clicks >= 2
    const where = c.isDesktop ? 'Desktop' : formatAppLabel(c.appName, c.title)
    emitStep({
      id: `clk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'click',
      before: isDouble ? 'Double-click ' : c.button === 'right' ? 'Right-click ' : 'Click ',
      target: `${c.x}, ${c.y}`,
      after: where ? ` in ${where}` : '',
      risky: false,
      riskReason: '',
      action: {
        type: 'mouse_click',
        x: c.x,
        y: c.y,
        button: c.button,
        clicks: c.clicks,
        appName: c.appName || '',
        title: c.title || '',
        isDesktop: Boolean(c.isDesktop),
        hasRect: Boolean(c.hasRect),
        relX: c.relX ?? 0,
        relY: c.relY ?? 0,
        fromRight: c.fromRight ?? 0,
      },
    })
  }

  const flushScroll = () => {
    if (scrollTimer) {
      clearTimeout(scrollTimer)
      scrollTimer = null
    }
    if (!pendingScroll) return
    const s = pendingScroll
    pendingScroll = null
    const direction = s.delta > 0 ? 'Scroll up ' : 'Scroll down '
    const where = formatAppLabel(s.appName, s.title)
    emitStep({
      id: `scr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'scroll',
      before: direction,
      target: where || `${s.x}, ${s.y}`,
      after: '',
      risky: false,
      riskReason: '',
      action: {
        type: 'mouse_scroll',
        x: s.x,
        y: s.y,
        delta: s.delta,
        appName: s.appName || '',
        title: s.title || '',
      },
    })
  }

  const flushAll = () => {
    flushText()
    flushClick()
    flushScroll()
  }

  rl.on('line', (line) => {
    if (!line || stopped) return
    let evt
    try {
      evt = JSON.parse(line)
    } catch {
      return
    }

    if (evt.kind === 'ready') return

    if (evt.kind === 'window') {
      const key = `${evt.appName}::${evt.title}`
      if (key === lastWindowKey) return
      lastWindowKey = key
      flushAll()
      emitStep({
        id: `win-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'window',
        before: 'Focus ',
        target: formatAppLabel(evt.appName, evt.title),
        after: '',
        risky: false,
        riskReason: '',
        action: {
          type: 'focus_window',
          appName: evt.appName || '',
          title: evt.title || '',
        },
      })
      return
    }

    if (evt.kind === 'click') {
      flushText()
      flushScroll()
      if (
        pendingClick &&
        pendingClick.button === 'left' &&
        evt.button === 'left' &&
        Math.hypot(evt.x - pendingClick.x, evt.y - pendingClick.y) <= 8
      ) {
        pendingClick.clicks = 2
        flushClick()
        return
      }
      flushClick()
      pendingClick = { ...evt, clicks: 1 }
      clickTimer = setTimeout(flushClick, 260)
      return
    }

    if (evt.kind === 'drag') {
      flushAll()
      const where = formatAppLabel(evt.appName, evt.title)
      emitStep({
        id: `drg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'drag',
        before: 'Drag ',
        target: `${evt.fromX},${evt.fromY} → ${evt.toX},${evt.toY}`,
        after: where ? ` in ${where}` : '',
        risky: false,
        riskReason: '',
        action: {
          type: 'mouse_drag',
          fromX: evt.fromX,
          fromY: evt.fromY,
          toX: evt.toX,
          toY: evt.toY,
          appName: evt.appName || '',
          title: evt.title || '',
        },
      })
      return
    }

    if (evt.kind === 'scroll') {
      flushText()
      flushClick()
      if (pendingScroll && Math.sign(pendingScroll.delta) === Math.sign(evt.delta)) {
        pendingScroll.delta += evt.delta
      } else {
        flushScroll()
        pendingScroll = { ...evt }
      }
      if (scrollTimer) clearTimeout(scrollTimer)
      scrollTimer = setTimeout(flushScroll, 340)
      return
    }

    if (evt.kind === 'key') {
      flushClick()
      flushScroll()
      const hasModifier = evt.ctrl || evt.alt || evt.win
      const isPrintable = Boolean(evt.text) && !hasModifier && evt.vk !== 0x08 && evt.vk !== 0x09 && evt.vk !== 0x0d && evt.vk !== 0x1b

      if (isPrintable) {
        if (pendingTextMeta && pendingTextMeta.appName !== evt.appName) {
          flushText()
        }
        pendingText += evt.text
        pendingTextMeta = { appName: evt.appName, title: evt.title }
        if (textTimer) clearTimeout(textTimer)
        textTimer = setTimeout(flushText, 550)
        return
      }

      if (evt.vk === 0x08 && !hasModifier && pendingText.length > 0) {
        pendingText = pendingText.slice(0, -1)
        if (textTimer) clearTimeout(textTimer)
        textTimer = setTimeout(flushText, 550)
        return
      }

      flushText()
      const keys = []
      if (evt.ctrl) keys.push('Ctrl')
      if (evt.alt) keys.push('Alt')
      if (evt.shift) keys.push('Shift')
      if (evt.win) keys.push('Win')
      keys.push(getKeyLabel(evt.vk))

      const comboLabel = keys.join('+')
      const risky = isRiskyCombo(keys)
      emitStep({
        id: `key-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'hotkey',
        before: 'Press ',
        target: comboLabel,
        after: '',
        risky,
        riskReason: risky ? `Shortcut ${comboLabel} may close or delete items` : '',
        action: {
          type: 'key_combo',
          keys,
          vks: [
            ...(evt.ctrl ? [0x11] : []),
            ...(evt.alt ? [0x12] : []),
            ...(evt.shift ? [0x10] : []),
            ...(evt.win ? [0x5b] : []),
            evt.vk,
          ],
          label: comboLabel,
          appName: evt.appName || '',
          title: evt.title || '',
        },
      })
    }
  })

  let stderrBuffer = ''
  child.stderr.on('data', (chunk) => {
    stderrBuffer += chunk.toString()
  })

  child.on('exit', (code) => {
    rl.close()
    const cleanErr = stderrBuffer.replace(/#< CLIXML[\s\S]*?<\/Objs>/g, '').trim()
    if (code && cleanErr && !stopped) {
      onError?.(new Error(cleanErr))
    }
  })

  const flushAndCollect = () => {
    const flushed = []
    collectFlushed = flushed
    try {
      flushAll()
    } finally {
      collectFlushed = null
    }
    return flushed
  }

  const stop = () => {
    if (stopped) return []
    const flushed = flushAndCollect()
    stopped = true
    try {
      child.stdin.write('QUIT\n')
      child.stdin.end()
    } catch {
      // ignore pipe close errors
    }
    setTimeout(() => {
      if (!child.killed) {
        try {
          child.kill()
        } catch {
          // ignore
        }
      }
    }, 300)
    return flushed
  }

  return { flush: flushAndCollect, stop }
}

let replayWorker = null
let replayPending = new Map()
let replaySeq = 0

function resetReplayWorker() {
  if (replayWorker) {
    try {
      replayWorker.kill()
    } catch {
      // ignore
    }
    replayWorker = null
  }
  for (const [, pending] of replayPending) {
    pending.reject(new Error('Desktop replay worker stopped'))
  }
  replayPending.clear()
}

function ensureReplayWorker() {
  if (process.platform !== 'win32') {
    return Promise.reject(new Error('Desktop input replay currently supports Windows only.'))
  }
  if (replayWorker && replayWorker.ready) {
    return Promise.resolve(replayWorker)
  }
  if (replayWorker && replayWorker.readyPromise) {
    return replayWorker.readyPromise
  }

  const child = spawnPowerShellScript(REPLAY_CSHARP, 'replay')
  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity })
  const state = { child, rl, ready: false, readyPromise: null }

  state.readyPromise = new Promise((resolve, reject) => {
    let stderrBuffer = ''
    let settled = false
    const failOnce = (err) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resetReplayWorker()
      reject(err)
    }

    const timer = setTimeout(() => {
      const cleanErr = stderrBuffer.replace(/#< CLIXML[\s\S]*?<\/Objs>/g, '').trim()
      failOnce(new Error(cleanErr || 'Timed out initializing desktop replay helper'))
    }, 15000)

    rl.on('line', (line) => {
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        return
      }
      if (msg.ready) {
        settled = true
        clearTimeout(timer)
        state.ready = true
        resolve(state)
        return
      }
      const pending = replayPending.get(msg.id)
      if (!pending) return
      replayPending.delete(msg.id)
      if (msg.ok) pending.resolve(msg)
      else pending.reject(new Error(msg.error || 'Desktop replay failed'))
    })

    child.stderr.on('data', (chunk) => {
      stderrBuffer += chunk.toString()
    })

    child.on('exit', (code) => {
      rl.close()
      if (!state.ready) {
        const cleanErr = stderrBuffer.replace(/#< CLIXML[\s\S]*?<\/Objs>/g, '').trim()
        failOnce(new Error(cleanErr || `Desktop replay helper exited with code ${code}`))
      } else if (replayWorker === state) {
        resetReplayWorker()
      }
    })
  })

  replayWorker = state
  return state.readyPromise
}

async function sendReplayCommand(payload) {
  const worker = await ensureReplayWorker()
  const id = `cmd-${++replaySeq}`
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      replayPending.delete(id)
      reject(new Error(`Desktop command timed out: ${payload.op}`))
    }, 10000)

    replayPending.set(id, {
      resolve: (res) => {
        clearTimeout(timeout)
        resolve(res)
      },
      reject: (err) => {
        clearTimeout(timeout)
        reject(err)
      },
    })

    worker.child.stdin.write(`${JSON.stringify({ ...payload, id })}\n`)
  })
}

export async function getDesktopCursorPos() {
  if (process.platform !== 'win32') return null
  const res = await sendReplayCommand({ op: 'cursor_pos' })
  return { x: res.x, y: res.y }
}

export async function restoreDesktopCursor(x, y) {
  if (process.platform !== 'win32') return
  await sendReplayCommand({ op: 'move_cursor', x, y })
}

export async function replayDesktopAction(action, ignorePid = process.pid) {
  if (!action) return 'Completed step'
  switch (action.type) {
    case 'focus_window': {
      const res = await sendReplayCommand({
        op: 'focus_window',
        appName: action.appName || '',
        title: action.title || '',
        ignorePid: ignorePid >>> 0,
      })
      return res.detail
    }
    case 'mouse_click': {
      const res = await sendReplayCommand({
        op: 'mouse_click',
        x: Math.round(action.x ?? 0),
        y: Math.round(action.y ?? 0),
        button: action.button || 'left',
        clicks: action.clicks || 1,
        appName: action.appName || '',
        title: action.title || '',
        isDesktop: Boolean(action.isDesktop),
        hasRect: Boolean(action.hasRect),
        relX: Math.round(action.relX ?? 0),
        relY: Math.round(action.relY ?? 0),
        fromRight: Math.round(action.fromRight ?? 0),
        ignorePid: ignorePid >>> 0,
      })
      return res.detail
    }
    case 'mouse_drag': {
      const res = await sendReplayCommand({
        op: 'mouse_drag',
        fromX: Math.round(action.fromX ?? 0),
        fromY: Math.round(action.fromY ?? 0),
        toX: Math.round(action.toX ?? 0),
        toY: Math.round(action.toY ?? 0),
      })
      return res.detail
    }
    case 'mouse_scroll': {
      const res = await sendReplayCommand({
        op: 'mouse_scroll',
        x: Math.round(action.x ?? 0),
        y: Math.round(action.y ?? 0),
        delta: Math.round(action.delta ?? -120),
      })
      return res.detail
    }
    case 'key_type': {
      const res = await sendReplayCommand({
        op: 'key_type',
        text: action.text ?? '',
      })
      return res.detail
    }
    case 'key_combo': {
      const vks = Array.isArray(action.vks) && action.vks.length > 0
        ? action.vks
        : keysToVks(action.keys ?? [])
      if (vks.length === 0) {
        throw new Error(`Unsupported key combo: ${action.label || (action.keys ?? []).join('+')}`)
      }
      const res = await sendReplayCommand({
        op: 'key_combo',
        vks,
        label: action.label || (action.keys ?? []).join('+'),
      })
      return res.detail
    }
    default:
      return 'Completed step'
  }
}

export function shutdownDesktopBridge() {
  if (replayWorker) {
    try {
      replayWorker.child.stdin.write('QUIT\n')
      replayWorker.child.stdin.end()
    } catch {
      // ignore
    }
  }
  resetReplayWorker()
}
