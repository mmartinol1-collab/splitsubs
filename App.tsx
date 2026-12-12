import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Notifications from 'expo-notifications';
import { Alert } from './src/ui/alerts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme, type Palette, type ThemeMode } from './src/theme';
import { OutingsScreen } from './src/outings/OutingsScreen';
import { DateSheet } from './src/outings/DateSheet';
import { useOutings } from './src/outings/store';
import { buildOutingReminderCandidates, dateFromISO, todayISO } from './src/outings/model';
import { reconcileReminders, requestReminderPermission } from './src/reminders';
import type { Reminder } from './src/reminders/scheduler';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleHelp from 'lucide-react-native/icons/circle-help';
import CreditCard from 'lucide-react-native/icons/credit-card';
import HomeIcon from 'lucide-react-native/icons/house';
import Info from 'lucide-react-native/icons/info';
import Moon from 'lucide-react-native/icons/moon';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import Sun from 'lucide-react-native/icons/sun';
import User from 'lucide-react-native/icons/user';
import Utensils from 'lucide-react-native/icons/utensils';
import WalletCards from 'lucide-react-native/icons/wallet-cards';
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const STORAGE_KEY = '@splitsubs/data/v1';
const ACCOUNT_KEY = '@splitsubs/account/v1';

type Screen = 'welcome' | 'login' | 'register' | 'home' | 'payments' | 'outings' | 'profile' | 'create' | 'join' | 'detail' | 'member';
type PaymentStatus = 'paid' | 'pending' | 'overdue';

type Member = {
  id: string;
  name: string;
  initials: string;
  amount: number;
  dueDate: string;
  status: PaymentStatus;
};

type PaymentRecord = { id: string; memberName: string; amount: number; paidAt: string; previousDueDate?: string };

type Subscription = {
  id: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  dueDate: string;
  code: string;
  role: 'Administrador' | 'Integrante';
  members: Member[];
  history?: PaymentRecord[];
};

function validSubscriptions(value: unknown): value is Subscription[] {
  return Array.isArray(value) && value.every(sub => sub &&
    ['id', 'name', 'icon', 'color', 'code'].every(key => typeof sub[key] === 'string') &&
    Number.isFinite(sub.total) && sub.total >= 0 && typeof sub.dueDate === 'string' && !!sub.dueDate.trim() &&
    ['Administrador', 'Integrante'].includes(sub.role) && Array.isArray(sub.members) &&
    sub.members.every((member: Member) => member && typeof member.id === 'string' && typeof member.name === 'string' &&
      typeof member.initials === 'string' && Number.isFinite(member.amount) && member.amount >= 0 && dateFromISO(member.dueDate) &&
      ['paid', 'pending', 'overdue'].includes(member.status)) &&
    (sub.history === undefined || (Array.isArray(sub.history) && sub.history.every((record: PaymentRecord) => record &&
      typeof record.id === 'string' && typeof record.memberName === 'string' && Number.isFinite(record.amount) &&
      typeof record.paidAt === 'string' && Number.isFinite(Date.parse(record.paidAt))))));
}

const SERVICES = [
  { name: 'Netflix', icon: 'N', color: '#E50914', category: 'Series' },
  { name: 'Spotify', icon: '♫', color: '#1DB954', category: 'Música' },
  { name: 'ChatGPT Plus', icon: 'AI', color: '#10A37F', category: 'IA' },
  { name: 'Prime Video', icon: 'P', color: '#00A8E1', category: 'Series' },
  { name: 'Disney+', icon: 'D+', color: '#113CCF', category: 'Series' },
  { name: 'Max', icon: 'M', color: '#5B2BE0', category: 'Series' },
  { name: 'YouTube Premium', icon: '▶', color: '#FF0000', category: 'Video' },
  { name: 'Apple Music', icon: '♪', color: '#FA2D55', category: 'Música' },
  { name: 'Canva Pro', icon: 'C', color: '#7D2AE8', category: 'Diseño' },
  { name: 'Crunchyroll', icon: 'C+', color: '#F47521', category: 'Anime' },
  { name: 'Microsoft 365', icon: 'M', color: '#D83B01', category: 'Trabajo' },
  { name: 'Otro servicio', icon: '＋', color: '#6558E8', category: 'Personalizado' },
];

const AVATARS = [
  { emoji: '✨', label: 'Brillante', color: '#EEE8FF' },
  { emoji: '😎', label: 'Relax', color: '#E5F7F1' },
  { emoji: '👑', label: 'La jefa', color: '#FFF1C7' },
  { emoji: '🌸', label: 'Florecer', color: '#FFE8F1' },
  { emoji: '🚀', label: 'Imparable', color: '#E5EEFF' },
  { emoji: '🦋', label: 'Libre', color: '#E8F5FF' },
  { emoji: '🐼', label: 'Tranquila', color: '#ECECF2' },
  { emoji: '💜', label: 'SplitSubs', color: '#EAE6FF' },
];

const INITIAL_SUBSCRIPTIONS: Subscription[] = [
  {
    id: 'netflix', name: 'Netflix', icon: 'N', color: '#E50914', total: 59.9,
    dueDate: '15 sep', code: 'NFLX-4821', role: 'Administrador',
    history: [{ id: 'h1', memberName: 'Marielsys', amount: 14.98, paidAt: '2026-08-15T12:00:00.000Z' }], members: [
      { id: 'm1', name: 'Marielsys', initials: 'MM', amount: 14.98, dueDate: '2026-09-02', status: 'paid' },
      { id: 'm2', name: 'Valeria', initials: 'VA', amount: 14.98, dueDate: '2026-09-05', status: 'pending' },
      { id: 'm3', name: 'Daniel', initials: 'DA', amount: 14.98, dueDate: '2026-09-18', status: 'overdue' },
      { id: 'm4', name: 'José', initials: 'JO', amount: 14.96, dueDate: '2026-09-25', status: 'paid' },
    ],
  },
  {
    id: 'chatgpt', name: 'ChatGPT Plus', icon: 'AI', color: '#10A37F', total: 80,
    dueDate: '20 sep', code: 'GPT-9204', role: 'Administrador',
    history: [{ id: 'h2', memberName: 'Marielsys', amount: 40, paidAt: '2026-08-20T12:00:00.000Z' }], members: [
      { id: 'm5', name: 'Marielsys', initials: 'MM', amount: 40, dueDate: '2026-09-10', status: 'paid' },
      { id: 'm6', name: 'Andrea', initials: 'AN', amount: 40, dueDate: '2026-09-20', status: 'pending' },
    ],
  },
  {
    id: 'spotify', name: 'Spotify', icon: '♫', color: '#1DB954', total: 32.9,
    dueDate: '28 sep', code: 'SPOT-1736', role: 'Integrante',
    history: [], members: [
      { id: 'm7', name: 'Marielsys', initials: 'MM', amount: 10.97, dueDate: '2026-09-12', status: 'pending' },
      { id: 'm8', name: 'Lucía', initials: 'LU', amount: 10.97, dueDate: '2026-09-21', status: 'paid' },
      { id: 'm9', name: 'Carlos', initials: 'CA', amount: 10.96, dueDate: '2026-09-28', status: 'paid' },
    ],
  },
];

const money = (value: number) => `S/ ${value.toFixed(2)}`;
const formatDate = (value: string | Date) => {
  const date = typeof value === 'string' ? new Date(`${value}T12:00:00`) : value;
  return date.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
};
const statusText = (status: PaymentStatus) => status === 'paid' ? 'Pagado' : status === 'overdue' ? 'Vencido' : 'Pendiente';
const statusColor = (status: PaymentStatus, C: Palette) => status === 'paid' ? C.green : status === 'overdue' ? C.red : C.amber;
const localIsoDate = (date: Date) => `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`;
const effectiveStatus = (member: Member): PaymentStatus => {
  if (member.status === 'paid' && member.dueDate > localIsoDate(new Date())) return 'paid';
  return member.dueDate < localIsoDate(new Date()) ? 'overdue' : 'pending';
};
const nextMonthlyDate = (isoDate: string) => {
  const source = new Date(`${isoDate}T12:00:00`); const originalDay = source.getDate();
  const targetMonth = source.getMonth() + 1; const targetYear = source.getFullYear() + Math.floor(targetMonth / 12); const normalizedMonth = targetMonth % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  return localIsoDate(new Date(targetYear, normalizedMonth, Math.min(originalDay, lastDay), 12));
};

function CalendarModal({ visible, value, title, onChange, onClose }: { visible: boolean; value: Date; title: string; onChange: (date: Date) => void; onClose: () => void }) {
  return visible ? <DateSheet value={todayISO(value)} title={title} onCancel={onClose} onSave={iso => {
    const selected = dateFromISO(iso);
    if (selected) onChange(selected);
    onClose();
  }} /> : null;
}

