// Convertir únicamente los campos editables de los formularios al input de GraphQL.
// El backend mantiene la validación definitiva de todos los valores.
function entero(valor, minimo, maximo, etiqueta) {
  const texto = String(valor ?? '').trim()
  if (!/^\d+$/.test(texto)) throw new Error(`Ingresá ${etiqueta} como un número entero.`)
  const n = Number(texto)
  if (!Number.isSafeInteger(n) || n < minimo || n > maximo) {
    throw new Error(`${etiqueta} debe estar entre ${minimo} y ${maximo}.`)
  }
  return n
}

export function prepararPesosPaqueteria(pesos, valores) {
  const input = []
  for (const tipo of pesos) {
    const texto = String(valores[tipo.tipoProductoId] ?? '').trim()
    if (!texto && tipo.pesoGramos == null) continue
    const pesoGramos = entero(texto, 1, 25000, `el peso de ${tipo.nombre}`)
    if (pesoGramos !== tipo.pesoGramos) input.push({ tipoProductoId: tipo.tipoProductoId, pesoGramos })
  }
  return input
}

export function prepararEmbalajesPaqueteria(embalajes) {
  const codigos = ['chico', 'mediano', 'grande']
  if (embalajes.length !== 3 || codigos.some(c => embalajes.filter(e => e.codigo === c).length !== 1)) {
    throw new Error('Se necesitan los tres embalajes: chico, mediano y grande.')
  }
  const input = codigos.map(codigo => {
    const e = embalajes.find(fila => fila.codigo === codigo)
    return {
      codigo,
      altoCm: entero(e.altoCm, 1, 150, 'el alto'),
      anchoCm: entero(e.anchoCm, 1, 150, 'el ancho'),
      largoCm: entero(e.largoCm, 1, 150, 'el largo'),
      pesoEmbalajeGramos: entero(e.pesoEmbalajeGramos, 0, 24999, 'el peso de la bolsa'),
      maximoPrendasGramos: codigo === 'grande' ? null : entero(e.maximoPrendasGramos, 1, 25000, 'el límite de prendas'),
    }
  })
  if (input[0].maximoPrendasGramos >= input[1].maximoPrendasGramos) {
    throw new Error('El límite del embalaje chico debe ser inferior al del mediano.')
  }
  if (input.slice(0, 2).some(e => e.maximoPrendasGramos + e.pesoEmbalajeGramos > 25000) ||
      input[1].maximoPrendasGramos + 1 + input[2].pesoEmbalajeGramos > 25000) {
    throw new Error('Revisá los límites de los embalajes: el peso total del envío no puede superar 25.000 g.')
  }
  return input
}
