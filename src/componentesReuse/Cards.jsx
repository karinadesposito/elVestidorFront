function Card({ imagen, ancho, alto, nombre, onClick, fuentesImagen = [], srcSetImagen, tamaniosImagen, onErrorImagen }) {
  return (
    <article
      className="card"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="card__visual" aria-hidden="true">
        {imagen && <picture key={imagen} style={{ display: 'contents' }}>
          {fuentesImagen.map(fuente => <source key={fuente.media} {...fuente} />)}
          <img srcSet={srcSetImagen} sizes={tamaniosImagen} src={imagen} alt="" width={ancho} height={alto} onError={onErrorImagen} />
        </picture>}
      </div>

      <h3 className="card__nombre">{nombre}</h3>
    </article>
  )
}

export default Card