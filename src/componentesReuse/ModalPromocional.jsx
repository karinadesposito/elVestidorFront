
import "../estilosReuse/ModalPromocional.css";

function ModalPromocional({
  imagen,
  fuentesImagen = [],
  srcSetImagen,
  tamaniosImagen,
  altImagen,
  onErrorImagen,
  titulo,
  subtitulo,
  destacado,
  descripcion,
  boton,
  onClose,
  onAction,
}) {
  return (
    <div className="modal-promocional">
      <section className="modal-promocional__contenedor">
        <button
          className="modal-promocional__cerrar"
          type="button"
          onClick={onClose}
          aria-label="Cerrar promoción"
        >
          ×
        </button>

        {imagen && <picture key={imagen} style={{ display: 'contents' }}>
          {fuentesImagen.map(fuente => <source key={fuente.media} {...fuente} />)}
          <img className="modal-promocional__imagen" srcSet={srcSetImagen} sizes={tamaniosImagen} src={imagen} alt={altImagen ?? titulo} onError={onErrorImagen} />
        </picture>}

        <div className="modal-promocional__capa" />

        <div className="modal-promocional__contenido">
          <p className="modal-promocional__temporada">
            {titulo.split("\n").map((linea, index) => (
              <span key={index}>
                {linea}
                {index < titulo.split("\n").length - 1 && <br />}
              </span>
            ))}
          </p>

          <p className="modal-promocional__frase">{subtitulo}</p>

          <p className="modal-promocional__descuento">{destacado}</p>

          <p className="modal-promocional__detalle">{descripcion}</p>

          {boton && (
            <button
              className="boton--promocional"
              type="button"
              onClick={onAction}
            >
              {boton}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export default ModalPromocional;