function ServicePicker({ visible, selected, onSelect, onClose }: { visible: boolean; selected: string; onSelect: (service: typeof SERVICES[number]) => void; onClose: () => void }) {
  const { C, s, isDark } = useAppTheme();
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={s.modalBackdrop}><Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={s.pickerSheet}><View style={s.sheetHandle} /><Text style={s.pickerTitle}>Elige una aplicación</Text><Text style={s.pickerSubtitle}>Personalizaremos el grupo con su identidad.</Text>
        <ScrollView style={s.pickerScroll} contentContainerStyle={s.serviceGrid} showsVerticalScrollIndicator={false}>
          {SERVICES.map(service => <Pressable key={service.name} onPress={() => { onSelect(service); onClose(); }} style={[s.serviceChoice, selected === service.name && s.serviceChoiceActive]}>
            <View style={[s.serviceChoiceIcon, { backgroundColor: service.color }]}><Text style={s.serviceChoiceLetter}>{service.icon}</Text></View><Text numberOfLines={1} style={s.serviceChoiceName}>{service.name}</Text><Text style={s.serviceChoiceCategory}>{service.category}</Text>
          </Pressable>)}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

function AvatarPicker({ visible, selected, onSelect, onClose }: { visible: boolean; selected: string; onSelect: (avatar: typeof AVATARS[number]) => void; onClose: () => void }) {
  const { C, s, isDark } = useAppTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.modalBackdrop}><Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={s.avatarSheet}><View style={s.sheetHandle} /><Text style={s.pickerTitle}>Elige tu vibra ✨</Text><Text style={s.pickerSubtitle}>Este será tu toque personal en SplitSubs.</Text>
        <View style={s.avatarGrid}>{AVATARS.map(avatar => <Pressable key={avatar.emoji} onPress={() => { onSelect(avatar); onClose(); }} style={[s.avatarChoice, { backgroundColor: isDark ? `${avatar.color}22` : avatar.color }, selected === avatar.emoji && s.avatarChoiceActive]}><Text style={s.avatarEmoji}>{avatar.emoji}</Text><Text style={s.avatarLabel}>{avatar.label}</Text></Pressable>)}</View>
      </View>
    </View>
  </Modal>;
}

function Logo({ compact = false }: { compact?: boolean }) {
  const { C, s, isDark } = useAppTheme();
  return (
    <View style={s.logoRow}>
      <View style={[s.logoMark, compact && s.logoMarkSmall]}><Text style={s.logoLetter}>S</Text></View>
      <Text style={[s.logoName, compact && s.logoNameSmall]}>SplitSubs</Text>
    </View>
  );
}

function Button({ label, onPress, secondary = false, disabled = false }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  const { C, s, isDark } = useAppTheme();
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.buttonSecondary, disabled && s.buttonDisabled, pressed && s.pressed]}>
      <Text style={[s.buttonText, secondary && s.buttonTextSecondary]}>{label}</Text>
    </Pressable>
  );
}

function Field({ label, value, onChangeText, placeholder, secureTextEntry = false, keyboardType = 'default' }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder: string;
  secureTextEntry?: boolean; keyboardType?: 'default' | 'email-address' | 'numeric';
}) {
  const { C, s, isDark } = useAppTheme();
  return (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput accessibilityLabel={label} style={s.input} value={value} onChangeText={onChangeText} placeholder={placeholder}
        placeholderTextColor={C.placeholder} selectionColor={C.primary} keyboardAppearance={isDark ? 'dark' : 'light'} secureTextEntry={secureTextEntry} keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'} />
    </View>
  );
}

function Header({ title, subtitle, onBack, action }: { title: string; subtitle?: string; onBack?: () => void; action?: React.ReactNode }) {
  const { C, s, isDark } = useAppTheme();
  return (
    <View style={s.header}>
      {onBack ? <Pressable onPress={onBack} style={s.back}><Text style={s.backText}>‹</Text></Pressable> : <Logo compact />}
      <View style={s.headerCopy}><Text style={s.headerTitle}>{title}</Text>{subtitle && <Text style={s.headerSubtitle}>{subtitle}</Text>}</View>
      {action || <View style={s.headerSpacer} />}
    </View>
  );
}

function Welcome({ go }: { go: (screen: Screen) => void }) {
  const { C, s, isDark } = useAppTheme();
  return (
    <View style={s.welcome}>
      <View style={s.glowOne} /><View style={s.glowTwo} />
      <Logo />
      <View style={s.welcomeCenter}>
        <View style={s.cardsArt}>
          <View style={[s.artCard, s.artPink]}><View style={[s.appCircle, { backgroundColor: '#E50914' }]}><Text style={s.appLetter}>N</Text></View></View>
          <View style={[s.artCard, s.artGreen]}><View style={[s.appCircle, { backgroundColor: '#10A37F' }]}><Text style={s.appLetter}>AI</Text></View></View>
          <View style={[s.artCard, s.artFront]}>
            <View style={[s.appCircle, { backgroundColor: C.primary }]}><Text style={s.appLetter}>S</Text></View>
            <View style={s.fakeLines}><View style={s.fakeLineOne} /><View style={s.fakeLineTwo} /></View>
            <View style={s.check}><Text style={s.checkText}>✓</Text></View>
          </View>
        </View>
        <Text style={s.welcomeTitle}>Compartir es fácil.{`\n`}Cobrar también.</Text>
        <Text style={s.welcomeText}>{Platform.OS === 'web' ? 'Tus suscripciones y salidas, con la fecha de pago de cada persona. Gratis y en tu dispositivo.' : 'Organiza suscripciones compartidas, controla los pagos y recibe recordatorios a tiempo.'}</Text>
      </View>
      <View><Button label={Platform.OS === 'web' ? 'Crear mi perfil local' : 'Crear cuenta'} onPress={() => go('register')} /><Button label={Platform.OS === 'web' ? 'Abrir mi perfil guardado' : 'Ya tengo una cuenta'} secondary onPress={() => go('login')} /></View>
    </View>
  );
}

function Auth({ mode, go, onDone }: { mode: 'login' | 'register'; go: (screen: Screen) => void; onDone: (data: { name: string; email: string; password: string; avatar: string; mode: 'login' | 'register' }) => void }) {
  const { C, s, isDark } = useAppTheme();
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]); const [showAvatars, setShowAvatars] = useState(false);
  const register = mode === 'register';
  const submit = () => {
    if (Platform.OS === 'web') {
      if (register && !name.trim()) { Alert.alert('Tu nombre', 'Escribe cómo quieres aparecer en tus cuentas.'); return; }
      onDone({ name: name.trim(), email: '', password: '', avatar: avatar.emoji, mode });
      return;
    }
    if ((register && !name.trim()) || !email.includes('@') || password.length < 6) {
      Alert.alert('Revisa tus datos', 'Completa los campos y usa una contraseña de al menos 6 caracteres.'); return;
    }
    onDone({ name: name.trim() || 'Marielsys', email: email.trim().toLowerCase(), password, avatar: avatar.emoji, mode });
  };
  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.formPage} keyboardShouldPersistTaps="handled">
        <Header title={Platform.OS === 'web' ? (register ? 'Tu espacio personal' : 'Tu perfil guardado') : register ? 'Crea tu cuenta' : 'Bienvenida de nuevo'} subtitle={register ? 'Empieza a organizar tus pagos.' : 'Tus suscripciones te esperan.'} onBack={() => go('welcome')} />
        <View style={s.authArt}>{register ? <Pressable onPress={() => setShowAvatars(true)} style={[s.authAvatar, { backgroundColor: isDark ? `${avatar.color}22` : avatar.color }]}><Text style={s.authAvatarEmoji}>{avatar.emoji}</Text><View style={s.avatarPlus}><Text style={s.avatarPlusText}>＋</Text></View><Text style={s.changeAvatar}>Toca para elegir tu avatar</Text></Pressable> : <View style={s.authIcon}><Text style={s.authIconText}>→</Text></View>}</View>
        <AvatarPicker visible={showAvatars} selected={avatar.emoji} onSelect={setAvatar} onClose={() => setShowAvatars(false)} />
        {register && <Field label="Nombre" value={name} onChangeText={setName} placeholder="Tu nombre" />}
        {Platform.OS === 'web' ? <Text style={{ color: C.muted, lineHeight: 22, marginBottom: 18 }}>Este es un perfil local, sin correo ni contraseña. No es una cuenta en la nube ni un bloqueo de seguridad. Tus datos se guardan en este navegador y no se sincronizan con otros teléfonos. Si borras los datos del sitio, puedes perderlos.</Text> : <><Field label="Correo electrónico" value={email} onChangeText={setEmail} placeholder="nombre@correo.com" keyboardType="email-address" /><Field label="Contraseña" value={password} onChangeText={setPassword} placeholder="Mínimo 6 caracteres" secureTextEntry /></>}
        <Button label={Platform.OS === 'web' ? (register ? 'Guardar mi perfil' : 'Abrir perfil') : register ? 'Crear mi cuenta' : 'Iniciar sesión'} onPress={submit} />
        <Pressable onPress={() => go(register ? 'login' : 'register')}><Text style={s.switchAuth}>{Platform.OS === 'web' ? (register ? 'Ya tengo un perfil en este dispositivo' : 'Crear un perfil local') : register ? '¿Ya tienes cuenta? Inicia sesión' : '¿Aún no tienes cuenta? Regístrate'}</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SubscriptionCard({ item, onPress }: { item: Subscription; onPress: () => void }) {
  const { C, s, isDark } = useAppTheme();
  const pending = item.members.filter(m => effectiveStatus(m) !== 'paid').length;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.subCard, pressed && s.pressed]}>
      <View style={[s.subIcon, { backgroundColor: item.color }]}><Text style={s.subIconText}>{item.icon}</Text></View>
      <View style={s.subInfo}><Text style={s.subName}>{item.name}</Text><Text style={s.subMeta}>{item.members.length} integrantes · vence {item.dueDate}</Text></View>
      <View style={s.subRight}><Text style={s.subAmount}>{money(item.total)}</Text><Text style={[s.pendingCount, { color: pending ? C.amber : C.green }]}>{pending ? `${pending} pendientes` : 'Todo pagado'}</Text></View>
    </Pressable>
  );
}

