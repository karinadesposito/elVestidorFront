import { gql } from '@apollo/client'
import client from '../../servicios/apolloClient'
import { obtenerSesion, tienePermiso } from './authService'

const CAMPOS_IMAGEN = gql`
  fragment ImagenComercialAdmin on Asset {
    id name type width height preview source
  }
`

const CAMPOS_CONTENIDO = gql`
  fragment CamposContenidoComercialAdmin on ContenidoComercial {
    id clave nombre activo modalidad orden titulo descripcion enlace textoAlternativo
    imagenOriginal { ...ImagenComercialAdmin }
    imagenMobile { ...ImagenComercialAdmin }
    imagenTablet { ...ImagenComercialAdmin }
    imagenDesktop { ...ImagenComercialAdmin }
  }
  ${CAMPOS_IMAGEN}
`

const LISTAR = gql`
  query ListarContenidoComercialAdmin {
    campanasComerciales { id nombre contenidos { ...CamposContenidoComercialAdmin } }
  }
  ${CAMPOS_CONTENIDO}
`

const GUARDAR = gql`
  mutation GuardarCampanaComercialAdmin($input: GuardarCampanaComercialInput!) {
    guardarCampanaComercial(input: $input) { id nombre contenidos { ...CamposContenidoComercialAdmin } }
  }
  ${CAMPOS_CONTENIDO}
`

const DESACTIVAR = gql`
  mutation DesactivarCampana($id: ID!) {
    desactivarCampanaComercial(id: $id) { id nombre contenidos { ...CamposContenidoComercialAdmin } }
  }
  ${CAMPOS_CONTENIDO}
`

const ASSETS = gql`
  query AssetsContenidoComercial($skip: Int!, $take: Int!) {
    assets(options: { skip: $skip, take: $take, sort: { createdAt: DESC } }) {
      totalItems
      items { ...ImagenComercialAdmin }
    }
  }
  ${CAMPOS_IMAGEN}
`

function exigirSuperAdmin() {
  if (!tienePermiso(obtenerSesion(), 'SuperAdmin')) {
    throw new Error('Esta sección es exclusiva de SuperAdmin.')
  }
}

export async function listarContenidoComercial() {
  exigirSuperAdmin()
  const { data } = await client.query({ query: LISTAR, fetchPolicy: 'no-cache' })
  return data.campanasComerciales
}

export async function guardarContenidoComercial(input) {
  exigirSuperAdmin()
  const { data } = await client.mutate({ mutation: GUARDAR, variables: { input }, fetchPolicy: 'no-cache' })
  return data.guardarCampanaComercial
}

export async function listarAssetsComerciales(skip, take) {
  exigirSuperAdmin()
  const { data } = await client.query({ query: ASSETS, variables: { skip, take }, fetchPolicy: 'no-cache' })
  return { totalItems: data.assets.totalItems, items: data.assets.items.filter(item => item.type === 'IMAGE') }
}

export function urlVistaPreviaComercial(asset, ancho) {
  const origen = asset?.preview || asset?.url
  if (!origen) return ''
  const url = new URL(origen, window.location.origin)
  url.searchParams.set('w', String(asset.width > 0 ? Math.min(ancho, asset.width) : ancho))
  url.searchParams.set('mode', 'resize')
  url.searchParams.set('format', 'webp')
  url.searchParams.set('q', '80')
  return url.href
}

export async function desactivarCampanaComercial(id) {
  exigirSuperAdmin()
  const { data } = await client.mutate({ mutation: DESACTIVAR, variables: { id }, fetchPolicy: 'no-cache' })
  return data.desactivarCampanaComercial
}
