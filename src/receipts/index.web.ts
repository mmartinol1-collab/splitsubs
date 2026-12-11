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
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('spa+eng');
  try {
    const result = await worker.recognize(uri);
    const text = result.data.text ?? '';
    return { text, ...parseReceiptText(text) };
  } finally {
    await worker.terminate();
  }
}

function openWebCamera(): Promise<ImagePicker.ImagePickerResult> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.position = 'fixed';
    input.style.left = '-10000px';
    input.onchange = () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) { resolve({ canceled: true, assets: null }); return; }
      resolve({ canceled: false, assets: [{
        uri: URL.createObjectURL(file), width: 0, height: 0,
        fileName: file.name, fileSize: file.size, mimeType: file.type,
        type: 'image', file,
      }] });
    };
    input.onerror = () => { input.remove(); reject(new Error('CAMERA_PICKER_FAILED')); };
    document.body.appendChild(input);
    input.click();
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
          try {
            const recognized = await recognizeReceipt(uri);
            return { uri, ...recognized, ocrAvailable: true, warnings: [...recognized.warnings, WEB_OCR_MESSAGE] };
          } catch {
            return { uri, text: '', items: [], ocrAvailable: true, warnings: ['No pudimos leer la boleta. Conservamos la foto: vuelve a intentarlo con buena luz o añade los consumos manualmente.'] };
          }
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
