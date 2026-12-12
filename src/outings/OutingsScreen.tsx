import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, type Palette } from '../theme';
import { captureReceipt, isReceiptOcrAvailable, recoverPendingReceipt, type CapturedReceipt } from '../receipts';
import { calculateSplit, dateFromISO, formatDay, formatMoney, newId, parseMoney, todayISO, type Outing } from './model';
import { DateSheet } from './DateSheet';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Camera from 'lucide-react-native/icons/camera';
import Coffee from 'lucide-react-native/icons/coffee';
import FileText from 'lucide-react-native/icons/file-text';
import Images from 'lucide-react-native/icons/images';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import Scale from 'lucide-react-native/icons/scale';
import Utensils from 'lucide-react-native/icons/utensils';

type LineDraft = { id: string; name: string; quantity: string; amount: string; participantIds: string[]; sharedByAll?: boolean };
type Draft = { id: string; title: string; date: string; participants: Outing['participants']; lines: LineDraft[]; mode: Outing['mode']; receiptUri?: string; receiptText?: string; declaredTotal: string; reviewed: boolean; createdAt: string; sourceSnapshot?: string };
type Props = { name: string; outings: Outing[]; ready: boolean; loadError: string | null; save: (outing: Outing) => Promise<void>; remove: (id: string) => Promise<void>; enableReminders: () => Promise<boolean>; notificationsEnabled: boolean; reminderIssue: string | null; navigation: ReactNode };
const DRAFT_KEY = '@splitsubs/outing-draft/v1';
// The screen unmounts when changing tabs. Keep writes ordered across mounts,
// including a pending discard, so a reopened screen cannot restore stale data.
let draftWrites: Promise<unknown> = Promise.resolve();
const blankLine = (): LineDraft => ({ id: newId('line'), name: '', quantity: '1', amount: '', participantIds: [] });
const amountText = (cents: number) => (cents / 100).toFixed(2);
const createDraft = (name: string): Draft => ({ id: newId('outing'), title: '', date: todayISO(), participants: [{ id: newId('person'), name }, { id: newId('person'), name: '' }], lines: [blankLine()], mode: 'equal', declaredTotal: '', reviewed: false, createdAt: new Date().toISOString() });
const toOuting = (draft: Draft): Outing => ({ id: draft.id, title: draft.title.trim(), date: draft.date, mode: draft.mode, participants: draft.participants.map(person => ({ ...person, name: person.name.trim() })), items: draft.lines.map(line => ({ id: line.id, name: line.name.trim(), quantity: Number(line.quantity), totalCents: parseMoney(line.amount) ?? 0, participantIds: line.sharedByAll ? draft.participants.map(person => person.id) : line.participantIds, sharedByAll: line.sharedByAll })), receiptUri: draft.receiptUri, receiptText: draft.receiptText, createdAt: draft.createdAt });
const fromOuting = (outing: Outing): Draft => ({ ...outing, lines: outing.items.map(item => ({ ...item, quantity: String(item.quantity), amount: amountText(item.totalCents) })), declaredTotal: amountText(calculateSplit(outing).totalCents), reviewed: true, sourceSnapshot: JSON.stringify(outing) });

// Drafts may be incomplete, but their shape must be safe to render and edit.
function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Draft;
  return typeof draft.id === 'string' && !!draft.id && typeof draft.title === 'string' && !!dateFromISO(draft.date)
    && (draft.mode === 'equal' || draft.mode === 'items') && typeof draft.declaredTotal === 'string' && typeof draft.reviewed === 'boolean'
    && typeof draft.createdAt === 'string' && Number.isFinite(Date.parse(draft.createdAt))
    && (draft.sourceSnapshot === undefined || typeof draft.sourceSnapshot === 'string')
    && (draft.receiptUri === undefined || typeof draft.receiptUri === 'string')
    && (draft.receiptText === undefined || typeof draft.receiptText === 'string')
    && Array.isArray(draft.participants) && draft.participants.every(person => person && typeof person.id === 'string' && typeof person.name === 'string'
      && (person.dueDate === undefined || !!dateFromISO(person.dueDate)) && (person.paidAt === undefined || (typeof person.paidAt === 'string' && Number.isFinite(Date.parse(person.paidAt)))))
    && Array.isArray(draft.lines) && draft.lines.every(line => line && typeof line.id === 'string' && typeof line.name === 'string'
      && (line.sharedByAll === undefined || typeof line.sharedByAll === 'boolean')
      && typeof line.amount === 'string' && typeof line.quantity === 'string' && Array.isArray(line.participantIds) && line.participantIds.every(id => typeof id === 'string'));
}

function useStyles() { const theme = useTheme(); return { ...theme, s: useMemo(() => styles(theme.colors), [theme.colors]) }; }
function Action({ children, onPress, secondary, disabled, testID, icon: Icon }: { children: string; onPress: () => void; secondary?: boolean; disabled?: boolean; testID?: string; icon?: typeof Camera }) {
  const { s } = useStyles();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondary, disabled && { opacity: .45 }, pressed && { opacity: .75 }]}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>{Icon && <Icon size={18} strokeWidth={2.2} color={secondary ? s.secondaryText.color : s.buttonText.color} />}<Text style={[s.buttonText, secondary && s.secondaryText]}>{children}</Text></View></Pressable>;
}
function Input({ label, value, onChange, placeholder, numeric, testID }: { label: string; value: string; onChange: (text: string) => void; placeholder?: string; numeric?: boolean; testID?: string }) {
  const { colors: c, isDark, s } = useStyles();
  return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.placeholder} style={s.input} keyboardType={numeric ? 'decimal-pad' : 'default'} keyboardAppearance={isDark ? 'dark' : 'light'} maxLength={numeric ? 12 : 100} /></View>;
}

