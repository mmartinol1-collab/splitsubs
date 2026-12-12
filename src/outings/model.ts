/** Amounts are integer céntimos. quantity is informational: totalCents is the whole line. */
export type OutingParticipant = {
  id: string;
  name: string;
  paidAt?: string;
  dueDate?: string;
};

export type OutingItem = {
  id: string;
  name: string;
  quantity: number;
  totalCents: number;
  participantIds: string[];
  sharedByAll?: boolean;
};

export type Outing = {
  id: string;
  title: string;
  date: string;
  mode: 'equal' | 'items';
  participants: OutingParticipant[];
  items: OutingItem[];
  receiptUri?: string;
  receiptText?: string;
  createdAt: string;
};

export type OutingShare = {
  personId: string;
  amountCents: number;
  items: { itemId: string; name: string; amountCents: number }[];
};

export type SplitResult = { totalCents: number; shares: OutingShare[]; errors: string[] };

// A generous bound for a meal, which also prevents overflow and implausible OCR totals.
export const MAX_OUTING_CENTS = 100_000_000;
const validMoney = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_OUTING_CENTS;
const normalizedName = (value: string) => value.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const validTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));

/** Parse an unambiguous positive soles amount. Either decimal separator is accepted. */
export function parseMoney(input: unknown): number | null {
  if (typeof input !== 'string' && typeof input !== 'number') return null;
  const raw = String(input).trim().replace(/^S\/\.?\s*/i, '');
  // Grouping separators and excess decimal digits must be corrected by the user.
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return validMoney(cents) ? cents : null;
}

export function formatMoney(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_OUTING_CENTS) return 'S/ —';
  return `S/ ${(cents / 100).toFixed(2)}`;
}

export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Parse calendar dates at local noon, avoiding UTC-day shifts on the phone. */
export function dateFromISO(value: unknown): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900 || year > 9999) return null;
  const result = new Date(year, month - 1, day, 12, 0, 0, 0);
  return result.getFullYear() === year && result.getMonth() === month - 1 && result.getDate() === day ? result : null;
}

export function formatDay(value: string): string {
  const date = dateFromISO(value);
  return date ? date.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Fecha inválida';
}

let idCounter = 0;
/** Local record identifier, not a security token or a shared invitation code. */
export function newId(prefix = 'outing'): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Validate persisted data as well as completed forms; drafts may intentionally be incomplete. */
export function validateOuting(outing: Outing): string[] {
  const errors: string[] = [];
  if (!outing || typeof outing !== 'object') return ['La salida no tiene un formato válido.'];
  if (!nonempty(outing.id)) errors.push('La salida necesita un identificador.');
  if (!nonempty(outing.title)) errors.push('Ponle un nombre a la salida.');
  if (!dateFromISO(outing.date)) errors.push('Elige una fecha válida para la comida.');
  if (!validTimestamp(outing.createdAt)) errors.push('La fecha de creación no es válida.');
  if (outing.mode !== 'equal' && outing.mode !== 'items') errors.push('Elige cómo dividir la cuenta.');
  if (outing.receiptUri !== undefined && !nonempty(outing.receiptUri)) errors.push('La foto de la boleta no es válida.');
  if (outing.receiptText !== undefined && typeof outing.receiptText !== 'string') errors.push('El texto de la boleta no es válido.');
  if (!Array.isArray(outing.participants) || outing.participants.length === 0) errors.push('Añade al menos una persona.');
  if (!Array.isArray(outing.items) || outing.items.length === 0) errors.push('Añade al menos un consumo.');
  const peopleIds = new Set<string>();
  const peopleNames = new Set<string>();
  for (const person of Array.isArray(outing.participants) ? outing.participants : []) {
    if (!person || typeof person !== 'object') { errors.push('Hay una persona con datos inválidos.'); continue; }
    if (!nonempty(person.id) || peopleIds.has(person.id)) errors.push('Cada persona necesita un identificador único.');
    else peopleIds.add(person.id);
    if (!nonempty(person.name)) errors.push('Todas las personas necesitan un nombre.');
    else {
      const name = normalizedName(person.name);
      if (peopleNames.has(name)) errors.push(`Distingue a las personas llamadas ${person.name.trim()} con un apellido o apodo.`);
      peopleNames.add(name);
    }
    if (person.dueDate !== undefined && !dateFromISO(person.dueDate)) errors.push(`La fecha de pago de ${person.name || 'una persona'} no es válida.`);
    if (person.paidAt !== undefined && !validTimestamp(person.paidAt)) errors.push(`El registro de pago de ${person.name || 'una persona'} no es válido.`);
  }
  const itemIds = new Set<string>();
  let total = 0;
  for (const item of Array.isArray(outing.items) ? outing.items : []) {
    if (!item || typeof item !== 'object') { errors.push('Hay un consumo con datos inválidos.'); continue; }
    if (!nonempty(item.id) || itemIds.has(item.id)) errors.push('Cada consumo necesita un identificador único.');
    else itemIds.add(item.id);
    if (!nonempty(item.name)) errors.push('Todos los consumos necesitan un nombre.');
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 999) errors.push(`Revisa la cantidad de ${item.name || 'un consumo'} (entre 1 y 999).`);
    if (!validMoney(item.totalCents)) errors.push(`Revisa el total de ${item.name || 'un consumo'}: debe ser un monto positivo de hasta S/ 1 000 000.`);
    else total += item.totalCents;
    if (item.sharedByAll !== undefined && typeof item.sharedByAll !== 'boolean') errors.push(`El tipo de reparto de ${item.name || 'un consumo'} no es válido.`);
    if (!Array.isArray(item.participantIds)) { errors.push(`Revisa a quién corresponde ${item.name || 'un consumo'}.`); continue; }
    if (outing.mode === 'items' && item.participantIds.length === 0) errors.push(`Elige quién pidió ${item.name || 'este consumo'}.`);
    if (new Set(item.participantIds).size !== item.participantIds.length) errors.push(`Hay personas repetidas en ${item.name || 'un consumo'}.`);
    if (item.participantIds.some(id => !peopleIds.has(id))) errors.push(`Un consumo (${item.name || 'sin nombre'}) está asignado a una persona que ya no está en la salida.`);
  }
  if (total > MAX_OUTING_CENTS || !Number.isSafeInteger(total)) errors.push('El total de la salida supera S/ 1 000 000. Revisa la boleta.');
  return [...new Set(errors)];
}

