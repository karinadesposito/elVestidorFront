import { gql } from '@apollo/client'
import clienteAdmin from '../../servicios/apolloClient'

const CAMPOS = gql`
  fragment DatosConfiguracionPaqueteriaCorreo on ConfiguracionPaqueteriaMiCorreo {
    pesos { tipoProductoId codigo nombre pesoGramos }
    embalajes { codigo altoCm anchoCm largoCm pesoEmbalajeGramos maximoPrendasGramos }
  }
`
const CONSULTAR = gql`
  query ConfiguracionPaqueteriaCorreo {
    configuracionPaqueteriaMiCorreo { ...DatosConfiguracionPaqueteriaCorreo }
  }
  ${CAMPOS}
`
const GUARDAR_PESOS = gql`
  mutation GuardarPesosPaqueteriaCorreo($input: [PesoTipoProductoMiCorreoInput!]!) {
    guardarPesosPaqueteriaMiCorreo(input: $input) { ...DatosConfiguracionPaqueteriaCorreo }
  }
  ${CAMPOS}
`
const GUARDAR_EMBALAJES = gql`
  mutation GuardarEmbalajesPaqueteriaCorreo($input: [ConfiguracionEmbalajeMiCorreoInput!]!) {
    guardarEmbalajesPaqueteriaMiCorreo(input: $input) { ...DatosConfiguracionPaqueteriaCorreo }
  }
  ${CAMPOS}
`

function configuracionValida(resultado) {
  if (!Array.isArray(resultado?.pesos) || !Array.isArray(resultado?.embalajes)) {
    throw new Error('No pudimos consultar la configuración de Correo Argentino.')
  }
  return resultado
}

export async function obtenerConfiguracionPaqueteria() {
  const { data } = await clienteAdmin.query({ query: CONSULTAR, fetchPolicy: 'network-only' })
  return configuracionValida(data?.configuracionPaqueteriaMiCorreo)
}

export async function guardarPesosPaqueteria(input) {
  const { data } = await clienteAdmin.mutate({ mutation: GUARDAR_PESOS, variables: { input } })
  return configuracionValida(data?.guardarPesosPaqueteriaMiCorreo)
}

export async function guardarEmbalajesPaqueteria(input) {
  const { data } = await clienteAdmin.mutate({ mutation: GUARDAR_EMBALAJES, variables: { input } })
  return configuracionValida(data?.guardarEmbalajesPaqueteriaMiCorreo)
}
