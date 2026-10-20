import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import styles from './Snackbar.module.css';

interface SnackbarMessage { id: number; text: string }
const SnackbarContext = createContext<(text: string) => void>(() => {});

/** Mensajes breves de confirmación (M3 snackbar). Se anuncian por aria-live y desaparecen a los 5 s. */
export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<SnackbarMessage | null>(null);
  const show = useCallback((text: string) => setMsg({ id: Date.now(), text }), []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <SnackbarContext.Provider value={show}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {msg && <div key={msg.id} className={styles.snackbar}>{msg.text}</div>}
      </div>
    </SnackbarContext.Provider>
  );
}

export const useSnackbar = () => useContext(SnackbarContext);
