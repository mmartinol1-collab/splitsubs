import * as ImagePicker from 'expo-image-picker';
import type { CapturedReceipt } from './workflow';
import { parseReceiptText } from './parser';

export type { CapturedReceipt } from './workflow';
export type { ReceiptItem } from './parser';
export { parseReceiptText } from './parser';

// The existing store persists URI strings. Blob URLs disappear on reload, while
// full-resolution base64 photos can exhaust localStorage after one receipt.
// Keep a bounded, compressed copy inside the saved outing instead.
export const MAX_RECEIPT_DATA_URL_LENGTH = 250_000;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const PHOTO_ERROR = 'No pudimos preparar esta foto. Prueba con una imagen JPG o PNG más pequeña, o añade los consumos manualmente.';
const WEB_OCR_MESSAGE = 'Leímos la boleta en este navegador. Revisa y corrige cada plato e importe antes de continuar; la copia se reduce para ahorrar espacio.';

export const isReceiptOcrAvailable = () => true;

async function recognizeReceipt(uri: string) {
  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('spa+eng');
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    const first = await worker.recognize(uri);
    let text = first.data.text ?? '';
    let parsed = parseReceiptText(text);
    if (!parsed.items.length) {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1' });
      const second = await worker.recognize(uri);
      const secondText = second.data.text ?? '';
      const secondParsed = parseReceiptText(secondText);
      if (secondParsed.items.length > parsed.items.length) { text = secondText; parsed = secondParsed; }
    }
    return { text, ...parsed };
  } finally {
    await worker.terminate();
  }
}

function openWebCamera(): Promise<ImagePicker.ImagePickerResult> {
  return new Promise((resolve, reject) => {
    if (!navigator.mediaDevices?.getUserMedia) { reject(new Error('CAMERA_NOT_SUPPORTED')); return; }
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed', inset: '0', zIndex: '2147483647', background: '#11131d',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '18px',
    });
    const title = document.createElement('div');
    title.textContent = 'Fotografía la boleta';
    Object.assign(title.style, { color: '#fff', font: '700 20px system-ui', marginBottom: '12px' });
    const video = document.createElement('video');
    video.autoplay = true; video.playsInline = true; video.muted = true;
    Object.assign(video.style, { width: 'min(100%, 560px)', maxHeight: '72vh', objectFit: 'contain', borderRadius: '18px', background: '#000' });
    const actions = document.createElement('div');
    Object.assign(actions.style, { display: 'flex', gap: '12px', marginTop: '16px' });
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancelar';
    const take = document.createElement('button'); take.type = 'button'; take.textContent = 'Tomar foto';
    for (const button of [cancel, take]) Object.assign(button.style, { border: '0', borderRadius: '14px', padding: '13px 20px', font: '700 16px system-ui', cursor: 'pointer' });
    Object.assign(cancel.style, { background: '#ececf4', color: '#252638' });
    Object.assign(take.style, { background: '#6558e8', color: '#fff' });
    actions.append(cancel, take); overlay.append(title, video, actions); document.body.appendChild(overlay);
    let stream: MediaStream | null = null;
    const close = () => { stream?.getTracks().forEach(track => track.stop()); overlay.remove(); };
    cancel.onclick = () => { close(); resolve({ canceled: true, assets: null }); };
    take.onclick = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => {
        if (!blob) { close(); reject(new Error('CAMERA_CAPTURE_FAILED')); return; }
        const uri = URL.createObjectURL(blob);
        close();
        resolve({ canceled: false, assets: [{
          uri, width: canvas.width, height: canvas.height,
          fileName: `boleta-${Date.now()}.jpg`, fileSize: blob.size, mimeType: blob.type,
          type: 'image', file: new File([blob], `boleta-${Date.now()}.jpg`, { type: blob.type }),
        }] });
      }, 'image/jpeg', .92);
    };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(camera => { stream = camera; video.srcObject = camera; return video.play(); })
      .catch(error => { close(); reject(error); });
  });
}

function loadLocalImage(uri: string): Promise<HTMLImageElement> {
  // Only decode a photo supplied by the picker, never fetch remote receipt URLs.
  if (!/^(blob:|data:image\/(?:jpeg|png|webp|heic|heif|avif);)/i.test(uri)) return Promise.reject(new Error(PHOTO_ERROR));
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = setTimeout(() => finish(false), 15_000);
    const finish = (loaded: boolean) => {
      clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      if (loaded && image.naturalWidth > 0 && image.naturalHeight > 0) resolve(image);
      else reject(new Error(PHOTO_ERROR));
    };
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = uri;
  });
}