/**
 * Every céntimo is allocated once. In equal mode remainder cents rotate across
 * successive lines, so the final shares differ by at most one céntimo.
 * In items mode each line is divided only among its assignees, in participant order.
 * Invalid bills never produce usable allocations; callers must display errors.
 */
export function calculateSplit(outing: Outing): SplitResult {
  const errors = validateOuting(outing);
  if (errors.length) return { totalCents: 0, shares: [], errors };
  const shares: OutingShare[] = outing.participants.map(person => ({ personId: person.id, amountCents: 0, items: [] }));
  let totalCents = 0;
  let remainderCursor = 0;
  for (const item of outing.items) {
    const assignees = outing.mode === 'equal' || item.sharedByAll ? shares : shares.filter(share => item.participantIds.includes(share.personId));
    const base = Math.floor(item.totalCents / assignees.length);
    const remainder = item.totalCents % assignees.length;
    const cursor = outing.mode === 'equal' ? remainderCursor : 0;
    assignees.forEach((share, index) => {
      const extra = (index - cursor + assignees.length) % assignees.length < remainder ? 1 : 0;
      const amountCents = base + extra;
      share.amountCents += amountCents;
      share.items.push({ itemId: item.id, name: item.name, amountCents });
    });
    if (outing.mode === 'equal') remainderCursor = (cursor + remainder) % assignees.length;
    totalCents += item.totalCents;
  }
  return { totalCents, shares, errors: [] };
}

export type OutingReminderCandidate = {
  identifier: string;
  title: string;
  body: string;
  date: Date;
  data: { outingId: string; personId: string };
};

/**
 * One reminder per unpaid person with a chosen due date. Delivery is local 09:00.
 * An overdue date or today's elapsed 09:00 becomes a catch-up one minute from now.
 * The scheduler must remember delivered identifiers to avoid repeating catch-ups.
 * Date changes create a new identifier; paid people and zero shares yield none.
 */
export function buildOutingReminderCandidates(outings: Outing[], now: Date = new Date()): OutingReminderCandidate[] {
  if (!Number.isFinite(now.getTime())) return [];
  const candidates: OutingReminderCandidate[] = [];
  const identifiers = new Set<string>();
  for (const outing of outings) {
    const result = calculateSplit(outing);
    if (result.errors.length) continue;
    for (const person of outing.participants) {
      if (person.paidAt || !person.dueDate) continue;
      const share = result.shares.find(value => value.personId === person.id);
      if (!share || share.amountCents === 0) continue;
      const date = dateFromISO(person.dueDate);
      if (!date) continue;
      date.setHours(9, 0, 0, 0);
      if (date.getTime() <= now.getTime()) date.setTime(now.getTime() + 60_000);
      const identifier = `splitsubs-outing:${[outing.id, person.id, outing.date, person.dueDate].map(encodeURIComponent).join(':')}`;
      if (identifiers.has(identifier)) continue;
      identifiers.add(identifier);
      candidates.push({
        identifier,
        title: `Cobro pendiente · ${outing.title}`,
        body: `${person.name.trim()} te debe ${formatMoney(share.amountCents)} por la comida del ${formatDay(outing.date)} (${outing.title}).`,
        date,
        data: { outingId: outing.id, personId: person.id },
      });
    }
  }
  return candidates.sort((a, b) => a.date.getTime() - b.date.getTime() || a.identifier.localeCompare(b.identifier));
}

/** Do not silently discard a damaged saved ledger and replace it with an empty one. */
export function readOutings(raw: unknown): Outing[] {
  if (!Array.isArray(raw)) throw new Error('El historial de salidas guardado no tiene un formato válido.');
  const ids = new Set<string>();
  for (const value of raw) {
    const errors = validateOuting(value as Outing);
    if (errors.length) throw new Error(`No se pudo leer una salida guardada: ${errors.join(' ')}`);
    if (ids.has(value.id)) throw new Error('Hay salidas guardadas con el mismo identificador.');
    ids.add(value.id);
  }
  return raw as Outing[];
}
