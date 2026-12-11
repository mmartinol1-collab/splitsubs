import type { AlertButton, AlertOptions } from 'react-native';

/** Browser dialogs for the app's information and cancel/action confirmations. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions): void {
    // No action is ever confirmed during server rendering.
    if (typeof window === 'undefined') return;
    const text = [title, message].filter(Boolean).join('\n\n');
    const choices = buttons ?? [];
    const cancel = choices.find(button => button.style === 'cancel');
    const actions = choices.filter(button => button.style !== 'cancel');

    if (choices.length <= 1) {
      window.alert(text);
      choices[0]?.onPress?.();
      return;
    }

    // Current call sites have one action and Cancel. Do not silently pick an
    // action if a future caller adds a multi-choice dialog.
    if (actions.length !== 1 || !cancel) {
      window.alert(`${text}\n\nEsta acción necesita un selector de opciones.`);
      cancel?.onPress?.();
      options?.onDismiss?.();
      return;
    }

    const action = actions[0];
    if (window.confirm(`${text}\n\nAceptar: ${action.text || 'Continuar'}`)) action.onPress?.();
    else cancel.onPress?.();
  },
};
