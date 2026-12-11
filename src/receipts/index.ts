import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { readCapturedReceipt } from './workflow';
import type { CapturedReceipt, ReceiptRecognizer } from './workflow';

export type { CapturedReceipt } from './workflow';
export type { ReceiptItem } from './parser';
export { parseReceiptText } from './parser';

const webRecognizer: ReceiptRecognizer = {
  async recognize(uri: string) {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('spa+eng');
    try {
      const result = await worker.recognize(uri);
      return { text: result.data.text ?? '' };
    } finally {
      await worker.terminate();
    }
  },
};

const getRecognizer = (): ReceiptRecognizer | null => Platform.OS === 'web'
  ? webRecognizer
  : requireOptionalNativeModule<ReceiptRecognizer>('ReceiptText');
export const isReceiptOcrAvailable = () => getRecognizer() !== null;

async function persistAndRead(asset: ImagePicker.ImagePickerAsset): Promise<CapturedReceipt> {
  if (Platform.OS === 'web') {
    const result = await readCapturedReceipt(asset.uri, webRecognizer, 90_000);
    return {
      ...result,
      warnings: [...result.warnings, 'La lectura web se realiza en este navegador. Revisa siempre los platos y los importes antes de guardar.'],
    };
  }
  if (!FileSystem.documentDirectory) throw new Error('No pudimos guardar la foto en este dispositivo. Puedes añadir los platos manualmente.');
  const directory = `${FileSystem.documentDirectory}receipts/`;
  const extension = (asset.fileName ?? asset.uri).split('?')[0].match(/\.(jpe?g|png|heic|heif|webp|avif)$/i)?.[1]?.toLowerCase() ?? 'jpg';
  const uri = `${directory}boleta-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
  try {
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    await FileSystem.copyAsync({ from: asset.uri, to: uri });
  }
  catch { throw new Error('No pudimos guardar la foto. Revisa el espacio del celular o continúa añadiendo los platos manualmente.'); }
  return readCapturedReceipt(uri, getRecognizer());
}

export async function captureReceipt(source: 'camera' | 'library'): Promise<CapturedReceipt | null> {
  if (source === 'camera' && Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error(permission.canAskAgain
      ? 'Necesitamos permiso para fotografiar la boleta. También puedes elegir una foto de tu galería o añadir los platos manualmente.'
      : 'La cámara está desactivada para SplitSubs. Actívala en Ajustes o elige una foto de tu galería.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false, base64: false };
  let result: ImagePicker.ImagePickerResult;
  try {
    result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  } catch {
    throw new Error('No pudimos abrir la cámara o la galería. Intenta de nuevo o añade los consumos manualmente.');
  }
  if (result.canceled || !result.assets?.[0]) return null;
  return persistAndRead(result.assets[0]);
}

/** Android may recreate the activity while the camera is open. */
export async function recoverPendingReceipt(): Promise<CapturedReceipt | null> {
  if (Platform.OS !== 'android') return null;
  const pending = await ImagePicker.getPendingResultAsync();
  if (!pending || 'code' in pending || pending.canceled || !pending.assets?.[0]) return null;
  return persistAndRead(pending.assets[0]);
}
