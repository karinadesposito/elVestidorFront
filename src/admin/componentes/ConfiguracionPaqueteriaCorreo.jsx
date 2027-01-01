import { useEffect, useRef, useState } from 'react'
import Boton from '../../componentesReuse/Boton'
import { obtenerConfiguracionPaqueteria, guardarPesosPaqueteria, guardarEmbalajesPaqueteria } from '../servicios/paqueteriaCorreoService'
import { prepararPesosPaqueteria, prepararEmbalajesPaqueteria } from '../servicios/paqueteriaCorreoDatos'

const NOMBRES_EMBALAJE = { chico: 'Chico', mediano: 'Mediano', grande: 'Grande' }
const CAMPOS_EMBALAJE = [
  ['largoCm', 'Largo (cm)', 1, 150],
  ['anchoCm', 'Ancho (cm)', 1, 150],
  ['altoCm', 'Alto (cm)', 1, 150],
  ['pesoEmbalajeGramos', 'Peso de la bolsa (g)', 0, 24999],
  ['maximoPrendasGramos', 'Peso máximo de prendas (g)', 1, 25000],
]

function valoresPesos(pesos) {
  return Object.fromEntries(pesos.map(peso => [peso.tipoProductoId, String(peso.pesoGramos ?? '')]))
}

export default function ConfiguracionPaqueteriaCorreo() {
  const [pesos, setPesos] = useState([])
  const [valores, setValores] = useState({})
  const [embalajes, setEmbalajes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [cargado, setCargado] = useState(false)
  const [guardando, setGuardando] = useState('')
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [reintento, setReintento] = useState(0)
  const solicitud = useRef(false)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setCargado(false)
    setError('')
    setMensaje('')
    obtenerConfiguracionPaqueteria().then(resultado => {
      if (!vigente) return
      setPesos(resultado.pesos)
      setValores(valoresPesos(resultado.pesos))
      setEmbalajes(resultado.embalajes)
      setCargado(true)
    }).catch(fallo => {
      if (vigente) setError(fallo.message || 'No pudimos cargar la configuración de Correo Argentino.')
    }).finally(() => {
      if (vigente) setCargando(false)
    })
    return () => { vigente = false }
  }, [reintento])

  async function guardarPesos(evento) {
    evento.preventDefault()
    if (solicitud.current || !cargado || cargando) return
    solicitud.current = true
    setGuardando('pesos')
    setError('')
    setMensaje('')
    try {
      const input = prepararPesosPaqueteria(pesos, valores)
      if (!input.length) {
        setMensaje('Los pesos ya están actualizados.')
        return
      }
      const resultado = await guardarPesosPaqueteria(input)
      setPesos(resultado.pesos)
      setValores(valoresPesos(resultado.pesos))
      setMensaje('Pesos guardados correctamente.')
    } catch (fallo) {
      setError(fallo.message || 'No pudimos guardar los pesos.')
    } finally {
      solicitud.current = false
      setGuardando('')
    }
  }

  async function guardarEmbalajes(evento) {
    evento.preventDefault()
    if (solicitud.current || !cargado || cargando) return
    solicitud.current = true
    setGuardando('embalajes')
    setError('')
    setMensaje('')
    try {
      const resultado = await guardarEmbalajesPaqueteria(prepararEmbalajesPaqueteria(embalajes))
      setEmbalajes(resultado.embalajes)
      setMensaje('Embalajes guardados correctamente.')
    } catch (fallo) {
      setError(fallo.message || 'No pudimos guardar los embalajes.')
    } finally {
      solicitud.current = false
      setGuardando('')
    }
  }

  return <section className="estructura__panel">
    <div className="estructura__panel-encabezado">
      <h2>Correo Argentino</h2>
    </div>
    {cargando ? <p role="status">Cargando configuración...</p> : <>
      {error && <p role="alert">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      {!cargado ? <Boton variante="secundario" onClick={() => setReintento(n => n + 1)}>Reintentar</Boton> :
        <div className="estructura__formulario">
          <form className="estructura__formulario" onSubmit={guardarPesos}>
            <h3>Pesos por tipo de producto</h3>
            <p>Un peso estimado por prenda, en gramos. Los tipos sin peso no podrán cotizarse por Correo Argentino.</p>
            <fieldset disabled={Boolean(guardando)} className="estructura__grilla">
              {pesos.map(tipo => <div className="estructura__campo" key={tipo.tipoProductoId}>
                <label htmlFor={`peso-tipo-${tipo.tipoProductoId}`}>{tipo.nombre} (g)</label>
                <input id={`peso-tipo-${tipo.tipoProductoId}`} type="number" min="1" max="25000" step="1"
                  value={valores[tipo.tipoProductoId] ?? ''} required={tipo.pesoGramos != null}
                  placeholder="Sin configurar" onChange={e => {
                    setValores(actual => ({ ...actual, [tipo.tipoProductoId]: e.target.value }))
                    setMensaje('')
                  }} />
              </div>)}
              {pesos.length === 0 && <p>No hay tipos de producto en el catálogo.</p>}
            </fieldset>
            <div className="estructura__panel-acciones">
              <Boton type="submit" disabled={Boolean(guardando) || !pesos.length}>
                {guardando === 'pesos' ? 'Guardando...' : 'Guardar pesos'}
              </Boton>
            </div>
          </form>
          <form className="estructura__formulario" onSubmit={guardarEmbalajes}>
            <h3>Embalajes</h3>
            <p>Medidas de la bolsa ya preparada para el despacho. El peso de la bolsa se suma al de las prendas.</p>
            <div className="estructura__grilla">
              {embalajes.map(embalaje => <fieldset key={embalaje.codigo} disabled={Boolean(guardando)}
                className="estructura__formulario estructura__tarjeta">
                <legend>{NOMBRES_EMBALAJE[embalaje.codigo] || embalaje.codigo}</legend>
                {CAMPOS_EMBALAJE.filter(([campo]) => campo !== 'maximoPrendasGramos' || embalaje.codigo !== 'grande')
                  .map(([campo, etiqueta, minimo, maximo]) => <div className="estructura__campo" key={campo}>
                    <label htmlFor={`embalaje-${embalaje.codigo}-${campo}`}>{etiqueta}</label>
                    <input id={`embalaje-${embalaje.codigo}-${campo}`} type="number" min={minimo} max={maximo}
                      step="1" required value={embalaje[campo] ?? ''} onChange={e => {
                        const valor = e.target.value
                        setEmbalajes(actual => actual.map(fila => fila.codigo === embalaje.codigo
                          ? { ...fila, [campo]: valor } : fila))
                        setMensaje('')
                      }} />
                  </div>)}
                {embalaje.codigo === 'grande' && <p>Sin límite comercial. Se respeta el máximo admitido para el paquete completo.</p>}
              </fieldset>)}
            </div>
            <div className="estructura__panel-acciones">
              <Boton type="submit" disabled={Boolean(guardando) || embalajes.length !== 3}>
                {guardando === 'embalajes' ? 'Guardando...' : 'Guardar embalajes'}
              </Boton>
            </div>
          </form>
        </div>}
    </>}
  </section>
}
