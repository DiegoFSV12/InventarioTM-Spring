/** Vista de cámara con óvalo guía, capa de escaneo e indicaciones. Solo presentación. */
export function CamaraFacial({ videoRef, lienzoRef, activa, indicacion, chip, estado = "", aviso = "Activa la cámara para continuar." }) {
  return (
    <div className={`camara ${estado}`}>
      <video ref={videoRef} playsInline muted />
      <canvas ref={lienzoRef} className="camara__escaneo" />
      <div className="camara__guia" />
      {indicacion && <span className="camara__indicacion">{indicacion}</span>}
      {chip && <span className={`camara__chip ${chip.error ? "error" : ""}`}>{chip.texto}</span>}
      {!activa && <div className="camara__aviso">{aviso}</div>}
    </div>
  );
}
