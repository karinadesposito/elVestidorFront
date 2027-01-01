export const PROVINCIAS_CORREO = [
  ['B', 'Buenos Aires'], ['C', 'Ciudad Autónoma de Buenos Aires'], ['K', 'Catamarca'],
  ['H', 'Chaco'], ['U', 'Chubut'], ['X', 'Córdoba'], ['W', 'Corrientes'], ['E', 'Entre Ríos'],
  ['P', 'Formosa'], ['Y', 'Jujuy'], ['L', 'La Pampa'], ['F', 'La Rioja'], ['M', 'Mendoza'],
  ['N', 'Misiones'], ['Q', 'Neuquén'], ['R', 'Río Negro'], ['A', 'Salta'], ['J', 'San Juan'],
  ['D', 'San Luis'], ['Z', 'Santa Cruz'], ['S', 'Santa Fe'], ['G', 'Santiago del Estero'],
  ['V', 'Tierra del Fuego'], ['T', 'Tucumán'],
]

// El catálogo del backend es la autoridad. Sólo completar campos si hay
// una opción inequívoca; nunca elegir la primera localidad por defecto.
export function resolverDestinoPostalCorreo(valor, destinos) {
  const grupos = Array.isArray(destinos) ? destinos.filter(d =>
    PROVINCIAS_CORREO.some(([codigo]) => codigo === d?.codigoProvincia) &&
    Array.isArray(d.localidades) && d.localidades.length > 0) : []
  const normalizar = dato => String(dato ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().replace(/\s+/g, ' ').toUpperCase()
  const grupo = grupos.length === 1 ? grupos[0] :
    grupos.find(d => d.codigoProvincia === valor?.codigoProvincia)
  const localidades = grupo?.localidades || []
  const elegida = grupo?.codigoProvincia === valor?.codigoProvincia
    ? localidades.find(l => normalizar(l) === normalizar(valor?.localidad)) : undefined
  return {
    provincia: grupo?.codigoProvincia || '',
    localidad: localidades.length === 1 ? localidades[0] : elegida || '',
    provincias: grupos.map(d => d.codigoProvincia),
    localidades,
  }
}

// Priorizar coincidencias geográficas, sin afirmar que una sucursal es
// la más cercana si no disponemos de distancias reales.
export function agruparSucursalesCorreo(sucursales, valor) {
  const normalizar = dato => String(dato ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().replace(/\s+/g, ' ').toUpperCase()
  const postalBase = dato => {
    const cp = normalizar(dato)
    return /^(?:\d{4}|[A-Z]\d{4}(?:[A-Z]{3})?)$/.test(cp) ? cp.replace(/^[A-Z]/, '').slice(0, 4) : ''
  }
  const localidad = normalizar(valor?.localidad)
  const cp = postalBase(valor?.codigoPostal)
  const grupos = { localidad: [], codigoPostal: [], otras: [] }
  const ordenadas = (Array.isArray(sucursales) ? sucursales : [])
    .filter(s => s?.codigo && s.codigoProvincia === valor?.codigoProvincia && !destinoEsTandil(s))
    .slice().sort((a, b) => normalizar(a.localidad).localeCompare(normalizar(b.localidad), 'es') ||
      normalizar(a.nombre).localeCompare(normalizar(b.nombre), 'es') || String(a.codigo).localeCompare(String(b.codigo)))
  for (const sucursal of ordenadas) {
    if (localidad && normalizar(sucursal.localidad) === localidad) grupos.localidad.push(sucursal)
    else if (cp && postalBase(sucursal.codigoPostal) === cp) grupos.codigoPostal.push(sucursal)
    else grupos.otras.push(sucursal)
  }
  return grupos
}

export const DESTINO_CORREO_INICIAL = {
  modalidad: 'D', calle: '', numero: '', piso: '', departamento: '', localidad: '',
  codigoProvincia: '', codigoPostal: '', codigoSucursal: '',
}

export function formularioDesdeEnvioCorreo(envio) {
  if (!envio) return { ...DESTINO_CORREO_INICIAL }
  return { ...DESTINO_CORREO_INICIAL, ...envio.destino,
    modalidad: envio.modalidad, codigoSucursal: envio.sucursal?.codigo || '' }
}

export function construirDestinoCorreo(valor, revisionEsperada) {
  const normalizado = Object.fromEntries(Object.keys(DESTINO_CORREO_INICIAL)
    .map(clave => [clave, String(valor?.[clave] ?? '').trim()]))
  if (!['D', 'S'].includes(normalizado.modalidad)) throw new Error('Elegí cómo recibir tu pedido.')
  if (!PROVINCIAS_CORREO.some(([codigo]) => codigo === normalizado.codigoProvincia)) {
    throw new Error('Seleccioná la provincia de destino.')
  }
  if (!Number.isInteger(revisionEsperada) || revisionEsperada < 0) {
    throw new Error('Actualizá los datos del envío antes de guardarlos.')
  }
  if (normalizado.modalidad === 'S') {
    if (!normalizado.codigoSucursal) throw new Error('Seleccioná una sucursal disponible.')
    // El domicilio de la sucursal se resuelve exclusivamente en el servidor.
    return { modalidad: 'S', codigoProvincia: normalizado.codigoProvincia,
      codigoSucursal: normalizado.codigoSucursal, revisionEsperada }
  }
  if (!normalizado.calle || !normalizado.numero || !normalizado.localidad) {
    throw new Error('Completá calle, número y localidad.')
  }
  normalizado.codigoPostal = normalizado.codigoPostal.replace(/\s/g, '').toUpperCase()
  if (!/^(?:\d{4}|[A-Z]\d{4}(?:[A-Z]{3})?)$/.test(normalizado.codigoPostal)) {
    throw new Error('Ingresá un código postal argentino válido.')
  }
  if (/^[A-Z]/.test(normalizado.codigoPostal) &&
      normalizado.codigoPostal[0] !== normalizado.codigoProvincia) {
    throw new Error('El código postal no coincide con la provincia.')
  }
  const { codigoSucursal, ...domicilio } = normalizado
  return { ...domicilio, revisionEsperada }
}

export function tarifaConfirmadaCorreo(envio, pedido) {
  const cotizacion = envio?.cotizacion
  if (envio?.estadoCotizacion !== 'SELECCIONADA' || !cotizacionConsultadaCorreo(cotizacion)) return null
  const tarifa = cotizacion.tarifas.find(t => t.producto === cotizacion.productoSeleccionado)
  const importe = importeTarifaCorreo(tarifa)
  if (!tarifa || !Number.isSafeInteger(tarifa.importeCentavos) || tarifa.importeCentavos <= 0 ||
      importe === null || importe !== tarifa.importeCentavos ||
      pedido?.shippingLines?.length !== 1 ||
      pedido.shippingLines[0].shippingMethod?.code !== 'correo-argentino-micorreo' ||
      pedido.shippingWithTax !== importe) return null
  return tarifa
}

// La cotización preliminar requiere sólo destino geográfico, no datos personales ni medidas.
export function construirPrecotizacionCorreo(valor) {
  const modalidad = valor?.modalidad
  const codigoProvincia = String(valor?.codigoProvincia || '').trim()
  if (!PROVINCIAS_CORREO.some(([codigo]) => codigo === codigoProvincia)) return null
  if (modalidad === 'S') {
    const codigoSucursal = String(valor.codigoSucursal || '').trim()
    return /^[A-Z0-9_-]{1,30}$/i.test(codigoSucursal) ? { modalidad, codigoProvincia, codigoSucursal } : null
  }
  if (modalidad !== 'D') return null
  const codigoPostal = String(valor.codigoPostal || '').trim().toUpperCase()
  const localidad = String(valor.localidad || '').trim()
  if (!localidad || !/^(?:\d{4}|[A-Z]\d{4}(?:[A-Z]{3})?)$/.test(codigoPostal) ||
      (/^[A-Z]/.test(codigoPostal) && codigoPostal[0] !== codigoProvincia)) return null
  return { modalidad, codigoProvincia, codigoPostal, localidad }
}

export function clavePrecotizacionCorreo(pedido, valor) {
  if (destinoEsRepartoLocal(valor)) return ''
  const entrada = construirPrecotizacionCorreo(valor)
  if (!pedido?.id || !entrada || !pedido.lines?.length) return ''
  const contenido = pedido.lines.map(l => [String(l.id), String(l.productVariant?.id || ''), l.quantity])
    .sort((a,b) => a[0].localeCompare(b[0]))
  // El mismo CP base y localidad normalizada deben tener una única clave aunque cambie la capitalización.
  const destino = { ...entrada, ...(entrada.localidad ? {
    localidad: entrada.localidad.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(),
    codigoPostal: entrada.codigoPostal.length === 4 ? entrada.codigoProvincia + entrada.codigoPostal : entrada.codigoPostal,
  } : {}) }
  return JSON.stringify([String(pedido.id), contenido, destino])
}

export function importeTarifaCorreo(tarifa) {
  const importe = tarifa?.importeCompradorCentavos ?? tarifa?.importeCentavos
  return Number.isSafeInteger(importe) && importe >= 0 ? importe : null
}

// Usar la duración informada por el servidor, evitando que un reloj del navegador adelantado
// o atrasado haga aparecer/vencer instantáneamente una cotización recién recibida.
export function cotizacionRecibidaCorreo(cotizacion, ahora = Date.now()) {
  if (!cotizacion) return null
  const restante = cotizacion.vigenciaMs
  const venceLocal = Number.isSafeInteger(restante) && restante >= 0
    ? ahora + restante : Date.parse(cotizacion.vence)
  return { ...cotizacion, venceLocal }
}

export function cotizacionVigenteCorreo(cotizacion, ahora = Date.now()) {
  const vence = cotizacion?.venceLocal ?? Date.parse(cotizacion?.vence)
  return Boolean(cotizacion && Number.isFinite(vence) && vence > ahora && cotizacion.tarifas?.length)
}

// Lo visual no caduca cada segundo: es un precio consultado para este carrito y destino.
// El backend consulta una tarifa nueva al confirmar y antes de iniciar el pago.
export function cotizacionConsultadaCorreo(cotizacion) {
  return Boolean(cotizacion && Number.isFinite(Date.parse(cotizacion.vence)) &&
    Array.isArray(cotizacion.tarifas) && cotizacion.tarifas.length > 0 &&
    cotizacion.tarifas.every(t => importeTarifaCorreo(t) !== null))
}

export function coincidenciaTarifaPrevia(cotizacion, seleccion) {
  if (!cotizacionConsultadaCorreo(cotizacion) || !seleccion) return null
  const tarifa = cotizacion.tarifas.find(t => t.producto === seleccion.producto)
  const importe = importeTarifaCorreo(tarifa)
  return importe !== null && importe === seleccion.importe ? tarifa : null
}

export const CODIGO_REPARTO_LOCAL = 'envio-propio-tandil'

export function destinoEsTandil(valor) {
  const cp = String(valor?.codigoPostal || '').trim().toUpperCase()
  const provincia = String(valor?.codigoProvincia || '').trim().toUpperCase()
  const ciudad = String(valor?.localidad || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase()
  return (provincia === 'B' || provincia === 'BUENOS AIRES') &&
    /^(?:7000|B7000(?:[A-Z]{3})?)$/.test(cp) && ciudad === 'TANDIL'
}

export function destinoEsRepartoLocal(valor) {
  return valor?.modalidad === 'D' && destinoEsTandil(valor)
}

// Al completar Tandil desde el formulario de sucursales, volver a domicilio
// en el mismo cambio de estado. Nunca dejar una modalidad S oculta y activa.
export function ajustarModalidadDestinoCorreo(valor) {
  return valor?.modalidad === 'S' && destinoEsTandil(valor)
    ? { ...valor, modalidad: 'D', codigoSucursal: '' } : valor
}

export function pedidoEsRepartoLocal(pedido) {
  return pedido?.shippingLines?.length === 1 &&
    pedido.shippingLines[0].shippingMethod?.code === CODIGO_REPARTO_LOCAL
}

export function formularioDesdeRepartoLocal(pedido) {
  const direccion = pedido?.shippingAddress
  if (!direccion) return { ...DESTINO_CORREO_INICIAL }
  // Vendure guarda una línea de dirección. Mantener la línea completa al volver a confirmarla.
  const linea = String(direccion.streetLine1 || '').trim()
  const partes = linea.match(/^(.+?)\s+(\d+[a-zA-Z]?(?:\s+bis)?|s\/n)$/i) || linea.match(/^(.+)\s+(\S+)$/)
  const adicional = String(direccion.streetLine2 || '').split(' / ')
  return { ...DESTINO_CORREO_INICIAL, modalidad: 'D', codigoProvincia: 'B',
    codigoPostal: direccion.postalCode || '', localidad: direccion.city || '',
    calle: partes?.[1] || linea, numero: partes?.[2] || '',
    piso: adicional.find(x => x.startsWith('Piso '))?.slice(5) || '',
    departamento: adicional.find(x => x.startsWith('Depto. '))?.slice(7) || '' }
}

export function construirDestinoRepartoLocal(valor, pedidoId) {
  if (!pedidoId || !destinoEsRepartoLocal(valor)) throw new Error('El reparto gratuito sólo está disponible en Tandil.')
  const { modalidad, revisionEsperada, ...destino } = construirDestinoCorreo(valor, 0)
  return { ...destino, pedidoIdEsperado: String(pedidoId) }
}

export function repartoLocalConfirmado(pedido, envio) {
  const direccion = pedido?.shippingAddress
  return Boolean(!envio && pedidoEsRepartoLocal(pedido) && pedido.shippingWithTax === 0 &&
    direccion?.countryCode === 'AR' && direccion.streetLine1?.trim() &&
    destinoEsTandil({ codigoProvincia: direccion.province, codigoPostal: direccion.postalCode, localidad: direccion.city }) &&
    direccion.phoneNumber && direccion.phoneNumber === pedido.customer?.phoneNumber)
}

export function plazoEstimadoCorreo(producto) {
  if (producto === 'CP') return '2 a 5 días hábiles desde el despacho'
  if (producto === 'EP') return '1 a 3 días hábiles desde el despacho'
  return ''
}
