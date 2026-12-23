import { useEffect, useRef, useState } from "react";
import { Camera, ShoppingCart, SwitchCamera } from "lucide-react";
import { Boton } from "../../../shared/ui/Boton.jsx";
import { Modal } from "../../../shared/ui/Modal.jsx";
import { ventasApi } from "../ventasApi.js";
import { cargarModeloProductos, clasificar } from "./modeloProductos.js";
import { useCamaraEscaner } from "./useCamaraEscaner.js";

const UMBRAL = 0.85;      // confianza mínima para aceptar una lectura
const PROMEDIO = 6;       // la lectura es el promedio de los últimos fotogramas: un fotograma suelto no la cambia
const FOTOGRAMAS = 5;     // lecturas seguidas del mismo SKU antes de darlo por reconocido (~0,6 s)
const PAUSA_MS = 110;     // entre una lectura y la siguiente
const esFondo = (clase) => /^(fondo|nada|ninguno|background)$/i.test(clase.trim());

/** Ventana para agregar productos al carrito mostrándolos a la cámara. */
export function EscanerProducto({ abierto, onCerrar, onProducto }) {
  return (
    <Modal abierto={abierto} titulo="Escanear producto" onCerrar={onCerrar} ancho={560}>
      <Escaner onProducto={onProducto} />
    </Modal>
  );
}

