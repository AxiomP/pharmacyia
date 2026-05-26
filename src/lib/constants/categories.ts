// Categorias de produtos definidas pelo cliente
export const PRODUCT_CATEGORIES = {
  RX: {
    value: 'RX',
    label: 'RX - Medicamento Original',
    color: 'bg-blue-900 text-white', // azul escuro
  },
  GX: {
    value: 'GX',
    label: 'GX - Genérico',
    color: 'bg-blue-600 text-white', // azul médio
  },
  HB: {
    value: 'HB',
    label: 'HB - Higiene/Beleza',
    color: 'bg-blue-400 text-white', // azul claro
  },
  SIMILAR: {
    value: 'SIMILAR',
    label: 'SIMILAR - Medicamento Similar',
    color: 'bg-blue-200 text-gray-800', // azul claro mais suave
  },
} as const

export type ProductCategory = keyof typeof PRODUCT_CATEGORIES

export const CATEGORY_OPTIONS = Object.values(PRODUCT_CATEGORIES)
