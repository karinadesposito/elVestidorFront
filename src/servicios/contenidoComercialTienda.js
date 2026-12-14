import { useEffect, useState } from 'react'
import { gql } from '@apollo/client'
import clienteTienda from './clienteTienda'

const CONTENIDOS = gql`
  query ContenidosComercialesTienda {
    contenidoComercialActivo {
      clave activo modalidad textoAlternativo enlace
      imagenOriginal { preview }
      imagenMobile { preview }
      imagenTablet { preview }
      imagenDesktop { preview }
    }
  }
`

function urlImagen(asset, ancho) {
  if (!asset?.preview) return null
  try {
    const url = new URL(asset.preview, window.location.origin)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    url.searchParams.set('w', String(ancho))
    url.searchParams.set('mode', 'resize')
    url.searchParams.set('format', 'webp')
    url.searchParams.set('q', '80')
    return url.href
  } catch {
    return null
  }
}

// Una consulta por entrada al inicio (o apertura del modal fuera del inicio).
export function useContenidoComercialTienda(consultar) {
  const [contenidos, setContenidos] = useState({})
  const [fallidas, setFallidas] = useState({})

  useEffect(() => {
    if (!consultar) return
    let vigente = true
    clienteTienda.query({ query: CONTENIDOS, fetchPolicy: 'no-cache' })
      .then(({ data }) => {
        if (!vigente) return
        setContenidos(Object.fromEntries(
          (data?.contenidoComercialActivo ?? []).filter(item => item.activo).map(item => [item.clave, item]),
        ))
        setFallidas({})
      })
      .catch(() => {
        if (vigente) setContenidos({})
      })
    return () => { vigente = false }
  }, [consultar])

  function obtenerImagen(clave, respaldo, alt = '', respaldoFuentes = []) {
    const original = { src: respaldo, fuentes: respaldoFuentes, alt, comercial: false }
    const item = contenidos[clave]
    if (!item || fallidas[clave]) return original
    const automatica = item.modalidad === 'AUTOMATICA'
    const mobile = urlImagen(automatica ? item.imagenOriginal : item.imagenMobile, 640)
    const tablet = urlImagen(automatica ? item.imagenOriginal : item.imagenTablet, 1024)
    const desktop = urlImagen(automatica ? item.imagenOriginal : item.imagenDesktop, 1600)
    if (!mobile || !tablet || !desktop) return original
    return {
      src: mobile,
      fuentes: [
        { media: '(min-width: 64rem)', srcSet: desktop },
        { media: '(min-width: 48rem)', srcSet: tablet },
      ],
      alt: item.textoAlternativo || alt,
      comercial: true,
      enlace: ['/catalogo', '/sale'].includes(item.enlace) ? item.enlace : '',
      onError: () => setFallidas(prev => ({ ...prev, [clave]: true })),
    }
  }
  return obtenerImagen
}
