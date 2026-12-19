export type Page<T> = {
  entities: T[]
  pageNumber: number
  pageSize: number
  total: number
}

export type Lot = {
  id: string
  auctionId: string
  unitId: string
  status: string
  startingPrice: number
  minimumIncrement: number
  closesAt: string
  currentBid: number | null
  photos?: { slot: string; url: string | null }[]
}

export type Auction = {
  id: string
  name: string
  status: string
  startsAt: string
  closesAt: string
}

export type Me = {
  id: string
  email: string
  role: string
  status: string
  active: boolean
  emailVerified: boolean
}

export type Bid = {
  id: string
  amount: number
  placedAt: string
  voided: boolean
}

export type Onboarding = {
  id: string
  userId?: string
  folio: string
  role: string
  status: string
  nombreCompleto: string
  rfc: string
  curp: string
  clabe: string | null
  regimenFiscal?: string | null
  depositReference: string | null
  depositAmount: string | null
  clabeDestino: string | null
  montoMxn: number | null
  referenciaUnica: string | null
  depositProofSubmitted?: boolean
  version: number
  active: boolean
}

export type DocumentMeta = {
  id: string
  tipoDocumento: string
  nombreArchivo: string
  sha256Hash: string
  fechaExpiracion: string | null
}

export type ReviewApp = {
  id: string
  userId: string
  folio: string
  role: string
  status: string
  name: string
  email?: string | null
  rfc: string
  curp: string
  clabe?: string | null
  depositReference: string | null
  depositAmount: string | null
  depositProofSubmitted?: boolean
  version: number
  active: boolean
  documents?: DocumentMeta[]
}

export const MEXICAN_LOCATIONS: Record<string, string[]> = {
  Aguascalientes: ['Aguascalientes'],
  'Baja California': ['Mexicali', 'Tijuana', 'Ensenada'],
  'Baja California Sur': ['La Paz', 'Los Cabos'],
  Campeche: ['Campeche', 'Carmen'],
  Chiapas: ['Tuxtla Gutiérrez', 'Tapachula'],
  Chihuahua: ['Chihuahua', 'Juárez'],
  'Ciudad de México': ['Álvaro Obregón', 'Coyoacán', 'Cuauhtémoc', 'Iztapalapa'],
  Coahuila: ['Saltillo', 'Torreón'],
  Colima: ['Colima', 'Manzanillo'],
  Durango: ['Durango', 'Gómez Palacio'],
  Guanajuato: ['Guanajuato', 'León', 'Celaya'],
  Guerrero: ['Chilpancingo', 'Acapulco'],
  Hidalgo: ['Pachuca', 'Tulancingo'],
  Jalisco: ['Guadalajara', 'Zapopan', 'Puerto Vallarta'],
  'Estado de México': ['Toluca', 'Ecatepec', 'Naucalpan'],
  Michoacán: ['Morelia', 'Uruapan'],
  Morelos: ['Cuernavaca', 'Jiutepec'],
  Nayarit: ['Tepic', 'Bahía de Banderas'],
  'Nuevo León': ['Monterrey', 'Guadalupe', 'San Pedro Garza García'],
  Oaxaca: ['Oaxaca de Juárez', 'Salina Cruz'],
  Puebla: ['Puebla', 'Tehuacán'],
  Querétaro: ['Querétaro', 'San Juan del Río'],
  'Quintana Roo': ['Chetumal', 'Benito Juárez'],
  'San Luis Potosí': ['San Luis Potosí', 'Soledad de Graciano Sánchez'],
  Sinaloa: ['Culiacán', 'Mazatlán'],
  Sonora: ['Hermosillo', 'Cajeme'],
  Tabasco: ['Villahermosa', 'Cárdenas'],
  Tamaulipas: ['Ciudad Victoria', 'Reynosa', 'Tampico'],
  Tlaxcala: ['Tlaxcala', 'Apizaco'],
  Veracruz: ['Xalapa', 'Veracruz', 'Coatzacoalcos'],
  Yucatán: ['Mérida', 'Valladolid'],
  Zacatecas: ['Zacatecas', 'Fresnillo'],
}

export const TAX_REGIMES: ReadonlyArray<readonly [string, string]> = [
  ['601', 'General de Ley Personas Morales'],
  ['603', 'Personas Morales con Fines no Lucrativos'],
  ['605', 'Sueldos y Salarios'],
  ['606', 'Arrendamiento'],
  ['612', 'Personas Físicas con Actividades Empresariales'],
  ['626', 'Régimen Simplificado de Confianza'],
]

export const money = (n = 0): string =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(n)

export const formatDate = (v: string): string =>
  new Date(v).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

const STATUS_LABELS: Record<string, string> = {
  ENVIADO: 'Enviado',
  EN_REVISION: 'En revisión',
  EN_REVISION_KYC: 'En revisión',
  DEVUELTO_DATOS_FALTANTES: 'Correcciones solicitadas',
  DEVUELTO_POR_DATOS_FALTANTES: 'Devuelto para completar datos',
  APROBADO: 'Aprobado',
  VERIFICADO: 'Verificado',
  ACTIVO: 'Activo',
  RECHAZADO: 'Rechazado',
  EN_CURSO: 'En curso',
  BORRADOR: 'Borrador',
  PENDIENTE_PAGO: 'Pendiente de pago',
  PENDIENTE_CFDI_VENDEDOR: 'Pendiente de factura',
  LISTA_PARA_DISPERSION: 'Lista para dispersión',
  LIBERADA: 'Liberada',
  CHECK_IN: 'Ingreso registrado',
  ADMINISTRADOR: 'Administrador',
  CONTROLER: 'Control de expedientes',
  MODERADOR: 'Moderador',
  OPERADOR_SUBASTA: 'Operador de subastas',
  CONTADOR: 'Contador',
  RESGUARDO: 'Personal de resguardo',
  VENDEDOR: 'Vendedor',
  COMPRADOR: 'Comprador',
}

export const statusLabel = (value?: string): string =>
  STATUS_LABELS[value ?? ''] ??
  (value ?? '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase())

export const navFor: Record<string, string[]> = {
  CONTROLER: ['Resumen', 'Solicitudes KYC', 'Revisión de unidades', 'Usuarios', 'Configuración'],
  ADMINISTRADOR: ['Resumen', 'Solicitudes KYC', 'Revisión de unidades', 'Usuarios', 'Configuración'],
  MODERADOR: ['Resumen', 'Solicitudes KYC', 'Revisión de unidades'],
  VENDEDOR: ['Resumen', 'Mi solicitud', 'Mis unidades', 'Subastas', 'Tesorería'],
  COMPRADOR: ['Resumen', 'Mi solicitud', 'Vender mi auto', 'Explorar lotes', 'Mis adjudicaciones'],
  CONTADOR: ['Resumen', 'Dispersiones', 'Libro mayor'],
  RESGUARDO: ['Resumen', 'Entregas'],
  OPERADOR_SUBASTA: ['Resumen', 'Subastas'],
}