function BottomNav({ screen, go }: { screen: Screen; go: (screen: Screen) => void }) {
  const { C, s, isDark } = useAppTheme();
  const items = [
    { key: 'home' as Screen, Icon: HomeIcon, label: 'Inicio' },
    { key: 'payments' as Screen, Icon: WalletCards, label: 'Pagos' },
    { key: 'outings' as Screen, Icon: Utensils, label: 'Salidas' },
    { key: 'profile' as Screen, Icon: User, label: 'Perfil' },
  ];
  return <View style={s.bottomNav}>{items.map(({ key, Icon, label }) => <Pressable key={key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: screen === key }} onPress={() => go(key)} style={s.navItem}><Icon size={22} strokeWidth={screen === key ? 2.6 : 2} color={screen === key ? C.primary : C.muted} /><Text style={[s.navLabel, screen === key && s.navActive]}>{label}</Text></Pressable>)}</View>;
}

function Home({ name, avatar, subscriptions, go, open }: { name: string; avatar: string; subscriptions: Subscription[]; go: (screen: Screen) => void; open: (id: string) => void }) {
  const { C, s, isDark } = useAppTheme();
  const owed = subscriptions.flatMap(x => x.members).filter(x => effectiveStatus(x) !== 'paid').reduce((sum, x) => sum + x.amount, 0);
  return (
    <View style={s.pageWithNav}>
      <ScrollView contentContainerStyle={s.pageContent} showsVerticalScrollIndicator={false}>
        <Header title={`Hola, ${name.split(' ')[0]}`} subtitle="Aquí tienes el resumen de este mes." action={<View style={s.avatar}><Text style={s.homeAvatarEmoji}>{avatar}</Text></View>} />
        <View style={s.balanceCard}><Text style={s.balanceLabel}>Pagos pendientes</Text><Text style={s.balanceValue}>{money(owed)}</Text><Text style={s.balanceHint}>Entre todas tus suscripciones</Text><View style={s.balanceDecoration} /></View>
        <View style={s.quickRow}>
          <Pressable style={s.quickAction} onPress={() => go('create')}><View style={s.quickIcon}><Text style={s.quickIconText}>＋</Text></View><Text style={s.quickText}>Crear grupo</Text></Pressable>
          <Pressable style={s.quickAction} onPress={() => go('join')}><View style={[s.quickIcon, s.quickIconAlt]}><Text style={[s.quickIconText, { color: C.green }]}>#</Text></View><Text style={s.quickText}>Ingresar código</Text></Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => go('outings')} style={[s.settingRow, { borderRadius: 18, padding: 18, backgroundColor: C.lilac }]}><ReceiptText size={24} color={C.primary} /><View style={{ flex: 1, marginLeft: 12 }}><Text style={s.settingText}>Divide la cuenta de una salida</Text><Text style={{ color: C.muted, marginTop: 6, fontSize: 12 }}>Boleta, platos compartidos y cobros por persona</Text></View><ChevronRight size={21} color={C.primary} /></Pressable>
        <View style={s.sectionTitleRow}><Text style={s.sectionTitle}>Mis suscripciones</Text><Text style={s.sectionCount}>{subscriptions.length}</Text></View>
        {subscriptions.map(item => <SubscriptionCard key={item.id} item={item} onPress={() => open(item.id)} />)}
      </ScrollView>
      <BottomNav screen="home" go={go} />
    </View>
  );
}

function Payments({ subscriptions, go, open }: { subscriptions: Subscription[]; go: (screen: Screen) => void; open: (id: string) => void }) {
  const { C, s, isDark } = useAppTheme();
  const payments = subscriptions.flatMap(sub => sub.members.filter(m => m.name === 'Marielsys' || effectiveStatus(m) !== 'paid').map(member => ({ sub, member })));
  return (
    <View style={s.pageWithNav}><ScrollView contentContainerStyle={s.pageContent}>
      <Header title="Próximos pagos" subtitle="Mantén tus cuentas al día." />
      <View style={s.filterRow}><View style={[s.filterChip, s.filterActive]}><Text style={s.filterActiveText}>Todos</Text></View><View style={s.filterChip}><Text style={s.filterText}>Pendientes</Text></View><View style={s.filterChip}><Text style={s.filterText}>Pagados</Text></View></View>
      {payments.map(({ sub, member }) => <Pressable key={`${sub.id}-${member.id}`} onPress={() => open(sub.id)} style={s.paymentRow}>
        <View style={[s.smallIcon, { backgroundColor: sub.color }]}><Text style={s.smallIconText}>{sub.icon}</Text></View>
        <View style={s.paymentInfo}><Text style={s.paymentName}>{sub.name}</Text><Text style={s.paymentDate}>Vence {formatDate(member.dueDate)}</Text></View>
        <View><Text style={s.paymentAmount}>{money(member.amount)}</Text><View style={[s.statusPill, { backgroundColor: `${statusColor(effectiveStatus(member), C)}18` }]}><Text style={[s.statusText, { color: statusColor(effectiveStatus(member), C) }]}>{statusText(effectiveStatus(member))}</Text></View></View>
      </Pressable>)}
    </ScrollView><BottomNav screen="payments" go={go} /></View>
  );
}

function CreateGroup({ go, onCreate }: { go: (screen: Screen) => void; onCreate: (sub: Subscription) => void }) {
  const { C, s, isDark } = useAppTheme();
  const [name, setName] = useState(''); const [total, setTotal] = useState('');
  const [service, setService] = useState<typeof SERVICES[number] | null>(null); const [showServices, setShowServices] = useState(false);
  const [date, setDate] = useState(new Date()); const [showCalendar, setShowCalendar] = useState(false);
  const [people, setPeople] = useState('2');
  const create = () => {
    const amount = Number(total.replace(',', '.')); const count = Math.max(1, Number(people));
    if (!name.trim() || !amount) { Alert.alert('Faltan datos', 'Escribe el servicio y el monto total.'); return; }
    const id = `${Date.now()}`; const share = amount / count;
    const isoDate = todayISO(date);
    onCreate({ id, name: name.trim(), icon: service?.icon || name.trim().slice(0, 2).toUpperCase(), color: service?.color || C.primarySolid, total: amount, dueDate: formatDate(date), code: `SUB-${id.slice(-4)}`, role: 'Administrador', history: [], members: Array.from({ length: count }, (_, i) => ({ id: `${id}-${i}`, name: i === 0 ? 'Marielsys' : `Integrante ${i + 1}`, initials: i === 0 ? 'MM' : `I${i + 1}`, amount: share, dueDate: isoDate, status: 'pending' as PaymentStatus })) });
  };
  return <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={s.formPage} keyboardShouldPersistTaps="handled">
    <Header title="Nueva suscripción" subtitle="Crea un grupo y comparte el código." onBack={() => go('home')} />
    <Pressable onPress={() => setShowServices(true)} style={[s.createIcon, service && { backgroundColor: service.color }]}><Text style={[s.createIconText, service && { color: C.onPrimary, fontSize: 25 }]}>{service?.icon || '＋'}</Text><View style={s.iconEditBadge}><Text style={s.iconEditText}>{service ? '✎' : '＋'}</Text></View></Pressable>
    <Text style={s.iconPickerHint}>{service ? service.name : 'Toca para elegir la aplicación'}</Text>
    <ServicePicker visible={showServices} selected={service?.name || ''} onSelect={selected => { setService(selected); setName(selected.name === 'Otro servicio' ? '' : selected.name); }} onClose={() => setShowServices(false)} />
    <Field label="Servicio o aplicación" value={name} onChangeText={setName} placeholder="Ej. Netflix" />
    <Field label="Monto total mensual" value={total} onChangeText={setTotal} placeholder="Ej. 59.90" keyboardType="numeric" />
    <View style={s.fieldWrap}><Text style={s.fieldLabel}>Fecha inicial de referencia</Text><Pressable onPress={() => setShowCalendar(true)} style={s.dateButton}><Text style={s.dateButtonIcon}>▣</Text><Text style={s.dateButtonText}>{formatDate(date)}</Text><Text style={s.dateButtonArrow}>›</Text></Pressable></View>
    <CalendarModal visible={showCalendar} value={date} title="Fecha inicial de pago" onChange={setDate} onClose={() => setShowCalendar(false)} />
    <Field label="Número de integrantes" value={people} onChangeText={setPeople} placeholder="Ej. 4" keyboardType="numeric" />
    <View style={s.tip}><Info size={23} color={C.primary} /><Text style={s.tipText}>Esta es una fecha inicial. Dentro del grupo podrás asignar a cada integrante su propia fecha de pago desde el calendario.</Text></View>
    <Button label="Crear suscripción" onPress={create} />
  </ScrollView></KeyboardAvoidingView>;
}