// Kept local so the dense payment row can use the same vector calendar without text glyphs.
function Ionicons({ size, color }: { name: string; size: number; color: string }) {
  return <CalendarDays size={size} color={color} />;
}

export function OutingsScreen(props: Props) {
  const { name, outings, ready, loadError, save, remove, navigation } = props;
  const { s, colors: c } = useStyles();
  const [view, setView] = useState<'list' | 'edit' | 'detail'>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [calendar, setCalendar] = useState<{ value: string; title: string; personId?: string } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const scroll = useRef<ScrollView>(null);
  const active = useRef(true);
  const operationLock = useRef(false);
  const selected = outings.find(outing => outing.id === selectedId);

  useEffect(() => {
    active.current = true;
    (async () => {
      let draftLoaded = true;
      try {
        await draftWrites;
        if (!active.current) return;
        const raw = await AsyncStorage.getItem(DRAFT_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          if (data?.version !== 1 || !isDraft(data.draft)) throw new Error('El borrador no tiene un formato válido.');
          if (active.current) setDraft(data.draft);
        }
      } catch { draftLoaded = false; if (active.current) setDraftError('No pudimos recuperar el borrador y lo conservamos intacto. Cierra y vuelve a abrir la app para reintentarlo. Tus salidas guardadas siguen disponibles.'); }
      finally { if (active.current) setDraftReady(true); }
      if (!draftLoaded || !active.current) return;
      try {
        const recovered = await recoverPendingReceipt();
        if (recovered && active.current) {
          setDraft(current => receiptIntoDraft(current || createDraft(name), recovered));
          setWarnings(recovered.warnings); setStep(0); setView('edit');
        }
      } catch { /* A cancelled Android capture has no changes to recover. */ }
    })();
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    if (!draftReady || draftError) return;
    draftWrites = draftWrites.then(() => draft ? AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, draft })) : AsyncStorage.removeItem(DRAFT_KEY))
      .catch(() => { if (active.current) setMessage('No pudimos guardar el borrador. Mantén la app abierta y vuelve a intentarlo.'); });
  }, [draft, draftReady, draftError]);
  useEffect(() => {
    if (message) scroll.current?.scrollTo({ y: 0, animated: true });
  }, [message]);
  const move = (next: number) => { setStep(next); setMessage(null); scroll.current?.scrollTo({ y: 0, animated: false }); };
  const back = () => {
    if (busy) return;
    if (view === 'detail') { setView('list'); return; }
    if (view !== 'edit') return;
    if (step === 0) { setView('list'); return; }
    if (step === 4) { move(draft?.mode === 'items' ? 3 : 2); return; }
    if (step === 3 && lineIndex > 0) { setLineIndex(lineIndex - 1); return; }
    move(step - 1);
  };
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (view === 'list') return false;
      back(); return true;
    }); return () => listener.remove();
  }, [view, step, lineIndex, busy]);
  const change = (patch: Partial<Draft>) => setDraft(current => current && ({ ...current, ...patch }));
  const changeLine = (id: string, patch: Partial<LineDraft>) => setDraft(current => current && ({ ...current, reviewed: patch.name !== undefined || patch.quantity !== undefined || patch.amount !== undefined ? false : current.reviewed, lines: current.lines.map(line => line.id === id ? { ...line, ...patch } : line) }));
  const receiptIntoDraft = (current: Draft, receipt: CapturedReceipt): Draft => ({ ...current, receiptUri: receipt.uri, receiptText: receipt.text,
    lines: receipt.items.length ? receipt.items.map(item => ({ ...item, amount: amountText(item.totalCents), quantity: String(item.quantity) })) : current.lines,
    declaredTotal: receipt.detectedTotalCents ? amountText(receipt.detectedTotalCents) : current.declaredTotal, reviewed: false });
  const scan = async (source: 'camera' | 'library') => {
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true); setMessage(null);
    try {
      const result = await captureReceipt(source);
      if (result) {
        setDraft(current => receiptIntoDraft(current || createDraft(name), result));
        setWarnings(result.warnings);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'No pudimos abrir la foto. Puedes ingresar los platos manualmente.'); }
    finally { operationLock.current = false; setBusy(false); }
  };
  const requestScan = (source: 'camera' | 'library') => {
    if (draft?.lines.some(line => line.name.trim() || line.amount)) Alert.alert('Leer otra boleta', 'Los consumos reconocidos reemplazarán la lista actual. Los revisaremos antes de repartir.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Continuar', onPress: () => { void scan(source); } }]);
    else void scan(source);
  };
  const splitUnits = (line: LineDraft) => {
    const quantity = Number(line.quantity); const cents = parseMoney(line.amount);
    if (!Number.isInteger(quantity) || quantity < 2 || quantity > 30 || cents === null || cents < quantity) { setMessage('Para separar unidades indica una cantidad entre 2 y 30 y un importe válido.'); return; }
    setDraft(current => current && ({ ...current, reviewed: false, lines: current.lines.flatMap(item => item.id !== line.id ? [item] : Array.from({ length: quantity }, (_, index) => ({ id: newId('line'), name: `${line.name} (${index + 1})`, quantity: '1', amount: amountText(Math.floor(cents / quantity) + (index < cents % quantity ? 1 : 0)), participantIds: [] }))) }));
  };
  const validateReceipt = () => {
    if (!draft) return false;
    if (!draft.title.trim()) { setMessage('Dale un nombre a la salida, por ejemplo “Almuerzo del sábado”.'); return false; }
    if (!dateFromISO(draft.date)) { setMessage('Elige una fecha válida para la salida.'); return false; }
    if (!draft.lines.length || draft.lines.some(line => !line.name.trim() || parseMoney(line.amount) === null || !Number.isInteger(Number(line.quantity)) || Number(line.quantity) < 1 || Number(line.quantity) > 100)) { setMessage('Cada consumo necesita nombre, cantidad entera entre 1 y 100 e importe mayor a cero.'); return false; }
    const total = draft.lines.reduce((sum, line) => sum + (parseMoney(line.amount) || 0), 0);
    if (total > 100_000_000) { setMessage('El total supera el límite de S/ 1,000,000. Revisa los importes.'); return false; }
    if (draft.declaredTotal.trim() && parseMoney(draft.declaredTotal) !== total) { setMessage('La suma de consumos no coincide con el total de la boleta. Corrige los importes o añade el cargo que falta antes de continuar.'); return false; }
    if (!draft.reviewed) { setMessage('Confirma que revisaste los consumos y sus importes.'); return false; }
    return true;
  };
  const next = () => {
    if (!draft) return;
    if (step === 0) { if (validateReceipt()) move(1); return; }
    if (step === 1) {
      const names = draft.participants.map(person => person.name.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es'));
      if (names.length < 2 || names.some(item => !item) || new Set(names).size !== names.length) { setMessage('Escribe al menos dos nombres distintos. Si se llaman igual, añade un apellido.'); return; }
      move(2); return;
    }
    if (step === 2) {
      if (draft.mode === 'items') change({ lines: draft.lines.map(item => item.sharedByAll ? { ...item, participantIds: draft.participants.map(person => person.id) } : item) });
      setLineIndex(0); move(draft.mode === 'equal' ? 4 : 3); return;
    }
    if (step === 3) {
      if (!draft.lines[lineIndex]?.participantIds.length) { setMessage('Elige quién consumió este plato o bebida.'); return; }
      if (lineIndex < draft.lines.length - 1) { setLineIndex(lineIndex + 1); setMessage(null); scroll.current?.scrollTo({ y: 0, animated: false }); } else move(4);
    }
  };
  const finish = async () => {
    if (!draft || operationLock.current) return;
    const savedSource = outings.find(outing => outing.id === draft.id);
    if (savedSource?.participants.some(person => !!person.paidAt) || (draft.sourceSnapshot && (!savedSource || JSON.stringify(savedSource) !== draft.sourceSnapshot))) {
      setMessage('La salida original cambió desde que empezaste este borrador. Tus pagos están a salvo. Descarta este borrador y vuelve a editar la versión actual.'); return;
    }
    const outing = toOuting(draft); const result = calculateSplit(outing);
    if (result.errors.length) { setMessage(result.errors[0]); return; }
    operationLock.current = true;
    setBusy(true);
    try { await save(outing); setSelectedId(outing.id); setDraft(null); setView('detail'); setMessage(null); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'No pudimos guardar la salida. Inténtalo otra vez.'); }
    finally { operationLock.current = false; setBusy(false); }
  };
  const mutateSelected = async (change: (outing: Outing) => Outing) => {
    if (!selected || operationLock.current) return false;
    operationLock.current = true;
    setBusy(true); setMessage(null);
    try { await save(change(selected)); return true; }
    catch { setMessage('No pudimos guardar el cambio. No se modificó el estado del pago.'); return false; }
    finally { operationLock.current = false; setBusy(false); }
  };
  const checkPaid = (personId: string) => {
    const person = selected?.participants.find(item => item.id === personId); if (!person) return;
    const perform = () => { void mutateSelected(outing => ({ ...outing, participants: outing.participants.map(item => item.id === personId ? { ...item, paidAt: item.paidAt ? undefined : new Date().toISOString() } : item) })); };
    Alert.alert(person.paidAt ? 'Deshacer pago' : 'Confirmar pago recibido', person.paidAt ? `¿Volver a dejar pendiente a ${person.name}?` : `¿${person.name} ya te pagó su parte completa?`, [{ text: 'Cancelar', style: 'cancel' }, { text: person.paidAt ? 'Dejar pendiente' : 'Sí, ya pagó', onPress: perform }]);
  };
  const saveDate = async (date: string) => {
    const target = calendar; setCalendar(null);
    if (!target?.personId) { change({ date }); return; }
    const saved = await mutateSelected(outing => ({ ...outing, participants: outing.participants.map(person => person.id === target.personId ? { ...person, dueDate: date } : person) }));
    if (!saved) return;
    try { const enabled = await props.enableReminders(); if (!enabled) setMessage('La fecha está guardada. Activa las notificaciones en Ajustes para recibir el recordatorio.'); }
    catch { setMessage('La fecha está guardada, pero no pudimos activar las notificaciones. Revisa los permisos en Ajustes.'); }
  };
  const shareSummary = async () => {
    if (!selected) return;
    const split = calculateSplit(selected);
    const message = [`${selected.title} · ${formatDay(selected.date)}`, `Total: ${formatMoney(split.totalCents)}`, '', ...split.shares.map(share => {
      const person = selected.participants.find(item => item.id === share.personId)!;
      return `${person.paidAt ? '✓' : '○'} ${person.name}: ${formatMoney(share.amountCents)}${person.dueDate && !person.paidAt ? ` · paga ${formatDay(person.dueDate)}` : ''}`;
    }), '', 'SplitSubs'].join('\n');
    try { await Share.share({ message }); } catch { setMessage('No pudimos abrir el menú para compartir.'); }
  };
  const startNew = () => { setDraft(createDraft(name)); setWarnings([]); setMessage(null); setStep(0); setView('edit'); };
  const performDiscard = () => {
    draftWrites = draftWrites.then(() => AsyncStorage.removeItem(DRAFT_KEY));
    setDraft(null); setDraftError(null); setMessage(null); setWarnings([]); setView('list');
  };
  const discard = () => Platform.OS === 'web' ? performDiscard() : Alert.alert('Descartar borrador', 'Se quitarán los cambios del borrador. Tus salidas guardadas se conservarán.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Descartar', style: 'destructive', onPress: performDiscard }]);
  const selectedSplit = selected ? calculateSplit(selected) : null;
  const draftSplit = draft ? calculateSplit(toOuting(draft)) : null;
  const line = draft?.lines[lineIndex];
  const allPending = outings.reduce((sum, outing) => sum + calculateSplit(outing).shares.filter(share => !outing.participants.find(person => person.id === share.personId)?.paidAt).reduce((part, share) => part + share.amountCents, 0), 0);
  const filtered = outings.filter(outing => { const pending = calculateSplit(outing).shares.some(share => share.amountCents > 0 && !outing.participants.find(person => person.id === share.personId)?.paidAt); return filter === 'all' || (filter === 'pending' ? pending : !pending); });

  return <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView ref={scroll} contentContainerStyle={[s.page, view === 'list' && { paddingBottom: 115 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={s.top}>
        {view !== 'list' && <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={back} disabled={busy} style={s.back}><Text style={s.backText}>‹</Text></Pressable>}
        <View style={{ flex: 1 }}><Text style={s.kicker}>SPLITSUBS / SALIDAS</Text><Text style={s.heading}>{view === 'list' ? 'La cuenta, clara.' : view === 'edit' ? ['La boleta', '¿Quiénes fueron?', 'Cómo repartir', 'Cada consumo', 'Revisar el reparto'][step] : selected?.title || 'Tu salida'}</Text></View>
        {view === 'list' && <ReceiptText size={44} strokeWidth={1.8} color={c.primary} />}
      </View>
      {!!message && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.warning}>{message}</Text>}
      {view === 'list' && <>
        <Text style={s.description}>Disfruten la salida. Aquí queda cuánto le toca a cada persona.</Text>
        <View style={s.hero}><Text style={s.heroLabel}>Por recibir de tus salidas</Text><Text style={s.heroAmount}>{formatMoney(allPending)}</Text><Text style={s.heroFoot}>{outings.length} {outings.length === 1 ? 'salida guardada' : 'salidas guardadas'} · soles peruanos</Text></View>
        {!ready || !draftReady ? <ActivityIndicator color={c.primary} /> : loadError ? <Text style={s.warning}>{loadError}</Text> : <>
          {draftError ? <View style={s.card}><Text accessibilityRole="alert" style={s.warning}>{draftError}</Text><Action secondary onPress={discard}>Descartar borrador no recuperado</Action></View> : draft ? <View style={s.card}><Text style={s.title}>Tienes un borrador</Text><Text style={s.description}>{draft.title || 'Una nueva salida'} · continúa donde lo dejaste</Text><Action onPress={() => { setView('edit'); move(0); }}>Continuar borrador</Action><Action secondary onPress={discard}>Descartar borrador</Action></View> : <Action testID="new-outing" onPress={startNew}>＋ Dividir una nueva cuenta</Action>}
          <View style={s.chips}>{(['all', 'pending', 'paid'] as const).map(value => <Pressable accessibilityRole="button" accessibilityState={{ selected: filter === value }} key={value} onPress={() => setFilter(value)} style={[s.chip, filter === value && s.chipSelected]}><Text style={[s.chipText, filter === value && { color: c.primary }]}>{value === 'all' ? 'Todas' : value === 'pending' ? 'Por cobrar' : 'Saldadas'}</Text></Pressable>)}</View>
          {!filtered.length && <View style={s.empty}><Utensils size={48} strokeWidth={1.8} color={c.primary} /><Text style={s.title}>{outings.length ? 'No hay salidas en este filtro' : 'La próxima salida empieza aquí'}</Text><Text style={s.description}>Foto de la boleta, reparto y pagos: todo en un mismo lugar.</Text></View>}
          {filtered.map(outing => { const split = calculateSplit(outing); const unpaid = split.shares.filter(share => share.amountCents > 0 && !outing.participants.find(person => person.id === share.personId)?.paidAt); return <Pressable key={outing.id} onPress={() => { setSelectedId(outing.id); setMessage(null); setView('detail'); }} style={s.card} accessibilityRole="button"><View style={s.row}><Text style={s.title}>{outing.title}</Text><Text style={s.amount}>{formatMoney(split.totalCents)}</Text></View><Text style={s.description}>{formatDay(outing.date)} · {outing.participants.length} personas</Text><Text style={[s.badge, { color: unpaid.length ? c.amber : c.green }]}>{unpaid.length ? `${unpaid.length} por pagar · ${formatMoney(unpaid.reduce((sum, share) => sum + share.amountCents, 0))}` : '✓ Todos pagaron'}</Text></Pressable>; })}
        </>}
      </>}
      {view === 'edit' && draft && <>
        <View style={s.progress}>{Array.from({ length: 5 }, (_, i) => <View key={i} style={[s.progressPart, { backgroundColor: i <= step ? c.primary : c.line }]} />)}</View>
        <Text style={s.description}>Paso {step + 1} de 5 · {step === 3 ? `${lineIndex + 1} de ${draft.lines.length} consumos` : 'Tu borrador se guarda en este teléfono'}</Text>
        {step === 0 && <>
          <Input label="Nombre de la salida" value={draft.title} onChange={title => change({ title })} placeholder="Almuerzo con amigos" testID="outing-title" />
          <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar día de la salida, ${formatDay(draft.date)}`} style={s.dateButton} onPress={() => setCalendar({ value: draft.date, title: 'Día de la salida' })}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><CalendarDays size={19} color={c.primary} /><Text style={s.label}>{formatDay(draft.date)}</Text></View><Text style={s.link}>Cambiar</Text></Pressable>
          <View style={s.captureBox}><Text style={s.title}>Trae tu boleta</Text><Text style={s.description}>{isReceiptOcrAvailable() ? (Platform.OS === 'web' ? 'Leemos la boleta en este navegador. La primera lectura puede tardar mientras se prepara el OCR; luego tú revisas los consumos.' : 'Reconocemos el texto en tu teléfono. Luego tú revisas los consumos.') : 'Toma la foto o elígela de tu galería. En Expo Go puedes completar los consumos manualmente.'}</Text><View style={s.row}><View style={{ flex: 1 }}><Action icon={Camera} disabled={busy} onPress={() => requestScan('camera')}>Cámara</Action></View><View style={{ flex: 1 }}><Action icon={Images} secondary disabled={busy} onPress={() => requestScan('library')}>Galería</Action></View></View></View>
          {busy && <View style={s.loading}><ActivityIndicator color={c.primary} /><Text style={s.description}>Preparando la boleta…</Text></View>}
          {!!draft.receiptUri && <Pressable accessibilityRole="button" accessibilityLabel="Ver foto completa de la boleta" onPress={() => setPhoto(draft.receiptUri!)}><Image source={{ uri: draft.receiptUri }} style={s.receiptThumb} resizeMode="contain" /><Text style={s.link}>Ver foto completa</Text></Pressable>}
          {warnings.map((warning, index) => <Text style={s.warning} key={index}>{warning}</Text>)}
          <Text style={s.section}>Revisa los consumos</Text><Text style={s.description}>El importe de cada línea incluye todas sus unidades. Puedes añadir propina u otros cargos como un consumo más.</Text>
          {draft.lines.map((item, index) => <View key={item.id} style={s.card}><View style={s.row}><Text style={s.kicker}>CONSUMO {index + 1}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Eliminar consumo ${index + 1}`} onPress={() => change({ lines: draft.lines.filter(line => line.id !== item.id), reviewed: false })} style={s.smallButton}><Text style={{ color: c.red }}>Quitar</Text></Pressable></View><Input label={`Plato o bebida ${index + 1}`} value={item.name} onChange={name => changeLine(item.id, { name })} placeholder="Lomo saltado" /><View style={s.row}><View style={{ flex: 1 }}><Input label="Cantidad" value={item.quantity} onChange={quantity => changeLine(item.id, { quantity })} numeric /></View><View style={{ flex: 2 }}><Input label="Importe de la línea (S/)" value={item.amount} onChange={amount => changeLine(item.id, { amount })} numeric placeholder="28.00" /></View></View>{Number(item.quantity) > 1 && <Action secondary onPress={() => splitUnits(item)}>Separar unidades para asignarlas</Action>}</View>)}
          <Action secondary onPress={() => change({ lines: [...draft.lines, blankLine()], reviewed: false })}>＋ Añadir consumo</Action>
          <Input label="Total de la boleta (opcional para comparar)" value={draft.declaredTotal} onChange={declaredTotal => change({ declaredTotal, reviewed: false })} numeric placeholder="Total impreso" />
          <View style={s.totalRow}><Text style={s.title}>Suma de consumos</Text><Text style={s.amount}>{formatMoney(draft.lines.reduce((sum, item) => sum + (parseMoney(item.amount) || 0), 0))}</Text></View>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: draft.reviewed }} onPress={() => change({ reviewed: !draft.reviewed })} style={s.checkRow}><Text style={[s.checkbox, draft.reviewed && { color: c.green }]}>{draft.reviewed ? '☑' : '☐'}</Text><Text style={s.checkLabel}>Revisé cantidades, importes y total.</Text></Pressable>
        </>}
        {step === 1 && <><Text style={s.description}>Inclúyete si también consumiste. Usaremos estos nombres para repartir y registrar pagos.</Text>{draft.participants.map((person, index) => <View key={person.id} style={s.personInput}><View style={{ flex: 1 }}><Input label={`Persona ${index + 1}`} value={person.name} onChange={name => change({ participants: draft.participants.map(item => item.id === person.id ? { ...item, name } : item) })} placeholder="Nombre o apodo" /></View><Pressable accessibilityRole="button" accessibilityLabel={`Quitar persona ${index + 1}`} onPress={() => change({ participants: draft.participants.filter(item => item.id !== person.id), lines: draft.lines.map(item => ({ ...item, participantIds: item.participantIds.filter(id => id !== person.id) })) })} style={s.smallButton}><Text style={{ color: c.red }}>Quitar</Text></Pressable></View>)}<Action secondary disabled={draft.participants.length >= 30} onPress={() => change({ participants: [...draft.participants, { id: newId('person'), name: '' }] })}>＋ Añadir persona</Action><Text style={s.note}>Entre 2 y 30 personas. Para nombres iguales, agrega un apellido.</Text></>}
        {step === 2 && <><Text style={s.section}>¿Cada uno paga lo suyo o todos por igual?</Text>{(['equal', 'items'] as const).map(mode => { const ModeIcon = mode === 'equal' ? Scale : Utensils; return <Pressable key={mode} accessibilityRole="radio" accessibilityState={{ checked: draft.mode === mode }} onPress={() => change({ mode })} style={[s.modeCard, draft.mode === mode && s.modeCardSelected]}><ModeIcon size={31} strokeWidth={1.9} color={c.primary} /><View style={{ flex: 1 }}><Text style={s.title}>{mode === 'equal' ? 'Por igual' : 'Por plato'}</Text><Text style={s.description}>{mode === 'equal' ? `Dividir el total entre ${draft.participants.length} personas.` : 'Elegir quién pidió cada consumo. Las bebidas se pueden compartir.'}</Text></View><View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>{draft.mode === mode && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.primary }} />}</View></Pressable>; })}<Text style={s.note}>Los céntimos sobrantes se reparten de forma estable. Nadie queda debiendo una diferencia de redondeo.</Text></>}
        {step === 3 && line && <>
          <View style={s.questionCard}>{line.sharedByAll ? <FileText size={42} strokeWidth={1.8} color={c.primary} /> : /jarra|botella|bebida|gaseosa|vino|cerveza|chicha|limonada/i.test(line.name) ? <Coffee size={42} strokeWidth={1.8} color={c.primary} /> : <Utensils size={42} strokeWidth={1.8} color={c.primary} />}<Text style={s.question}>{line.sharedByAll ? `${line.name}: entre todos` : `¿Quién pidió ${line.name}?`}</Text><Text style={s.amount}>{formatMoney(parseMoney(line.amount) || 0)}</Text><Text style={s.description}>{line.sharedByAll ? 'Este cargo general se divide automáticamente entre todas las personas.' : 'Selecciona una o varias personas. Si se compartió, dividiremos este importe entre las seleccionadas.'}</Text></View>
          <Action secondary onPress={() => changeLine(line.id, { participantIds: draft.participants.map(person => person.id) })}>Compartido entre todos, por igual</Action>
          {draft.participants.map(person => { const checked = line.participantIds.includes(person.id); return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} key={person.id} onPress={() => changeLine(line.id, { participantIds: checked ? line.participantIds.filter(id => id !== person.id) : [...line.participantIds, person.id] })} style={[s.assignPerson, checked && s.modeCardSelected]}><Text style={s.title}>{person.name}</Text><Text style={[s.checkbox, { color: checked ? c.primary : c.muted }]}>{checked ? '☑' : '☐'}</Text></Pressable>; })}
          <Text style={s.note}>{line.participantIds.length} {line.participantIds.length === 1 ? 'persona seleccionada' : 'personas seleccionadas'} · también puedes compartir solo entre algunas personas.</Text>
        </>}
        {step === 4 && draftSplit && <><Text style={s.description}>{draft.title} · {formatDay(draft.date)}</Text><View style={s.hero}><Text style={s.heroLabel}>Total a repartir</Text><Text style={s.heroAmount}>{formatMoney(draftSplit.totalCents)}</Text><Text style={s.heroFoot}>{draft.mode === 'equal' ? 'Por igual' : 'Por consumo'} · {draft.participants.length} personas</Text></View>{draftSplit.errors.map((error, index) => <Text key={index} style={s.warning}>{error}</Text>)}{draftSplit.shares.map(share => <View key={share.personId} style={s.card}><View style={s.row}><Text style={s.title}>{draft.participants.find(person => person.id === share.personId)?.name}</Text><Text style={s.amount}>{formatMoney(share.amountCents)}</Text></View>{share.items.map(item => <View key={item.itemId} style={s.breakdown}><Text style={s.breakdownName}>{item.name}</Text><Text style={s.description}>{formatMoney(item.amountCents)}</Text></View>)}</View>)}<Text style={s.note}>Después podrás marcar cada pago recibido o poner una fecha si alguien te paga otro día.</Text></>}
        {step < 4 ? <Action disabled={busy} testID="outing-next" onPress={next}>{step === 3 ? lineIndex === draft.lines.length - 1 ? 'Ver reparto por personas' : 'Siguiente consumo' : 'Continuar'}</Action> : <Action disabled={busy || !!draftSplit?.errors.length} testID="outing-save" onPress={() => { void finish(); }}>{busy ? 'Guardando…' : 'Guardar salida y controlar pagos'}</Action>}
        <Action secondary disabled={busy} onPress={back}>{step === 0 ? 'Guardar borrador y salir' : 'Atrás'}</Action>
      </>}
      {view === 'detail' && selected && selectedSplit && <>
        <Text style={s.description}>{formatDay(selected.date)} · {selected.mode === 'equal' ? 'Reparto equitativo' : 'Reparto por consumo'} · {selected.participants.length} personas</Text>
        <View style={s.hero}><Text style={s.heroLabel}>Pendiente de recibir</Text><Text style={s.heroAmount}>{formatMoney(selectedSplit.shares.filter(share => !selected.participants.find(person => person.id === share.personId)?.paidAt).reduce((sum, share) => sum + share.amountCents, 0))}</Text><Text style={s.heroFoot}>De un total de {formatMoney(selectedSplit.totalCents)}</Text></View>
        <Text style={s.description}>Marca lo que ya te pagaron. Esto registra el pago; el dinero se entrega por el medio que acuerden.</Text>
        {!props.notificationsEnabled && <Text style={s.note}>Recordatorios desactivados. Al elegir una fecha podrás activarlos.</Text>}
        {!!props.reminderIssue && <Text style={s.warning}>{props.reminderIssue}</Text>}
        {selectedSplit.shares.map(share => { const person = selected.participants.find(item => item.id === share.personId)!; const overdue = !person.paidAt && person.dueDate && person.dueDate < todayISO(); return <View key={person.id} style={s.card}><View style={s.row}><View style={{ flex: 1 }}><Text style={s.title}>{person.name}</Text><Text style={[s.badge, { color: person.paidAt ? c.green : overdue ? c.red : c.amber }]}>{share.amountCents === 0 ? 'Sin consumo asignado' : person.paidAt ? `✓ Pagó el ${formatDay(todayISO(new Date(person.paidAt)))}` : overdue ? 'Pago vencido' : 'Pendiente'}</Text></View><Text style={s.amount}>{formatMoney(share.amountCents)}</Text></View>{share.items.map(item => <View key={item.itemId} style={s.breakdown}><Text style={s.breakdownName}>{item.name}</Text><Text style={s.description}>{formatMoney(item.amountCents)}</Text></View>)}{share.amountCents > 0 && <><Pressable accessibilityRole="checkbox" accessibilityLabel={`Pago de ${person.name}`} accessibilityState={{ checked: !!person.paidAt, disabled: busy }} disabled={busy} onPress={() => checkPaid(person.id)} style={s.checkRow}><Text style={[s.checkbox, { color: person.paidAt ? c.green : c.muted }]}>{person.paidAt ? '☑' : '☐'}</Text><Text style={s.checkLabel}>{person.paidAt ? 'Pago recibido · deshacer' : 'Marcar como pagado'}</Text></Pressable>{!person.paidAt && <><Pressable accessibilityRole="button" accessibilityLabel={`Elegir fecha de pago de ${person.name}`} disabled={busy} onPress={() => setCalendar({ personId: person.id, value: person.dueDate || todayISO(), title: `¿Cuándo te paga ${person.name}?` })} style={s.dateButton}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ionicons name="calendar-outline" size={18} color={c.primary} /><Text style={s.link}>{person.dueDate ? formatDay(person.dueDate) : 'Me pagará otro día'}</Text></View><Text style={s.link}>Elegir</Text></Pressable>{person.dueDate && <Action secondary disabled={busy} onPress={() => { void mutateSelected(outing => ({ ...outing, participants: outing.participants.map(item => item.id === person.id ? { ...item, dueDate: undefined } : item) })); }}>Quitar fecha y recordatorio</Action>}</>}</>}</View>; })}
        <Action secondary onPress={() => { void shareSummary(); }}>Compartir resumen de la cuenta</Action>
        {selected.receiptUri && <Action secondary onPress={() => setPhoto(selected.receiptUri!)}>Ver boleta guardada</Action>}
        <Action secondary disabled={busy || !!draft || !!draftError} onPress={() => {
          if (selected.participants.some(person => !!person.paidAt)) { Alert.alert('Hay pagos registrados', 'Para cambiar los importes, deshaz primero los pagos. Así evitamos cambiar una cuenta que ya fue cobrada.'); return; }
          setDraft(fromOuting(selected)); setWarnings([]); setStep(0); setView('edit'); setMessage(null);
        }}>Editar reparto</Action>
        {!!draft && <Text style={s.note}>Termina o descarta el borrador de otra salida para editar este reparto.</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Eliminar salida ${selected.title}`} disabled={busy} onPress={() => Alert.alert('Eliminar salida', `Se eliminará “${selected.title}” y sus recordatorios de este teléfono.`, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: async () => { if (operationLock.current) return; operationLock.current = true; setBusy(true); try { await remove(selected.id); if (draft?.id === selected.id) setDraft(null); setView('list'); setSelectedId(null); } catch { setMessage('No pudimos eliminar la salida. Inténtalo otra vez.'); } finally { operationLock.current = false; setBusy(false); } } }])} style={s.smallButton}><Text style={{ color: c.red }}>Eliminar salida</Text></Pressable>
      </>}
    </ScrollView>
    {view === 'list' && navigation}
    {calendar && <DateSheet value={calendar.value} title={calendar.title} onSave={date => { void saveDate(date); }} onCancel={() => setCalendar(null)} />}
    {photo && <Modal animationType="fade" onRequestClose={() => setPhoto(null)}><View style={[s.root, { paddingTop: 55, paddingBottom: 30, paddingHorizontal: 20 }]}><Text style={s.title}>Boleta de la salida</Text><Image source={{ uri: photo }} resizeMode="contain" style={{ flex: 1, width: '100%' }} /><Action onPress={() => setPhoto(null)}>Cerrar foto</Action></View></Modal>}
  </KeyboardAvoidingView>;
}

const styles = (c: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg }, page: { padding: 22, paddingTop: Platform.OS === 'android' ? 32 : 16, paddingBottom: 42, flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }, kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, color: c.primary, marginBottom: 7 },
  heading: { color: c.ink, fontSize: 28, lineHeight: 34, fontWeight: '900', letterSpacing: -.6 }, heroEmoji: { fontSize: 38 }, back: { backgroundColor: c.surfaceRaised, borderRadius: 14, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }, backText: { fontSize: 32, color: c.ink },
  description: { color: c.muted, fontSize: 13, lineHeight: 20, marginTop: 5 }, title: { color: c.ink, fontSize: 17, fontWeight: '800', flexShrink: 1 }, section: { color: c.ink, fontSize: 21, fontWeight: '800', marginTop: 24 }, amount: { color: c.ink, fontSize: 19, fontWeight: '900', flexShrink: 0 }, note: { color: c.muted, fontSize: 12, lineHeight: 19, marginTop: 12, marginBottom: 5 }, link: { color: c.primary, fontSize: 13, fontWeight: '800' },
  hero: { padding: 23, borderRadius: 25, backgroundColor: c.primarySolid, marginVertical: 20 }, heroLabel: { color: c.onPrimaryMuted, fontSize: 13, fontWeight: '600' }, heroAmount: { color: c.onPrimary, fontSize: 34, fontWeight: '900', marginTop: 10 }, heroFoot: { color: c.onPrimaryMuted, fontSize: 12, marginTop: 8 },
  button: { backgroundColor: c.primarySolid, minHeight: 52, padding: 14, justifyContent: 'center', borderRadius: 16, marginTop: 12 }, secondary: { backgroundColor: c.surfaceRaised, borderColor: c.line, borderWidth: 1 }, buttonText: { color: c.onPrimary, fontWeight: '800', fontSize: 15, textAlign: 'center' }, secondaryText: { color: c.primary },
  card: { padding: 17, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 21, marginTop: 14 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  field: { marginTop: 15 }, label: { color: c.ink, fontWeight: '700', fontSize: 13, marginBottom: 7 }, input: { minHeight: 49, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 11, backgroundColor: c.surfaceRaised, borderWidth: 1, borderColor: c.line, color: c.ink, fontSize: 16 },
  dateButton: { marginTop: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.lilac, padding: 14, borderRadius: 14, gap: 8 },
  captureBox: { padding: 17, backgroundColor: c.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: c.primary, borderRadius: 20, marginTop: 21 }, loading: { padding: 20, alignItems: 'center' }, receiptThumb: { width: '100%', height: 150, backgroundColor: c.surfaceRaised, borderRadius: 15, marginTop: 17, marginBottom: 8 },
  smallButton: { minHeight: 44, padding: 10, alignItems: 'center', justifyContent: 'center' }, warning: { padding: 13, borderRadius: 13, backgroundColor: c.warningBg, color: c.amber, lineHeight: 20, fontSize: 13, marginTop: 12 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 20, borderBottomWidth: 1, borderColor: c.line }, checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }, checkbox: { fontSize: 26, color: c.muted }, checkLabel: { color: c.ink, fontSize: 14, fontWeight: '700', flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 }, chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 }, chipSelected: { backgroundColor: c.lilac, borderColor: c.primary }, chipText: { color: c.muted, fontWeight: '700', fontSize: 12 },
  badge: { marginTop: 10, fontSize: 12, fontWeight: '700' }, empty: { paddingVertical: 40, alignItems: 'center', gap: 9 }, emptyEmoji: { fontSize: 44, marginBottom: 12 },
  progress: { flexDirection: 'row', gap: 6, marginTop: 16 }, progressPart: { flex: 1, height: 4, borderRadius: 3 }, personInput: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  modeCard: { flexDirection: 'row', gap: 13, alignItems: 'center', padding: 17, backgroundColor: c.surface, borderWidth: 2, borderColor: c.line, borderRadius: 22, marginTop: 17 }, modeCardSelected: { backgroundColor: c.lilac, borderColor: c.primary }, modeEmoji: { fontSize: 28 },
  questionCard: { backgroundColor: c.surface, borderRadius: 24, padding: 24, marginTop: 20, alignItems: 'center', gap: 9 }, question: { color: c.ink, fontSize: 25, fontWeight: '900', textAlign: 'center' }, assignPerson: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 17, padding: 15, marginTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  breakdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 9 }, breakdownName: { flex: 1, color: c.muted, fontSize: 12, lineHeight: 18 },
});
