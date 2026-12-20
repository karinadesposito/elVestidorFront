import { gql } from '@apollo/client'
import clienteTienda from './clienteTienda'
import { construirDestinoCorreo, cotizacionRecibidaCorreo, construirDestinoRepartoLocal } from './envioCorreoDatos'

const CAMPOS_ENVIO = gql`
  fragment DatosEnvioCorreo on EnvioPedidoMiCorreo {
    id pedidoId modalidad revision
    destino { calle numero piso departamento localidad codigoProvincia codigoPostal }
    sucursal { codigo nombre calle numero localidad codigoProvincia codigoPostal }
    paquete { pesoGramos altoCm anchoCm largoCm }
    estadoCotizacion errorPaquete paqueteConfirmado
    cotizacion { id vence vigenciaMs productoSeleccionado tarifas { producto nombre importeCentavos importeCompradorCentavos } }
  }
`
function recibirEnvio(envio) {
  return envio ? { ...envio, cotizacion: cotizacionRecibidaCorreo(envio.cotizacion) } : null
}

const PRECOTIZAR = gql`
  query PrecotizarEnvioCorreo($input: PrecotizacionMiCorreoInput!) {
    precotizarEnvioMiCorreo(input: $input) {
      pedidoId vence vigenciaMs tarifas { producto nombre importeCentavos importeCompradorCentavos }
    }
  }
`
export async function precotizarEnvioCorreo(input, pedidoId) {
  const { data } = await clienteTienda.query({ query: PRECOTIZAR, variables: { input }, fetchPolicy: 'no-cache' })
  const cotizacion = data?.precotizarEnvioMiCorreo
  if (!cotizacion || String(cotizacion.pedidoId) !== String(pedidoId)) {
    throw new Error('El carrito cambió. Actualizá el resumen antes de continuar.')
  }
  return cotizacionRecibidaCorreo(cotizacion)
}

const OBTENER_ENVIO = gql`
  query EnvioCorreoCheckout { envioMiCorreoActivo { ...DatosEnvioCorreo } }
  ${CAMPOS_ENVIO}
`
const DISPONIBILIDAD = gql`query DisponibilidadCorreoCheckout { miCorreoDisponibleTienda }`
const SUCURSALES = gql`
  query SucursalesCorreoCheckout($provincia: String!) {
    sucursalesMiCorreoTienda(codigoProvincia: $provincia) {
      codigo nombre calle numero localidad codigoProvincia codigoPostal
    }
  }
`
const GUARDAR_DESTINO = gql`
  mutation GuardarDestinoCorreoCheckout($input: DestinoEnvioMiCorreoInput!) {
    guardarDestinoMiCorreo(input: $input) { ...DatosEnvioCorreo }
  }
  ${CAMPOS_ENVIO}
`

export async function obtenerEnvioCorreoActivo(pedidoId) {
  const { data } = await clienteTienda.query({ query: OBTENER_ENVIO, fetchPolicy: 'no-cache' })
  if (!data || !('envioMiCorreoActivo' in data)) throw new Error('No pudimos consultar tu envío.')
  const envio = data.envioMiCorreoActivo
  if (envio && String(envio.pedidoId) !== String(pedidoId)) {
    throw new Error('El carrito cambió. Actualizá el resumen antes de continuar.')
  }
  return recibirEnvio(envio)
}

export async function obtenerDisponibilidadCorreo() {
  const { data } = await clienteTienda.query({ query: DISPONIBILIDAD, fetchPolicy: 'network-only' })
  return data?.miCorreoDisponibleTienda === true
}

export async function obtenerSucursalesCorreo(provincia) {
  if (!await obtenerDisponibilidadCorreo()) {
    return { disponible: false, sucursales: [] }
  }
  const { data } = await clienteTienda.query({ query: SUCURSALES,
    variables: { provincia }, fetchPolicy: 'network-only' })
  if (!Array.isArray(data?.sucursalesMiCorreoTienda)) throw new Error('No pudimos consultar las sucursales.')
  return { disponible: true, sucursales: data.sucursalesMiCorreoTienda }
}

export async function guardarDestinoCorreo(valor, envioAnterior, pedidoId) {
  const input = construirDestinoCorreo(valor, envioAnterior?.revision ?? 0)
  const { data } = await clienteTienda.mutate({ mutation: GUARDAR_DESTINO, fetchPolicy: 'no-cache', variables: { input } })
  const envio = data?.guardarDestinoMiCorreo
  if (!envio || String(envio.pedidoId) !== String(pedidoId)) {
    throw new Error('No pudimos confirmar el destino de este pedido. Actualizá el resumen.')
  }
  return recibirEnvio(envio)
}

