import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Modal } from "../../shared/ui/Modal.jsx";
import { VerificacionFacial } from "../../lib/face/VerificacionFacial.jsx";
import { ResultadoVerificacion } from "../../lib/face/ResultadoVerificacion.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { authApi } from "../auth/authApi.js";

const Contexto = createContext(null);

/** Se lanza cuando el usuario cierra la ventana sin verificar: no es un error real. */
export class VerificacionCancelada extends Error {}

/**
 * const verificar = useAccionSensible();
 * const token = await verificar(ACCIONES.X, "Descripción");  // abre la cámara
 * await api.algo(datos, token);
 */
export function AccionSensibleProvider({ children }) {
  const { config } = useAuth();
  const [pedido, setPedido] = useState(null);
  const [resultado, setResultado] = useState(null);
  const promesa = useRef(null);

  const verificar = useCallback((accion, descripcion) => new Promise((resolve, reject) => {
    promesa.current = { resolve, reject };
    setResultado(null);
    setPedido({ accion, descripcion });
  }), []);

  function cerrar() {
    promesa.current?.reject(new VerificacionCancelada("Verificación cancelada."));
    promesa.current = null;
    setPedido(null);
  }

  async function capturar(captura) {
    const r = await authApi.verificarAccion(pedido.accion, captura);
    setResultado(r);
    if (r.aprobado) {
      setTimeout(() => {
        promesa.current?.resolve(r.token);
        promesa.current = null;
        setPedido(null);
      }, 900);
    }
  }

  return (
    <Contexto value={verificar}>
      {children}
      <Modal abierto={Boolean(pedido)} titulo="Confirma con tu rostro" onCerrar={cerrar} ancho={480}>
        {pedido && (
          <div className="pila">
            <p className="texto-2">Acción protegida: <strong>{pedido.descripcion}</strong></p>
            {!resultado?.aprobado && (
              <VerificacionFacial key={resultado ? "reintento" : "inicio"} fotogramas={config?.minFotogramas ?? 5}
                onCaptura={capturar} textoBoton={resultado ? "Intentar de nuevo" : "Verificar y continuar"} />
            )}
            {resultado && <ResultadoVerificacion r={resultado} />}
          </div>
        )}
      </Modal>
    </Contexto>
  );
}

export const useAccionSensible = () => useContext(Contexto);

/** Ejecuta una acción protegida; ignora la cancelación y avisa errores con toast. */
export function useEjecutarProtegido() {
  const verificar = useAccionSensible();
  return useCallback(async (accion, descripcion, operacion, { onError } = {}) => {
    try {
      const token = await verificar(accion, descripcion);
      return await operacion(token);
    } catch (e) {
      if (e instanceof VerificacionCancelada) return undefined;
      if (onError) return onError(e);
      throw e;
    }
  }, [verificar]);
}
