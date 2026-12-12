export type ReceiptItem = {
  id: string;
  name: string;
  quantity: number;
  /** Price for the complete receipt row, never a unit price. */
  totalCents: number;
  participantIds: string[];
  /** Taxes and service charges are divided among every participant. */
  sharedByAll?: boolean;
};

export type RecognizedLine = { text: string; x: number; y: number; width: number; height: number };
export type ParsedReceipt = { items: ReceiptItem[]; warnings: string[]; detectedTotalCents?: number };

const normalized = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const decimalPattern = /(?:S\s*\/\.?\s*|PEN\s*|\$\s*)?-?\d+(?:[.,]\d{3})*[.,]\d{2}(?!\d)/gi;
const sharedCharge = /^(?:IGV|I\.G\.V|IVA|ISC|IMPUESTO|PROPINA|SERVICIO|RECARGO)\b/;
const excluded = /^(?:SUB[\s-]*TOTAL|TOTAL|IMPORTE\s+TOTAL|MONTO\s+TOTAL|A\s+PAGAR|OP(?:E)?\.?\s*(?:GRAV\w*|EXON\w*|INA\w*)|OPERACIONES?|VALOR\s+(?:DE\s+)?VENTA|BASE\s+IMPONIBLE|DESCUENTO|DCTO|DSCTO|VUELTO|CAMBIO|EFECTIVO|TARJETA|VISA|MASTERCARD|YAPE|PLIN|PAGO|SON\s*:|RUC|R\.U\.C|DNI|R\.S\.|RAZON\s+SOCIAL|BOLETA|FACTURA|TICKET|COMPROBANTE|SERIE|NUMERO|NRO|FECHA|HORA|CAJERO|CAJA|MOZO|MESA|CLIENTE|DIRECCION|AV\.?\s|JR\.?\s|CALLE\s|TEL|TELEFONO|GRACIAS|WWW\.|HTTPS?:|CANT\.?\s|CANTIDAD|DESCRIPCION|P\.?\s*UNIT|PRECIO\s+UNIT|CODIGO|R\.?\s*C\.?)\b/;
const totalLabel = /^(?:TOTAL(?:\s+A\s+PAGAR)?|IMPORTE\s+TOTAL|MONTO\s+TOTAL|A\s+PAGAR)\b/;

/** Receipts use both 1,234.56 and 1.234,56. Reject malformed amounts. */
export function receiptAmountToCents(value: string): number | null {
  const cleaned = value.replace(/S\s*\/\.?|PEN|\$|\s/gi, '');
  if (!/^-?\d+(?:[.,]\d{3})*[.,]\d{2}$/.test(cleaned)) return null;
  const separator = cleaned[cleaned.length - 3];
  const whole = cleaned.slice(0, -3).replace(/[.,]/g, '');
  const sign = whole.startsWith('-') ? -1 : 1;
  const cents = sign * (Math.abs(Number(whole)) * 100 + Number(cleaned.slice(-2)));
  return (separator === '.' || separator === ',') && Number.isSafeInteger(cents) ? cents : null;
}

/** Rejoin columns that OCR returns as separate blocks, preserving receipt rows. */
export function receiptLinesToText(lines: RecognizedLine[], fallback = ''): string {
  const valid = lines.filter(line => line.text.trim() && [line.x, line.y, line.width, line.height].every(Number.isFinite) && line.height > 0);
  if (!valid.length) return fallback;
  const rows: { center: number; height: number; parts: RecognizedLine[] }[] = [];
  for (const line of [...valid].sort((a, b) => (a.y + a.height / 2) - (b.y + b.height / 2))) {
    const center = line.y + line.height / 2;
    const row = rows.find(candidate => Math.abs(candidate.center - center) <= Math.min(candidate.height, line.height) * 0.48);
    if (row) {
      row.center = (row.center * row.parts.length + center) / (row.parts.length + 1);
      row.height = Math.min(row.height, line.height);
      row.parts.push(line);
    } else rows.push({ center, height: line.height, parts: [line] });
  }
  return rows.sort((a, b) => a.center - b.center).map(row => row.parts.sort((a, b) => a.x - b.x).map(part => part.text.trim()).join('  ')).join('\n');
}