const COTIZAR = gql`
  mutation CotizarEnvioCorreo($revision: Int!) {
    cotizarEnvioMiCorreo(revisionEsperada: $revision) { ...DatosEnvioCorreo }
  } ${CAMPOS_ENVIO}
`
const CONFIRMAR_TARIFA = gql`
  mutation ConfirmarTarifaCorreo($revision: Int!, $producto: String!, $importe: Int!) {
    confirmarTarifaMiCorreo(revisionEsperada: $revision, producto: $producto, importeEsperado: $importe) { ...DatosEnvioCorreo }
  } ${CAMPOS_ENVIO}
`
const SELECCIONAR_TARIFA = gql`
  mutation SeleccionarTarifaCorreo($id: ID!, $producto: String!, $revision: Int!) {
    seleccionarTarifaMiCorreo(cotizacionId: $id, producto: $producto, revisionEsperada: $revision) { ...DatosEnvioCorreo }
  } ${CAMPOS_ENVIO}
`
const VERIFICAR_TARIFA = gql`mutation VerificarEnvioAntesDelPago { verificarTarifaMiCorreo }`

export async function cotizarEnvioCorreo(envio) {
  const { data } = await clienteTienda.mutate({ mutation: COTIZAR, fetchPolicy: 'no-cache', variables: { revision: envio.revision } })
  if (!data?.cotizarEnvioMiCorreo) throw new Error('No pudimos obtener una cotización.')
  return recibirEnvio(data.cotizarEnvioMiCorreo)
}
export async function confirmarTarifaCorreo(envio, producto, importe) {
  const { data } = await clienteTienda.mutate({ mutation: CONFIRMAR_TARIFA, fetchPolicy: 'no-cache',
    variables: { revision: envio.revision, producto, importe } })
  if (!data?.confirmarTarifaMiCorreo) throw new Error('No pudimos confirmar el envío.')
  return recibirEnvio(data.confirmarTarifaMiCorreo)
}
export async function seleccionarTarifaCorreo(envio, producto) {
  const { data } = await clienteTienda.mutate({ mutation: SELECCIONAR_TARIFA, fetchPolicy: 'no-cache',
    variables: { id: envio.cotizacion.id, producto, revision: envio.revision } })
  if (!data?.seleccionarTarifaMiCorreo) throw new Error('No pudimos seleccionar el envío.')
  return recibirEnvio(data.seleccionarTarifaMiCorreo)
}
export async function verificarTarifaCorreo() {
  const { data } = await clienteTienda.mutate({ mutation: VERIFICAR_TARIFA })
  if (data?.verificarTarifaMiCorreo !== true) throw new Error('No pudimos verificar el costo del envío.')
}

const SELECCIONAR_RETIRO = gql`mutation SeleccionarRetiroLocal { seleccionarRetiroLocal }`
export async function seleccionarRetiroLocal() {
  const { data } = await clienteTienda.mutate({ mutation: SELECCIONAR_RETIRO })
  if (data?.seleccionarRetiroLocal !== true) throw new Error('No pudimos confirmar el retiro en el local.')
}

export function retiroLocalConfirmado(pedido, envio) {
  const direccion = pedido?.shippingAddress
  return Boolean(!envio && pedido?.shippingWithTax === 0 && pedido.shippingLines?.length === 1 &&
    pedido.shippingLines[0].shippingMethod?.code === 'retiro-local' &&
    direccion?.countryCode === 'AR' && direccion.streetLine1 === 'Pinto 680' &&
    direccion.city === 'Tandil' && direccion.province === 'Buenos Aires' && direccion.postalCode === 'B7000' &&
    direccion.phoneNumber && direccion.phoneNumber === pedido.customer?.phoneNumber)
}

const SELECCIONAR_REPARTO_LOCAL = gql`
  mutation SeleccionarRepartoLocal($input: RepartoLocalInput!) { seleccionarRepartoLocal(input: $input) }
`
export async function seleccionarRepartoLocal(valor, pedidoId) {
  const input = construirDestinoRepartoLocal(valor, pedidoId)
  const { data } = await clienteTienda.mutate({ mutation: SELECCIONAR_REPARTO_LOCAL,
    fetchPolicy: 'no-cache', variables: { input } })
  if (String(data?.seleccionarRepartoLocal) !== String(pedidoId)) {
    throw new Error('No pudimos confirmar el reparto en Tandil. Actualizá el resumen.')
  }
}
