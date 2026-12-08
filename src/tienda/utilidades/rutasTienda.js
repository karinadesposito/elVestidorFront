import {
  categoriasHombre,
  categoriasMujer,
  gruposSale,
} from '../../datos/navegacion'

const GENEROS_VALIDOS = ['mujer', 'hombre']

function normalizarSegmentoRuta(valor = '') {
  return String(valor)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function extraerCategorias(items = []) {
  return items
    .filter(item => item.ruta)
    .map(item => item.ruta.split('/').filter(Boolean).at(-1))
    .filter(Boolean)
}

function obtenerCategoriasSalePorGenero(genero) {
  return (
    gruposSale.find(
      grupo =>
        normalizarSegmentoRuta(grupo.titulo) ===
        normalizarSegmentoRuta(genero),
    )?.items || []
  )
}

const CATEGORIAS_POR_GENERO = {
  mujer: new Set([
    ...extraerCategorias(categoriasMujer),
    'accesorios',
  ]),
  hombre: new Set([
    ...extraerCategorias(categoriasHombre),
    'accesorios',
  ]),
}

const CATEGORIAS_SALE_POR_GENERO = {
  mujer: new Set([
    ...extraerCategorias(obtenerCategoriasSalePorGenero('mujer')),
    'accesorios',
  ]),
  hombre: new Set([
    ...extraerCategorias(obtenerCategoriasSalePorGenero('hombre')),
    'accesorios',
  ]),
}

function esGeneroValido(genero) {
  return GENEROS_VALIDOS.includes(normalizarSegmentoRuta(genero))
}

function esCategoriaValida(genero, categoria, esSale = false) {
  const generoNormalizado = normalizarSegmentoRuta(genero)
  const categoriaNormalizada = normalizarSegmentoRuta(categoria)

  if (!categoriaNormalizada) {
    return true
  }

  if (!esGeneroValido(generoNormalizado)) {
    return false
  }

  const categoriasValidas = esSale
    ? CATEGORIAS_SALE_POR_GENERO[generoNormalizado]
    : CATEGORIAS_POR_GENERO[generoNormalizado]

  return categoriasValidas?.has(categoriaNormalizada) || false
}

export function validarRutaCatalogo({
  genero,
  categoria,
  generoSale,
  soloTemporada = false,
  general = false,
}) {
  if (general || soloTemporada) {
    return true
  }

  const generoNormalizado = normalizarSegmentoRuta(genero)

  if (generoNormalizado === 'sale') {
    if (!generoSale) {
      return !categoria
    }

    return (
      esGeneroValido(generoSale) &&
      esCategoriaValida(generoSale, categoria, true)
    )
  }

  return (
    esGeneroValido(generoNormalizado) &&
    esCategoriaValida(generoNormalizado, categoria)
  )
}

export function obtenerRutaCatalogoBase({ genero, generoSale }) {
  const generoNormalizado = normalizarSegmentoRuta(genero)

  if (generoNormalizado === 'sale') {
    return esGeneroValido(generoSale)
      ? `/sale/${normalizarSegmentoRuta(generoSale)}`
      : '/sale'
  }

  return esGeneroValido(generoNormalizado)
    ? `/${generoNormalizado}`
    : '/catalogo'
}

export function coincideGeneroProductoConRuta(generoRuta, generoProducto) {
  const generoRutaNormalizado = normalizarSegmentoRuta(generoRuta)

  if (!generoRutaNormalizado || generoRutaNormalizado === 'sale') {
    return true
  }

  return generoRutaNormalizado === normalizarSegmentoRuta(generoProducto)
}

export function obtenerEtiquetaGenero(genero) {
  const generoNormalizado = normalizarSegmentoRuta(genero)

  if (generoNormalizado === 'mujer') {
    return 'Mujer'
  }

  if (generoNormalizado === 'hombre') {
    return 'Hombre'
  }

  return 'catálogo'
}