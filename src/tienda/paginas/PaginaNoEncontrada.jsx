import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import Boton from '../../componentesReuse/Boton'
import Contenedor from '../../componentesReuse/Contenedor'
import logoSimbolo from '../../recursos/logos/logo-simbolo.svg'

import '../../estilos/PaginaNoEncontrada.css'

const TITULO_BASE = "El Vestidor Tandil | Levi's, EQUUS e indumentaria"
const DESCRIPCION_BASE =
  "Descubrí Levi's, EQUUS, indumentaria y calzado para mujer y hombre en El Vestidor Tandil. Explorá nuestra colección y comprá online."

function PaginaNoEncontrada({
  titulo = 'Página no encontrada',
  descripcion = 'La dirección que ingresaste no corresponde a una sección activa de El Vestidor.',
  rutaBoton = '/catalogo',
}) {
  const navigate = useNavigate()

  useEffect(() => {
    document.title = `${titulo} | El Vestidor`

    let meta = document.querySelector('meta[name="description"]')

    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }

    meta.content = descripcion

    let robots = document.querySelector('meta[name="robots"]')

    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }

    robots.content = 'noindex, nofollow'

    const canonical = document.querySelector('link[rel="canonical"]')

    if (canonical) {
      canonical.remove()
    }

    return () => {
      document.title = TITULO_BASE
      meta.content = DESCRIPCION_BASE
      robots.remove()
    }
  }, [titulo, descripcion])

  return (
    <main className="pagina-404 seccion">
      <Contenedor>
        <section
          className="pagina-404__bloque"
          aria-labelledby="pagina-404-titulo"
        >
          <div className="pagina-404__simbolo" aria-hidden="true">
            <img
              src={logoSimbolo}
              alt=""
              width="96"
              height="96"
            />
          </div>

          <p className="pagina-404__codigo">Error · 404</p>

          <h1 id="pagina-404-titulo">Esta página se salió del perchero.</h1>

          <p className="pagina-404__descripcion">No encontramos lo que estabas buscando.</p>

          <div className="pagina-404__acciones">
            <Boton onClick={() => navigate(rutaBoton)}>
              Volver a la tienda
            </Boton>

            {rutaBoton !== '/' && (
              <Boton variante="enlace" onClick={() => navigate('/')}>
                Ir al inicio
              </Boton>
            )}
          </div>
        </section>
      </Contenedor>
    </main>
  )
}

export default PaginaNoEncontrada