function JoinGroup({ go, onJoin }: { go: (screen: Screen) => void; onJoin: (code: string) => void }) {
  const { C, s, isDark } = useAppTheme();
  const [code, setCode] = useState('');
  return <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><View style={s.formPage}>
    <Header title="Unirse a un grupo" subtitle="Ingresa el código que recibiste." onBack={() => go('home')} />
    <View style={s.joinHero}><Text style={s.joinHash}>#</Text><Text style={s.joinTitle}>Código de invitación</Text><Text style={s.joinText}>Lo encontrarás en los detalles de la suscripción que compartieron contigo.</Text></View>
    <TextInput value={code} onChangeText={value => setCode(value.toUpperCase())} placeholder="EJ. NFLX-4821" placeholderTextColor={C.placeholder} selectionColor={C.primary} keyboardAppearance={isDark ? 'dark' : 'light'} autoCapitalize="characters" style={s.codeInput} />
    <Button label="Buscar suscripción" disabled={code.trim().length < 4} onPress={() => onJoin(code.trim())} />
  </View></KeyboardAvoidingView>;
}

function Detail({ sub, go, toggle, updateDate, manageMember, removeGroup }: { sub: Subscription; go: (screen: Screen) => void; toggle: (memberId: string) => void; updateDate: (memberId: string, date: Date) => void; manageMember: (memberId?: string) => void; removeGroup: () => void }) {
  const { C, s, isDark } = useAppTheme();
  const [calendarMemberId, setCalendarMemberId] = useState<string | null>(null);
  const paid = sub.members.filter(m => effectiveStatus(m) === 'paid').reduce((sum, m) => sum + m.amount, 0);
  const progress = Math.min(100, Math.round((paid / sub.total) * 100));
  const calendarMember = sub.members.find(member => member.id === calendarMemberId);
  const share = async () => {
    await Clipboard.setStringAsync(sub.code);
    Alert.alert('Código copiado', `${sub.code}\n\nYa puedes pegarlo y compartirlo con los integrantes.`);
  };
  return <ScrollView contentContainerStyle={s.detailPage}>
    <Header title="Detalle" onBack={() => go('home')} action={<Pressable onPress={share} style={s.shareBtn}><Text style={s.shareBtnText}>Compartir</Text></Pressable>} />
    <View style={s.detailHero}><View style={[s.detailIcon, { backgroundColor: sub.color }]}><Text style={s.detailIconText}>{sub.icon}</Text></View><Text style={s.detailName}>{sub.name}</Text><Text style={s.detailRole}>{sub.role}</Text></View>
    <View style={s.progressCard}><View style={s.progressTop}><View><Text style={s.progressLabel}>Recaudado</Text><Text style={s.progressAmount}>{money(paid)} <Text style={s.progressTotal}>de {money(sub.total)}</Text></Text></View><Text style={s.progressPercent}>{progress}%</Text></View><View style={s.progressTrack}><View style={[s.progressFill, { width: `${progress}%` }]} /></View><Text style={s.progressDate}>Próximo cobro: {sub.dueDate}</Text></View>
    <View style={s.codeCard}><View><Text style={s.codeLabel}>Código del grupo</Text><Text style={s.codeValue}>{sub.code}</Text></View><Pressable onPress={share}><Text style={s.copyText}>Copiar</Text></Pressable></View>
    <View style={s.sectionTitleRow}><Text style={s.sectionTitle}>Integrantes</Text><Text style={s.sectionCount}>{sub.members.length}</Text><Pressable onPress={() => manageMember()} style={s.addMemberBtn}><Text style={s.addMemberBtnText}>＋ Añadir</Text></Pressable></View>
    {sub.members.map(member => <View key={member.id} style={s.memberRow}><View style={s.memberAvatar}><Text style={s.memberInitials}>{member.initials}</Text></View><View style={s.memberInfo}><Pressable onPress={() => manageMember(member.id)}><Text style={s.memberName}>{member.name}</Text><Text style={s.memberDue}>Debe {money(member.amount)} · tocar para editar</Text></Pressable><Pressable onPress={() => setCalendarMemberId(member.id)} hitSlop={8}><Text style={s.memberCalendar}>▣  {formatDate(member.dueDate)}  · cambiar fecha</Text></Pressable></View><Pressable onPress={() => toggle(member.id)} style={[s.memberStatus, { backgroundColor: `${statusColor(effectiveStatus(member), C)}18` }]}><Text style={[s.memberStatusText, { color: statusColor(effectiveStatus(member), C) }]}>{statusText(effectiveStatus(member))}</Text></Pressable></View>)}
    {calendarMember && <CalendarModal visible value={new Date(`${calendarMember.dueDate}T12:00:00`)} title={`Próximo pago de ${calendarMember.name}`} onChange={date => updateDate(calendarMember.id, date)} onClose={() => setCalendarMemberId(null)} />}
    <View style={s.historyCard}><Text style={s.historyTitle}>Historial reciente</Text>{sub.history?.length ? sub.history.slice(0, 5).map(record => <View key={record.id} style={s.historyRecord}><Text style={s.historyItem}>✓ {record.memberName} pagó {money(record.amount)}</Text><Text style={s.historyDate}>{new Date(record.paidAt).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })}</Text></View>) : <Text style={s.emptyHistory}>Aún no hay pagos registrados.</Text>}</View>
    {sub.role === 'Administrador' && <Pressable onPress={removeGroup} style={s.deleteGroup}><Text style={s.deleteGroupText}>Eliminar suscripción</Text></Pressable>}
  </ScrollView>;
}

function MemberForm({ member, go, save, remove }: { member?: Member; go: (screen: Screen) => void; save: (data: { name: string; amount: number; date: Date }) => void; remove: () => void }) {
  const { C, s, isDark } = useAppTheme();
  const [memberName, setMemberName] = useState(member?.name || '');
  const [amount, setAmount] = useState(member ? `${member.amount}` : '');
  const [date, setDate] = useState(member ? new Date(`${member.dueDate}T12:00:00`) : new Date());
  const [showCalendar, setShowCalendar] = useState(false);
  const submit = () => {
    const parsed = Number(amount.replace(',', '.'));
    if (!memberName.trim() || !parsed || parsed <= 0) { Alert.alert('Revisa los datos', 'Escribe el nombre y un monto válido.'); return; }
    save({ name: memberName.trim(), amount: parsed, date });
  };
  return <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={s.formPage} keyboardShouldPersistTaps="handled">
    <Header title={member ? 'Editar integrante' : 'Nuevo integrante'} subtitle="Monto y fecha de pago individuales." onBack={() => go('detail')} />
    <View style={s.createIcon}><Text style={s.createIconText}>{member ? '✎' : '＋'}</Text></View>
    <Field label="Nombre" value={memberName} onChangeText={setMemberName} placeholder="Nombre del integrante" />
    <Field label="Monto que paga" value={amount} onChangeText={setAmount} placeholder="Ej. 15.00" keyboardType="numeric" />
    <View style={s.fieldWrap}><Text style={s.fieldLabel}>Próximo pago</Text><Pressable onPress={() => setShowCalendar(true)} style={s.dateButton}><Text style={s.dateButtonIcon}>▣</Text><Text style={s.dateButtonText}>{formatDate(date)}</Text><Text style={s.dateButtonArrow}>›</Text></Pressable></View>
    <CalendarModal visible={showCalendar} value={date} title={`Próximo pago de ${memberName || 'integrante'}`} onChange={setDate} onClose={() => setShowCalendar(false)} />
    <Button label={member ? 'Guardar cambios' : 'Añadir integrante'} onPress={submit} />
    {member && <Pressable onPress={remove} style={s.deleteGroup}><Text style={s.deleteGroupText}>Eliminar integrante</Text></Pressable>}
  </ScrollView></KeyboardAvoidingView>;
}

const THEME_OPTIONS: { value: ThemeMode; icon: string; label: string; detail: string }[] = [
  { value: 'light', icon: '☀', label: 'Claro', detail: 'Luminoso, fresco y lleno de color.' },
  { value: 'dark', icon: '☾', label: 'Oscuro', detail: 'Un fondo suave para tus noches.' },
  { value: 'system', icon: '◐', label: 'Automático', detail: 'Sigue la apariencia de tu teléfono.' },
];

