import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Outing, readOutings } from './model';

const KEY = '@splitsubs/outings/v1';
// Serialized writes prevent an older update from overwriting a just-recorded payment.
export function useOutings() {
  const [outings, setOutings] = useState<Outing[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<Outing[]>([]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const writable = useRef(false);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const parsed = raw ? JSON.parse(raw) : { version: 1, outings: [] };
        if (!parsed || parsed.version !== 1) throw new Error('Formato de salidas no reconocido.');
        const loaded = readOutings(parsed.outings);
        if (!active) return;
        current.current = loaded;
        setOutings(loaded);
        writable.current = true;
      } catch {
        if (active) setError('No pudimos cargar tus salidas. Los datos guardados se conservaron. Cierra y vuelve a abrir la aplicación.');
      } finally { if (active) setReady(true); }
    })();
    return () => { active = false; };
  }, []);
  const update = useCallback((change: (items: Outing[]) => Outing[]) => {
    const job = queue.current.then(async () => {
      if (!writable.current) throw new Error('Espera a que tus salidas se carguen correctamente.');
      const next = readOutings(change(current.current));
      await AsyncStorage.setItem(KEY, JSON.stringify({ version: 1, outings: next }));
      current.current = next;
      setOutings(next);
      setError(null);
    });
    queue.current = job.catch(() => undefined);
    return job;
  }, []);
  const save = useCallback((outing: Outing) => update(list => [outing, ...list.filter(item => item.id !== outing.id)]), [update]);
  const remove = useCallback((id: string) => update(list => list.filter(item => item.id !== id)), [update]);
  return { outings, ready, error, save, remove, update };
}
