import Boton from '../../componentesReuse/Boton'
import { importeTarifaCorreo, plazoEstimadoCorreo } from '../../servicios/envioCorreoDatos'

function CotizacionEnvioCorreo({ cotizacion, cargando, error, producto, deshabilitado, onSeleccionar, onReintentar, formatoPrecio }) {
  if (cargando) return <p className="finalizar-compra__envio-estado" role="status">Consultando opciones de envío...</p>
  if (error) return <div className="finalizar-compra__envio-estado" role="alert">
    <p>{error}</p>
    <Boton variante="secundario" onClick={onReintentar} disabled={deshabilitado}>Reintentar</Boton>
  </div>
  if (!cotizacion?.tarifas?.length) return null
  return <div className="finalizar-compra__tarifas" role="group" aria-label="Servicios disponibles de Correo Argentino">
    {cotizacion.tarifas.map(tarifa => {
      const importe = importeTarifaCorreo(tarifa)
      if (importe === null) return null
      return <label className="finalizar-compra__opcion-entrega" key={tarifa.producto}>
        <input type="radio" name="tarifa-correo" value={tarifa.producto}
          checked={producto === tarifa.producto} onChange={() => onSeleccionar(tarifa)} disabled={deshabilitado} />
        <span className="finalizar-compra__opcion-nombre">
          {tarifa.nombre}
          {plazoEstimadoCorreo(tarifa.producto) && <small>{plazoEstimadoCorreo(tarifa.producto)}</small>}
        </span>
        <strong>{importe === 0 ? 'Gratis' : formatoPrecio(importe)}</strong>
      </label>
    })}
    <small>Plazos estimados. El importe se verifica al confirmar la entrega.</small>
  </div>
}

export default CotizacionEnvioCorreo
