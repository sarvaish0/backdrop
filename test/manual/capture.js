'use strict';
// Takes a picture of one window's own content, such as the desktop layer, without what is in front of it.
const { nativeImage } = require('electron');
const koffi = require('koffi');
const w = require('../../src/main/win32');

function captureWindow(hwnd) {
  const user32 = koffi.load('user32.dll');
  const gdi32 = koffi.load('gdi32.dll');
  const GetDC = user32.func('intptr_t __stdcall GetDC(intptr_t h)');
  const ReleaseDC = user32.func('int __stdcall ReleaseDC(intptr_t h, intptr_t dc)');
  const PrintWindow = user32.func('int __stdcall PrintWindow(intptr_t h, intptr_t dc, uint32 flags)');
  const CreateCompatibleDC = gdi32.func('intptr_t __stdcall CreateCompatibleDC(intptr_t dc)');
  const CreateCompatibleBitmap = gdi32.func('intptr_t __stdcall CreateCompatibleBitmap(intptr_t dc, int w, int h)');
  const SelectObject = gdi32.func('intptr_t __stdcall SelectObject(intptr_t dc, intptr_t o)');
  const GetDIBits = gdi32.func('int __stdcall GetDIBits(intptr_t dc, intptr_t bmp, uint32 start, uint32 lines, void *bits, void *info, uint32 usage)');
  const DeleteObject = gdi32.func('int __stdcall DeleteObject(intptr_t o)');
  const DeleteDC = gdi32.func('int __stdcall DeleteDC(intptr_t dc)');

  const { width, height } = w.getWindowRect(hwnd);
  const screenDc = GetDC(0);
  const dc = CreateCompatibleDC(screenDc);
  const bmp = CreateCompatibleBitmap(screenDc, width, height);
  const old = SelectObject(dc, bmp);
  const printed = PrintWindow(hwnd, dc, 2);
  SelectObject(dc, old);

  const info = Buffer.alloc(44);
  info.writeUInt32LE(40, 0);
  info.writeInt32LE(width, 4);
  info.writeInt32LE(-height, 8);
  info.writeUInt16LE(1, 12);
  info.writeUInt16LE(32, 14);
  const bits = Buffer.alloc(width * height * 4);
  GetDIBits(dc, bmp, 0, height, bits, info, 0);
  DeleteObject(bmp);
  DeleteDC(dc);
  ReleaseDC(0, screenDc);
  for (let i = 3; i < bits.length; i += 4) bits[i] = 255;
  return { printed, width, height, bits, image: nativeImage.createFromBitmap(bits, { width, height }) };
}

module.exports = { captureWindow };
