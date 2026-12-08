import '../../estilosReuse/productoCardSkeleton.css'

function ProductoCardSkeleton() {
  return (
    <div className="tarjeta producto-card producto-card-skeleton" aria-hidden="true">
      <div className="producto-card__imagen" />
      <div className="producto-card__info">
        <span className="producto-card-skeleton__marca" />
        <span className="producto-card-skeleton__nombre" />
        <span className="producto-card-skeleton__color" />
        <span className="producto-card-skeleton__precio" />
      </div>
    </div>
  )
}

export default ProductoCardSkeleton
