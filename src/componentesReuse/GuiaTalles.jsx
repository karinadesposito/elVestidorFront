import { useState } from 'react'
import { obtenerGuiaTalles } from '../datos/guiasTalles'
import '../estilosReuse/guiaTalles.css'

function GuiaTalles({ marca, genero, tipo, talles = [] }) {
  const [abierta, setAbierta] = useState(false)
  const guia = obtenerGuiaTalles(marca, genero, tipo)

  if (!guia) return null

  const normalizarTalle = valor => String(valor ?? '').trim().toUpperCase()

  const tallesProducto = new Set(talles.map(normalizarTalle))

  const esEquusTop = guia.columnas[0] === 'Camisa'

  const filasFiltradas = guia.filas.filter(fila =>
    tallesProducto.has(normalizarTalle(fila[0])) ||
    (esEquusTop && tallesProducto.has(normalizarTalle(fila[1])))
  )

  if (filasFiltradas.length === 0) return null

  return (
    <div className="guia-talles">
      <button
        type="button"
        className="guia-talles__boton"
        aria-expanded={abierta}
        onClick={() => setAbierta(anterior => !anterior)}
      >
        Guía de talles
        <span aria-hidden="true">{abierta ? '−' : '+'}</span>
      </button>

      {abierta && (
        <div className="guia-talles__contenido">
          <h3>{guia.titulo}</h3>

          <div className="guia-talles__tabla-contenedor">
            <table className="guia-talles__tabla">
              <thead>
                <tr>
                  {guia.columnas.map(columna => (
                    <th key={columna} scope="col">{columna}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                 {filasFiltradas.map((fila, indice) => (
                  <tr key={indice}>
                    {fila.map((valor, posicion) => (
                      <td key={posicion}>{valor}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="guia-talles__nota">{guia.nota}</p>
        </div>
      )}
    </div>
  )
}

export default GuiaTalles