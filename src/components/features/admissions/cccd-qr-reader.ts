/**
 * Local-only QR decoding. Native detector first, then a lazily loaded
 * JS decoder. No network calls or persistence of identity data.
 */
type NativeDetector = {
  detect(source: HTMLImageElement | HTMLCanvasElement): Promise<Array<{ rawValue?: string }>>;
};
type NativeDetectorConstructor = new (options: { formats: string[] }) => NativeDetector;

export async function readCccdQrImage(
  dataUrl: string,
  accepts: (value: string) => boolean,
): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const image = await new Promise<HTMLImageElement | null>((resolve) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => resolve(null);
    element.src = dataUrl;
  });
  if (!image || !image.naturalWidth || !image.naturalHeight) return null;

  const Detector = (window as Window & { BarcodeDetector?: NativeDetectorConstructor }).BarcodeDetector;
  if (Detector) {
    try {
      const detector = new Detector({ formats: ['qr_code'] });
      const matches = await detector.detect(image);
      const valid = matches.find((match) => match.rawValue && accepts(match.rawValue));
      if (valid?.rawValue) return valid.rawValue;
    } catch {
      // Native support varies by device, even when the constructor exists.
    }
  }

  try {
    const { default: jsQR } = await import('jsqr');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    const scan = (x: number, y: number, sw: number, sh: number, edge: number, turn = false) => {
      const scale = Math.min(edge / Math.max(sw, sh), 2);
      const dw = Math.max(1, Math.round(sw * scale));
      const dh = Math.max(1, Math.round(sh * scale));
      canvas.width = turn ? dh : dw;
      canvas.height = turn ? dw : dh;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (turn) {
        context.translate(dh, 0);
        context.rotate(Math.PI / 2);
      }
      context.drawImage(image, x, y, sw, sh, 0, 0, dw, dh);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' });
      return result?.data && accepts(result.data) ? result.data : null;
    };
    // jsQR handles arbitrary QR orientations. Try a second rendered
    // orientation and several bounded resolutions for difficult photos.
    for (const size of [1200, 2000, 800]) {
      const result = scan(0, 0, w, h, size);
      if (result) return result;
    }
    // On full-card photos the QR may occupy a small corner. Overlapping
    // crops preserve more QR pixels without allocating a full-size canvas.
    const cw = Math.ceil(w * 0.65);
    const ch = Math.ceil(h * 0.65);
    for (const [x, y] of [[w - cw, 0], [0, 0], [w - cw, h - ch], [0, h - ch]]) {
      const result = scan(x, y, cw, ch, 1500);
      if (result) return result;
    }
    return scan(0, 0, w, h, 1600, true);
  } catch {
    return null;
  }
}
