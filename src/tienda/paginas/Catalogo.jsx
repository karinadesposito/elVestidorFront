import { useEffect, useRef, useState } from 'react'
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import PaginaNoEncontrada from './PaginaNoEncontrada'
import Contenedor from '../../componentesReuse/Contenedor'
import Boton from '../../componentesReuse/Boton'
import ProductoCard from '../componentes/ProductoCard'
import ProductoCardSkeleton from '../componentes/ProductoCardSkeleton'
import {
  obtenerCatalogo,
  obtenerFiltrosCatalogo,
} from '../../servicios/catalogoService'
import '../../estilos/Categoria.css'
import {
  obtenerEtiquetaGenero,
  obtenerRutaCatalogoBase,
  validarRutaCatalogo,
} from '../utilidades/rutasTienda'

const TIPOS_POR_CATEGORIA = {
  jeans: ['jean'],
  camperas: ['campera'],
  'sweaters-y-buzos': ['sweater', 'buzo'],
  camisas: ['camisa'],
  'camisas-y-tops': ['camisa', 'top'],
  pantalones: ['pantalon'],
  remeras: ['remera'],
  'remeras-y-polos': ['remera', 'polo'],
  bermudas: ['bermuda'],
  'faldas-vestidos-y-monos': ['falda', 'vestido', 'mono'],
  'faldas-y-vestidos': ['falda', 'vestido'],
  'shorts-y-bermudas': ['bermuda'],
  'cinturones-y-billeteras': ['cinturon', 'billetera'],
  'mochilas-y-bolsos': ['mochila', 'bolso'],
  'caps-y-gorros': ['cap', 'gorra', 'gorro'],
  'boxers-y-medias': ['boxer', 'media'],
  bufandas: ['bufanda'],
  accesorios: [
    'cinturon',
    'billetera',
    'mochila',
    'bolso',
    'cap',
    'gorra',
    'gorro',
    'boxer',
    'media',
    'bufanda',
  ],
}

const TITULOS_CATEGORIA = {
  jeans: 'Jeans',
  camperas: 'Camperas',
  'sweaters-y-buzos': 'Sweaters y Buzos',
  camisas: 'Camisas',
  'camisas-y-tops': 'Camisas y Tops',
  pantalones: 'Pantalones',
  remeras: 'Remeras',
  'remeras-y-polos': 'Remeras y Polos',
  bermudas: 'Bermudas',
  'faldas-vestidos-y-monos': 'Faldas, Vestidos y Monos',
  'faldas-y-vestidos': 'Faldas y Vestidos',
  'shorts-y-bermudas': 'Shorts y Bermudas',
  'cinturones-y-billeteras': 'Cinturones y Billeteras',
  'mochilas-y-bolsos': 'Mochilas y Bolsos',
  'caps-y-gorros': 'Caps y Gorros',
  'boxers-y-medias': 'Boxers y Medias',
  bufandas: 'Bufandas',
  accesorios: 'Accesorios',
}

