import { useEffect, useState } from "react";
import { CalendarDays, Clock } from "lucide-react";

const ZONA = "America/Lima";
const hora = new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const fecha = new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, weekday: "short", day: "2-digit", month: "short" });

/** Fecha y hora de Lima. Tiene su propio estado para que solo él se redibuje cada segundo. */
export function Reloj() {
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="reloj" aria-label="Fecha y hora">
      <span className="reloj__fecha"><CalendarDays size={16} aria-hidden="true" />{fecha.format(ahora)}</span>
      <time className="reloj__hora" dateTime={ahora.toISOString()}><Clock size={16} aria-hidden="true" />{hora.format(ahora)}</time>
    </div>
  );
}
