import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTheme } from '../theme';
import { dateFromISO, formatDay, todayISO } from './model';

export function DateSheet({ value, title, onSave, onCancel }: {
  value: string; title: string; onSave: (date: string) => void; onCancel: () => void;
}) {
  const { colors: c, isDark } = useTheme();
  const [draft, setDraft] = useState(dateFromISO(value) || new Date());
  const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (Platform.OS === 'android') return <DateTimePicker value={draft} mode="date" display="calendar"
    onChange={(event, selected) => event.type === 'set' && selected ? onSave(iso(selected)) : onCancel()} />;
  if (Platform.OS === 'web') return <Modal transparent onRequestClose={onCancel}><View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 }}><View style={{ padding: 20, backgroundColor: c.surface }}><Text style={{ color: c.ink }}>El calendario se abre en tu teléfono.</Text><Pressable onPress={() => onSave(todayISO())}><Text style={{ color: c.primary, padding: 16 }}>Usar hoy</Text></Pressable><Pressable onPress={onCancel}><Text style={{ color: c.ink, padding: 16 }}>Cancelar</Text></Pressable></View></View></Modal>;
  return <Modal transparent animationType="fade" onRequestClose={onCancel}>
    <View style={{ flex: 1, backgroundColor: c.backdrop, justifyContent: 'center', padding: 18 }}>
      <ScrollView accessibilityViewIsModal style={{ maxHeight: '88%', borderRadius: 24, backgroundColor: c.surface }} contentContainerStyle={{ padding: 18 }}>
        <Text style={{ fontSize: 20, fontWeight: '800', color: c.ink }}>{title}</Text>
        <Text style={{ color: c.primary, marginVertical: 12 }}>{formatDay(iso(draft))}</Text>
        <DateTimePicker value={draft} mode="date" display="inline" themeVariant={isDark ? 'dark' : 'light'} locale="es-PE"
          accentColor={c.primary} onChange={(_, selected) => selected && setDraft(selected)} />
        <Pressable accessibilityRole="button" onPress={() => onSave(iso(draft))} style={{ padding: 16, backgroundColor: c.primarySolid, borderRadius: 14 }}>
          <Text style={{ color: c.onPrimary, fontWeight: '800', textAlign: 'center' }}>Guardar fecha</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onCancel} style={{ padding: 16 }}><Text style={{ color: c.muted, textAlign: 'center' }}>Cancelar</Text></Pressable>
      </ScrollView>
    </View>
  </Modal>;
}
