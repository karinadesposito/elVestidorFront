const TIPOS_TOP = [
  'remera',
  'camisa',
  'polo',
  'top',
  'sweater',
  'buzo',
  'campera',
]

const TIPOS_BOTTOM = [
  'jean',
  'pantalon',
  'bermuda',
  'falda',
]

const notaEquus =
  'Medidas orientativas en cm, pueden variar levemente según la prenda. Si estás entre dos talles, elegí el mayor.'

const notaLevis =
  'Medidas corporales orientativas en cm según la guía oficial de Levi’s Argentina.'

const guiasTalles = {
  equus: {
    hombre: {
      top: {
        titulo: 'EQUUS — Prendas superiores',
        columnas: ['Camisa', 'Remera / Chomba', 'Cuello', 'Hombros', 'Pecho', 'Cintura'],
        filas: [
          [38, 'S', 38, 44, 95, 80],
          [40, 'M', 40, 46, 100, 88],
          [42, 'L', 42, 48, 105, 96],
          [44, 'XL', 44, 50, 110, 104],
          [46, 'XXL', 46, 52, 115, 112],
        ],
        nota: notaEquus,
      },
      bottom: {
        titulo: 'EQUUS — Prendas inferiores',
        columnas: ['Talle', 'Cintura', 'Cadera'],
        filas: [
          [40, 80, 100],
          [42, 84, 104],
          [44, 88, 108],
          [46, 92, 112],
          [48, 96, 116],
        ],
        nota: notaEquus,
      },
    },
  },
  levis: {
    hombre: {
      top: {
        titulo: 'Levi’s — Hombre — Prendas superiores',
        columnas: ['Talle', 'Cuello', 'Pecho', 'Cintura', 'Cadera'],
        filas: [
          ['XS', '37.4 - 37.7', '81.3 - 86.4', '66 - 71.1', '81.3 - 86.4'],
          ['S', '38.1 - 38.7', '88.9 - 94', '73.7 - 78.7', '89 - 94'],
          ['M', '39 - 40', '96.5 - 101.6', '81.3 - 86.4', '96.5 - 101.6'],
          ['L', '40.9 - 41.9', '104.1 - 109.2', '88.9 - 94', '104.1 - 109.2'],
          ['XL', '42.8 - 43.8', '111.8 - 116.8', '96.5 - 101.6', '111.8 - 116.8'],
          ['XXL', '44.7 - 45.7', '119.4 - 124.5', '104.1 - 109.2', '119.4 - 124.5'],
        ],
        nota: notaLevis,
      },
      bottom: {
        titulo: 'Levi’s — Hombre — Prendas inferiores',
        columnas: ['Talle', 'Cintura', 'Cadera', 'Muslo'],
        filas: [
          [26, '67.3 - 68.5', '81.2 - 82.5', '51.25 - 52.5'],
          [27, '69.8 - 71.1', '83.7 - 85', '52.5 - 53.75'],
          [28, '72.3 - 73.6', '86.2 - 87.5', '53.75 - 55'],
          [29, '74.9 - 76.2', '88.7 - 90', '55 - 56.25'],
          [30, '77.4 - 78.7', '91.2 - 92.5', '56.25 - 57.5'],
          [31, '80 - 81.2', '93.7 - 95', '57.5 - 58.75'],
          [32, '82.5 - 83.8', '96.2 - 97.5', '58.75 - 60'],
          [33, '85 - 86.3', '98.7 - 100', '57.5 - 61.25'],
          [34, '87.6 - 88.9', '101 - 102.5', '60 - 62.5'],
          [35, '90.1 - 91.4', '103 - 105', '62.5 - 65'],
          [36, '92.7 - 95.2', '106 - 108.7', '65 - 67.5'],
          [38, '97.7 - 100', '111 - 113.7', '67.5 - 70'],
          [40, '102 - 105', '116 - 118.7', '68 - 70'],
          [42, '107 - 110', '121 - 123.7', '70 - 72.5'],
        ],
        nota: notaLevis,
      },
    },
    mujer: {
      top: {
        titulo: 'Levi’s — Mujer — Prendas superiores',
        columnas: ['Talle', 'Pecho', 'Cintura', 'Cadera'],
        filas: [
          ['XS', 84, 66, 91],
          ['S', 89, 71, 97],
          ['M', 94, 76, 102],
          ['L', 100, 83, 108],
          ['XL', 108, 90, 116],
        ],
        nota: notaLevis,
      },
      bottom: {
        titulo: 'Levi’s — Mujer — Prendas inferiores',
        columnas: ['Talle', 'Cintura', 'Cadera'],
        filas: [
          [24, 64, 86],
          [25, 66, 89],
          [26, 69, 91.5],
          [27, 72, 94],
          [28, 74, 96.5],
          [29, 77, 99],
          [30, 79, 101],
          [31, 83, 105],
          [32, 87, 109],
          [33, 90, 113],
          [34, 96, 118],
        ],
        nota: notaLevis,
      },
    },
  },
}

function normalizar(valor = '') {
  return String(valor ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
}

export function obtenerGuiaTalles(marca, genero, tipo) {
  const marcaNormalizada = normalizar(marca)
  const generoNormalizado = normalizar(genero)
  const tipoNormalizado = normalizar(tipo)

  const grupo = TIPOS_TOP.includes(tipoNormalizado)
    ? 'top'
    : TIPOS_BOTTOM.includes(tipoNormalizado)
      ? 'bottom'
      : null

  if (!grupo) return null

  return guiasTalles[marcaNormalizada]?.[generoNormalizado]?.[grupo] ?? null
}