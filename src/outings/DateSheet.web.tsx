import { useEffect, useId, useRef, useState } from 'react';
import { useTheme } from '../theme';
import { dateFromISO, formatDay, todayISO } from './model';

/** Calendar dates stay as local ISO strings; never parse them through UTC. */
export function DateSheet({ value, title, onSave, onCancel }: {
  value: string; title: string; onSave: (date: string) => void; onCancel: () => void;
}) {
  const { colors: c, isDark } = useTheme();
  const [draft, setDraft] = useState(() => dateFromISO(value) ? value : todayISO());
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const inputId = useId();
  const hintId = useId();
  const valid = !!dateFromISO(draft);

  useEffect(() => {
    const element = dialog.current;
    // Native dialog supplies focus trapping and returns focus to the opener.
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onCancel(); }}
    style={{ colorScheme: isDark ? 'dark' : 'light', color: c.ink, background: c.surface,
      border: `1px solid ${c.line}`, borderRadius: 24, padding: 24, width: 'min(420px, calc(100vw - 40px))',
      boxSizing: 'border-box', maxHeight: '85dvh', overflowY: 'auto', boxShadow: `0 12px 48px ${c.backdrop}` }}>
    <form onSubmit={event => { event.preventDefault(); if (valid) onSave(draft); }}>
      <h2 id={titleId} style={{ margin: '0 0 20px', fontSize: 22 }}>{title}</h2>
      <label htmlFor={inputId} style={{ display: 'block', fontWeight: 700, marginBottom: 10 }}>Día, mes y año</label>
      <input id={inputId} type="date" value={draft} min="1900-01-01" max="9999-12-31" required autoFocus
        aria-describedby={hintId} aria-invalid={!valid} onChange={event => setDraft(event.currentTarget.value)}
        style={{ display: 'block', boxSizing: 'border-box', width: '100%', minWidth: 0, minHeight: 52,
          padding: 12, border: `1px solid ${c.line}`, borderRadius: 12, fontSize: 17,
          background: c.bg, color: c.ink, fontFamily: 'inherit' }} />
      <p id={hintId} role={valid ? undefined : 'alert'} style={{ color: valid ? c.primary : c.red, minHeight: 22 }}>
        {valid ? formatDay(draft) : 'Elige una fecha válida antes de guardar.'}
      </p>
      <button type="submit" disabled={!valid} style={{ width: '100%', minHeight: 50, border: 0,
        borderRadius: 14, background: c.primarySolid, color: c.onPrimary, fontSize: 16, fontWeight: 800,
        cursor: valid ? 'pointer' : 'default', opacity: valid ? 1 : 0.5 }}>Guardar fecha</button>
      <button type="button" onClick={onCancel} style={{ width: '100%', minHeight: 48, marginTop: 8,
        border: 0, borderRadius: 14, background: 'transparent', color: c.muted, fontSize: 16,
        cursor: 'pointer' }}>Cancelar</button>
    </form>
  </dialog>;
}