function Escaner({ onProducto }) {
  const camara = useCamaraEscaner();
  const [cambiando, setCambiando] = useState(false);
  const [modelo, setModelo] = useState(null);
  const [error, setError] = useState("");
  const [lectura, setLectura] = useState(null);       // { clase, probabilidad } de la lectura actual
  const [detectado, setDetectado] = useState(null);   // producto reconocido que espera confirmación
  const [aviso, setAviso] = useState(null);           // { texto, tono: ok | error }
  const [automatico, setAutomatico] = useState(true);

  // Estado del ciclo de lectura: se lee y escribe en cada fotograma sin volver a renderizar.
  const ciclo = useRef({ recientes: [], candidato: null, seguidas: 0, bloqueado: null, sinBloqueado: 0, ocupado: false });
  const automaticoRef = useRef(automatico);
  automaticoRef.current = automatico;
  const onProductoRef = useRef(onProducto);
  onProductoRef.current = onProducto;
  const frontalRef = useRef(camara.frontal);
  frontalRef.current = camara.frontal;

  useEffect(() => {
    let vivo = true;
    Promise.all([cargarModeloProductos(), camara.iniciar()])
      .then(([m]) => vivo && setModelo(m))
      .catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [camara.iniciar]);

  useEffect(() => {
    if (!modelo) return;
    let vivo = true;
    (async () => {
      while (vivo) {
        const c = ciclo.current;
        if (!c.ocupado && camara.videoRef.current) {
          try {
            const lectura = await clasificar(modelo, camara.videoRef.current, frontalRef.current);
            const [mejor] = promediar(c.recientes, lectura);
            if (vivo && mejor) await procesar(mejor);
          } catch { /* fotograma no disponible: se intenta en el siguiente */ }
        }
        await new Promise((r) => setTimeout(r, PAUSA_MS));
      }
    })();
    return () => { vivo = false; };

    async function procesar(mejor) {
      setLectura(mejor);
      const c = ciclo.current;
      const valida = mejor.probabilidad >= UMBRAL && !esFondo(mejor.clase);
      const clase = valida ? mejor.clase : null;

      // Un producto ya agregado no se vuelve a agregar hasta que salga de la cámara.
      if (c.bloqueado) {
        c.sinBloqueado = clase === c.bloqueado ? 0 : c.sinBloqueado + 1;
        if (c.sinBloqueado < FOTOGRAMAS) return;
        c.bloqueado = null;
      }

      c.seguidas = clase && clase === c.candidato ? c.seguidas + 1 : 1;
      c.candidato = clase;
      if (!clase || c.seguidas < FOTOGRAMAS) return;

      c.ocupado = true;
      c.bloqueado = clase;
      c.sinBloqueado = 0;
      try {
        const producto = await buscarPorSku(clase);
        if (!producto) setAviso({ tono: "error", texto: `El SKU ${clase} no está en el catálogo o está inactivo.` });
        else if (producto.stock === 0) setAviso({ tono: "error", texto: `${producto.nombre} está agotado.` });
        else if (automaticoRef.current) agregar(producto);
        else setDetectado(producto);
      } catch (e) {
        setAviso({ tono: "error", texto: e.message });
      } finally {
        c.ocupado = false;
      }
    }
  }, [modelo, camara.videoRef]);

  /** Alterna entre la cámara frontal y la trasera; las lecturas empiezan de cero. */
  async function cambiarCamara() {
    setCambiando(true);
    Object.assign(ciclo.current, { recientes: [], candidato: null, seguidas: 0 });
    setLectura(null);
    try {
      await camara.iniciar(!camara.frontal);
    } catch (e) {
      setAviso({ tono: "error", texto: e.message });
    } finally {
      setCambiando(false);
    }
  }

  function agregar(producto) {
    onProductoRef.current(producto);
    setDetectado(null);
    setAviso({ tono: "ok", texto: `Agregado: ${producto.nombre}` });
  }

  const porcentaje = lectura ? Math.round(lectura.probabilidad * 100) : 0;
  const reconocible = lectura && !esFondo(lectura.clase) && lectura.probabilidad >= UMBRAL;

  return (
    <div className="pila">
      <div className={`camara ${reconocible ? "ok" : ""} ${camara.frontal ? "" : "camara--trasera"}`}>
        <video ref={camara.videoRef} playsInline muted />
        <div className="escaner__guia" />
        {modelo && camara.varias && (
          <button type="button" className="escaner__cambiar" onClick={cambiarCamara} disabled={cambiando}>
            <SwitchCamera size={16} aria-hidden="true" />
            {camara.frontal ? "Usar cámara trasera" : "Usar cámara frontal"}
          </button>
        )}
        {lectura && (
          <span className={`camara__chip ${reconocible ? "" : "error"}`}>
            {esFondo(lectura.clase) ? "Sin producto" : `${lectura.clase} · ${porcentaje} %`}
          </span>
        )}
        {modelo && <span className="camara__indicacion">Muestra el producto dentro del recuadro</span>}
        {!modelo && <div className="camara__aviso">{error || "Cargando cámara y modelo…"}</div>}
      </div>

      {modelo && (
        <div className="escaner__confianza" aria-label={`Confianza ${porcentaje} %`}>
          <div style={{ width: `${porcentaje}%` }} className={reconocible ? "ok" : ""} />
        </div>
      )}

      {detectado && (
        <div className="producto-elegido">
          <span><strong>{detectado.nombre}</strong> <small className="texto-2">{detectado.sku}</small></span>
          <Boton chico icono={ShoppingCart} onClick={() => agregar(detectado)}>Agregar al carrito</Boton>
        </div>
      )}
      {aviso && <p className={`escaner__aviso escaner__aviso--${aviso.tono}`} role="status">{aviso.texto}</p>}

      <label className="casilla">
        <input type="checkbox" checked={automatico} onChange={(e) => { setAutomatico(e.target.checked); setDetectado(null); }} />
        Agregar al carrito automáticamente al reconocer
      </label>
      <p className="texto-2"><Camera size={14} aria-hidden="true" /> Se acepta una lectura cuando supera el {UMBRAL * 100} % de confianza durante un momento. Para volver a sumar el mismo producto, retíralo de la cámara y muéstralo de nuevo.</p>
    </div>
  );
}

/** Agrega la lectura a las recientes y devuelve el promedio por clase, de mayor a menor. */
function promediar(recientes, lectura) {
  if (!lectura.length) return [];
  recientes.push(lectura);
  if (recientes.length > PROMEDIO) recientes.shift();
  const suma = new Map();
  for (const l of recientes) for (const { clase, probabilidad } of l) suma.set(clase, (suma.get(clase) ?? 0) + probabilidad);
  return [...suma].map(([clase, total]) => ({ clase, probabilidad: total / recientes.length })).sort((a, b) => b.probabilidad - a.probabilidad);
}

async function buscarPorSku(sku) {
  const productos = await ventasApi.catalogo(sku);
  return productos.find((p) => p.sku.toLowerCase() === sku.trim().toLowerCase()) ?? null;
}