function AppearancePicker({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { C, s, mode, setMode } = useAppTheme();
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={s.modalBackdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar apariencia" />
      <View style={s.appearanceSheet} accessibilityViewIsModal>
        <View style={s.sheetHandle} />
        <Text style={s.pickerTitle}>A tu manera</Text>
        <Text style={s.pickerSubtitle}>Elige cómo quieres ver SplitSubs. Tu preferencia se guarda.</Text>
        {THEME_OPTIONS.map(option => <Pressable
          key={option.value}
          accessibilityRole="radio"
          accessibilityState={{ checked: mode === option.value }}
          accessibilityLabel={`${option.label}. ${option.detail}`}
          onPress={() => setMode(option.value)}
          style={[s.appearanceOption, mode === option.value && s.appearanceSelected]}
        >
          <View style={s.appearanceIcon}><Text style={s.appearanceSymbol}>{option.icon}</Text></View>
          <View style={s.appearanceCopy}>
            <Text style={s.appearanceName}>{option.label}</Text>
            <Text style={s.appearanceDetail}>{option.detail}</Text>
          </View>
          <View style={[s.appearanceRadio, mode === option.value && { backgroundColor: C.primarySolid, borderColor: C.primarySolid }]}>
            {mode === option.value && <Text style={s.appearanceCheck}>✓</Text>}
          </View>
        </Pressable>)}
        <Button label="Listo" onPress={onClose} />
      </View>
    </View>
  </Modal>;
}

function Profile({ name, email, avatar, go, logout, notificationsEnabled, toggleNotifications, changeAvatar, reminderIssue, retryReminders }: { name: string; email: string; avatar: string; go: (screen: Screen) => void; logout: () => void; notificationsEnabled: boolean; toggleNotifications: () => void; changeAvatar: (avatar: string) => void; reminderIssue: string | null; retryReminders: () => void }) {
  const { C, s, isDark } = useAppTheme();
  const { mode } = useTheme();
  const [showAvatars, setShowAvatars] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);
  return <View style={s.pageWithNav}><ScrollView contentContainerStyle={s.pageContent}>
    <Header title="Mi perfil" subtitle="Cuenta y preferencias." />
    <View style={s.profileCard}><Pressable onPress={() => setShowAvatars(true)} style={s.profileAvatar}><Text style={s.profileAvatarEmoji}>{avatar}</Text><View style={s.profileEditBadge}><Text style={s.profileEditText}>✎</Text></View></Pressable><Text style={s.profileName}>{name}</Text><Text style={s.profileEmail}>{email}</Text><Text style={s.profileAvatarHint}>Toca tu avatar para cambiarlo</Text></View>
    <AvatarPicker visible={showAvatars} selected={avatar} onSelect={selected => changeAvatar(selected.emoji)} onClose={() => setShowAvatars(false)} />
    <Text style={s.settingsLabel}>PREFERENCIAS</Text>
    <Pressable accessibilityRole="switch" accessibilityLabel="Notificaciones" accessibilityState={{ checked: notificationsEnabled }} onPress={toggleNotifications} style={s.settingRow}><Bell size={22} color={C.primary} /><Text style={[s.settingText, { flex: 1, marginLeft: 12 }]}>Notificaciones</Text><Text style={[s.settingValue, { color: notificationsEnabled ? C.green : C.muted }]}>{notificationsEnabled ? 'Activadas' : 'Desactivadas'}</Text></Pressable>
    {notificationsEnabled && reminderIssue && <View style={{ padding: 14, backgroundColor: C.warningBg, borderRadius: 14 }}><Text style={{ color: C.amber, lineHeight: 20 }}>{reminderIssue}</Text><Pressable accessibilityRole="button" onPress={retryReminders} style={{ paddingVertical: 14 }}><Text style={{ color: C.primary, fontWeight: '700' }}>Revisar permisos y reintentar</Text></Pressable></View>}
    <Pressable onPress={() => Alert.alert('Moneda', 'SplitSubs está configurado para trabajar con soles peruanos (S/).')} style={s.settingRow}><CreditCard size={22} color={C.primary} /><Text style={[s.settingText, { flex: 1, marginLeft: 12 }]}>Moneda</Text><Text style={s.settingValue}>Soles (S/)</Text></Pressable>
    <Pressable onPress={() => setShowAppearance(true)} style={s.settingRow} accessibilityRole="button" accessibilityLabel="Cambiar apariencia">{isDark ? <Moon size={22} color={C.primary} /> : <Sun size={22} color={C.primary} />}<Text style={[s.settingText, { flex: 1, marginLeft: 12 }]}>Apariencia</Text><Text style={s.settingValue}>{THEME_OPTIONS.find(option => option.value === mode)?.label}  ›</Text></Pressable>
    <AppearancePicker visible={showAppearance} onClose={() => setShowAppearance(false)} />
    <Pressable onPress={() => Alert.alert('Ayuda', 'Suscripciones: crea un grupo, añade integrantes y elige la fecha de pago de cada persona.\n\nSalidas: fotografía o ingresa la boleta, revisa los importes y elige reparto por igual o por plato. Marca los pagos recibidos o elige “Me pagará otro día”.\n\nTus datos y avisos se guardan en este teléfono; no se sincronizan con otras personas. La lectura automática de fotos requiere una compilación instalada de SplitSubs.')} style={s.settingRow}><CircleHelp size={22} color={C.primary} /><Text style={[s.settingText, { flex: 1, marginLeft: 12 }]}>Ayuda y soporte</Text><ChevronRight size={20} color={C.muted} /></Pressable>
    <Pressable onPress={logout} style={s.logout}><Text style={s.logoutText}>Cerrar sesión</Text></Pressable>
    <Text style={s.version}>SplitSubs · MVP 1.0</Text>
  </ScrollView><BottomNav screen="profile" go={go} /></View>;
}

function AppContent() {
  const { C, s, isDark } = useAppTheme();
  const [screen, setScreen] = useState<Screen>('welcome');
  const [name, setName] = useState('Marielsys');
  const [email, setEmail] = useState('');
  const [avatar, setAvatar] = useState('✨');
  const [account, setAccount] = useState<{ name: string; email: string; password: string; avatar?: string } | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(Platform.OS === 'web' ? [] : INITIAL_SUBSCRIPTIONS);
  const [selectedId, setSelectedId] = useState(INITIAL_SUBSCRIPTIONS[0].id);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(Platform.OS !== 'web');
  const [hydrated, setHydrated] = useState(false);
  const [dataLoadError, setDataLoadError] = useState(false);
  const [dataSaveError, setDataSaveError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const dataWrites = useRef<Promise<unknown>>(Promise.resolve());
  const outings = useOutings();
  const [reminderIssue, setReminderIssue] = useState<string | null>(null);
  const [foregroundVersion, setForegroundVersion] = useState(0);
  const selected = useMemo(() => subscriptions.find(item => item.id === selectedId) || subscriptions[0], [subscriptions, selectedId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [savedData, savedAccount] = await Promise.all([AsyncStorage.getItem(STORAGE_KEY), AsyncStorage.getItem(ACCOUNT_KEY)]);
        const data = savedData ? JSON.parse(savedData) : null;
        const savedUser = savedAccount ? JSON.parse(savedAccount) : null;
        if (savedData && (!data || !validSubscriptions(data.subscriptions) || typeof data.name !== 'string' || typeof data.email !== 'string' || typeof data.loggedIn !== 'boolean')) throw new Error('Datos no reconocidos');
        if (savedAccount && (!savedUser || ['name', 'email', 'password'].some(key => typeof savedUser[key] !== 'string'))) throw new Error('Cuenta no reconocida');
        if (!active) return;
        if (data) {
          setSubscriptions(data.subscriptions);
          setName(data.name || 'Marielsys'); setEmail(data.email || '');
          setAvatar(data.avatar || '✨');
          setNotificationsEnabled(Platform.OS !== 'web' && data.notificationsEnabled !== false);
          if (data.loggedIn) setScreen('home');
        }
        if (savedUser) setAccount(savedUser);
        setDataLoadError(false);
      } catch { if (active) setDataLoadError(true); }
      finally { if (active) setHydrated(true); }
    };
    load();
    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    if (!hydrated || dataLoadError) return;
    const value = JSON.stringify({ subscriptions, name, email, avatar, notificationsEnabled, loggedIn: !['welcome', 'login', 'register'].includes(screen) });
    dataWrites.current = dataWrites.current.then(() => AsyncStorage.setItem(STORAGE_KEY, value)).then(() => setDataSaveError(false)).catch(() => setDataSaveError(true));
  }, [subscriptions, name, email, avatar, notificationsEnabled, screen, hydrated, dataLoadError, saveAttempt]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') setForegroundVersion(value => value + 1);
    });
    return () => listener.remove();
  }, []);

  useEffect(() => {
    // Do not interpret a failed ledger load as deleting every saved reminder.
    if (!hydrated || dataLoadError || !outings.ready || outings.error) return;
    let active = true;
    const now = new Date();
    const upcoming: Reminder[] = subscriptions.flatMap(sub => sub.members.flatMap(member => {
      if (effectiveStatus(member) === 'paid') return [];
      const date = dateFromISO(member.dueDate);
      if (!date) return [];
      date.setHours(9, 0, 0, 0); date.setDate(date.getDate() - 1);
      if (date <= now) return [];
      return [{ identifier: `splitsubs-sub:${[sub.id, member.id, member.dueDate].map(encodeURIComponent).join(':')}`, title: `Pago de ${sub.name}`, body: `${member.name} debe pagar ${money(member.amount)} mañana.`, date, data: { subscriptionId: sub.id } }];
    }));
    void reconcileReminders([...upcoming, ...buildOutingReminderCandidates(outings.outings, now)], notificationsEnabled).then(issue => { if (active) setReminderIssue(issue); });
    return () => { active = false; };
  }, [subscriptions, hydrated, dataLoadError, notificationsEnabled, outings.ready, outings.error, outings.outings, foregroundVersion]);

  const open = (id: string) => { setSelectedId(id); setScreen('detail'); };
  const authDone = async (data: { name: string; email: string; password: string; avatar: string; mode: 'login' | 'register' }) => {
    if (data.mode === 'register') {
      if (Platform.OS === 'web' && account) { Alert.alert('Ya tienes un perfil', 'Abre tu perfil guardado. Puedes cambiar el avatar desde Perfil.'); setScreen('login'); return; }
      const nextAccount = { name: data.name, email: data.email, password: data.password, avatar: data.avatar };
      try { await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(nextAccount)); }
      catch { Alert.alert('No pudimos guardar el perfil', 'Comprueba que el almacenamiento esté disponible y vuelve a intentarlo.'); return; }
      setAccount(nextAccount);
      setName(data.name); setEmail(data.email); setAvatar(data.avatar); setScreen('home'); return;
    }
    if (!account || (Platform.OS !== 'web' && (account.email !== data.email || account.password !== data.password))) {
      Alert.alert('No pudimos iniciar sesión', account ? 'El correo o la contraseña no coinciden.' : 'Primero crea una cuenta en este dispositivo.'); return;
    }
    setName(account.name); setEmail(account.email); setAvatar(account.avatar || '✨'); setScreen('home');
  };
  const create = (sub: Subscription) => { setSubscriptions(current => [sub, ...current]); setSelectedId(sub.id); setScreen('detail'); Alert.alert('¡Grupo creado!', `Tu código para compartir es ${sub.code}`); };
  const join = (code: string) => {
    const found = subscriptions.find(sub => sub.code.toUpperCase() === code.toUpperCase());
    if (!found) { Alert.alert('Código no encontrado', 'Comprueba el código. Para grupos creados en otro celular necesitaremos activar la sincronización en la nube.'); return; }
    setSubscriptions(current => current.map(sub => sub.id === found.id ? { ...sub, role: 'Integrante' } : sub));
    Alert.alert('Grupo encontrado', `Te uniste correctamente a ${found.name}.`); setSelectedId(found.id); setScreen('detail');
  };
  const toggle = (memberId: string) => setSubscriptions(current => current.map(sub => {
    if (sub.id !== selectedId) return sub;
    const target = sub.members.find(member => member.id === memberId);
    if (!target) return sub;
    if (effectiveStatus(target) === 'paid') {
      const history = [...(sub.history || [])]; const recordIndex = history.findIndex(record => record.memberName === target.name && record.amount === target.amount);
      const removedRecord = recordIndex >= 0 ? history.splice(recordIndex, 1)[0] : undefined;
      return { ...sub, history, members: sub.members.map(member => member.id === memberId ? { ...member, status: 'pending', dueDate: removedRecord?.previousDueDate || member.dueDate } : member) };
    }
    const record: PaymentRecord = { id: `${Date.now()}`, memberName: target.name, amount: target.amount, paidAt: new Date().toISOString(), previousDueDate: target.dueDate };
    return { ...sub, history: [record, ...(sub.history || [])], members: sub.members.map(member => member.id === memberId ? { ...member, status: 'paid', dueDate: nextMonthlyDate(target.dueDate) } : member) };
  }));
  const updateMemberDate = (memberId: string, date: Date) => setSubscriptions(current => current.map(sub => sub.id === selectedId ? { ...sub, members: sub.members.map(member => member.id === memberId ? { ...member, dueDate: todayISO(date) } : member) } : sub));
  const manageMember = (memberId?: string) => { setEditingMemberId(memberId || null); setScreen('member'); };
  const saveMember = (data: { name: string; amount: number; date: Date }) => {
    const dueDate = todayISO(data.date);
    setSubscriptions(current => current.map(sub => {
      if (sub.id !== selectedId) return sub;
      if (editingMemberId) {
        const previousAmount = sub.members.find(member => member.id === editingMemberId)?.amount || 0;
        return { ...sub, total: Math.max(0, sub.total - previousAmount + data.amount), members: sub.members.map(member => member.id === editingMemberId ? { ...member, name: data.name, initials: data.name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase(), amount: data.amount, dueDate } : member) };
      }
      const newMember: Member = { id: `${Date.now()}`, name: data.name, initials: data.name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase(), amount: data.amount, dueDate, status: 'pending' };
      return { ...sub, members: [...sub.members, newMember], total: sub.total + data.amount };
    }));
    setScreen('detail');
  };
  const removeMember = () => Alert.alert('Eliminar integrante', '¿Deseas quitar a esta persona del grupo?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: () => { setSubscriptions(current => current.map(sub => {
    if (sub.id !== selectedId) return sub;
    const removedAmount = sub.members.find(member => member.id === editingMemberId)?.amount || 0;
    return { ...sub, total: Math.max(0, sub.total - removedAmount), members: sub.members.filter(member => member.id !== editingMemberId) };
  })); setScreen('detail'); } }]);
  const removeGroup = () => Alert.alert('Eliminar suscripción', 'Se borrará el grupo y todos sus datos de este dispositivo.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: () => { setSubscriptions(current => current.filter(sub => sub.id !== selectedId)); setScreen('home'); } }]);
  const editingMember = selected?.members.find(member => member.id === editingMemberId);
  const enableReminders = async () => {
    if (Platform.OS === 'web') { Alert.alert('Fechas guardadas', 'Puedes consultar los vencimientos en la app. Esta versión web no envía avisos cuando está cerrada.'); return false; }
    try {
      const allowed = await requestReminderPermission();
      if (allowed) { setNotificationsEnabled(true); setForegroundVersion(value => value + 1); return true; }
      Alert.alert('Permiso necesario', 'La fecha está guardada. Para recibir el aviso, activa las notificaciones de SplitSubs desde los ajustes del teléfono.');
    } catch { Alert.alert('No pudimos activar los avisos', 'Tu cuenta se conserva. Inténtalo nuevamente desde Perfil → Notificaciones.'); }
    return false;
  };
  const toggleNotifications = async () => {
    if (notificationsEnabled) { setNotificationsEnabled(false); return; }
    await enableReminders();
  };
  const changeAvatar = async (nextAvatar: string) => {
    setAvatar(nextAvatar);
    if (account) { const updated = { ...account, avatar: nextAvatar }; setAccount(updated); await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(updated)); }
  };

  if (!hydrated) return <SafeAreaView style={[s.safe, { alignItems: 'center', justifyContent: 'center' }]}><Logo /><Text style={{ color: C.muted, marginTop: 14 }}>Cargando tus suscripciones…</Text></SafeAreaView>;
  if (dataLoadError) return <SafeAreaView style={[s.safe, { alignItems: 'center', justifyContent: 'center', padding: 26 }]}><Logo /><Text accessibilityRole="alert" style={{ color: C.ink, textAlign: 'center', lineHeight: 23, marginVertical: 22 }}>No pudimos leer tus datos. No se ha borrado ni reemplazado la información guardada.</Text><Pressable accessibilityRole="button" onPress={() => { setHydrated(false); setLoadAttempt(value => value + 1); }} style={{ padding: 18, borderRadius: 16, backgroundColor: C.primarySolid }}><Text style={{ color: C.onPrimary, fontWeight: '700' }}>Volver a intentar</Text></Pressable></SafeAreaView>;

  return <SafeAreaView style={s.safe}>
    {dataSaveError && <Pressable accessibilityRole="button" onPress={() => setSaveAttempt(value => value + 1)} style={{ padding: 14, backgroundColor: C.warningBg }}><Text style={{ color: C.amber }}>No pudimos guardar los últimos cambios de suscripciones o perfil. Mantén la app abierta y toca aquí para reintentar.</Text></Pressable>}
    {screen === 'welcome' && <Welcome go={setScreen} />}
    {screen === 'login' && <Auth mode="login" go={setScreen} onDone={authDone} />}
    {screen === 'register' && <Auth mode="register" go={setScreen} onDone={authDone} />}
    {screen === 'home' && <Home name={name} avatar={avatar} subscriptions={subscriptions} go={setScreen} open={open} />}
    {screen === 'payments' && <Payments subscriptions={subscriptions} go={setScreen} open={open} />}
    {screen === 'outings' && <OutingsScreen name={name} outings={outings.outings} ready={outings.ready} loadError={outings.error} save={outings.save} remove={outings.remove} enableReminders={enableReminders} notificationsEnabled={notificationsEnabled} reminderIssue={reminderIssue} navigation={<BottomNav screen="outings" go={setScreen} />} />}
    {screen === 'create' && <CreateGroup go={setScreen} onCreate={create} />}
    {screen === 'join' && <JoinGroup go={setScreen} onJoin={join} />}
    {screen === 'detail' && selected && <Detail sub={selected} go={setScreen} toggle={toggle} updateDate={updateMemberDate} manageMember={manageMember} removeGroup={removeGroup} />}
    {screen === 'member' && selected && <MemberForm member={editingMember} go={setScreen} save={saveMember} remove={removeMember} />}
    {screen === 'profile' && <Profile name={name} email={email} avatar={avatar} go={setScreen} logout={() => setScreen('welcome')} notificationsEnabled={notificationsEnabled} toggleNotifications={toggleNotifications} changeAvatar={changeAvatar} reminderIssue={reminderIssue} retryReminders={() => { void enableReminders(); }} />}
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><ThemeProvider><AppContent /></ThemeProvider></SafeAreaProvider>;
}

