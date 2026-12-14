import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import Contenedor from '../../componentesReuse/Contenedor'
import Boton from '../../componentesReuse/Boton'
import SelectorImagen from '../componentes/SelectorImagen'
import { useAuth } from '../contexto/AuthContext'
import { obtenerSesion } from '../servicios/authService'
import { subirArchivoAAssets } from '../servicios/productosService'
import {
  listarContenidoComercial, guardarContenidoComercial, desactivarCampanaComercial,
  urlVistaPreviaComercial,
} from '../servicios/contenidoComercialService'
import '../../estilos/admin-productos.css'
import '../../estilos/admin-contenido-comercial.css'

const DISPOSITIVOS = [
  { campo: 'imagenMobile', nombre: 'Mobile', pantalla: 320, ancho: 640 },
  { campo: 'imagenTablet', nombre: 'Tablet', pantalla: 768, ancho: 1024 },
  { campo: 'imagenDesktop', nombre: 'Desktop', pantalla: 1024, ancho: 1600 },
]
const CAMPOS = ['imagenOriginal', ...DISPOSITIVOS.map(d => d.campo)]
const PORTADA = 'home-collage'
const VISTA_UNICA = { pantalla: 500, ancho: 640 }

function nuevoFormulario(contenido = null) {
  const esPortada = contenido?.clave === PORTADA
  const original = contenido?.imagenOriginal
    ?? (!esPortada ? contenido?.imagenDesktop ?? contenido?.imagenTablet ?? contenido?.imagenMobile : null)

  return {
    clave: contenido?.clave ?? '', modalidad: esPortada ? contenido.modalidad : 'AUTOMATICA',
    titulo: contenido?.titulo ?? '', descripcion: contenido?.descripcion ?? '',
    enlace: contenido?.enlace ?? '', textoAlternativo: contenido?.textoAlternativo ?? '',
    orden: contenido?.orden ?? 0,
    ...Object.fromEntries(CAMPOS.map(campo => [campo, { asset: campo === 'imagenOriginal' ? original ?? null : contenido?.[campo] ?? null, archivo: null }])),
  }
}

function camposVisibles(formulario) {
  return formulario.clave !== PORTADA || formulario.modalidad === 'AUTOMATICA'
    ? [{ campo: 'imagenOriginal', nombre: 'Imagen original' }]
    : DISPOSITIVOS
}

