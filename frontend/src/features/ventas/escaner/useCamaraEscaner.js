import { useCallback, useEffect, useRef, useState } from "react";

const MENSAJES = {
  NotAllowedError: "Permiso de cámara denegado. Actívalo en la configuración del navegador.",
  NotFoundError: "No se encontró ninguna cámara en este dispositivo.",
  NotReadableError: "La cámara está siendo usada por otra aplicación.",
};

/**
 * Cámara del escáner de productos. Empieza con la frontal y permite pasar a la trasera
 * (en celulares). `varias` indica si el dispositivo tiene más de una cámara.
 * Es independiente de la cámara del reconocimiento facial.
 */
export function useCamaraEscaner() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [frontal, setFrontal] = useState(true);
  const [varias, setVarias] = useState(false);

  const detener = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const iniciar = useCallback(async (usarFrontal = true) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Este navegador no permite usar la cámara (se requiere una conexión segura HTTPS).");
    }
    detener();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: usarFrontal ? "user" : "environment" }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setFrontal(usarFrontal);
      // La lista completa de cámaras solo está disponible después de dar el permiso.
      const dispositivos = await navigator.mediaDevices.enumerateDevices();
      setVarias(dispositivos.filter((d) => d.kind === "videoinput").length > 1);
    } catch (e) {
      throw new Error(MENSAJES[e.name] ?? "No se pudo iniciar la cámara.");
    }
  }, [detener]);

  useEffect(() => detener, [detener]);

  return { videoRef, frontal, varias, iniciar };
}
