import { afterEach, describe, expect, it, vi } from 'vitest';
import { readCccdQrImage } from '@/components/features/admissions/cccd-qr-reader';
import { parseCccdQrPayload } from '@/components/features/admissions/admissions-domain';

// Synthetic identity payload only; no real citizen data.
// QR matrix generated independently using Python qrcode (error correction M).
const payload = '000000000001||NGUYEN VAN MAU|01012000|Nam|DIA CHI MAU|01012024';
const matrix = `00000000000000000000000000000000000000000
00000000000000000000000000000000000000000
00000000000000000000000000000000000000000
00000000000000000000000000000000000000000
00001111111010111010000011110011111110000
00001000001011111110011010010010000010000
00001011101000101100001100001010111010000
00001011101010101100110010011010111010000
00001011101000011001011001011010111010000
00001000001000101100111110001010000010000
00001111111010101010101010101011111110000
00000000000011100010010010010000000000000
00001011011100100000001100011010010110000
00001000110001111010111101010111001110000
00001101011011101000111010011100010010000
00001000110000111100000010100110100000000
00000010001001001001111101101101010000000
00001011010011000111011001011001010100000
00001010011100111000100111000100101100000
00000010000101000010000011000000101000000
00000100011010111010111110111011101010000
00000000010011001100000110110010100010000
00001101011101111111101010001001001000000
00000111010100011000010000110110010010000
00001101101100010010010100000001011100000
00001010010001010000010011000010001110000
00000011111010001100101011110010010010000
00000100110011110110100100001100100110000
00001000101000011101011001111111110110000
00000000000010100110110001101000110100000
00001111111010101110000110111010100100000
00001000001011011011100001001000101100000
00001011101001010111100110111111101010000
00001011101011000001101000100101000010000
00001011101010001001001011101111001000000
00001000001000110110010010101100010010000
00001111111011001110101010010000111000000
00000000000000000000000000000000000000000
00000000000000000000000000000000000000000
00000000000000000000000000000000000000000
00000000000000000000000000000000000000000`.split('\n');
const accepts = (value: string) => parseCccdQrPayload(value) !== null;

function fixture(orientation = 0) {
  const side = matrix.length;
  const scale = 5;
  const width = side * scale;
  const data = new Uint8ClampedArray(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const row = Math.floor(y / scale);
      const col = Math.floor(x / scale);
      const bit = orientation === 90 ? matrix[side - 1 - col][row]
        : orientation === 180 ? matrix[side - 1 - row][side - 1 - col]
        : orientation === 270 ? matrix[col][side - 1 - row] : matrix[row][col];
      const shade = bit === '1' ? 0 : 255;
      const offset = (y * width + x) * 4;
      data.set([shade, shade, shade, 255], offset);
    }
  }
  return { data, width, height: width };
}
function browserMock(orientation = 0, detect?: () => Promise<Array<{ rawValue?: string }>>) {
  const canvasContext = {
    fillRect: vi.fn(), drawImage: vi.fn(), translate: vi.fn(), rotate: vi.fn(),
    getImageData: vi.fn(() => fixture(orientation)),
  };
  class ImageStub {
    naturalWidth = 205;
    naturalHeight = 205;
    onload?: () => void;
    set src(_value: string) { this.onload?.(); }
  }
  vi.stubGlobal('Image', ImageStub);
  vi.stubGlobal('window', detect ? { BarcodeDetector: class { detect = detect; } } : {});
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => canvasContext }) });
  return canvasContext;
}

afterEach(() => vi.unstubAllGlobals());

describe('local CCCD QR image reader', () => {
  it('uses a valid native result before loading the canvas fallback', async () => {
    const context = browserMock(0, async () => [{ rawValue: payload }]);
    expect(await readCccdQrImage('data:image/png;base64,fixture', accepts)).toBe(payload);
    expect(context.getImageData).not.toHaveBeenCalled();
  });
  it.each([0, 90, 180, 270])('decodes synthetic QR pixels at %s degrees without native detector', async (orientation) => {
    browserMock(orientation);
    expect(await readCccdQrImage('data:image/png;base64,fixture', accepts)).toBe(payload);
  });
  it('falls back to actual jsQR when native detection fails', async () => {
    browserMock(0, async () => { throw new Error('Native detector unavailable'); });
    expect(await readCccdQrImage('data:image/png;base64,fixture', accepts)).toBe(payload);
  });
  it('ignores unrelated native QR values and tries the valid image payload', async () => {
    browserMock(0, async () => [{ rawValue: 'https://example.com' }]);
    expect(await readCccdQrImage('data:image/png;base64,fixture', accepts)).toBe(payload);
  });
});
