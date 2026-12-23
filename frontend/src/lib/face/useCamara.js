import { useCallback, useEffect, useRef, useState } from "react";

const MENSAJES = {
  NotAllowedError: "Permiso de cámara denegado. Actívalo en la configuración del navegador.",
  NotFoundError: "No se encontró ninguna cámara en este dispositivo.",
  NotReadableError: "La cámara está siendo usada por otra aplicación.",
};

/** Enciende/apaga la cámara frontal y la conecta a videoRef. Se apaga sola al desmontar. */
export function useCamara() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [activa, setActiva] = useState(false);

  const detener = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActiva(false);
  }, []);

  const iniciar = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Este navegador no permite usar la cámara (se requiere una conexión segura HTTPS).");
    }
    try {
      detener();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false,
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setActiva(true);
    } catch (e) {
      throw new Error(MENSAJES[e.name] ?? "No se pudo iniciar la cámara.");
    }
  }, [detener]);

  useEffect(() => detener, [detener]);

  return { videoRef, activa, iniciar, detener };
}
