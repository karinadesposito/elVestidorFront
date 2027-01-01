import { useEffect, useState } from 'react'
import Boton from '../../componentesReuse/Boton'
import { obtenerEnvioCorreoPedido } from '../servicios/envioCorreoService'

const precio = importe => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(importe / 100)

const NOMBRES_EMBALAJE = { chico: 'Chico', mediano: 'Mediano', grande: 'Grande' }

function EnvioCorreoPedido({ pedidoId }) {
  const [envio, setEnvio] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError('')
    setEnvio(null)
    obtenerEnvioCorreoPedido(pedidoId).then(resultado => {
      if (vigente) setEnvio(resultado)
    }).catch(() => {
      if (vigente) setError('No se pudo consultar el destino de Correo Argentino.')
    }).finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [pedidoId, revision])

  if (!cargando && !error && !envio) return null
  return <section className="estructura__panel admin-detalle-pedido__direccion">
    <div className="estructura__panel-encabezado"><h2>Correo Argentino</h2></div>
    {cargando ? <p role="status">Consultando envío...</p> : error ? <>
      <p role="alert">{error}</p>
      <Boton variante="secundario" onClick={() => setRevision(actual => actual + 1)}>Reintentar</Boton>
    </> : <>
      <p><strong>Entrega:</strong> {envio.modalidad === 'S' ? 'Retiro en sucursal' : 'A domicilio'}</p>
      {envio.sucursal && <p><strong>Sucursal:</strong> {envio.sucursal.nombre} ({envio.sucursal.codigo})</p>}
      <p><strong>Destino:</strong> {envio.destino.calle} {envio.destino.numero}
        {envio.destino.piso ? `, piso ${envio.destino.piso}` : ''}
        {envio.destino.departamento ? `, departamento ${envio.destino.departamento}` : ''}
        , {envio.destino.localidad} — {envio.destino.codigoPostal}</p>
      <p><strong>Origen:</strong> {envio.origen.calle} {envio.origen.numero}, {' '}
        {envio.origen.localidad} — {envio.origen.codigoPostal}</p>
      {envio.calculoPaquete && <>
        <p><strong>Embalaje:</strong> {NOMBRES_EMBALAJE[envio.calculoPaquete.embalaje] || envio.calculoPaquete.embalaje}</p>
        <p><strong>Peso de prendas:</strong> {envio.calculoPaquete.pesoPrendasGramos} g</p>
        <p><strong>Peso de bolsa:</strong> {envio.calculoPaquete.pesoEmbalajeGramos} g</p>
      </>}
      {envio.paquete ? <>
        <p><strong>Peso total:</strong> {envio.paquete.pesoGramos} g</p>
        <p><strong>Dimensiones (largo × ancho × alto):</strong> {envio.paquete.largoCm} × {envio.paquete.anchoCm} × {envio.paquete.altoCm} cm</p>
      </> : <p>{envio.errorPaquete || 'El paquete todavía no está calculado.'}</p>}
      {envio.errorPaquete && envio.paquete && <p role="alert">{envio.errorPaquete}</p>}
      {envio.paquete && envio.editable && <p>Paquete estimado automáticamente según las prendas de este pedido.</p>}
      {envio.cotizacion && <>
        <p><strong>Cotización:</strong> {envio.estadoCotizacion}</p>
        {envio.cotizacion.tarifas.filter(tarifa => tarifa.producto === envio.cotizacion.productoSeleccionado)
          .map(tarifa => <div key={tarifa.producto}>
            <p><strong>{tarifa.nombre}</strong></p>
            <p>Costo cotizado por Correo: {precio(tarifa.importeCentavos)}</p>
            <p>Costo cobrado al comprador: {tarifa.importeCompradorCentavos === 0
              ? 'Gratis' : precio(tarifa.importeCompradorCentavos)}</p>
          </div>)}
      </>}
      {envio.editable && envio.estadoCotizacion === 'VENCIDA' && <p>El pedido necesita una nueva cotización.</p>}
      <p>Destino registrado. Todavía no se generó un envío en MiCorreo.</p>
      <Boton variante="secundario" onClick={() => setRevision(actual => actual + 1)}>Actualizar envío</Boton>
    </>}
  </section>
}

export default EnvioCorreoPedido
