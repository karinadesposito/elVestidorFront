import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

function ControlIndexacion({ children }) {
  const { pathname, search } = useLocation()

  useEffect(() => {
    const ruta = pathname.toLowerCase().replace(/\/+$/, '') || '/'
    const parametros = new URLSearchParams(search)

    const noIndexar =
      ruta === '/checkout' ||
      ruta === '/club/confirmado' ||
      ruta === '/admin' ||
      ruta.startsWith('/admin/') ||
      (ruta === '/catalogo' && parametros.has('q'))

    if (!noIndexar) return

    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, follow'
    robots.dataset.controlIndexacion = 'utilitarias'
    document.head.appendChild(robots)

    return () => {
      robots.remove()
    }
  }, [pathname, search])

  return children
}

export default ControlIndexacion