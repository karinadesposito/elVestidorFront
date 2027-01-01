import { telefonoCheckoutValido } from '../../servicios/telefonoCheckout'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import Contenedor from '../../componentesReuse/Contenedor'
import Boton from '../../componentesReuse/Boton'

import {
  obtenerPedidoCheckout,
  guardarCompradorCheckout,
  recuperarCarritoParaEditar,
  obtenerMetodosPago,
  iniciarPagoMercadoPago,
  obtenerCompraRealizada,
  olvidarCodigoPedidoPago,
} from '../../servicios/checkoutService'

import FormularioEnvioCorreo from '../componentes/FormularioEnvioCorreo'
import CotizacionEnvioCorreo from '../componentes/CotizacionEnvioCorreo'
import {
  obtenerEnvioCorreoActivo, obtenerDisponibilidadCorreo, guardarDestinoCorreo, precotizarEnvioCorreo,
  confirmarTarifaCorreo, verificarTarifaCorreo, seleccionarRetiroLocal, retiroLocalConfirmado, seleccionarRepartoLocal
} from '../../servicios/envioCorreoService'
import {
  DESTINO_CORREO_INICIAL, formularioDesdeEnvioCorreo,
  construirDestinoCorreo, tarifaConfirmadaCorreo, clavePrecotizacionCorreo,
  cotizacionConsultadaCorreo, importeTarifaCorreo, coincidenciaTarifaPrevia,
  destinoEsRepartoLocal, ajustarModalidadDestinoCorreo, pedidoEsRepartoLocal, formularioDesdeRepartoLocal, repartoLocalConfirmado
} from '../../servicios/envioCorreoDatos'

import '../../estilos/FinalizarCompra.css'

const CODIGO_MERCADO_PAGO = 'mercado-pago-checkout-pro'
// Correo Argentino sólo se habilita si la variable es exactamente "true". Si falta, queda apagado.
const CORREO_EN_PRUEBAS = import.meta.env.VITE_CORREO_ARGENTINO_HABILITADO === 'true'

async function disponibilidadCorreoCheckout(pedido) {
  if (!CORREO_EN_PRUEBAS || !pedido?.active || pedido.state !== 'AddingItems' || !pedido.totalQuantity) return false
  try { return await obtenerDisponibilidadCorreo() }
  catch { return false }
}

function modalidadGuardada(pedido, envio) {
  return retiroLocalConfirmado(pedido, envio) ? 'local' : 'correo'
}

function destinoGuardado(pedido, envio) {
  return pedidoEsRepartoLocal(pedido) && !envio
    ? formularioDesdeRepartoLocal(pedido) : formularioDesdeEnvioCorreo(envio)
}

function datosConfirmados(pedido, envio) {
  return Boolean(pedido?.customer && telefonoCheckoutValido(pedido.customer.phoneNumber) &&
    (retiroLocalConfirmado(pedido, envio) || repartoLocalConfirmado(pedido, envio) ||
      tarifaConfirmadaCorreo(envio, pedido)))
}

// La conciliación del worker puede necesitar hasta dos ciclos de dos minutos.
const MAX_CONSULTAS_RETORNO = 90
const INTERVALO_RETORNO_MS = 3000
const INTERVALO_RECUPERACION_MS = 12000

export function consultaCompraReintentable(fallo) {
  const errores = fallo?.graphQLErrors || fallo?.errors || []
  const codigo = fallo?.extensions?.code
  const estado = fallo?.networkError?.statusCode || fallo?.statusCode
  return codigo === 'FORBIDDEN' || errores.some(error => error.extensions?.code === 'FORBIDDEN') ||
    estado >= 500 || /failed to fetch|networkerror|load failed/i.test(fallo?.message || '')
}


const COMPRADOR_INICIAL = {
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
}

const DIRECCION_INICIAL = {
  calle: '',
  departamento: '',
  ciudad: '',
  provincia: '',
  codigoPostal: '',
}

function opcionesVariante(variante) {
  return variante.options
    .filter(opcion =>
      ['color', 'talle'].some(
        tipo =>
          opcion.group.code === tipo ||
          opcion.group.code.startsWith(`${tipo}-`),
      ),
    )
    .map(opcion => opcion.name)
    .join(' · ')
}

function compraConfirmada(pedido) {
  if (!pedido || pedido.totalWithTax <= 0) {
    return false
  }

  const importeAcreditado = (pedido.payments || [])
    .filter(
      pago =>
        pago.method === CODIGO_MERCADO_PAGO &&
        pago.state === 'Settled',
    )
    .reduce((total, pago) => total + pago.amount, 0)

  return (
    !pedido.active &&
    importeAcreditado >= pedido.totalWithTax
  )
}

function pagoCerradoSinAcreditacion(pedido) {
  const pagos = (pedido?.payments || []).filter(
    pago => pago.method === CODIGO_MERCADO_PAGO,
  )

  return (
    pedido?.state === 'Cancelled' ||
    (
      pagos.length > 0 &&
      pagos.every(
        pago =>
          pago.state === 'Declined' ||
          pago.state === 'Cancelled' ||
          pago.state === 'Error',
      )
    )
  )
}

