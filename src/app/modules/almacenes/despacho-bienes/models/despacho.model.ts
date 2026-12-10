/** Datos de muestra del formulario «Registro de despacho» (sin backend). */
import { OPERARIOS_DISPONIBLES, PEDIDOS_EXTRAIDOS, PedidoExtraido } from '../../acondicionamiento-bienes/models/acondicionamiento.model';

export const NOMBRE_DOCUMENTO_DESPACHO = 'Registro de despacho';

export type EstadoPedidoDespacho = 'Extraído' | 'Acondicionado';

/** Pedido que se puede despachar: el detalle (destinos y bienes) más la placa y el estado. */
export interface PedidoDespacho extends PedidoExtraido {
  placa: string;
  estado: EstadoPedidoDespacho;
}

const pedido = (codigo: string, prioridad: string, fecha: string, placa: string, estado: EstadoPedidoDespacho): PedidoDespacho => {
  const base = PEDIDOS_EXTRAIDOS.find((p) => p.codigo === codigo)!;
  // El 2026-PAA-R-003 se despacha solo con sus 3 bienes acondicionados.
  const destinos =
    codigo === '2026-PAA-R-003' ? base.destinos.map((d) => ({ ...d, bienes: d.bienes.filter((b) => b.acondicionar) })) : base.destinos;
  return { ...base, tipo: 'Regular', prioridad, fecha, destinos, placa, estado };
};

export const PEDIDOS_DESPACHO: PedidoDespacho[] = [
  pedido('2026-PAA-R-003', 'Urgente', '16/05/2026', 'T4A-892', 'Extraído'),
  pedido('2026-PAA-R-002', 'Alta', '16/05/2026', '', 'Acondicionado'),
  pedido('2026-PAA-D-002', 'Media', '18/05/2026', 'A4A-272', 'Acondicionado'),
  pedido('2026-OS-R-002', 'Media', '17/05/2026', '', 'Extraído'),
];

export interface OperarioDespacho {
  codigo: string;
  nombre: string;
  lider: boolean;
}

export const OPERARIOS_DESPACHO = OPERARIOS_DISPONIBLES;

/** Datos del panel «Datos de recursos» (despacho con unidad de transporte). */
export interface RecursosDespacho {
  tipoDocumento: string;
  numeroDocumento: string;
  conductor: string;
  licencia: string;
  ruc: string;
  razonSocial: string;
  puerta: string;
  muelle: string;
  placa: string;
  capacidad: string;
  operarios: OperarioDespacho[];
}

export const TIPOS_DOCUMENTO_CONDUCTOR = ['DNI', 'Carné de extranjería', 'Pasaporte'].map((v) => ({ label: v, value: v }));
export const PUERTAS = ['Puerta 1', 'Puerta 2', 'Puerta 3'].map((v) => ({ label: v, value: v }));
export const MUELLES = ['Muelle A', 'Muelle B', 'Muelle C'].map((v) => ({ label: v, value: v }));

/** Simula la consulta de identidad: con un número completo devuelve un nombre de muestra. */
export const consultarConductor = (tipo: string, numero: string): string =>
  tipo && (tipo === 'DNI' ? /^\d{8}$/ : /^[A-Za-z0-9]{8,12}$/).test(numero) ? 'Quispe Huamán, Juan Carlos' : '';

/** Simula la consulta del RUC: con 11 dígitos devuelve una razón social de muestra. */
export const consultarRazonSocial = (ruc: string): string => (/^\d{11}$/.test(ruc) ? 'Transportes de Carga del Centro S.A.C.' : '');
