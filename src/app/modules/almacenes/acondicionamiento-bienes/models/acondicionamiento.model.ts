/** Datos de muestra del formulario «Acondicionamiento de bienes» (sin backend). */

export const NOMBRE_DOCUMENTO_ACONDICIONAMIENTO = 'Acondicionamiento de bienes';

export interface OperarioAcondicionamiento {
  codigo: string;
  nombre: string;
  lider: boolean;
}

/** Fila de la bandeja: una lista de acondicionamiento o un pedido ya extraído, con sus operarios. */
export interface FilaAcondicionamiento {
  id: string;
  codigo: string;
  /** Operario líder (lista) o tipo de pedido. */
  segundo: string;
  /** Pedido de la lista o prioridad del pedido. */
  tercero: string;
  /** «3 operarios» en los pedidos; vacío en la lista. */
  destino: string;
  bienes: number;
  fecha: string;
  estado: 'En proceso' | 'Extraído';
  tipo: 'lista' | 'pedido';
  operarios: OperarioAcondicionamiento[];
}

const OPERARIOS_LISTA: OperarioAcondicionamiento[] = [
  { codigo: 'OP-001', nombre: 'Argandoña Vásquez, Gianmarco', lider: true },
  { codigo: 'OP-002', nombre: 'Pérez Saravia, José Alberto', lider: false },
];

const OPERARIOS_PEDIDO: OperarioAcondicionamiento[] = [
  ...OPERARIOS_LISTA,
  { codigo: 'OP-003', nombre: 'Martínez Quispe, Carlos Martín', lider: false },
];

/** Operarios que se pueden asignar a un pedido en el panel «Asignar operario». */
export const OPERARIOS_DISPONIBLES: Omit<OperarioAcondicionamiento, 'lider'>[] = [
  { codigo: 'OP-001', nombre: 'Argandoña Vásquez, Gianmarco' },
  { codigo: 'OP-002', nombre: 'Pérez Saravia, José Alberto' },
  { codigo: 'OP-003', nombre: 'Martínez Quispe, Carlos Martín' },
  { codigo: 'OP-004', nombre: 'Fernández Solís, Carlos Felipe' },
];

export const FILAS_ACONDICIONAMIENTO: FilaAcondicionamiento[] = [
  { id: 'lista-1', codigo: '2026-PAA-R-003', segundo: 'Argandoña Vásquez, Gianmarco', tercero: '2026-PAA-R-003', destino: '', bienes: 5, fecha: '', estado: 'En proceso', tipo: 'lista', operarios: OPERARIOS_LISTA },
  { id: 'pedido-1', codigo: '2026-PAA-R-002', segundo: 'Regular', tercero: 'Alta', destino: '3 operarios', bienes: 2, fecha: '13/05/2026', estado: 'Extraído', tipo: 'pedido', operarios: OPERARIOS_PEDIDO },
  { id: 'pedido-2', codigo: '2026-PAA-D-002', segundo: 'Devolución', tercero: 'Media', destino: '3 operarios', bienes: 2, fecha: '13/05/2026', estado: 'Extraído', tipo: 'pedido', operarios: OPERARIOS_PEDIDO },
  { id: 'pedido-3', codigo: '2026-OS-R-002', segundo: 'Rechazo', tercero: 'Baja', destino: '3 operarios', bienes: 1, fecha: '13/05/2026', estado: 'Extraído', tipo: 'pedido', operarios: OPERARIOS_PEDIDO },
];

export interface BienPedido {
  codigo: string;
  descripcion: string;
  cantidad: string;
  acondicionar: boolean;
}

export interface DestinoPedido {
  codigo: string;
  zona: string;
  nombre: string;
  bienes: BienPedido[];
}

/** Pedido ya extraído que se puede elegir en el panel «Seleccionar pedido», con su detalle. */
export interface PedidoExtraido {
  codigo: string;
  tipo: string;
  prioridad: string;
  fecha: string;
  volumen: number;
  peso: number;
  destinos: DestinoPedido[];
}

export const porAcondicionar = (bienes: BienPedido[]): number => bienes.filter((b) => b.acondicionar).length;
export const bienesDe = (p: PedidoExtraido): BienPedido[] => p.destinos.flatMap((d) => d.bienes);

const bien = (codigo: string, descripcion: string, cantidad: number, acondicionar: boolean): BienPedido => ({
  codigo,
  descripcion,
  cantidad: `${cantidad} UND`,
  acondicionar,
});

const LOAYZA = { codigo: 'ENT-00321', zona: 'Lima Centro', nombre: 'Hospital Nacional Arzobispo Loayza' };
const VENTANILLA = { codigo: 'ENT-00324', zona: 'Callao', nombre: 'Gobierno Regional del Callao - Hospital de Ventanilla' };

export const PEDIDOS_EXTRAIDOS: PedidoExtraido[] = [
  {
    codigo: '2026-PAA-R-003', tipo: 'Regular', prioridad: 'Urgente', fecha: '13/05/2026', volumen: 0.63, peso: 23,
    destinos: [
      {
        ...LOAYZA,
        bienes: [
          bien('CUBSO-MED-005', 'OMEPRAZOL 20 MG', 700, true),
          bien('CUBSO-MED-012', 'VENDA ELÁSTICA 4 PULGADAS', 250, false),
          bien('CUBSO-MED-016', 'AGUA DESTILADA INYECTABLE 10 ML', 700, false),
        ],
      },
      { ...VENTANILLA, bienes: [bien('CUBSO-MED-021', 'PARACETAMOL 500 MG', 500, true), bien('CUBSO-MED-034', 'GUANTES QUIRÚRGICOS N° 7', 300, true)] },
    ],
  },
  {
    codigo: '2026-PAA-R-002', tipo: 'Regular', prioridad: 'Alta', fecha: '13/05/2026', volumen: 0.42, peso: 18,
    destinos: [{ ...LOAYZA, bienes: [bien('CUBSO-MED-005', 'OMEPRAZOL 20 MG', 200, true), bien('CUBSO-MED-021', 'PARACETAMOL 500 MG', 100, true)] }],
  },
  {
    codigo: '2026-PAA-D-002', tipo: 'Devolución', prioridad: 'Media', fecha: '13/05/2026', volumen: 0.3, peso: 12,
    destinos: [{ ...VENTANILLA, bienes: [bien('CUBSO-MED-012', 'VENDA ELÁSTICA 4 PULGADAS', 50, true), bien('CUBSO-MED-034', 'GUANTES QUIRÚRGICOS N° 7', 80, false)] }],
  },
  {
    codigo: '2026-OS-R-002', tipo: 'Rechazo', prioridad: 'Baja', fecha: '13/05/2026', volumen: 0.1, peso: 5,
    destinos: [{ ...LOAYZA, bienes: [bien('CUBSO-MED-016', 'AGUA DESTILADA INYECTABLE 10 ML', 120, true)] }],
  },
];