function useAppTheme() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme.colors), [theme.colors]);
  return { ...theme, C: theme.colors, s: styles };
}

const createStyles = (C: Palette) => StyleSheet.create({
  flex: { flex: 1 }, safe: { flex: 1, backgroundColor: C.bg, ...(Platform.OS === 'web' ? { width: '100%', maxWidth: 600, alignSelf: 'center' as const } : {}) },
  appearanceSheet: { width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: C.bg, borderRadius: 28, padding: 20, paddingBottom: 26 },
  appearanceOption: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 86, padding: 14, marginBottom: 10, borderRadius: 20, backgroundColor: C.surface, borderWidth: 2, borderColor: C.line },
  appearanceSelected: { backgroundColor: C.lilac, borderColor: C.primary },
  appearanceIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.surfaceRaised, justifyContent: 'center', alignItems: 'center' },
  appearanceSymbol: { color: C.primaryDark, fontSize: 29 },
  appearanceCopy: { flex: 1 }, appearanceName: { color: C.ink, fontWeight: '800', fontSize: 16 },
  appearanceDetail: { color: C.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  appearanceRadio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.muted, justifyContent: 'center', alignItems: 'center' },
  appearanceCheck: { color: C.onPrimary, fontSize: 13, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: C.backdrop, justifyContent: 'flex-end', padding: 16 }, calendarModal: { borderRadius: 26, backgroundColor: C.surface, padding: 18, paddingBottom: Platform.OS === 'ios' ? 22 : 28 }, calendarModalTitle: { color: C.ink, fontSize: 19, fontWeight: '900', textAlign: 'center' }, calendarSelected: { color: C.primary, fontSize: 14, fontWeight: '800', textAlign: 'center', marginTop: 6, marginBottom: 5 },
  pickerSheet: { height: '78%', borderRadius: 28, backgroundColor: C.bg, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 12 }, avatarSheet: { borderRadius: 28, backgroundColor: C.bg, paddingTop: 10, paddingHorizontal: 18, paddingBottom: 25 }, sheetHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center', marginBottom: 13 }, pickerTitle: { color: C.ink, fontSize: 23, fontWeight: '900', textAlign: 'center' }, pickerSubtitle: { color: C.muted, fontSize: 12, textAlign: 'center', marginTop: 5, marginBottom: 16 }, pickerScroll: { flex: 1 }, serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 15 }, serviceChoice: { width: '31%', minHeight: 126, borderRadius: 20, backgroundColor: C.surface, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 12 }, serviceChoiceActive: { borderColor: C.primary, backgroundColor: C.lilac }, serviceChoiceIcon: { width: 51, height: 51, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, serviceChoiceLetter: { color: C.onPrimary, fontSize: 18, fontWeight: '900' }, serviceChoiceName: { width: '100%', color: C.ink, fontSize: 11, fontWeight: '900', textAlign: 'center', marginTop: 9 }, serviceChoiceCategory: { color: C.muted, fontSize: 9, marginTop: 3 }, avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }, avatarChoice: { width: '22%', minHeight: 88, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' }, avatarChoiceActive: { borderColor: C.primary, transform: [{ scale: 1.04 }] }, avatarEmoji: { fontSize: 31 }, avatarLabel: { color: C.ink, fontSize: 9, fontWeight: '800', marginTop: 5 },
  welcome: { flex: 1, overflow: 'hidden', paddingHorizontal: 24, paddingTop: Platform.OS === 'android' ? 30 : 12, paddingBottom: 22 },
  glowOne: { position: 'absolute', width: 310, height: 310, borderRadius: 155, backgroundColor: C.glowPurple, top: -150, right: -125 },
  glowTwo: { position: 'absolute', width: 240, height: 240, borderRadius: 120, backgroundColor: C.glowGreen, bottom: -140, left: -110 },
  logoRow: { flexDirection: 'row', alignItems: 'center', zIndex: 2 },
  logoMark: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.primarySolid, alignItems: 'center', justifyContent: 'center', shadowColor: C.primary, shadowOpacity: .25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  logoMarkSmall: { width: 32, height: 32, borderRadius: 10 }, logoLetter: { color: C.onPrimary, fontSize: 20, fontWeight: '900' },
  logoName: { marginLeft: 10, color: C.ink, fontSize: 23, fontWeight: '900', letterSpacing: -.7 }, logoNameSmall: { fontSize: 19 },
  welcomeCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' }, cardsArt: { width: 275, height: 220, marginBottom: 12 },
  artCard: { position: 'absolute', width: 225, height: 108, borderRadius: 24, padding: 17, flexDirection: 'row', alignItems: 'center' },
  artPink: { top: 5, left: 38, backgroundColor: C.artPink, transform: [{ rotate: '7deg' }] }, artGreen: { top: 52, left: 5, backgroundColor: C.successBg, transform: [{ rotate: '-7deg' }] },
  artFront: { top: 93, left: 27, backgroundColor: C.surface, shadowColor: C.shadow, shadowOpacity: .16, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  appCircle: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, appLetter: { color: C.onPrimary, fontSize: 20, fontWeight: '900' },
  fakeLines: { flex: 1, marginLeft: 14 }, fakeLineOne: { width: '82%', height: 10, backgroundColor: C.line, borderRadius: 5, marginBottom: 9 }, fakeLineTwo: { width: '55%', height: 8, backgroundColor: C.surfaceRaised, borderRadius: 4 },
  check: { position: 'absolute', width: 38, height: 38, borderRadius: 19, right: -9, bottom: -9, backgroundColor: C.green, borderWidth: 4, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' }, checkText: { color: C.onPrimary, fontSize: 18, fontWeight: '900' },
  welcomeTitle: { fontSize: 35, lineHeight: 41, fontWeight: '900', color: C.ink, letterSpacing: -1.1, textAlign: 'center' }, welcomeText: { maxWidth: 340, marginTop: 14, fontSize: 16, lineHeight: 23, color: C.muted, textAlign: 'center' },
  button: { height: 56, borderRadius: 18, backgroundColor: C.primarySolid, alignItems: 'center', justifyContent: 'center', marginTop: 12, shadowColor: C.primaryDark, shadowOpacity: .2, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  buttonSecondary: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, shadowOpacity: 0 }, buttonDisabled: { opacity: .45 }, buttonText: { color: C.onPrimary, fontSize: 17, fontWeight: '800' }, buttonTextSecondary: { color: C.primaryDark }, pressed: { opacity: .75, transform: [{ scale: .988 }] },
  formPage: { flexGrow: 1, paddingHorizontal: 24, paddingTop: Platform.OS === 'android' ? 28 : 10, paddingBottom: 34 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', marginBottom: 22 }, headerCopy: { flex: 1, marginLeft: 12 }, headerTitle: { color: C.ink, fontSize: 24, fontWeight: '900', letterSpacing: -.5 }, headerSubtitle: { color: C.muted, fontSize: 13, marginTop: 3 }, headerSpacer: { width: 38 },
  back: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }, backText: { fontSize: 32, lineHeight: 34, color: C.ink, marginTop: -3 },
  authArt: { alignItems: 'center', marginVertical: 16 }, authIcon: { width: 82, height: 82, borderRadius: 27, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center' }, authIconText: { color: C.primary, fontSize: 38, fontWeight: '500' }, authAvatar: { width: 92, height: 92, borderRadius: 31, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }, authAvatarEmoji: { fontSize: 43 }, avatarPlus: { position: 'absolute', right: -5, bottom: -5, width: 29, height: 29, borderRadius: 15, backgroundColor: C.primarySolid, borderWidth: 3, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' }, avatarPlusText: { color: C.onPrimary, fontSize: 16, fontWeight: '900', marginTop: -2 }, changeAvatar: { position: 'absolute', width: 180, top: 103, color: C.primary, fontSize: 10, fontWeight: '800', textAlign: 'center' },
  fieldWrap: { marginBottom: 17 }, fieldLabel: { marginBottom: 8, color: C.ink, fontSize: 14, fontWeight: '700' }, input: { height: 54, borderRadius: 16, paddingHorizontal: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, color: C.ink, fontSize: 16 }, forgot: { color: C.primary, fontWeight: '700', textAlign: 'right', marginTop: -5, marginBottom: 4 }, switchAuth: { color: C.primaryDark, fontWeight: '700', textAlign: 'center', marginTop: 20 },
  dateButton: { height: 56, borderRadius: 16, paddingHorizontal: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center' }, dateButtonIcon: { color: C.primary, fontSize: 20, marginRight: 11 }, dateButtonText: { flex: 1, color: C.ink, fontSize: 16, fontWeight: '700' }, dateButtonArrow: { color: C.muted, fontSize: 25 }, calendarBox: { borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, padding: 10, marginTop: -8, marginBottom: 16 }, calendarDone: { color: C.primary, fontSize: 14, fontWeight: '900', textAlign: 'center', paddingVertical: 10 },
  pageWithNav: { flex: 1 }, pageContent: { paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 28 : 10, paddingBottom: 105 },
  avatar: { width: 43, height: 43, borderRadius: 15, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center' }, avatarText: { color: C.primaryDark, fontWeight: '900' }, homeAvatarEmoji: { fontSize: 22 },
  balanceCard: { minHeight: 164, borderRadius: 26, backgroundColor: C.primarySolid, padding: 23, overflow: 'hidden', shadowColor: C.primaryDark, shadowOpacity: .22, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 5 }, balanceLabel: { color: C.onPrimaryMuted, fontSize: 14, fontWeight: '700' }, balanceValue: { color: C.onPrimary, fontSize: 34, fontWeight: '900', marginTop: 8 }, balanceHint: { color: C.onPrimaryMuted, fontSize: 13, marginTop: 7 }, balanceDecoration: { position: 'absolute', width: 145, height: 145, borderRadius: 73, backgroundColor: '#FFFFFF12', right: -28, top: -35, borderWidth: 25, borderColor: '#FFFFFF10' },
  quickRow: { flexDirection: 'row', gap: 12, marginVertical: 20 }, quickAction: { flex: 1, minHeight: 100, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, padding: 15, alignItems: 'center', justifyContent: 'center' }, quickIcon: { width: 39, height: 39, borderRadius: 13, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center', marginBottom: 9 }, quickIconAlt: { backgroundColor: C.successBg }, quickIconText: { color: C.primary, fontSize: 24, fontWeight: '600' }, quickText: { color: C.ink, fontSize: 13, fontWeight: '800' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5, marginBottom: 12 }, sectionTitle: { color: C.ink, fontSize: 20, fontWeight: '900' }, sectionCount: { marginLeft: 9, minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.lilac, color: C.primary, textAlign: 'center', lineHeight: 26, fontWeight: '800' }, addMemberBtn: { marginLeft: 'auto', paddingHorizontal: 10, height: 30, borderRadius: 10, backgroundColor: C.lilac, justifyContent: 'center' }, addMemberBtnText: { color: C.primary, fontSize: 11, fontWeight: '900' },
  subCard: { minHeight: 84, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, marginBottom: 11, padding: 13, flexDirection: 'row', alignItems: 'center' }, subIcon: { width: 53, height: 53, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, subIconText: { color: C.onPrimary, fontSize: 18, fontWeight: '900' }, subInfo: { flex: 1, marginLeft: 12 }, subName: { color: C.ink, fontSize: 16, fontWeight: '800' }, subMeta: { color: C.muted, fontSize: 11, marginTop: 5 }, subRight: { alignItems: 'flex-end' }, subAmount: { color: C.ink, fontSize: 14, fontWeight: '900' }, pendingCount: { fontSize: 10, fontWeight: '800', marginTop: 6 },
  bottomNav: { position: 'absolute', left: 15, right: 15, bottom: Platform.OS === 'ios' ? 9 : 13, height: 72, borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, flexDirection: 'row', shadowColor: C.shadow, shadowOpacity: .12, shadowRadius: 15, shadowOffset: { width: 0, height: 7 }, elevation: 8 }, navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' }, navIcon: { color: C.muted, fontSize: 22, fontWeight: '800' }, navLabel: { color: C.muted, fontSize: 10, fontWeight: '700', marginTop: 3 }, navActive: { color: C.primary },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 18 }, filterChip: { paddingHorizontal: 15, height: 36, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, justifyContent: 'center' }, filterActive: { backgroundColor: C.primarySolid, borderColor: C.primary }, filterText: { color: C.muted, fontSize: 12, fontWeight: '700' }, filterActiveText: { color: C.onPrimary, fontSize: 12, fontWeight: '800' },
  paymentRow: { minHeight: 78, borderRadius: 19, backgroundColor: C.surface, padding: 13, marginBottom: 10, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line }, smallIcon: { width: 47, height: 47, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, smallIconText: { color: C.onPrimary, fontWeight: '900' }, paymentInfo: { flex: 1, marginLeft: 12 }, paymentName: { color: C.ink, fontSize: 15, fontWeight: '800' }, paymentDate: { color: C.muted, fontSize: 11, marginTop: 4 }, paymentAmount: { color: C.ink, fontSize: 14, fontWeight: '900', textAlign: 'right' }, statusPill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginTop: 4 }, statusText: { fontSize: 9, fontWeight: '900' },
  createIcon: { width: 82, height: 82, borderRadius: 27, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 6 }, createIconText: { color: C.primary, fontSize: 37, fontWeight: '700' }, iconEditBadge: { position: 'absolute', right: -5, bottom: -5, width: 29, height: 29, borderRadius: 15, backgroundColor: C.surface, borderWidth: 2, borderColor: C.lilac, alignItems: 'center', justifyContent: 'center' }, iconEditText: { color: C.primary, fontSize: 13, fontWeight: '900' }, iconPickerHint: { color: C.primary, fontSize: 11, fontWeight: '800', textAlign: 'center', marginBottom: 20 }, tip: { flexDirection: 'row', backgroundColor: C.warningBg, borderRadius: 16, padding: 14, marginBottom: 8 }, tipIcon: { fontSize: 18 }, tipText: { flex: 1, marginLeft: 9, color: C.amber, fontSize: 12, lineHeight: 18 },
  joinHero: { alignItems: 'center', marginTop: 40, marginBottom: 30 }, joinHash: { width: 90, height: 90, borderRadius: 30, backgroundColor: C.lilac, color: C.primary, fontSize: 44, lineHeight: 90, fontWeight: '900', textAlign: 'center' }, joinTitle: { color: C.ink, fontSize: 22, fontWeight: '900', marginTop: 20 }, joinText: { color: C.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', maxWidth: 290, marginTop: 8 }, codeInput: { height: 66, borderRadius: 18, backgroundColor: C.surface, borderWidth: 2, borderColor: C.lilac, color: C.primaryDark, fontSize: 23, fontWeight: '900', textAlign: 'center', letterSpacing: 2, marginBottom: 10 },
  detailPage: { paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 28 : 10, paddingBottom: 45 }, shareBtn: { paddingHorizontal: 12, height: 36, borderRadius: 12, backgroundColor: C.lilac, justifyContent: 'center' }, shareBtnText: { color: C.primary, fontSize: 11, fontWeight: '900' }, detailHero: { alignItems: 'center', marginBottom: 20 }, detailIcon: { width: 76, height: 76, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }, detailIconText: { color: C.onPrimary, fontSize: 25, fontWeight: '900' }, detailName: { color: C.ink, fontSize: 25, fontWeight: '900', marginTop: 12 }, detailRole: { color: C.muted, fontSize: 12, marginTop: 4 },
  progressCard: { borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, padding: 18 }, progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, progressLabel: { color: C.muted, fontSize: 12 }, progressAmount: { color: C.ink, fontSize: 21, fontWeight: '900', marginTop: 5 }, progressTotal: { color: C.muted, fontSize: 12, fontWeight: '500' }, progressPercent: { color: C.primary, fontSize: 18, fontWeight: '900' }, progressTrack: { height: 9, borderRadius: 5, backgroundColor: C.lilac, marginTop: 16, overflow: 'hidden' }, progressFill: { height: '100%', borderRadius: 5, backgroundColor: C.primary }, progressDate: { color: C.muted, fontSize: 11, marginTop: 10 },
  codeCard: { borderRadius: 18, backgroundColor: C.lilac, padding: 16, marginVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, codeLabel: { color: C.muted, fontSize: 11 }, codeValue: { color: C.primaryDark, fontSize: 18, fontWeight: '900', letterSpacing: 1, marginTop: 3 }, copyText: { color: C.primary, fontSize: 12, fontWeight: '900' },
  memberRow: { minHeight: 82, flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.line, paddingHorizontal: 11 }, memberAvatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center' }, memberInitials: { color: C.primaryDark, fontWeight: '900', fontSize: 12 }, memberInfo: { flex: 1, marginLeft: 11 }, memberName: { color: C.ink, fontWeight: '800', fontSize: 14 }, memberDue: { color: C.muted, fontSize: 10, marginTop: 3 }, memberCalendar: { color: C.primary, fontSize: 10, fontWeight: '800', marginTop: 5 }, memberStatus: { borderRadius: 11, paddingHorizontal: 9, paddingVertical: 6 }, memberStatusText: { fontSize: 9, fontWeight: '900' }, memberCalendarBox: { marginTop: 12, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lilac, padding: 12 }, calendarTitle: { color: C.ink, fontSize: 15, fontWeight: '900', textAlign: 'center', marginBottom: 6 }, historyCard: { marginTop: 20, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, padding: 17 }, historyTitle: { color: C.ink, fontSize: 16, fontWeight: '900', marginBottom: 13 }, historyRecord: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }, historyItem: { color: C.ink, fontSize: 12 }, historyDate: { color: C.muted, fontSize: 10, marginTop: 5 }, emptyHistory: { color: C.muted, fontSize: 12, fontStyle: 'italic' }, deleteGroup: { height: 48, borderRadius: 15, backgroundColor: C.dangerBg, alignItems: 'center', justifyContent: 'center', marginTop: 18 }, deleteGroupText: { color: C.red, fontSize: 13, fontWeight: '900' },
  profileCard: { alignItems: 'center', borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, padding: 24, marginBottom: 24 }, profileAvatar: { width: 78, height: 78, borderRadius: 27, backgroundColor: C.lilac, alignItems: 'center', justifyContent: 'center' }, profileInitials: { color: C.primaryDark, fontSize: 24, fontWeight: '900' }, profileAvatarEmoji: { fontSize: 38 }, profileEditBadge: { position: 'absolute', right: -5, bottom: -5, width: 27, height: 27, borderRadius: 14, backgroundColor: C.primarySolid, borderWidth: 3, borderColor: C.surface, alignItems: 'center', justifyContent: 'center' }, profileEditText: { color: C.onPrimary, fontSize: 11, fontWeight: '900' }, profileName: { color: C.ink, fontSize: 21, fontWeight: '900', marginTop: 13 }, profileEmail: { color: C.muted, fontSize: 12, marginTop: 4 }, profileAvatarHint: { color: C.primary, fontSize: 9, fontWeight: '800', marginTop: 8 }, settingsLabel: { color: C.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1.3, marginBottom: 9, marginLeft: 5 }, settingRow: { height: 58, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.line, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center' }, settingText: { flex: 1, color: C.ink, fontSize: 14, fontWeight: '700' }, settingValue: { color: C.muted, fontSize: 11, fontWeight: '800' }, settingArrow: { color: C.muted, fontSize: 25 }, logout: { height: 52, borderRadius: 16, backgroundColor: C.dangerBg, alignItems: 'center', justifyContent: 'center', marginTop: 24 }, logoutText: { color: C.red, fontWeight: '900' }, version: { color: C.muted, fontSize: 10, textAlign: 'center', marginTop: 18 },
});
