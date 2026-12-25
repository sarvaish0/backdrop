'use strict';
// Thin wrappers over the Windows calls Backdrop needs. Window handles are plain numbers.
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const dwmapi = koffi.load('dwmapi.dll');

koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
koffi.struct('POINT', { x: 'int32', y: 'int32' });
koffi.struct('MONITORINFO', { cbSize: 'uint32', rcMonitor: 'RECT', rcWork: 'RECT', dwFlags: 'uint32' });
koffi.proto('int __stdcall EnumWindowsProc(intptr_t hwnd, intptr_t lParam)');

const f = {
  FindWindowW: user32.func('intptr_t __stdcall FindWindowW(str16 cls, str16 title)'),
  FindWindowExW: user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)'),
  EnumWindows: user32.func('int __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lParam)'),
  SendMessageTimeoutW: user32.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t hwnd, uint32 msg, intptr_t w, intptr_t l, uint32 flags, uint32 ms, _Out_ uintptr_t *result)'),
  GetWindowLongPtrW: user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int index)'),
  SetWindowLongPtrW: user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int index, intptr_t value)'),
  SetLayeredWindowAttributes: user32.func('int __stdcall SetLayeredWindowAttributes(intptr_t hwnd, uint32 key, uint8 alpha, uint32 flags)'),
  SetParent: user32.func('intptr_t __stdcall SetParent(intptr_t child, intptr_t parent)'),
  GetParent: user32.func('intptr_t __stdcall GetParent(intptr_t hwnd)'),
  GetWindow: user32.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint32 cmd)'),
  SetWindowPos: user32.func('int __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32 flags)'),
  ScreenToClient: user32.func('int __stdcall ScreenToClient(intptr_t hwnd, _Inout_ POINT *pt)'),
  GetCursorPos: user32.func('int __stdcall GetCursorPos(_Out_ POINT *pt)'),
  WindowFromPoint: user32.func('intptr_t __stdcall WindowFromPoint(POINT pt)'),
  GetAsyncKeyState: user32.func('int16 __stdcall GetAsyncKeyState(int key)'),
  GetSystemMetrics: user32.func('int __stdcall GetSystemMetrics(int index)'),
  GetWindowRect: user32.func('int __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *rect)'),
  GetClassNameW: user32.func('int __stdcall GetClassNameW(intptr_t hwnd, void *buf, int max)'),
  IsWindow: user32.func('int __stdcall IsWindow(intptr_t hwnd)'),
  IsWindowVisible: user32.func('int __stdcall IsWindowVisible(intptr_t hwnd)'),
  IsIconic: user32.func('int __stdcall IsIconic(intptr_t hwnd)'),
  IsZoomed: user32.func('int __stdcall IsZoomed(intptr_t hwnd)'),
  GetWindowThreadProcessId: user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32 *pid)'),
  MonitorFromWindow: user32.func('intptr_t __stdcall MonitorFromWindow(intptr_t hwnd, uint32 flags)'),
  GetMonitorInfoW: user32.func('int __stdcall GetMonitorInfoW(intptr_t monitor, _Inout_ MONITORINFO *info)'),
  DwmGetWindowAttribute: dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32 attr, _Out_ uint32 *value, uint32 size)'),
};

const GWL_STYLE = -16;
const GWL_EXSTYLE = -20;

const WS = {
  POPUP: 0x80000000, CHILD: 0x40000000, CAPTION: 0x00c00000,
  THICKFRAME: 0x00040000, SYSMENU: 0x00080000, MINIMIZEBOX: 0x00020000, MAXIMIZEBOX: 0x00010000,
};
const WS_EX = {
  TOOLWINDOW: 0x00000080, APPWINDOW: 0x00040000, LAYERED: 0x00080000,
  NOREDIRECTIONBITMAP: 0x00200000, NOACTIVATE: 0x08000000, TRANSPARENT: 0x00000020,
};
const SWP = { NOSIZE: 0x1, NOMOVE: 0x2, NOACTIVATE: 0x10, FRAMECHANGED: 0x20, SHOWWINDOW: 0x40 };

// JavaScript bit operators work on 32 bits, which is all these style values use.
const readLong = (hwnd, index) => Number(BigInt.asUintN(32, BigInt(f.GetWindowLongPtrW(hwnd, index))));
const changeBits = (value, add, remove) => ((value & ~remove) | add) >>> 0;