async function prepareReceipt(asset: ImagePicker.ImagePickerAsset): Promise<CapturedReceipt> {
  try {
    if (asset.type === 'video' || (asset.fileSize ?? 0) > MAX_SOURCE_BYTES) throw new Error(PHOTO_ERROR);
    const image = await loadLocalImage(asset.uri);
    // OCR needs more detail than the durable thumbnail stored with the outing.
    // Build a separate high-resolution, grayscale/contrast-enhanced copy first.
    const ocrCanvas = document.createElement('canvas');
    const ocrContext = ocrCanvas.getContext('2d');
    if (!ocrContext) throw new Error(PHOTO_ERROR);
    const ocrScale = Math.min(2, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
    ocrCanvas.width = Math.max(1, Math.round(image.naturalWidth * ocrScale));
    ocrCanvas.height = Math.max(1, Math.round(image.naturalHeight * ocrScale));
    ocrContext.fillStyle = '#ffffff';
    ocrContext.fillRect(0, 0, ocrCanvas.width, ocrCanvas.height);
    ocrContext.drawImage(image, 0, 0, ocrCanvas.width, ocrCanvas.height);
    try {
      const pixels = ocrContext.getImageData(0, 0, ocrCanvas.width, ocrCanvas.height);
      for (let index = 0; index < pixels.data.length; index += 4) {
        const gray = pixels.data[index] * .299 + pixels.data[index + 1] * .587 + pixels.data[index + 2] * .114;
        const contrasted = gray < 150 ? Math.max(0, (gray - 128) * 1.55 + 108) : Math.min(255, (gray - 128) * 1.25 + 158);
        pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = contrasted;
      }
      ocrContext.putImageData(pixels, 0, 0);
    } catch { /* Canvas pixel access may be unavailable; OCR the rendered copy. */ }
    let recognized: Awaited<ReturnType<typeof recognizeReceipt>>;
    try { recognized = await recognizeReceipt(ocrCanvas.toDataURL('image/jpeg', .94)); }
    catch { recognized = { text: '', items: [], warnings: ['No pudimos leer la boleta. Prueba con más luz, acerca la cámara o añade los consumos manualmente.'] }; }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error(PHOTO_ERROR);
    for (const maxSide of [1600, 1280, 1024]) {
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      // Preserve transparent PNG text on a white receipt background.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [.78, .60, .45, .32]) {
        const uri = canvas.toDataURL('image/jpeg', quality);
        if (uri.startsWith('data:image/jpeg;base64,') && uri.length <= MAX_RECEIPT_DATA_URL_LENGTH) {
          return { uri, ...recognized, ocrAvailable: true, warnings: [...recognized.warnings, WEB_OCR_MESSAGE] };
        }
      }
    }
    throw new Error(PHOTO_ERROR);
  } catch {
    throw new Error(PHOTO_ERROR);
  } finally {
    // Expo's web picker creates this URL. We have copied the image or rejected it.
    if (asset.uri.startsWith('blob:')) URL.revokeObjectURL(asset.uri);
  }
}

export async function captureReceipt(source: 'camera' | 'library'): Promise<CapturedReceipt | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], allowsEditing: false, allowsMultipleSelection: false,
    cameraType: ImagePicker.CameraType.back, exif: false, base64: false,
  };
  let result: ImagePicker.ImagePickerResult;
  try {
    // Keep this call in the initiating click's stack. Awaiting a permission
    // request first can cause Safari to block the file/camera dialog.
    result = source === 'camera' && typeof window !== 'undefined'
      ? await openWebCamera()
      : await ImagePicker.launchImageLibraryAsync(options);
  } catch {
    throw new Error('No pudimos abrir la cámara o la galería. Intenta de nuevo o añade los consumos manualmente.');
  }
  if (result.canceled || !result.assets?.[0]) return null;
  return prepareReceipt(result.assets[0]);
}

export async function recoverPendingReceipt(): Promise<CapturedReceipt | null> {
  // Browser capture does not recreate an Android activity.
  return null;
}
