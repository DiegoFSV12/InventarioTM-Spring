import { createContext, useCallback, useContext, useState } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";

const ToastContext = createContext(null);

/** Notificaciones breves: const toast = useToast(); toast("Guardado") / toast(msg, "error"). */
export function ToastProvider({ children }) {
  const [lista, setLista] = useState([]);

  const mostrar = useCallback((mensaje, tipo = "exito") => {
    const id = crypto.randomUUID();
    setLista((l) => [...l, { id, mensaje, tipo }]);
    setTimeout(() => setLista((l) => l.filter((t) => t.id !== id)), 3500);
  }, []);

  return (
    <ToastContext value={mostrar}>
      {children}
      <div className="toasts" aria-live="polite">
        {lista.map((t) => {
          const Icono = t.tipo === "error" ? CircleAlert : CircleCheck;
          return <div key={t.id} className={`toast toast--${t.tipo}`}><Icono size={18} aria-hidden="true" /><span>{t.mensaje}</span></div>;
        })}
      </div>
    </ToastContext>
  );
}

export const useToast = () => useContext(ToastContext);