/** Proposes editable rows. OCR is never trusted as a final financial record. */
export function parseReceiptText(text: string): ParsedReceipt {
  const items: ReceiptItem[] = [];
  const pendingSharedCharges: ReceiptItem[] = [];
  const warnings: string[] = [];
  let detectedTotalCents: number | undefined;
  let totalReached = false;
  let skippedAmounts = 0;
  const lines = text.replace(/\r/g, '').split('\n').map(line => line.replace(/[\t\u00a0]/g, ' ').trim()).filter(Boolean);
  for (let index = 0; index < lines.length; index++) {
    let line = lines[index]
      .replace(/(S\s*\/\.?\s*\d{1,7})\s+([0-9O]{2})\s*$/i, (_, whole, decimals) => `${whole}.${decimals.replace(/O/gi, '0')}`)
      .replace(/([.,])([0-9])O\b/g, '$1$10');
    const norm = normalized(line);
    let matches = [...line.matchAll(decimalPattern)];
    if (totalLabel.test(norm)) {
      // Some printers put the grand total alone on the following line.
      if (!matches.length && /^\s*(?:S\s*\/\.?|PEN|\$)?\s*\d/.test(lines[index + 1] ?? '')) {
        matches = [...(lines[index + 1] ?? '').matchAll(decimalPattern)];
      }
      const amount = matches.length ? receiptAmountToCents(matches[matches.length - 1][0]) : null;
      if (amount !== null && amount > 0 && !/TOTAL\s+(?:ITEMS|ARTICULOS|UNIDADES|DESCUENTOS)/.test(norm)) {
        detectedTotalCents = amount;
        totalReached = true;
      }
      continue;
    }
    if (sharedCharge.test(norm)) {
      const amount = matches.length ? receiptAmountToCents(matches[matches.length - 1][0]) : null;
      if (amount !== null && amount > 0 && amount <= 100_000_000) {
        const label = /^(?:IGV|I\.G\.V)/.test(norm) ? 'IGV' : /^(?:IVA|ISC|IMPUESTO)/.test(norm) ? 'Impuesto' : /PROPINA/.test(norm) ? 'Propina' : /SERVICIO/.test(norm) ? 'Servicio' : 'Recargo';
        pendingSharedCharges.push({ id: `receipt-${index}-charge`, name: label, quantity: 1, totalCents: amount, participantIds: [], sharedByAll: true });
      } else skippedAmounts++;
      continue;
    }
    if (excluded.test(norm) || /^[-_=*\s]+$/.test(line)) {
      if (/^(?:DESCUENTO|DCTO|DSCTO)/.test(norm) && matches.length) {
        warnings.push('Hay un descuento: reduce los importes de los consumos hasta que la suma coincida con el total.');
      }
      continue;
    }
    if (totalReached) continue;
    // A description may be followed by a row containing only its price.
    if (!matches.length && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{3}/.test(line) && line.length < 100) {
      const next = lines[index + 1] ?? '';
      if (/^(?:S\s*\/\.?\s*|PEN\s*|\$\s*)?\d+(?:[.,]\d{3})*[.,]\d{2}$/.test(next)) {
        line += ' ' + next;
        matches = [...line.matchAll(decimalPattern)];
        index++;
      }
    }
    if (!matches.length) continue;
    const last = matches[matches.length - 1];
    const cents = receiptAmountToCents(last[0]);
    if (cents === null || cents <= 0 || cents > 100_000_000) { skippedAmounts++; continue; }
    // All price columns must occur at the end of the row (a product name may contain numbers).
    let description = line.slice(0, last.index).trim();
    const previousCandidate = matches.length > 1 ? matches[matches.length - 2] : undefined;
    const previous = previousCandidate && !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(line.slice((previousCandidate.index ?? 0) + previousCandidate[0].length, last.index)) ? previousCandidate : undefined;
    if (previous) {
      description = line.slice(0, previous.index).trim();
    }
    if (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(line.slice((last.index ?? 0) + last[0].length).replace(/(?:PEN|SOLES|S\/)/gi, ''))) {
      skippedAmounts++; continue;
    }
    let quantity = 1;
    const quantityPrefix = description.match(/^(\d{1,3})(?:[.,]0{1,3})?\s*(?:[xX×]\s*|\s+)(.+)$/);
    if (quantityPrefix) {
      quantity = Number(quantityPrefix[1]);
      description = quantityPrefix[2].trim();
    }
    description = description.replace(/^[*•\-\s]+|\s+[xX×]$/g, '').trim();
    if (quantity < 1 || quantity > 100 || !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2}/.test(description) || excluded.test(normalized(description))) {
      skippedAmounts++; continue;
    }
    if (quantity > 1 && !previous) warnings.push(`Verifica «${description}»: tomamos el importe como total de sus ${quantity} unidades.`);
    if (quantity > 1 && previous) {
      const unit = receiptAmountToCents(previous[0]);
      if (unit !== null && unit * quantity !== cents) warnings.push(`La cantidad y el precio de «${description}» no coinciden: revisa esa fila.`);
    }
    items.push({ id: `receipt-${index}-${items.length}`, name: description, quantity, totalCents: cents, participantIds: [] });
  }
  const consumptionSum = items.reduce((total, item) => total + item.totalCents, 0);
  const sharedSum = pendingSharedCharges.reduce((total, item) => total + item.totalCents, 0);
  if (items.length && pendingSharedCharges.length && (detectedTotalCents === undefined || consumptionSum + sharedSum === detectedTotalCents)) {
    items.push(...pendingSharedCharges);
    warnings.push('El IGV y los cargos generales se muestran aparte y se repartirán entre todas las personas de la salida.');
  } else if (items.length && pendingSharedCharges.length && consumptionSum === detectedTotalCents) {
    warnings.push('El IGV ya está incluido en los importes de los consumos; no se sumará nuevamente.');
  } else if (items.length && pendingSharedCharges.length) {
    warnings.push('Detectamos IGV o cargos generales, pero no los añadimos porque los importes no permiten saber si ya están incluidos. Revisa el total.');
  }
  if (!items.length) warnings.push('No pudimos identificar platos con sus importes. Puedes volver a fotografiar la boleta o añadirlos manualmente.');
  else warnings.unshift('Revisa los platos, las cantidades y los importes antes de continuar. La lectura de la boleta puede equivocarse.');
  if (skippedAmounts) warnings.push('Hay líneas que no pudimos interpretar con seguridad. Comprueba que no falte ningún consumo.');
  const sum = items.reduce((total, item) => total + item.totalCents, 0);
  if (detectedTotalCents !== undefined && sum !== detectedTotalCents) warnings.push(`Los consumos suman S/ ${(sum / 100).toFixed(2)} y el total leído es S/ ${(detectedTotalCents / 100).toFixed(2)}. Corrige la diferencia antes de dividir.`);
  return { items, warnings: [...new Set(warnings)], ...(detectedTotalCents === undefined ? {} : { detectedTotalCents }) };
}