function VistaPrevia({ imagen, dispositivo, alt }) {
  const [local, setLocal] = useState('')
  const archivo = imagen?.archivo
  useEffect(() => {
    if (!archivo) return
    const url = URL.createObjectURL(archivo)
    setLocal(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])
  const src = archivo ? local : urlVistaPreviaComercial(imagen?.asset, dispositivo.ancho)
  return (
    <figure className="cms-comercial__preview" style={{ maxWidth: dispositivo.pantalla }}>
      {dispositivo.nombre && <figcaption>{dispositivo.nombre}</figcaption>}
      {src ? <img src={src} alt={alt || 'Vista previa comercial'} /> : <p>Sin imagen seleccionada</p>}
    </figure>
  )
}

function CampoImagen({ campo, nombre, valor, cambiar, ocupado }) {
  const actual = valor.asset
  return (
    <div className="cms-comercial__imagen">
      <SelectorImagen
        etiqueta={nombre}
        imagenActual={actual ? { id: actual.id, url: actual.preview || actual.url } : null}
        archivo={valor.archivo}
        onSeleccionarArchivo={archivo => cambiar(campo, archivo ? { asset: actual, archivo } : { asset: null, archivo: null })}
        deshabilitado={ocupado}
        mostrarMiniatura={false}
      />
    </div>
  )
}

const UBICACIONES = [
  ['home-collage', 'Home — Portada principal'],
  ['home-navidad', 'Home — Banner Navidad'],
  ['home-online', 'Home — Banner online'],
  ['home-club', 'Home — Banner Club'],
  ['home-mujer', 'Home — Mujer'],
  ['home-hombre', 'Home — Hombre'],
  ['home-accesorios', 'Home — Accesorios'],
  ['home-sale', 'Home — Sale'],
  ['home-vans', 'Home — Vans'],
]

function estadoCampana(campana) {
  return campana.contenidos.some(item => item.activo) ? 'PUBLICADA' : 'NO PUBLICADA'
}

function PanelContenidoComercial() {
  const [contenidos, setContenidos] = useState([])
  const [campana, setCampana] = useState(null)
  const [claveActiva, setClaveActiva] = useState('')
  const [ubicacionPendiente, setUbicacionPendiente] = useState('')
  const [vista, setVista] = useState(2)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const visibles = contenidos.filter(item => item.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()) && (filtro === 'todos' || estadoCampana(item) === filtro))
  const formulario = campana?.contenidos.find(item => item.clave === claveActiva)
  const esPortada = formulario?.clave === PORTADA
  const vistaActual = esPortada ? DISPOSITIVOS[vista] : VISTA_UNICA
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError('')
    listarContenidoComercial()
      .then(datos => { if (vigente) setContenidos(datos) })
      .catch(err => { if (vigente) setError(err.message) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [recarga])

  function editar(item, conservarUbicacion = false) {
    setCampana(item ? { id: item.id, nombre: item.nombre, activos: item.contenidos.some(c => c.activo), contenidos: item.contenidos.map(nuevoFormulario) }
      : { id: null, nombre: '', activos: false, contenidos: [] })
    setClaveActiva(conservarUbicacion && item?.contenidos.some(c => c.clave === claveActiva)
      ? claveActiva : item?.contenidos[0]?.clave ?? '')
    setUbicacionPendiente('')
    if (!conservarUbicacion) setVista(2)
    setError('')
    setMensaje('')
  }

  function cambiar(campo, valor, clave = claveActiva) {
    setCampana(actual => ({
      ...actual, contenidos: actual.contenidos.map(item => item.clave === clave ? { ...item, [campo]: valor } : item),
    }))
  }

  function agregarUbicacion() {
    const clave = ubicacionPendiente
    if (guardando || !UBICACIONES.some(([id]) => id === clave)) return
    setCampana(actual => actual.contenidos.some(item => item.clave === clave) ? actual : {
      ...actual, contenidos: [...actual.contenidos, { ...nuevoFormulario(), clave }],
    })
    setClaveActiva(clave)
    setUbicacionPendiente('')
  }

  function quitarUbicacion() {
    if (!formulario || guardando) return
    const restantes = campana.contenidos.filter(item => item.clave !== claveActiva)
    setCampana(actual => ({ ...actual, contenidos: restantes }))
    setClaveActiva(restantes[0]?.clave ?? '')
  }

  async function guardar(evento, publicar) {
    evento.preventDefault()
    if (guardando || !campana) return
    setError('')
    setMensaje('')
    if (ubicacionPendiente) {
      setError('Agregá la ubicación elegida o limpiá la selección antes de guardar.')
      return
    }
    const nombre = campana.nombre.trim()
    const claves = campana.contenidos.map(item => item.clave)
    if (!nombre || !claves.length || claves.some(clave => !clave) || new Set(claves).size !== claves.length) {
      setError('Ingresá el nombre de la campaña y elegí ubicaciones distintas.')
      return
    }
    for (const item of campana.contenidos) {
      const orden = Number(item.orden)
      if (!Number.isInteger(orden) || orden < 0 || orden > 2147483647) {
        setError(`Orden inválido en ${item.clave}.`)
        return
      }
      if (item.enlace.trim() && !/^\/(?![\/\\])[^\\\s]*$/.test(item.enlace.trim())) {
        setError(`Enlace interno inválido en ${item.clave}.`)
        return
      }
      if (publicar && camposVisibles(item).some(({ campo }) => !item[campo].asset && !item[campo].archivo)) {
        setError(`Faltan imágenes obligatorias en ${item.clave}.`)
        return
      }
    }
    if (publicar && !window.confirm('Se reemplazarán las publicaciones activas de estas ubicaciones. ¿Publicar toda la campaña?')) return
    const token = obtenerSesion()?.token
    const comprobarSesion = () => {
      if (!token || obtenerSesion()?.token !== token || !obtenerSesion()?.permisos?.includes('SuperAdmin')) throw new Error('La sesión de SuperAdmin cambió.')
    }
    setGuardando(true)
    let subidas = 0
    try {
      const contenidos = []
      for (const item of campana.contenidos) {
        const input = {
          clave: item.clave, orden: Number(item.orden), modalidad: item.modalidad,
          titulo: item.titulo, descripcion: item.descripcion, enlace: item.clave === 'home-collage' || item.clave === 'home-online' ? '/catalogo' : item.enlace, textoAlternativo: item.textoAlternativo.trim() || nombre.slice(0, 255),
          ...Object.fromEntries(CAMPOS.map(campo => [`${campo}Id`, null])),
        }
        for (const { campo } of camposVisibles(item)) {
          comprobarSesion()
          let { asset, archivo } = item[campo]
          if (archivo) {
            const subida = await subirArchivoAAssets(archivo)
            if (!subida?.id) throw new Error('No se recibió el ID de la imagen subida.')
            asset = { id: subida.id, name: archivo.name, preview: subida.url, width: subida.ancho, height: subida.alto }
            subidas++
            cambiar(campo, { asset, archivo: null }, item.clave)
          }
          input[`${campo}Id`] = asset?.id ?? null
        }
        contenidos.push(input)
      }
      comprobarSesion()
      const guardada = await guardarContenidoComercial({ id: !publicar && campana.activos ? null : campana.id, nombre, publicar, contenidos })
      const devueltos = new Map(guardada?.contenidos?.map(item => [item.clave, item]))
      const completa = devueltos.size === contenidos.length && contenidos.every(item => {
        const devuelto = devueltos.get(item.clave)
        return devuelto?.activo === publicar && devuelto.modalidad === item.modalidad
          && CAMPOS.every(campo => String(devuelto[campo]?.id ?? '') === String(item[`${campo}Id`] ?? ''))
      })
      if (!completa) {
        throw new Error('El servidor devolvió datos distintos de los enviados. Actualizá el listado para verificar la campaña antes de repetir la operación.')
      }
      editar(guardada, true)
      setMensaje(publicar ? 'Campaña publicada.' : 'Borrador guardado.')
      setRecarga(valor => valor + 1)
    } catch (err) {
      setError(`${err.message}${subidas ? ' Los Assets subidos se conservan para reintentar.' : ''}`)
    } finally { setGuardando(false) }
  }

  async function desactivar(item) {
    if (!window.confirm(`¿Desactivar todas las ubicaciones de ${item.nombre}?`)) return
    setGuardando(true)
    setError('')
    try {
      await desactivarCampanaComercial(item.id)
      setRecarga(v => v + 1)
      setMensaje('Campaña desactivada.')
    } catch (err) { setError(err.message) }
    finally { setGuardando(false) }
  }

  return (
    <main className="estructura cms-comercial">
      <Contenedor>
        <header className="estructura__encabezado">
          <div><h1 className="estructura__titulo">Campañas comerciales</h1><p>Gestión exclusiva de JuarezDevs</p></div>
        </header>
        {!campana && error && <p className="cms-comercial__error" role="alert">{error}</p>}
        {!campana && mensaje && <p className="cms-comercial__mensaje" role="status">{mensaje}</p>}
        {!campana && <section className="estructura__panel cms-comercial__panel-listado" aria-label="Campañas comerciales">
          <div className="estructura__panel-encabezado">
            <h2>Campañas y ubicaciones</h2>
            <div className="estructura__panel-acciones">
              <Boton variante="admin" disabled={cargando || guardando || !!campana} onClick={() => editar(null)}>Nueva campaña</Boton>
              <Boton variante="admin" disabled={cargando || guardando || !!campana} onClick={() => setRecarga(v => v + 1)}>Actualizar</Boton>
            </div>
          </div>
          <div className="cms-comercial__filtros">
            <div className="estructura__campo"><label htmlFor="cms-busqueda">Buscar campaña</label><input id="cms-busqueda" placeholder="Nombre de campaña" value={busqueda} onChange={e => setBusqueda(e.target.value)} /></div>
            <div className="estructura__campo"><label htmlFor="cms-estado">Estado</label><select id="cms-estado" value={filtro} onChange={e => setFiltro(e.target.value)}><option value="todos">Todas</option><option value="PUBLICADA">Publicadas</option><option value="NO PUBLICADA">No publicadas</option></select></div>
          </div>
          {cargando ? <p>Cargando campañas…</p> : visibles.length === 0 ? <p>No hay campañas para mostrar.</p> : (
            <div className="estructura__tabla cms-comercial__listado">
              <div className="estructura__tabla-cabecera cms-comercial__cabecera" aria-hidden="true"><span>Campaña</span><span>Ubicaciones</span><span>Estado</span><span>Acciones</span></div>
              {visibles.map(item => (
                <article key={item.id} className="estructura__tabla-fila cms-comercial__item">
                  <strong>{item.nombre}</strong>
                  <div className="estructura__tabla-dato cms-comercial__detalle"><strong>{item.contenidos.length}</strong><small>{item.contenidos.map(c => UBICACIONES.find(u => u[0] === c.clave)?.[1] || (c.clave === 'prueba-cms' ? 'Contenido de prueba anterior' : c.clave)).join(' · ')}</small></div>
                  <span className={`cms-comercial__estado${item.contenidos.some(c => c.activo) ? ' cms-comercial__estado--activo' : ''}`}>{estadoCampana(item)}</span>
                  <div className="estructura__panel-acciones cms-comercial__fila-acciones">
                    <Boton variante="admin" disabled={guardando || !!campana} onClick={() => editar(item)}>Editar</Boton>
                    {item.contenidos.some(c => c.activo) && <Boton className="cms-comercial__secundario" variante="admin" disabled={guardando || !!campana} onClick={() => desactivar(item)}>Desactivar</Boton>}
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="cms-comercial__contador">{visibles.length} de {contenidos.length} campañas</p>
        </section>}
        {campana && (
          <section className="estructura__panel cms-comercial__editor" aria-label="Editor comercial">
            <h2>{campana.id ? 'Editar campaña' : 'Nueva campaña'}</h2>
            <form className="estructura__formulario cms-comercial__formulario" onSubmit={e => guardar(e, false)}>
              <div className="cms-comercial__identidad">
              <div className="estructura__campo cms-comercial__nombre">
                <label htmlFor="cms-nombre">NOMBRE CAMPAÑA</label>
                <input id="cms-nombre" required maxLength={150} disabled={guardando} value={campana.nombre} onChange={e => setCampana(a => ({ ...a, nombre: e.target.value }))} />
              </div>
                <div className="estructura__campo">
                  <label htmlFor="cms-clave">Agregar ubicación de la tienda</label>
                  <select id="cms-clave" disabled={guardando || UBICACIONES.every(([clave]) => campana.contenidos.some(c => c.clave === clave))} value={ubicacionPendiente} onChange={e => setUbicacionPendiente(e.target.value)}>
                    <option value="">Seleccionar ubicación</option>
                    {UBICACIONES.filter(([clave]) => !campana.contenidos.some(c => c.clave === clave)).map(([clave, etiqueta]) => <option key={clave} value={clave}>{etiqueta}</option>)}
                  </select>
                  <Boton variante="admin" disabled={guardando || !ubicacionPendiente} onClick={agregarUbicacion}>
                    Agregar ubicación
                  </Boton>
                </div>
              </div>
              <div className="estructura__panel-acciones cms-comercial__ubicaciones">
                {campana.contenidos.map(item => <Boton key={item.clave} variante="admin" disabled={guardando} aria-pressed={item.clave === claveActiva} onClick={() => setClaveActiva(item.clave)}>{UBICACIONES.find(u => u[0] === item.clave)?.[1] || (item.clave === 'prueba-cms' ? 'Contenido de prueba anterior' : item.clave)}</Boton>)}
                {formulario && <Boton variante="admin" disabled={guardando} onClick={quitarUbicacion}>Quitar ubicación seleccionada</Boton>}
              </div>
              {formulario ? <div className="cms-comercial__columnas" key={formulario.clave}>
              <div className="cms-comercial__datos">
              <fieldset disabled={guardando} className="estructura__formulario cms-comercial__campos">
                <div className="estructura__campo"><label htmlFor="cms-alt">Texto alternativo (opcional)</label><input id="cms-alt" maxLength={255} placeholder={campana.nombre || 'Nombre de la campaña'} value={formulario.textoAlternativo} onChange={e => cambiar('textoAlternativo', e.target.value)} /></div>
                {formulario.clave === 'home-navidad' && <div className="estructura__campo"><label htmlFor="cms-enlace">Destino promocional</label><select id="cms-enlace" value={formulario.enlace} onChange={e => cambiar('enlace', e.target.value)}><option value="">Sin enlace</option><option value="/catalogo">Catálogo general</option><option value="/sale">Sale</option>{formulario.enlace && !['/catalogo', '/sale'].includes(formulario.enlace) && <option value={formulario.enlace}>Destino anterior</option>}</select></div>}
                {esPortada && <div className="estructura__campo"><label htmlFor="cms-modalidad">Modalidad</label><select id="cms-modalidad" value={formulario.modalidad} onChange={e => cambiar('modalidad', e.target.value)}><option value="AUTOMATICA">Automática: una imagen</option><option value="PERSONALIZADA">Personalizada: tres imágenes</option></select></div>}
              </fieldset>
              <h3>Imágenes comerciales</h3>
              <p>Seleccioná imágenes comerciales, no fotos de productos.</p>
              <div className="estructura__formulario cms-comercial__imagenes">
                {camposVisibles(formulario).map(({ campo, nombre }) => <CampoImagen key={campo} campo={campo} nombre={nombre} valor={formulario[campo]} cambiar={cambiar} ocupado={guardando} />)}
              </div>
              </div>
              <div className="cms-comercial__media">
              <h3>Vista previa</h3>
              <p>Solo imagen; no representa el diseño final de la tienda.</p>
              <div>
                {esPortada && <div className="estructura__panel-acciones cms-comercial__ubicaciones">
                  {DISPOSITIVOS.map((d, i) => <Boton key={d.campo} variante="admin" aria-pressed={vista === i} onClick={() => setVista(i)}>{d.nombre}</Boton>)}
                </div>}
                <VistaPrevia dispositivo={vistaActual} imagen={formulario[formulario.modalidad === 'AUTOMATICA' ? 'imagenOriginal' : vistaActual.campo]} alt={formulario.textoAlternativo || campana.nombre} />
              </div>
              </div>
              </div>
              : <p>Seleccioná una ubicación para configurar sus imágenes.</p>}
              <div className="estructura__panel-acciones cms-comercial__acciones">
                <Boton variante="admin" type="submit" disabled={guardando || !campana.contenidos.length}>{campana.activos ? 'Guardar copia como borrador' : 'Guardar borrador'}</Boton>
                <Boton variante="primario" disabled={guardando || !campana.contenidos.length} onClick={e => guardar(e, true)}>{guardando ? 'Guardando…' : 'Publicar campaña completa'}</Boton>
                <Boton variante="admin" disabled={guardando} onClick={() => { setCampana(null); setError(''); setMensaje('') }}>Cerrar editor</Boton>
              </div>
              {campana.activos && <small>Guardar una copia como borrador crea una campaña independiente. La publicación actual no cambia hasta que publiques la copia.</small>}
              {error && <p className="cms-comercial__error" role="alert">{error}</p>}
              {mensaje && <p className="cms-comercial__mensaje" role="status">{mensaje}</p>}
            </form>
          </section>
        )}
      </Contenedor>
    </main>
  )
}

export default function ContenidoComercial() {
  const { puede, sesion } = useAuth()
  if (!puede('SuperAdmin')) return <Navigate to="/admin" replace />
  return <PanelContenidoComercial key={sesion.token} />
}