function normalizarTexto(texto = '') {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function formatearTitulo(texto = '') {
  return texto
    .split('-')
    .map(parte => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(' ')
}

function obtenerTitulo(genero, categoria, generoSale) {
  if (genero === 'sale' || generoSale) {
    const tituloGenero = generoSale ? formatearTitulo(generoSale) : ''
    const tituloCategoria = categoria
      ? TITULOS_CATEGORIA[categoria] || formatearTitulo(categoria)
      : ''
    return ['Sale', tituloGenero, tituloCategoria].filter(Boolean).join(' ')
  }

  if (categoria) {
    return TITULOS_CATEGORIA[categoria] || formatearTitulo(categoria)
  }

  return formatearTitulo(genero)
}

function coincideValor(valor, nombres) {
  return nombres.some(
    nombre =>
      normalizarTexto(valor.codigo) === normalizarTexto(nombre) ||
      normalizarTexto(valor.nombre) === normalizarTexto(nombre),
  )
}

function ContenidoCatalogo({
  genero,
  categoria,
  generoSale,
  soloTemporada,
  general,
  busqueda,
  alAgregarAlCarrito,
  cargandoCarrito,
}) {
  const esSale = genero === 'sale' || Boolean(generoSale)
  const titulo = general
    ? busqueda ? `Resultados para «${busqueda}»` : 'Todos los productos'
    : soloTemporada
      ? 'Seasons'
      : obtenerTitulo(genero, categoria, generoSale)

  useEffect(() => {
    const tituloSeo = `${titulo}${categoria && !esSale ? ` de ${genero === 'mujer' ? 'Mujer' : 'Hombre'}` : ''} en Tandil | El Vestidor`
    const descripcion = `Explorá ${titulo.toLowerCase()} en El Vestidor Tandil. Encontrá indumentaria y calzado para mujer y hombre, y comprá online con envíos a todo el país.`

    document.title = tituloSeo

    let meta = document.querySelector('meta[name="description"]')

    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }

    meta.content = descripcion

    let canonical = document.querySelector('link[rel="canonical"]')

    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }

    canonical.href = `${window.location.origin}${window.location.pathname}`

    return () => {
      document.title = "El Vestidor Tandil | Levi's, EQUUS e indumentaria"
      meta.content = "Descubrí Levi's, EQUUS, indumentaria y calzado para mujer y hombre en El Vestidor Tandil. Explorá nuestra colección y comprá online."
      canonical.remove()
    }
  }, [titulo, categoria, genero, esSale])

  const [configuracion, setConfiguracion] = useState(null)
  const [marcas, setMarcas] = useState([])
  const [tiposProducto, setTiposProducto] = useState([])
  const [marcaSeleccionada, setMarcaSeleccionada] = useState('')
  const [tipoSeleccionado, setTipoSeleccionado] = useState('')
  const [busquedaPorFaceta, setBusquedaPorFaceta] = useState(false)
  const [orden, setOrden] = useState('precio-asc')
  const [productos, setProductos] = useState([])
  const [total, setTotal] = useState(0)
  const [desplazamiento, setDesplazamiento] = useState(0)
  const [hayMas, setHayMas] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [cargandoMas, setCargandoMas] = useState(false)
  const [error, setError] = useState('')

  const versionConsulta = useRef(0)
  const solicitudMas = useRef(false)

  useEffect(() => {
    let activo = true

    async function prepararCatalogo() {
      try {
        const filtrosGenerales = await obtenerFiltrosCatalogo()

        if (!activo) {
          return
        }

        // SALE general y Seasons no filtran por género.
        if (general || soloTemporada || (esSale && !generoSale)) {
          const nombresTipo = categoria
            ? TIPOS_POR_CATEGORIA[categoria] || []
            : []

          const tiposCategoria = categoria
            ? filtrosGenerales.tiposProducto.filter(valor =>
                coincideValor(valor, nombresTipo),
              )
            : filtrosGenerales.tiposProducto

          if (categoria && tiposCategoria.length === 0) {
            setCargando(false)
            return
          }

          if (general && busqueda) {
            const termino = normalizarTexto(busqueda)
            const categoriaBuscada = Object.keys(TIPOS_POR_CATEGORIA).find(
              nombre => normalizarTexto(nombre.replaceAll('-', ' ')) === termino,
            )
            const nombresBuscados = categoriaBuscada
              ? TIPOS_POR_CATEGORIA[categoriaBuscada]
              : [busqueda]
            const tipoEncontrado = tiposCategoria.find(valor =>
              coincideValor(valor, nombresBuscados),
            )
            const marcaEncontrada = filtrosGenerales.marcas.find(valor =>
              coincideValor(valor, [busqueda]),
            )

            setTipoSeleccionado(tipoEncontrado?.id || '')
            setMarcaSeleccionada(marcaEncontrada?.id || '')
            setBusquedaPorFaceta(Boolean(tipoEncontrado || marcaEncontrada))
          }

          setMarcas(filtrosGenerales.marcas)
          setTiposProducto(tiposCategoria)

          setConfiguracion({
            generoId: null,
            tiposProductoIds: categoria
              ? tiposCategoria.map(valor => valor.id)
              : [],
          })
          return
        }

        const generoBuscado = esSale ? generoSale : genero
        const generoEncontrado = filtrosGenerales.generos.find(
          valor => coincideValor(valor, [generoBuscado]),
        )

        if (!generoEncontrado) {
          setCargando(false)
          return
        }

        const filtrosGenero = await obtenerFiltrosCatalogo({
          generoId: generoEncontrado.id,
        })

        if (!activo) {
          return
        }

        const nombresTipo = categoria
          ? TIPOS_POR_CATEGORIA[categoria] || []
          : []

        const tiposCategoria = categoria
          ? filtrosGenero.tiposProducto.filter(valor =>
              coincideValor(valor, nombresTipo),
            )
          : filtrosGenero.tiposProducto

        if (categoria && tiposCategoria.length === 0) {
          setCargando(false)
          return
        }

        const tiposProductoIds = categoria
          ? tiposCategoria.map(valor => valor.id)
          : []

        const filtrosPagina = categoria
          ? await obtenerFiltrosCatalogo({
              generoId: generoEncontrado.id,
              tiposProductoIds,
            })
          : filtrosGenero

        if (!activo) {
          return
        }

        setMarcas(filtrosPagina.marcas)
        setTiposProducto(tiposCategoria)

        setConfiguracion({
          generoId: generoEncontrado.id,
          tiposProductoIds,
        })
      } catch (fallo) {
        if (activo) {
          setError(
            fallo.message || 'No pudimos cargar el catálogo.',
          )
          setCargando(false)
        }
      }
    }

    prepararCatalogo()

    return () => {
      activo = false
    }
  }, [genero, categoria, generoSale, esSale, soloTemporada, general])

  useEffect(() => {
    if (!configuracion) {
      return
    }

    let activo = true

    versionConsulta.current += 1
    solicitudMas.current = false
    setCargando(true)
    setCargandoMas(false)
    setError('')
    setProductos([])
    setTotal(0)
    setDesplazamiento(0)
    setHayMas(false)

    async function cargarPrimeraPagina() {
      try {
        const resultado = await obtenerCatalogo({
          generoId: configuracion.generoId,
          tiposProductoIds: tipoSeleccionado
            ? [tipoSeleccionado]
            : configuracion.tiposProductoIds,
          marcaIds: marcaSeleccionada
            ? [marcaSeleccionada]
            : [],
          orden,
          busqueda: busquedaPorFaceta ? '' : busqueda,
          desplazamiento: 0,
          soloOfertas: esSale,
          soloTemporada,
        })

        if (!activo) {
          return
        }

        setProductos(resultado.productos)
        setTotal(resultado.total)
        setDesplazamiento(resultado.siguienteDesplazamiento)
        setHayMas(resultado.hayMas)
      } catch (fallo) {
        if (activo) {
          setError(
            fallo.message || 'No pudimos cargar los productos.',
          )
        }
      } finally {
        if (activo) {
          setCargando(false)
        }
      }
    }

    cargarPrimeraPagina()

    return () => {
      activo = false
      versionConsulta.current += 1
    }
  }, [
    configuracion,
    marcaSeleccionada,
    tipoSeleccionado,
    orden,
    busqueda,
    busquedaPorFaceta,
    esSale,
    soloTemporada,
  ])

  async function mostrarMas() {
    if (
      !configuracion ||
      cargando ||
      !hayMas ||
      solicitudMas.current
    ) {
      return
    }

    const versionActual = versionConsulta.current

    solicitudMas.current = true
    setCargandoMas(true)
    setError('')

    try {
      const resultado = await obtenerCatalogo({
        generoId: configuracion.generoId,
        tiposProductoIds: tipoSeleccionado
          ? [tipoSeleccionado]
          : configuracion.tiposProductoIds,
        marcaIds: marcaSeleccionada
          ? [marcaSeleccionada]
          : [],
        orden,
        busqueda: busquedaPorFaceta ? '' : busqueda,
        desplazamiento,
        soloOfertas: esSale,
        soloTemporada,
      })

      if (versionActual !== versionConsulta.current) {
        return
      }

      setProductos(anteriores => {
        const idsExistentes = new Set(
          anteriores.map(producto => producto.id),
        )

        const nuevos = resultado.productos.filter(
          producto => !idsExistentes.has(producto.id),
        )

        return [...anteriores, ...nuevos]
      })

      setTotal(resultado.total)
      setDesplazamiento(resultado.siguienteDesplazamiento)
      setHayMas(resultado.hayMas)
    } catch (fallo) {
      if (versionActual === versionConsulta.current) {
        setError(
          fallo.message || 'No pudimos cargar más productos.',
        )
      }
    } finally {
      if (versionActual === versionConsulta.current) {
        solicitudMas.current = false
        setCargandoMas(false)
      }
    }
  }

  function limpiarFiltros() {
    setMarcaSeleccionada('')
    setTipoSeleccionado('')
  }

  return (
    <>
      <main className="categoria seccion">
        <Contenedor>
          <header className="categoria__encabezado">
            <h1>{titulo}</h1>
          </header>

          {configuracion && (
            <div className="tienda-catalogo__herramientas">
              <div className="estructura__campo">
                <label htmlFor="tienda-catalogo-marca">
                  Marca
                </label>
                <select
                  id="tienda-catalogo-marca"
                  value={marcaSeleccionada}
                  onChange={evento =>
                    setMarcaSeleccionada(evento.target.value)
                  }
                >
                  <option value="">Todas las marcas</option>
                  {marcas.map(marca => (
                    <option key={marca.id} value={marca.id}>
                      {marca.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="estructura__campo">
                <label htmlFor="tienda-catalogo-tipo">
                  Tipo de producto
                </label>
                <select
                  id="tienda-catalogo-tipo"
                  value={tipoSeleccionado}
                  onChange={evento =>
                    setTipoSeleccionado(evento.target.value)
                  }
                >
                  <option value="">Todos los tipos</option>
                  {tiposProducto.map(tipo => (
                    <option key={tipo.id} value={tipo.id}>
                      {tipo.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="estructura__campo">
                <label htmlFor="tienda-catalogo-orden">
                  Ordenar por precio
                </label>
                <select
                  id="tienda-catalogo-orden"
                  value={orden}
                  onChange={evento =>
                    setOrden(evento.target.value)
                  }
                >
                  <option value="precio-asc">
                    Menor a mayor
                  </option>
                  <option value="precio-desc">
                    Mayor a menor
                  </option>
                </select>
              </div>

              {(marcaSeleccionada || tipoSeleccionado) && (
                <Boton
                  variante="secundario"
                  onClick={limpiarFiltros}
                >
                  Limpiar filtros
                </Boton>
              )}
            </div>
          )}

          {error && <p role="alert">{error}</p>}

         {cargando ? (
  <>
    <p className="producto-card-skeleton__estado" role="status">
      Cargando productos...
    </p>
    <section
      className="grilla grilla--productos categoria__grilla"
      aria-hidden="true"
    >
      {Array.from({ length: 4 }, (_, indice) => (
        <ProductoCardSkeleton key={indice} />
      ))}
    </section>
  </>


          ) : productos.length > 0 ? (
            <section
              className="grilla grilla--productos categoria__grilla"
              aria-label={`Productos de ${titulo}`}
            >
              {productos.map(producto => (
                <ProductoCard
                  key={producto.id}
                  producto={producto}
                  alAgregarAlCarrito={alAgregarAlCarrito}
                  cargandoCarrito={cargandoCarrito}
                />
              ))}
            </section>
          ) : !error ? (
            <section className="categoria__vacio">
              <h2>
                {esSale
                  ? 'Sin ofertas disponibles'
                  : 'Sin productos disponibles'}
              </h2>
              <p>
                {esSale
                  ? 'Todavía no hay ofertas publicadas en esta sección.'
                  : marcaSeleccionada || tipoSeleccionado
                    ? 'No encontramos productos con estos filtros.'
                    : busqueda
                      ? 'No encontramos productos para esta búsqueda.'
                      : 'Todavía no hay productos publicados en esta categoría.'}
              </p>
            </section>
          ) : null}

          {!cargando && configuracion && (
            <div className="tienda-catalogo__paginacion">
              <p role="status" aria-live="polite">
                Mostrando {productos.length} de {total}
              </p>
              {hayMas && (
                <Boton
                  onClick={mostrarMas}
                  disabled={cargandoMas}
                >
                  {cargandoMas
                    ? 'Cargando...'
                    : 'Mostrar más'}
                </Boton>
              )}
            </div>
          )}
        </Contenedor>
      </main>
    </>
  )
}

function Catalogo({ soloTemporada = false, general = false }) {
  const { genero, categoria, generoSale } = useParams()
  const [parametros] = useSearchParams()
  const busqueda = general ? (parametros.get('q') || '').trim() : ''
  const {
    agregarProductoAlCarrito,
    cargandoCarrito,
  } = useOutletContext()

  const generoValidacion = generoSale ? 'sale' : genero
  const rutaValida = validarRutaCatalogo({
    genero: generoValidacion,
    categoria,
    generoSale,
    soloTemporada,
    general,
  })

  if (!rutaValida) {
    const generoDestino = generoValidacion === 'sale' ? generoSale : genero
    const etiquetaBoton = categoria
      ? `Ver ${obtenerEtiquetaGenero(generoDestino)}`
      : 'Ir al catálogo'

    return (
      <PaginaNoEncontrada
        titulo="Categoría no encontrada"
        descripcion="La categoría que buscaste no está disponible en este momento."
        detalle="Verificá la dirección o continuá desde una sección válida de El Vestidor."
        etiquetaBoton={etiquetaBoton}
        rutaBoton={obtenerRutaCatalogoBase({ genero: generoValidacion, generoSale })}
      />
    )
  }

  return (
    <ContenidoCatalogo
      key={general
        ? `catalogo-general-${busqueda}`
        : soloTemporada
          ? 'seasons'
          : `${genero}/${generoSale || ''}/${categoria || ''}`}
      genero={genero}
      categoria={categoria}
      generoSale={generoSale}
      soloTemporada={soloTemporada}
      general={general}
      busqueda={busqueda}
      alAgregarAlCarrito={agregarProductoAlCarrito}
      cargandoCarrito={cargandoCarrito}
    />
  )
}

export default Catalogo