const toRect = (r) => ({ x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });

module.exports = {
  WS, WS_EX, SWP,
  handleOf: (browserWindow) => Number(browserWindow.getNativeWindowHandle().readBigUInt64LE(0)),
  findWindow: (cls) => Number(f.FindWindowW(cls, null)),
  findChild: (parent, cls, after = 0) => Number(f.FindWindowExW(parent, after, cls, null)),
  enumWindows() {
    const out = [];
    f.EnumWindows((hwnd) => { out.push(Number(hwnd)); return 1; }, 0);
    return out;
  },
  sendMessage: (hwnd, msg, w, l) => Number(f.SendMessageTimeoutW(hwnd, msg, w, l, 0, 1000, [0])) !== 0,
  getStyle: (hwnd) => readLong(hwnd, GWL_STYLE),
  getExStyle: (hwnd) => readLong(hwnd, GWL_EXSTYLE),
  changeStyle: (hwnd, add, remove) => f.SetWindowLongPtrW(hwnd, GWL_STYLE, changeBits(readLong(hwnd, GWL_STYLE), add, remove)),
  changeExStyle: (hwnd, add, remove) => f.SetWindowLongPtrW(hwnd, GWL_EXSTYLE, changeBits(readLong(hwnd, GWL_EXSTYLE), add, remove)),
  /** Opacity from 0 to 1, for windows with the LAYERED style. */
  setOpacity: (hwnd, opacity) => f.SetLayeredWindowAttributes(hwnd, 0, Math.round(opacity * 255), 2) !== 0,
  cursorPosition() {
    const pt = {};
    f.GetCursorPos(pt);
    return pt;
  },
  windowFromPoint: (x, y) => Number(f.WindowFromPoint({ x, y })),
  /** `clicked` is set if the button was pressed at any time since the last call. */
  leftButton() {
    const swapped = f.GetSystemMetrics(23) !== 0;
    const value = f.GetAsyncKeyState(swapped ? 2 : 1);
    return { down: (value & 0x8000) !== 0, clicked: (value & 1) !== 0 };
  },
  setParent: (child, parent) => Number(f.SetParent(child, parent)),
  getParent: (hwnd) => Number(f.GetParent(hwnd)),
  nextSibling: (hwnd) => Number(f.GetWindow(hwnd, 2)),
  setWindowPos: (hwnd, after, r, flags) => f.SetWindowPos(hwnd, after, r.x, r.y, r.width, r.height, flags) !== 0,
  screenToClient(hwnd, x, y) {
    const pt = { x, y };
    f.ScreenToClient(hwnd, pt);
    return pt;
  },
  getWindowRect(hwnd) {
    const r = {};
    return f.GetWindowRect(hwnd, r) ? toRect(r) : null;
  },
  className(hwnd) {
    const buf = Buffer.alloc(512);
    return buf.toString('utf16le', 0, f.GetClassNameW(hwnd, buf, 256) * 2);
  },
  processId(hwnd) {
    const pid = [0];
    f.GetWindowThreadProcessId(hwnd, pid);
    return pid[0];
  },
  isWindow: (hwnd) => f.IsWindow(hwnd) !== 0,
  isVisible: (hwnd) => f.IsWindowVisible(hwnd) !== 0,
  isMinimized: (hwnd) => f.IsIconic(hwnd) !== 0,
  isMaximized: (hwnd) => f.IsZoomed(hwnd) !== 0,
  // Cloaked windows are on another virtual desktop or suspended: "visible", but not on screen.
  isCloaked(hwnd) {
    const value = [0];
    return f.DwmGetWindowAttribute(hwnd, 14, value, 4) === 0 && value[0] !== 0;
  },
  monitorOf(hwnd) {
    const info = { cbSize: koffi.sizeof('MONITORINFO'), rcMonitor: {}, rcWork: {}, dwFlags: 0 };
    info.rcMonitor = { left: 0, top: 0, right: 0, bottom: 0 };
    info.rcWork = { left: 0, top: 0, right: 0, bottom: 0 };
    if (!f.GetMonitorInfoW(f.MonitorFromWindow(hwnd, 2), info)) return null;
    return { bounds: toRect(info.rcMonitor), workArea: toRect(info.rcWork) };
  },
};
