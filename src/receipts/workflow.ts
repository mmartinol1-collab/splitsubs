import { parseReceiptText, receiptLinesToText } from './parser';
import type { ParsedReceipt, RecognizedLine } from './parser';

export type CapturedReceipt = ParsedReceipt & { uri: string; text: string; ocrAvailable: boolean };
export type ReceiptRecognizer = { recognize(uri: string): Promise<{ text: string; lines?: RecognizedLine[] }> };
export const OCR_UNAVAILABLE_MESSAGE = 'La lectura automática necesita la versión instalada de SplitSubs; no está disponible en Expo Go. La foto sí se guardó: añade los platos y sus importes para continuar.';

export async function readCapturedReceipt(uri: string, recognizer: ReceiptRecognizer | null, timeoutMs = 25_000): Promise<CapturedReceipt> {
  if (!recognizer) return { uri, text: '', items: [], warnings: [OCR_UNAVAILABLE_MESSAGE], ocrAvailable: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const recognized = await Promise.race([
      recognizer.recognize(uri),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('OCR_TIMEOUT')), timeoutMs); }),
    ]);
    const text = receiptLinesToText(recognized.lines ?? [], recognized.text ?? '');
    return { uri, text, ...parseReceiptText(text), ocrAvailable: true };
  } catch {
    return { uri, text: '', items: [], ocrAvailable: true, warnings: ['No se pudo leer la foto. Conservamos la boleta: vuelve a intentarlo con buena luz o añade los consumos manualmente.'] };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
