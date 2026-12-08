const DOMINIO_OFICIAL = 'https://elvestidortandil.com.ar'

export function obtenerRutaProducto(producto, generoAlternativo = '') {
  const genero = String(producto.genero || generoAlternativo).trim().toLowerCase()
  const seccion = ['hombre', 'mujer'].includes(genero) ? genero : 'catalogo'
  const slug = producto.slug?.trim()
  const referencia = slug && !/^\d+$/.test(slug)
    ? slug
    : producto.productoId ?? producto.id

  return referencia ? `/${seccion}/producto/${encodeURIComponent(referencia)}` : null
}

export function establecerCanonical(ruta) {
  if (!ruta) return () => {}

  const pathname = ruta.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  const canonical = document.createElement('link')
  canonical.rel = 'canonical'
  canonical.href = `${DOMINIO_OFICIAL}${pathname}`
  document.head.appendChild(canonical)

  return () => canonical.remove()
}