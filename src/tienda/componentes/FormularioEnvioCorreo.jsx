import { useEffect, useState } from 'react'
import Boton from '../../componentesReuse/Boton'
import { PROVINCIAS_CORREO, destinoEsTandil, resolverDestinoPostalCorreo, agruparSucursalesCorreo } from '../../servicios/envioCorreoDatos'
import { obtenerSucursalesCorreo } from '../../servicios/envioCorreoService'
import { obtenerDestinosEnvioPorCodigoPostal } from '../../servicios/envioZonaService'

const campos = [
  ['calle', 'Calle', 'address-line1', 150, true],
  ['numero', 'Número', 'off', 20, true],
  ['piso', 'Piso (opcional)', 'off', 20, false],
  ['departamento', 'Departamento (opcional)', 'address-line2', 30, false],
]
const consultaInicial = { clave: '', opciones: [], error: '' }
const normalizar = dato => String(dato ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .trim().replace(/\s+/g, ' ').toUpperCase()

function FormularioEnvioCorreo({ valor, onCambiar, deshabilitado, children }) {
  const [consultaPostal, setConsultaPostal] = useState(consultaInicial)
  const [consultaSucursal, setConsultaSucursal] = useState(consultaInicial)
  const [reintentoPostal, setReintentoPostal] = useState(0)
  const [reintentoSucursal, setReintentoSucursal] = useState(0)
  const sucursal = valor.modalidad === 'S'
  const postal = String(valor.codigoPostal || '').trim().toUpperCase()
  const postalBase = /^[A-Z]\d{4}[A-Z]{3}$/.test(postal) ? postal.slice(0, 5) : postal
  const formatoValido = /^(?:\d{4}|[A-Z]\d{4})$/.test(postalBase)
  const clavePostal = formatoValido ? postalBase : ''
  const postalActual = Boolean(clavePostal && consultaPostal.clave === clavePostal)
  const cargandoPostal = Boolean(clavePostal && !postalActual)
  const errorPostal = postalActual ? consultaPostal.error : ''

  useEffect(() => {
    if (!clavePostal) return
    let vigente = true
    const demora = setTimeout(async () => {
      try {
        const opciones = await obtenerDestinosEnvioPorCodigoPostal(clavePostal)
        if (vigente) setConsultaPostal({ clave: clavePostal, opciones,
          error: opciones.length ? '' : 'No encontramos localidades para ese código postal.' })
      } catch {
        if (vigente) setConsultaPostal({ clave: clavePostal, opciones: [], error: 'No pudimos consultar el código postal.' })
      }
    }, 300)
    return () => { vigente = false; clearTimeout(demora) }
  }, [clavePostal, reintentoPostal])

  const destinoPostal = resolverDestinoPostalCorreo(valor, postalActual ? consultaPostal.opciones : [])
  const provincia = destinoPostal.provincia
  const localidad = destinoPostal.localidad
  const provincias = PROVINCIAS_CORREO.filter(([codigo]) => destinoPostal.provincias.includes(codigo))
  const destinoResuelto = { ...valor, codigoProvincia: provincia, localidad }
  const tandil = destinoEsTandil(destinoResuelto)
  const claveSucursal = sucursal && postalActual && !errorPostal && provincia && localidad && !tandil ? provincia : ''
  const sucursalActual = Boolean(claveSucursal && consultaSucursal.clave === claveSucursal)
  const cargandoSucursal = Boolean(claveSucursal && !sucursalActual)
  const errorSucursal = sucursalActual ? consultaSucursal.error : ''
  const gruposSucursales = agruparSucursalesCorreo(sucursalActual ? consultaSucursal.opciones : [], destinoResuelto)
  const grupos = [
    { titulo: 'En ' + localidad, opciones: gruposSucursales.localidad },
    { titulo: 'Mismo código postal', opciones: gruposSucursales.codigoPostal },
    { titulo: 'Otras sucursales de la provincia', opciones: gruposSucursales.otras },
  ].filter(g => g.opciones.length)
  const opcionesSucursales = grupos.flatMap(g => g.opciones)
  const sucursalSeleccionada = sucursal && opcionesSucursales.some(s => s.codigo === valor.codigoSucursal)
    ? valor.codigoSucursal : ''

  useEffect(() => {
    if (!postalActual || errorPostal || deshabilitado) return
    const provinciaCambia = valor.codigoProvincia !== provincia
    const localidadCambia = normalizar(valor.localidad) !== normalizar(localidad)
    // Para Tandil, el padre cambia S a D en una sola actualización.
    if (provinciaCambia || valor.localidad !== localidad || (sucursal && tandil)) {
      onCambiar({ ...valor, codigoProvincia: provincia, localidad,
        codigoSucursal: provinciaCambia || localidadCambia || tandil ? '' : valor.codigoSucursal })
    }
  }, [postalActual, errorPostal, deshabilitado, provincia, localidad, sucursal, tandil, valor, onCambiar])

  useEffect(() => {
    if (!claveSucursal) return
    let vigente = true
    const demora = setTimeout(async () => {
      try {
        const resultado = await obtenerSucursalesCorreo(claveSucursal)
        if (!resultado.disponible) throw new Error('Correo Argentino no disponible')
        const opciones = resultado.sucursales.filter(s => !destinoEsTandil(s))
        if (vigente) setConsultaSucursal({ clave: claveSucursal, opciones,
          error: opciones.length ? '' : 'No encontramos sucursales de retiro disponibles en esta provincia.' })
      } catch {
        if (vigente) setConsultaSucursal({ clave: claveSucursal, opciones: [],
          error: 'No pudimos consultar las sucursales. Reintentá más tarde.' })
      }
    }, 300)
    return () => { vigente = false; clearTimeout(demora) }
  }, [claveSucursal, reintentoSucursal])

  useEffect(() => {
    // No conservar una sucursal que dejó de estar en la lista verificable.
    if (sucursalActual && !errorSucursal && !deshabilitado && valor.codigoProvincia === provincia &&
      normalizar(valor.localidad) === normalizar(localidad) && valor.codigoSucursal && !sucursalSeleccionada) {
      onCambiar({ ...valor, codigoSucursal: '' })
    }
  }, [sucursalActual, errorSucursal, deshabilitado, provincia, localidad, valor, sucursalSeleccionada, onCambiar])

  function cambiar(evento) {
    const { name, value } = evento.target
    if (name === 'codigoPostal') {
      onCambiar({ ...valor, codigoPostal: value, codigoProvincia: '', localidad: '', codigoSucursal: '' })
      return
    }
    onCambiar({ ...valor, [name]: value, ...(name === 'codigoProvincia' ? { localidad: '', codigoSucursal: '' }
      : name === 'localidad' ? { codigoSucursal: '' } : {}) })
  }

  return <fieldset disabled={deshabilitado}>
    <legend>{sucursal ? 'Sucursal de Correo Argentino' : 'Destino del envío'}</legend>
    <div className="finalizar-compra__campos">
      <div className="estructura__campo">
        <label htmlFor="correo-codigoPostal">Código postal</label>
        <input id="correo-codigoPostal" name="codigoPostal" value={valor.codigoPostal}
          onChange={cambiar} autoComplete="postal-code" maxLength={8} required placeholder="Ej. 7000" />
        {postal && !formatoValido && <small role="alert">Ingresá los 4 números del código postal o el CPA.</small>}
      </div>
      <div className="estructura__campo">
        <label htmlFor="correo-provincia">Provincia</label>
        <select id="correo-provincia" name="codigoProvincia" value={provincia}
          onChange={cambiar} autoComplete="address-level1" required disabled={cargandoPostal || provincias.length <= 1}>
          <option value="">{cargandoPostal ? 'Buscando provincia...' : 'Seleccionar provincia'}</option>
          {provincias.map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}
        </select>
      </div>
      <div className="estructura__campo finalizar-compra__ancho">
        <label htmlFor="correo-localidad">Localidad</label>
        <select id="correo-localidad" name="localidad" value={localidad}
          onChange={cambiar} autoComplete="address-level2" required disabled={cargandoPostal || destinoPostal.localidades.length <= 1}>
          <option value="">{cargandoPostal ? 'Buscando localidades...' : 'Seleccionar localidad'}</option>
          {destinoPostal.localidades.map(nombre => <option key={nombre} value={nombre}>{nombre}</option>)}
        </select>
      </div>
      {sucursal && !tandil && <div className="estructura__campo finalizar-compra__ancho">
        <label htmlFor="correo-sucursal">Sucursal de retiro</label>
        <select id="correo-sucursal" name="codigoSucursal" value={sucursalSeleccionada}
          onChange={cambiar} required disabled={cargandoSucursal || !opcionesSucursales.length}>
          <option value="">{cargandoSucursal ? 'Consultando sucursales...' : 'Seleccionar sucursal'}</option>
          {grupos.map(g => <optgroup key={g.titulo} label={g.titulo}>
            {g.opciones.map(s => <option key={s.codigo} value={s.codigo}>
              {s.nombre} — {s.localidad}{s.calle ? ', ' + s.calle : ''}{s.numero ? ' ' + s.numero : ''}
            </option>)}
          </optgroup>)}
        </select>
      </div>}
    </div>
    {errorPostal && <div className="finalizar-compra__envio-estado" role="alert">
      <p>{errorPostal}</p>
      <Boton variante="secundario" onClick={() => { setConsultaPostal(consultaInicial); setReintentoPostal(x => x + 1) }}>Reintentar</Boton>
    </div>}
    {errorSucursal && <div className="finalizar-compra__envio-estado" role="alert">
      <p>{errorSucursal}</p>
      <Boton variante="secundario" onClick={() => { setConsultaSucursal(consultaInicial); setReintentoSucursal(x => x + 1) }}>Reintentar</Boton>
    </div>}
    {!errorPostal && !cargandoPostal && !localidad &&
      <small>Completá el código postal y la localidad para ver las opciones de envío.</small>}
    {sucursal && localidad && !tandil && !cargandoSucursal && !errorSucursal && !sucursalSeleccionada &&
      <small>Seleccioná la sucursal de retiro para consultar automáticamente las tarifas.</small>}
    {children}
    {!sucursal && <div className="finalizar-compra__campos finalizar-compra__domicilio">
      {campos.map(([nombre, etiqueta, autocomplete, maximo, requerido]) => <div className="estructura__campo" key={nombre}>
        <label htmlFor={`correo-${nombre}`}>{etiqueta}</label>
        <input id={`correo-${nombre}`} name={nombre} value={valor[nombre]}
          onChange={cambiar} autoComplete={autocomplete} maxLength={maximo} required={requerido} />
      </div>)}
    </div>}
  </fieldset>
}

export default FormularioEnvioCorreo