function FinalizarCompra() {
  const ubicacion = useLocation()
  const navigate = useNavigate()
  const parametros = new URLSearchParams(ubicacion.search)
  const esRetornoPago = parametros.has('retornoPago')
  const retornoFallido = parametros.get('retornoPago') === 'failure'
  const codigoPedidoRetorno = parametros.get('pedidoPago') || ''
  const intentoPedidoRetorno = parametros.get('intentoPago') || ''
  const referenciaRetornoValida =
    /^[A-Za-z0-9_-]{1,100}$/.test(codigoPedidoRetorno) &&
    /^[1-9]\d{0,8}$/.test(intentoPedidoRetorno)

  const [pedidoCargado, setPedido] = useState(null)
  // Al cambiar la referencia, no mostrar datos del pedido anterior mientras
  // se ejecuta la nueva consulta.
  const pedido = !esRetornoPago ||
    (referenciaRetornoValida && pedidoCargado?.code === codigoPedidoRetorno)
    ? pedidoCargado : null
  const [comprador, setComprador] = useState(COMPRADOR_INICIAL)
  const [direccion, setDireccion] = useState(DIRECCION_INICIAL)
  const [envioCorreo, setEnvioCorreo] = useState(null)
  const [correoDisponible, setCorreoDisponible] = useState(false)
  const [modalidadEntrega, setModalidadEntrega] = useState('correo')
  const [destinoCorreo, setDestinoCorreo] = useState({ ...DESTINO_CORREO_INICIAL })
  const [previa, setPrevia] = useState({ clave: '', cotizacion: null, error: '' })
  const [seleccionPrevia, setSeleccionPrevia] = useState(null)
  const [reintentoPrevia, setReintentoPrevia] = useState(0)
  const [entregaSeleccionada, setEntregaSeleccionada] = useState('')
  const [metodoPago, setMetodoPago] = useState(null)
  const [datosGuardados, setDatosGuardados] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [verificacionAgotada, setVerificacionAgotada] = useState(false)
  const [consultaRetornoPendiente, setConsultaRetornoPendiente] = useState(false)

  const solicitudEnCurso = useRef(false)

  const editable =
    !esRetornoPago && pedido?.state === 'AddingItems'

  const esperandoPago = pedido?.state === 'ArrangingPayment'
  const confirmado = compraConfirmada(pedido)
  const pagoCerrado = pagoCerradoSinAcreditacion(pedido)
  const ocupado = cargando || procesando
  const tieneProductos = Boolean(pedido?.totalQuantity > 0)
  const tarifaCorreo = tarifaConfirmadaCorreo(envioCorreo, pedido)
  const retiroConfirmado = retiroLocalConfirmado(pedido, envioCorreo)
  const destinoTandil = destinoEsRepartoLocal(destinoCorreo)
  const repartoTandil = modalidadEntrega === 'correo' && destinoTandil
  const telefonoValido = telefonoCheckoutValido(comprador.telefono)
  const clavePrevia = editable && correoDisponible && modalidadEntrega === 'correo' && !repartoTandil
    ? clavePrecotizacionCorreo(pedido, destinoCorreo) : ''
  const claveEnvioGuardado = envioCorreo && pedido && String(envioCorreo.pedidoId) === String(pedido.id)
    ? clavePrecotizacionCorreo(pedido, formularioDesdeEnvioCorreo(envioCorreo)) : ''
  const cotizacionGuardada = clavePrevia && clavePrevia === claveEnvioGuardado &&
    ['DISPONIBLE', 'SELECCIONADA'].includes(envioCorreo?.estadoCotizacion) &&
    cotizacionConsultadaCorreo(envioCorreo?.cotizacion) ? envioCorreo.cotizacion : null
  const cotizacionPrevia = clavePrevia && previa.clave === clavePrevia &&
    cotizacionConsultadaCorreo(previa.cotizacion) ? previa.cotizacion : null
  const cotizacionVisible = cotizacionGuardada || cotizacionPrevia
  const errorPrevia = !cotizacionVisible && clavePrevia && previa.clave === clavePrevia ? previa.error : ''
  const necesitaPrevia = Boolean(clavePrevia && !cotizacionVisible && !errorPrevia && !ocupado)
  const tarifaGuardada = cotizacionGuardada?.tarifas.find(t => t.producto === cotizacionGuardada.productoSeleccionado)
  const seleccionActiva = seleccionPrevia?.clave === clavePrevia ? seleccionPrevia : tarifaGuardada ? {
    clave: clavePrevia, producto: tarifaGuardada.producto, importe: importeTarifaCorreo(tarifaGuardada),
  } : null
  const tarifaPrevia = coincidenciaTarifaPrevia(cotizacionVisible, seleccionActiva)
  const precioPrevia = modalidadEntrega === 'local' || repartoTandil ? 0
    : modalidadEntrega === 'correo' ? importeTarifaCorreo(tarifaPrevia) : null
  const entregaConfirmada = modalidadEntrega === 'local' ? retiroConfirmado
    : repartoTandil ? repartoLocalConfirmado(pedido, envioCorreo)
    : correoDisponible && Boolean(tarifaCorreo && tarifaPrevia && tarifaCorreo.producto === tarifaPrevia.producto &&
      importeTarifaCorreo(tarifaCorreo) === importeTarifaCorreo(tarifaPrevia))

  useEffect(() => {
    if (!necesitaPrevia) return
    let vigente = true
    const [pedidoId, , entrada] = JSON.parse(clavePrevia)
    // El efecto depende sólo de carrito y destino geográfico. Escribir calle/teléfono
    // no dispara peticiones ni borra el precio. Las respuestas viejas se descartan.
    const demora = window.setTimeout(async () => {
      try {
        const cotizacion = await precotizarEnvioCorreo(entrada, pedidoId)
        if (!cotizacionConsultadaCorreo(cotizacion)) throw new Error('No encontramos opciones de envío. Reintentá.')
        if (vigente) {
          setPrevia({ clave: clavePrevia, cotizacion, error: '' })
        }
      } catch (fallo) {
        if (vigente) setPrevia({ clave: clavePrevia, cotizacion: null,
          error: fallo.message || 'No pudimos consultar el costo del envío.' })
      }
    }, 350)
    return () => { vigente = false; window.clearTimeout(demora) }
  }, [clavePrevia, necesitaPrevia, reintentoPrevia])

  function reintentarPrevia() {
    setPrevia({ clave: '', cotizacion: null, error: '' })
    setReintentoPrevia(n => n + 1)
  }

  function elegirTarifaPrevia(tarifa) {
    if (!clavePrevia || importeTarifaCorreo(tarifa) === null) return
    setSeleccionPrevia({ clave: clavePrevia, producto: tarifa.producto, importe: importeTarifaCorreo(tarifa) })
    if (tarifaCorreo?.producto !== tarifa.producto ||
        importeTarifaCorreo(tarifaCorreo) !== importeTarifaCorreo(tarifa)) invalidarDatosGuardados()
  }

  function cambiarFormaEntrega(forma) {
    if (forma === 'D' || forma === 'S') {
      setModalidadEntrega('correo')
      setDestinoCorreo(actual => actual.modalidad === forma ? actual
        : { ...actual, modalidad: forma, codigoSucursal: '' })
    } else {
      setModalidadEntrega(forma)
    }
    setSeleccionPrevia(null)
    invalidarDatosGuardados()
  }

  const formatoPrecio = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: pedido?.currencyCode || 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

  function mostrarPrecio(centavos) {
    return formatoPrecio.format(centavos / 100)
  }

  function aplicarDatosPedido(resultado) {
    setPedido(resultado)

    if (!resultado) {
      setDatosGuardados(false)
      setEntregaSeleccionada('')
      setMetodoPago(null)
      return
    }

    const cliente = resultado.customer
    const domicilio = resultado.shippingAddress

    setComprador({
      nombre: cliente?.firstName || '',
      apellido: cliente?.lastName || '',
      email: cliente?.emailAddress || '',
      telefono:
        cliente?.phoneNumber || domicilio?.phoneNumber || '',
    })

    setDireccion({
      calle: domicilio?.streetLine1 || '',
      departamento: domicilio?.streetLine2 || '',
      ciudad: domicilio?.city || '',
      provincia: domicilio?.province || '',
      codigoPostal: domicilio?.postalCode || '',
    })

    setDatosGuardados(
      Boolean(
        cliente &&
        telefonoCheckoutValido(cliente.phoneNumber) &&
        domicilio?.streetLine1 &&
        domicilio?.city &&
        domicilio?.province &&
        domicilio?.postalCode,
      ),
    )

    setEntregaSeleccionada(
      String(
        resultado.shippingLines?.[0]?.shippingMethod?.id || '',
      ),
    )
  }

  async function consultarOpciones(resultado) {
    if (!resultado?.totalQuantity) {
      return { entregas: [], pago: null }
    }

    const pagos = await obtenerMetodosPago()

    return {
      entregas: [],
      pago:
        pagos.find(
          metodo => metodo.code === CODIGO_MERCADO_PAGO,
        ) || null,
    }
  }

  useEffect(() => {
    let activo = true
    let temporizador
    let consultas = 0
    let ultimaRecuperacion = null
    let ultimoIntentoRecuperacion = 0

    setCargando(true)
    setError('')
    setPrevia({ clave: '', cotizacion: null, error: '' })
    setSeleccionPrevia(null)
    setPedido(null)
    setCorreoDisponible(false)
    setVerificacionAgotada(false)
    setConsultaRetornoPendiente(esRetornoPago)

    async function cargarCheckout() {
      consultas += 1

      try {
        // El parámetro del retorno nunca acredita el pago.
        // Consultamos únicamente la referencia del retorno, con la sesión de tienda.
        const resultado = esRetornoPago
          ? await obtenerCompraRealizada(referenciaRetornoValida ? codigoPedidoRetorno : '')
          : await obtenerPedidoCheckout()

        if (!activo) {
          return
        }

        aplicarDatosPedido(resultado)
        setConsultaRetornoPendiente(false)
        setError('')

        if (esRetornoPago) {
          setMetodoPago(null)

          const claveRecuperacion = JSON.stringify([resultado?.id, resultado?.state,
            resultado?.payments?.map(pago => [pago.id, pago.state])])
          // Un retorno de un intento anterior no debe recuperar un carrito
          // cuyo pago ya se reintentó. El servidor conserva sus validaciones.
          const intentosActuales = (resultado?.payments || [])
            .filter(pago => pago.method === CODIGO_MERCADO_PAGO).length
          const esIntentoActual = Number(intentoPedidoRetorno) === intentosActuales
          const requiereRecuperacion = esIntentoActual &&
              !compraConfirmada(resultado) && resultado?.active &&
              (resultado.state === 'AddingItems' ||
                (resultado.state === 'ArrangingPayment' &&
                 (retornoFallido || pagoCerradoSinAcreditacion(resultado))))
          if (requiereRecuperacion && (ultimaRecuperacion !== claveRecuperacion ||
              Date.now() - ultimoIntentoRecuperacion >= INTERVALO_RECUPERACION_MS)) {
            ultimaRecuperacion = claveRecuperacion
            ultimoIntentoRecuperacion = Date.now()
            try {
              await recuperarCarritoParaEditar(resultado.id)
              if (activo) {
                olvidarCodigoPedidoPago(resultado.code)
                navigate({ pathname: ubicacion.pathname, search: '' }, {
                  replace: true,
                  state: { carritoRecuperadoSinPago: resultado.code },
                })
              }
              return
            } catch (fallo) {
              if (!activo) return
              // El servidor puede rechazar la recuperación si el pago sigue
              // procesándose. Conservamos el pedido y su referencia.
              setError(fallo.message || 'No pudimos recuperar el carrito todavía.')
            }
          }

          const termino =
            compraConfirmada(resultado) ||
            (pagoCerradoSinAcreditacion(resultado) && !requiereRecuperacion)

          if (!termino) {
            if (consultas < MAX_CONSULTAS_RETORNO) {
              temporizador = window.setTimeout(
                cargarCheckout,
                INTERVALO_RETORNO_MS,
              )
            } else {
              setVerificacionAgotada(true)
            }
          }

          return
        }

        const envio = resultado?.active ? await obtenerEnvioCorreoActivo(resultado.id) : null
        const disponible = await disponibilidadCorreoCheckout(resultado)
        if (!activo) return
        setCorreoDisponible(disponible)
        setEnvioCorreo(envio)
        if (resultado?.state === 'AddingItems') {
          setDestinoCorreo(destinoGuardado(resultado, envio))
          setDatosGuardados(datosConfirmados(resultado, envio))
          setModalidadEntrega(modalidadGuardada(resultado, envio))
          setEntregaSeleccionada(String(resultado.shippingLines?.[0]?.shippingMethod?.id || ''))
          const opciones = await consultarOpciones(resultado)
          if (activo) setMetodoPago(opciones.pago)
          return
        }

        const opciones = await consultarOpciones(resultado)

        if (activo) {
          setMetodoPago(opciones.pago)
        }
      } catch (fallo) {
        if (!activo) return
        if (esRetornoPago && consultaCompraReintentable(fallo)) {
          setError('')
          if (consultas < MAX_CONSULTAS_RETORNO) {
            setConsultaRetornoPendiente(true)
            temporizador = window.setTimeout(cargarCheckout, INTERVALO_RETORNO_MS)
          } else {
            setConsultaRetornoPendiente(false)
            setVerificacionAgotada(true)
            setError('Todavía no pudimos consultar la confirmación de esta compra. No vuelvas a pagar. Podés consultar de nuevo o comunicarte con la tienda indicando el código del pedido.')
          }
        } else {
          setConsultaRetornoPendiente(false)
          setError(esRetornoPago
            ? 'No pudimos consultar tu compra. No vuelvas a pagar; consultá nuevamente o comunicate con la tienda.'
            : fallo.message || 'No pudimos cargar tu compra.')
        }
      } finally {
        if (activo) {
          setCargando(false)
        }
      }
    }

    cargarCheckout()

    return () => {
      activo = false
      window.clearTimeout(temporizador)
    }
  }, [esRetornoPago, retornoFallido, codigoPedidoRetorno, intentoPedidoRetorno,
    referenciaRetornoValida, revision, navigate, ubicacion.pathname])

  function invalidarDatosGuardados() {
    setDatosGuardados(false)
    setEntregaSeleccionada('')
    setMetodoPago(null)
    setError('')
  }

  function cambiarComprador(evento) {
    const { name, value } = evento.target

    setComprador(actual => ({
      ...actual,
      [name]: value,
    }))

    invalidarDatosGuardados()
  }

  async function guardarDatos(evento) {
    evento.preventDefault()
    if (solicitudEnCurso.current || !editable) return

    if (!telefonoValido) {
      setError('Ingresá un teléfono válido con código de área.')
      return
    }
    // Una opción preliminar nunca autoriza el pago. Se confirma nuevamente en el backend.
    const elegida = modalidadEntrega === 'correo' && !repartoTandil
      ? coincidenciaTarifaPrevia(cotizacionVisible, seleccionActiva) : null
    if (modalidadEntrega === 'correo' && !repartoTandil && !elegida) {
      setError('Elegí una opción de envío.')
      return
    }
    solicitudEnCurso.current = true
    setProcesando(true)
    setError('')
    setEntregaSeleccionada('')
    setMetodoPago(null)
    setDatosGuardados(false)
    let envio = envioCorreo

    try {
      const retiro = modalidadEntrega === 'local'
      if (!retiro) {
        if (!repartoTandil && !correoDisponible) throw new Error('Correo Argentino todavía no está disponible.')
        construirDestinoCorreo(destinoCorreo, envio?.revision ?? 0)
      }
      const compradorGuardado = await guardarCompradorCheckout(comprador)
      if (String(compradorGuardado.id) !== String(pedido.id)) {
        throw new Error('El carrito cambió. Actualizá el resumen antes de continuar.')
      }
      if (retiro) {
        await seleccionarRetiroLocal()
        envio = null
        setEnvioCorreo(null)
      } else if (repartoTandil) {
        await seleccionarRepartoLocal(destinoCorreo, pedido.id)
        envio = null
        setEnvioCorreo(null)
      } else {
        envio = await guardarDestinoCorreo(destinoCorreo, envio, pedido.id)
        setEnvioCorreo(envio)
        if (!envio?.paquete) throw new Error(envio?.errorPaquete || 'No pudimos calcular el paquete para estas prendas.')
        // Confirmar por una sola mutación: vuelve a consultar al Correo y sólo aplica
        // la tarifa si coincide con la que eligió el comprador. No hay carrera entre dos peticiones.
        envio = await confirmarTarifaCorreo(envio, elegida.producto, importeTarifaCorreo(elegida))
        setEnvioCorreo(envio)
        if (String(envio.pedidoId) !== String(pedido.id)) throw new Error('El carrito cambió. Actualizá el resumen.')
        const confirmada = coincidenciaTarifaPrevia(envio.cotizacion, {
          producto: elegida.producto, importe: importeTarifaCorreo(elegida),
        })
        if (!confirmada || envio.estadoCotizacion !== 'SELECCIONADA' ||
            envio.cotizacion?.productoSeleccionado !== elegida.producto) {
          setSeleccionPrevia(null)
          setPrevia({ clave: '', cotizacion: null, error: '' })
          throw new Error('El costo de envío cambió. Revisá las opciones y elegí nuevamente.')
        }
      }
      const resultado = await obtenerPedidoCheckout()
      if (!resultado || String(resultado.id) !== String(pedido.id)) {
        throw new Error('El carrito cambió. Actualizá el resumen.')
      }
      if (modalidadEntrega === 'local' && !retiroLocalConfirmado(resultado, envio)) {
        throw new Error('No pudimos confirmar el retiro en el local. Actualizá el resumen.')
      }
      if (repartoTandil && !repartoLocalConfirmado(resultado, envio)) {
        throw new Error('No pudimos confirmar el reparto gratuito. Actualizá el resumen.')
      }
      if (modalidadEntrega === 'correo' && !repartoTandil) {
        // No mostrar un total que sólo existió antes de recalcular los precios del pedido.
        envio = await obtenerEnvioCorreoActivo(resultado.id)
        setEnvioCorreo(envio)
        const confirmada = tarifaConfirmadaCorreo(envio, resultado)
        if (!confirmada || confirmada.producto !== elegida.producto ||
            importeTarifaCorreo(confirmada) !== importeTarifaCorreo(elegida)) {
          setSeleccionPrevia(null)
          setPrevia({ clave: '', cotizacion: null, error: '' })
          throw new Error('La tarifa cambió durante la confirmación. Elegí el envío nuevamente.')
        }
      }
      aplicarDatosPedido(resultado)
      setEnvioCorreo(envio)
      if (modalidadEntrega === 'correo') setDestinoCorreo(destinoGuardado(resultado, envio))
      setDatosGuardados(true)
      setEntregaSeleccionada(String(resultado.shippingLines?.[0]?.shippingMethod?.id || ''))
      const opciones = await consultarOpciones(resultado)
      setMetodoPago(opciones.pago)
    } catch (fallo) {
      setDatosGuardados(false)
      setError(/failed to fetch|networkerror|load failed/i.test(fallo.message || '')
        ? 'No pudimos conectar con la tienda. Revisá tu conexión e intentá nuevamente.'
        : fallo.message || 'No pudimos confirmar la entrega.')
      if (modalidadEntrega === 'correo') {
        // Recuperar la última revisión aunque el fallo ocurra después de guardar el destino.
        try { setEnvioCorreo(await obtenerEnvioCorreoActivo(pedido.id)) } catch { /* conservar revisión conocida */ }
      }
    } finally {
      solicitudEnCurso.current = false
      setProcesando(false)
    }
  }

  async function actualizarResumen() {
    if (solicitudEnCurso.current || ocupado) {
      return
    }

    if (esRetornoPago) {
      setRevision(actual => actual + 1)
      return
    }

    solicitudEnCurso.current = true
    setProcesando(true)
    setError('')

    try {
      setPrevia({ clave: '', cotizacion: null, error: '' })
      setSeleccionPrevia(null)
      const resultado = await obtenerPedidoCheckout()

      aplicarDatosPedido(resultado)
      const envio = resultado?.active ? await obtenerEnvioCorreoActivo(resultado.id) : null
      const disponible = await disponibilidadCorreoCheckout(resultado)
      setCorreoDisponible(disponible)
      setEnvioCorreo(envio)
      if (resultado?.state === 'AddingItems') {
        setDestinoCorreo(destinoGuardado(resultado, envio))
        setDatosGuardados(datosConfirmados(resultado, envio))
        setModalidadEntrega(modalidadGuardada(resultado, envio))
        setEntregaSeleccionada(String(resultado.shippingLines?.[0]?.shippingMethod?.id || ''))
        const opciones = await consultarOpciones(resultado)
        setMetodoPago(opciones.pago)
        return
      }

      const opciones = await consultarOpciones(resultado)

      setMetodoPago(opciones.pago)

    } catch (fallo) {
      setError(
        fallo.message || 'No pudimos actualizar tu compra.',
      )
    } finally {
      solicitudEnCurso.current = false
      setProcesando(false)
    }
  }

  const pagoPendiente = (pedido?.payments || []).some(
    pago =>
      pago.method === CODIGO_MERCADO_PAGO &&
      pago.state === 'Created',
  )

  const puedePagar =
    !esRetornoPago && tieneProductos &&
    (editable ? datosGuardados && telefonoValido && entregaConfirmada && Boolean(metodoPago?.isEligible) :
      esperandoPago && pagoPendiente && Boolean(entregaSeleccionada))

  async function volverACotizar() {
    if (solicitudEnCurso.current || ocupado || !pedido) return
    solicitudEnCurso.current = true
    setProcesando(true)
    setError('')
    try {
      await recuperarCarritoParaEditar(pedido.id)
      setRevision(actual => actual + 1)
    } catch (fallo) { setError(fallo.message || 'No pudimos recuperar el pedido para cotizar.') }
    finally { solicitudEnCurso.current = false; setProcesando(false) }
  }

  async function pagar() {
    if (
      solicitudEnCurso.current ||
      !puedePagar ||
      ocupado
    ) {
      return
    }

    solicitudEnCurso.current = true
    setProcesando(true)
    setError('')

    try {
      if (editable && modalidadEntrega === 'correo' && !repartoTandil && envioCorreo) {
        try { await verificarTarifaCorreo() }
        catch (fallo) {
          setDatosGuardados(false)
          setEnvioCorreo(actual => actual ? { ...actual, cotizacion: null, estadoCotizacion: 'VENCIDA' } : actual)
          setSeleccionPrevia(null)
          setPrevia({ clave: '', cotizacion: null, error: '' })
          throw fallo
        }
      }
      const resultado = await iniciarPagoMercadoPago({
        codigoMetodo: CODIGO_MERCADO_PAGO,
        pedidoId: pedido.id,
        totalConfirmado: pedido.totalWithTax,
      })

      setPedido(resultado.pedido)
      window.location.assign(resultado.checkoutUrl)
    } catch (fallo) {
      setError(
        fallo.message || 'No pudimos iniciar el pago.',
      )

      try {
        const actualizado = await obtenerPedidoCheckout()

        if (actualizado) {
          setPedido(actualizado)
          if (actualizado.state === 'AddingItems' && modalidadEntrega === 'correo' &&
              /costo del envío cambió|opciones antes de pagar|paquete cambió|envío no coincide/i.test(fallo.message || '')) {
            setDatosGuardados(false)
            setEnvioCorreo(actual => actual ? { ...actual, cotizacion: null, estadoCotizacion: 'VENCIDA' } : actual)
            setSeleccionPrevia(null)
            setPrevia({ clave: '', cotizacion: null, error: '' })
          }
        }
      } catch {
        // El botón Actualizar resumen permite reintentarlo.
      }
    } finally {
      solicitudEnCurso.current = false
      setProcesando(false)
    }
  }

  function seguirComprando() {
    if (confirmado) {
      olvidarCodigoPedidoPago(pedido.code)
    }
  }

  return (
    <main className="finalizar-compra seccion">
      <Contenedor>
        <header className="finalizar-compra__encabezado">
          <h1>
            {esRetornoPago
              ? confirmado
                ? 'Compra confirmada'
                : 'Estado de tu compra'
              : 'Finalizar compra'}
          </h1>

          <p>
            {esRetornoPago
              ? confirmado
                ? 'Recibimos tu pago. Estos son los datos de tu compra.'
                : 'Consultamos el estado de tu pedido para verificar el pago.'
              : 'Completá tus datos y elegí cómo recibir tu pedido.'}
          </p>
        </header>

        {editable && ubicacion.state?.carritoRecuperadoSinPago === pedido?.code && (
          <p className="finalizar-compra__mensaje" role="status">
            El pago anterior no quedó acreditado. Tu carrito está disponible para intentar nuevamente.
          </p>
        )}

        {error && !editable && (
          <p
            className="finalizar-compra__mensaje"
            role="alert"
          >
            {error}
          </p>
        )}

        {cargando ? (
          <p role="status">
            {esRetornoPago
              ? 'Consultando el estado de tu compra...'
              : 'Cargando tu compra...'}
          </p>
        ) : esRetornoPago && consultaRetornoPendiente && !pedido ? (
          <section className="finalizar-compra__panel" role="status" aria-live="polite">
            <h2>Estamos verificando tu pago</h2>
            <p>La confirmación puede tardar unos minutos. Consultamos el estado automáticamente; no vuelvas a pagar ni cierres esta página.</p>
          </section>
        ) : esRetornoPago && !pedido ? (
          <section className="finalizar-compra__vacio">
            <h2>No pudimos recuperar tu compra</h2>
            <p>
              {referenciaRetornoValida
                ? 'No vuelvas a pagar. Podés reintentar la consulta con la misma sesión de tienda.'
                : 'Este retorno no identifica una compra. No vuelvas a pagar; consultá a la tienda indicando el código de tu pedido.'}
            </p>

            <Boton
              onClick={actualizarResumen}
              disabled={ocupado || !referenciaRetornoValida}
            >
              Consultar de nuevo
            </Boton>

            <Link to="/">Volver a la tienda</Link>
          </section>
        ) : !tieneProductos ? (
          <section className="finalizar-compra__vacio">
            <h2>No hay productos en tu carrito</h2>
            <Link to="/">Volver a la tienda</Link>
          </section>
        ) : (
          <div className="finalizar-compra__grilla">
            <div className="finalizar-compra__datos">
              {esRetornoPago && (
                <section
                  className="finalizar-compra__panel"
                  role="status"
                  aria-live="polite"
                >
                  <h2>
                    {confirmado
                      ? 'Tu pago está confirmado'
                      : pagoCerrado
                        ? 'El pago no quedó acreditado'
                        : 'Estamos verificando tu pago'}
                  </h2>

                  <p>
                    {confirmado
                      ? 'Tu pedido quedó registrado correctamente.'
                      : pagoCerrado
                        ? 'Vendure informa que el pago o el pedido se cerró sin acreditación. Consultá el pedido antes de iniciar otro pago.'
                        : verificacionAgotada
                          ? 'Todavía no recibimos la confirmación. No vuelvas a pagar; usá Actualizar estado para consultar de nuevo.'
                          : 'La confirmación puede tardar unos momentos. Estamos actualizando el estado automáticamente; no vuelvas a pagar.'}
                  </p>
                </section>
              )}

              {editable ? (
                <form onSubmit={guardarDatos}>
                  <fieldset disabled={ocupado}>
                    <legend>Datos del comprador</legend>

                    <div className="finalizar-compra__campos">
                      <div className="estructura__campo">
                        <label htmlFor="compra-nombre">
                          Nombre
                        </label>
                        <input
                          id="compra-nombre"
                          name="nombre"
                          autoComplete="given-name"
                          value={comprador.nombre}
                          onChange={cambiarComprador}
                          maxLength={100}
                          required
                        />
                      </div>

                      <div className="estructura__campo">
                        <label htmlFor="compra-apellido">
                          Apellido
                        </label>
                        <input
                          id="compra-apellido"
                          name="apellido"
                          autoComplete="family-name"
                          value={comprador.apellido}
                          onChange={cambiarComprador}
                          maxLength={100}
                          required
                        />
                      </div>

                      <div className="estructura__campo">
                        <label htmlFor="compra-email">
                          Email
                        </label>
                        <input
                          id="compra-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          value={comprador.email}
                          onChange={cambiarComprador}
                          maxLength={254}
                          required
                        />
                      </div>

                      <div className="estructura__campo">
                        <label htmlFor="compra-telefono">
                          Teléfono (obligatorio)
                        </label>
                        <input
                          id="compra-telefono"
                          name="telefono"
                          type="tel"
                          autoComplete="tel"
                          placeholder="Ej. +54 9 249 1234567"
                          aria-describedby="compra-telefono-ayuda"
                          aria-invalid={Boolean(comprador.telefono && !telefonoValido)}
                          value={comprador.telefono}
                          onChange={cambiarComprador}
                          maxLength={30}
                          required
                        />
                        <small id="compra-telefono-ayuda">{comprador.telefono && !telefonoValido
                          ? 'Ingresá un número válido con código de área.'
                          : 'Usaremos este número para coordinar la entrega de tu pedido.'}</small>
                      </div>
                    </div>
                  </fieldset>

                  <fieldset disabled={ocupado}>
                    <legend>Forma de entrega</legend>
                    <div className="finalizar-compra__tarifas">
                      <label className="finalizar-compra__opcion-entrega">
                        <input type="radio" name="forma-entrega" checked={modalidadEntrega === 'correo' && destinoCorreo.modalidad === 'D'}
                          onChange={() => cambiarFormaEntrega('D')} />
                        <span className="finalizar-compra__opcion-nombre">Envío a domicilio
                          <small>Gratis dentro de Tandil</small>
                        </span>
                      </label>
                      {!destinoTandil && (correoDisponible || (modalidadEntrega === 'correo' && destinoCorreo.modalidad === 'S')) &&
                        <label className="finalizar-compra__opcion-entrega">
                          <input type="radio" name="forma-entrega" checked={modalidadEntrega === 'correo' && destinoCorreo.modalidad === 'S'}
                            onChange={() => cambiarFormaEntrega('S')} disabled={!correoDisponible} />
                          <span className="finalizar-compra__opcion-nombre">Retiro en sucursal de Correo Argentino</span>
                        </label>
                      }
                      <label className="finalizar-compra__opcion-entrega">
                        <input type="radio" name="forma-entrega" checked={modalidadEntrega === 'local'}
                          onChange={() => cambiarFormaEntrega('local')} />
                        <span className="finalizar-compra__opcion-nombre">Retiro en el local
                          <small>Pinto 680, Tandil</small>
                        </span>
                        <strong>Gratis</strong>
                      </label>
                    </div>
                  </fieldset>

                  {modalidadEntrega === 'correo' && <FormularioEnvioCorreo
                    valor={destinoCorreo}
                    onCambiar={valor => {
                      const destino = ajustarModalidadDestinoCorreo(valor)
                      if (clavePrecotizacionCorreo(pedido, destino) !== clavePrevia) setSeleccionPrevia(null)
                      setDestinoCorreo(destino)
                      invalidarDatosGuardados()
                    }}
                    deshabilitado={ocupado}
                  >
                    {repartoTandil ? <div className="finalizar-compra__tarifas" role="status">
                      <div className="finalizar-compra__opcion-entrega finalizar-compra__reparto-local">
                        <span className="finalizar-compra__opcion-nombre">
                          Entrega a domicilio — El Vestidor
                          <small>El comercio se comunicará con vos para coordinar la entrega.</small>
                        </span>
                        <strong>Gratis</strong>
                      </div>
                    </div> : !correoDisponible ? (
                      <p className="finalizar-compra__envio-estado" role="status">Correo Argentino no está disponible en este momento. Podés retirar en el local o intentar nuevamente.</p>
                    ) : <CotizacionEnvioCorreo cotizacion={cotizacionVisible} cargando={necesitaPrevia}
                      error={errorPrevia} producto={tarifaPrevia?.producto} deshabilitado={ocupado}
                      formatoPrecio={mostrarPrecio} onSeleccionar={elegirTarifaPrevia} onReintentar={reintentarPrevia} />}
                  </FormularioEnvioCorreo>}

                  {error && <p className="finalizar-compra__mensaje" role="alert">{error}</p>}
                  <Boton type="submit" disabled={ocupado || (datosGuardados && entregaConfirmada) ||
                    (modalidadEntrega === 'correo' && !repartoTandil && (!correoDisponible || !tarifaPrevia))}>
                    {procesando ? 'Procesando...' : datosGuardados && entregaConfirmada
                      ? 'Entrega confirmada' : 'Confirmar datos y entrega'}
                  </Boton>
                </form>
              ) : (
                <section className="finalizar-compra__panel">
                  <h2>Datos del pedido</h2>
                  <p>
                    {comprador.nombre} {comprador.apellido}
                  </p>
                  <p>{comprador.email}</p>
                  <p>{direccion.calle}</p>

                  {direccion.departamento && (
                    <p>{direccion.departamento}</p>
                  )}

                  <p>
                    {direccion.ciudad}, {direccion.provincia}
                  </p>

                  {esRetornoPago ? (
                    <p>
                      Entrega:{' '}
                      {pedido.shippingLines
                        ?.map(linea => linea.shippingMethod?.name)
                        .filter(Boolean)
                        .join(' · ') || 'Sin método informado'}
                    </p>
                  ) : esperandoPago ? (
                    <p>Tu pedido está preparado para el pago.</p>
                  ) : (
                    <p>
                      El estado actual del pedido no permite
                      iniciar un nuevo pago desde esta página.
                    </p>
                  )}
                </section>
              )}

              {!esRetornoPago && esperandoPago && !pagoPendiente && (
                <section className="finalizar-compra__panel">
                  <p>No hay un pago abierto. Podés volver a revisar los datos y la entrega antes de pagar.</p>
                  <Boton onClick={volverACotizar} disabled={ocupado}>Revisar datos y entrega</Boton>
                </section>
              )}
            </div>

            <aside
              className="finalizar-compra__resumen"
              aria-label="Resumen de compra"
              aria-busy={ocupado}
            >
              <h2>Tu compra</h2>
              <p>Pedido: {pedido.code}</p>

              <ul className="finalizar-compra__productos">
                {pedido.lines.map(linea => (
                  <li key={linea.id}>
                    <h3>{linea.productVariant.product.name}</h3>
                    <p>
                      {opcionesVariante(linea.productVariant)}
                    </p>
                    <p>
                      {linea.quantity}{' '}
                      {linea.quantity === 1
                        ? 'unidad'
                        : 'unidades'}
                      {' × '}
                      {mostrarPrecio(
                        linea.discountedUnitPriceWithTax,
                      )}
                    </p>
                    <strong>
                      {mostrarPrecio(
                        linea.discountedLinePriceWithTax,
                      )}
                    </strong>
                  </li>
                ))}
              </ul>

              <dl className="finalizar-compra__totales">
                <div>
                  <dt>Subtotal</dt>
                  <dd>
                    {mostrarPrecio(pedido.subTotalWithTax)}
                  </dd>
                </div>

                <div>
                  <dt>Entrega</dt>
                  <dd>
                    {editable ? (datosGuardados && entregaConfirmada
                      ? (pedido.shippingWithTax === 0 ? 'Gratis' : mostrarPrecio(pedido.shippingWithTax))
                      : precioPrevia !== null ? (precioPrevia === 0 ? 'Gratis' : mostrarPrecio(precioPrevia))
                      : modalidadEntrega !== 'correo' ? 'A confirmar' : 'A calcular') :
                      esRetornoPago || entregaSeleccionada
                        ? mostrarPrecio(pedido.shippingWithTax) : 'A seleccionar'}
                  </dd>
                </div>

                <div>
                  <dt>
                    {esRetornoPago
                      ? confirmado
                        ? 'Total pagado'
                        : 'Total del pedido'
                      : (editable ? datosGuardados && entregaConfirmada : entregaSeleccionada)
                        ? 'Total'
                        : editable && precioPrevia !== null ? 'Total estimado' : 'Total sin entrega'}
                  </dt>
                  <dd>
                    {mostrarPrecio(editable && !(datosGuardados && entregaConfirmada)
                      ? pedido.totalWithTax - pedido.shippingWithTax + (precioPrevia ?? 0)
                      : pedido.totalWithTax)}
                  </dd>
                </div>
              </dl>

              {esRetornoPago ? (
                <>
                  {!confirmado && (
                    <Boton
                      variante="secundario"
                      onClick={actualizarResumen}
                      disabled={ocupado}
                    >
                      Actualizar estado
                    </Boton>
                  )}

                  <Link
                    to="/"
                    className="boton"
                    onClick={seguirComprando}
                  >
                    Seguir comprando
                  </Link>
                </>
              ) : (
                <>
                  {!datosGuardados && editable && (
                    <p>Confirmá tus datos y entrega para continuar.</p>
                  )}

                  {datosGuardados &&
                    !entregaConfirmada &&
                    editable && (
                      <p>{modalidadEntrega === 'local' ? 'Confirmá el retiro antes de pagar.' : 'Elegí y confirmá la entrega antes de pagar.'}</p>
                    )}

                  {datosGuardados &&
                    entregaSeleccionada &&
                    !metodoPago?.isEligible &&
                    !pagoPendiente && (
                      <p>
                        Mercado Pago no está disponible para
                        este pedido.
                      </p>
                    )}

                  <Boton
                    onClick={pagar}
                    disabled={ocupado || !puedePagar}
                  >
                    {procesando
                      ? 'Procesando...'
                      : editable && !entregaConfirmada
                        ? modalidadEntrega === 'local' ? 'Confirmá el retiro en el local' : 'Confirmá la entrega'
                        : pagoPendiente
                          ? 'Continuar pago en Mercado Pago'
                          : 'Pagar con Mercado Pago'}
                  </Boton>

                  <p className="finalizar-compra__legal">
                    Al pagar aceptás los{' '}
                    <Link to="/terminos" target="_blank">Términos y condiciones</Link> y la{' '}
                    <Link to="/privacidad" target="_blank">Política de privacidad</Link>. Conocé también nuestras
                    políticas de <Link to="/envios" target="_blank">envíos</Link> y{' '}
                    <Link to="/cambios" target="_blank">cambios y devoluciones</Link>.
                  </p>

                  <Boton
                    variante="secundario"
                    onClick={actualizarResumen}
                    disabled={ocupado}
                  >
                    Actualizar resumen
                  </Boton>
                </>
              )}
            </aside>
          </div>
        )}
      </Contenedor>
    </main>
  )
}

export default FinalizarCompra