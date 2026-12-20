import { gql } from '@apollo/client'
import clienteAdmin from '../../servicios/apolloClient'

const CONSULTAR_ENVIO = gql`
  query ConsultarEnvioCorreoAdmin($pedidoId: ID!) {
    envioMiCorreoPedido(pedidoId: $pedidoId) {
      id modalidad revision
      origen { calle numero localidad provincia codigoPostal }
      destino { calle numero piso departamento localidad codigoProvincia codigoPostal }
      sucursal { codigo nombre }
      paquete { pesoGramos altoCm anchoCm largoCm }
      calculoPaquete { embalaje pesoPrendasGramos pesoEmbalajeGramos }
      errorPaquete editable paqueteConfirmado estadoCotizacion
      cotizacion { id vence productoSeleccionado tarifas { producto nombre importeCentavos importeCompradorCentavos } }
    }
  }
`

export async function obtenerEnvioCorreoPedido(pedidoId) {
  const { data } = await clienteAdmin.query({ query: CONSULTAR_ENVIO,
    variables: { pedidoId }, fetchPolicy: 'network-only' })
  if (!data || !('envioMiCorreoPedido' in data)) throw new Error('No pudimos consultar el envío.')
  return data.envioMiCorreoPedido
}
