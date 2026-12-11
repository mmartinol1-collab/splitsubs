import * as ImagePicker from 'expo-image-picker';
import type { CapturedReceipt } from './workflow';

export type { CapturedReceipt } from './workflow';
export type { ReceiptItem } from './parser';
export { parseReceiptText } from './parser';

// The existing store persists URI strings. Blob URLs disappear on reload, while
// full-resolution base64 photos can exhaust localStorage after one receipt.
// Keep a bounded, compressed copy inside the saved outing instead.
export const MAX_RECEIPT_DATA_URL_LENGTH = 250_000;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const PHOTO_ERROR = 'No pudimos preparar esta foto. Prueba con una imagen JPG o PNG más pequeña, o añade los consumos manualmente.';
const WEB_OCR_MESSAGE = 'La foto se adjunta a esta salida y se guardará en este navegador al guardar la cuenta. Esta versión web todavía no reconoce los platos: añade sus nombres e importes manualmente. Conserva la foto original; la copia se reduce para ahorrar espacio.';

export const isReceiptOcrAvailable = () => false;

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
          return { uri, text: '', items: [], ocrAvailable: false, warnings: [WEB_OCR_MESSAGE] };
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
    result = await (source === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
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
