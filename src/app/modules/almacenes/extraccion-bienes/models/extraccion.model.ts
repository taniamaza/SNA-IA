/**
 * Proceso «Extracción de bienes» (Gestión de Almacenes), con datos de muestra: el responsable de logística arma una
 * solicitud con los pedidos a extraer, el método de extracción y los operarios que atenderán las listas.
 */

export type MetodoExtraccion = 'pedido' | 'agrupada';
/** Al verificar, la solicitud se aprueba automáticamente y se generan las listas de extracción. */
export type EstadoSolicitudExtraccion = 'Elaborado' | 'Aprobado';

export const CODIGO_DOCUMENTO = 'SEB';
export const NOMBRE_DOCUMENTO = 'Solicitud de Extracción de bienes';

export interface PedidoExtraccion {
  codigo: string;
  tipo: string;
  prioridad: string;
  destinos: number;
  bienes: number;
  /** Volumen en m³. */
  volumen: number;
  /** Peso en kg. */
  peso: number;
  fecha: string;
}

export interface OperarioExtraccion {
  codigo: string;
  nombre: string;
}

export interface SolicitudExtraccion {
  id: string;
  numero: string;
  estado: EstadoSolicitudExtraccion;
  fecha: string;
  entidad: string;
  pedidos: string[];
  metodo: MetodoExtraccion;
  politica: string;
  cartonizacion: 'si' | 'no';
  operarios: string[];
}

const TIPOS_PEDIDO = [
  { tipo: 'Regular', sigla: 'R', origen: 'PAA' },
  { tipo: 'Devolución', sigla: 'D', origen: 'PAA' },
  { tipo: 'Rechazo', sigla: 'R', origen: 'OS' },
  { tipo: 'Regular', sigla: 'R', origen: 'OC' },
];
const PRIORIDADES_PEDIDO = ['Urgente', 'Alta', 'Media', 'Baja'];

/** Pedidos de muestra determinísticos, para probar la búsqueda y la paginación del panel «Seleccionar pedidos». */
function generarPedidosMuestra(cantidad: number, desde = 4): PedidoExtraccion[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const n = i + desde;
    const t = TIPOS_PEDIDO[i % TIPOS_PEDIDO.length];
    return {
      codigo: `2026-${t.origen}-${t.sigla}-${String(n).padStart(3, '0')}`,
      tipo: t.tipo,
      prioridad: PRIORIDADES_PEDIDO[(i * 3) % PRIORIDADES_PEDIDO.length],
      destinos: (i % 3) + 1,
      bienes: (i % 7) + 1,
      volumen: Math.round((0.1 + ((i * 37) % 90) / 100) * 100) / 100,
      peso: 5 + ((i * 11) % 60),
      fecha: `${String(1 + (i % 28)).padStart(2, '0')}/05/2026`,
    };
  });
}

export const PEDIDOS_MUESTRA: PedidoExtraccion[] = [
  { codigo: '2026-PAA-R-003', tipo: 'Regular', prioridad: 'Urgente', destinos: 2, bienes: 3, volumen: 0.63, peso: 23, fecha: '13/05/2026' },
  { codigo: '2026-PAA-R-002', tipo: 'Regular', prioridad: 'Alta', destinos: 1, bienes: 2, volumen: 0.42, peso: 18, fecha: '13/05/2026' },
  { codigo: '2026-PAA-D-002', tipo: 'Devolución', prioridad: 'Media', destinos: 1, bienes: 2, volumen: 0.3, peso: 12, fecha: '13/05/2026' },
  { codigo: '2026-OS-R-002', tipo: 'Rechazo', prioridad: 'Baja', destinos: 1, bienes: 1, volumen: 0.1, peso: 5, fecha: '13/05/2026' },
  ...generarPedidosMuestra(96),
];

/** Pedidos de las listas de los registros ya generados (códigos aparte de los que se pueden elegir al crear). */
export const PEDIDOS_REGISTROS: PedidoExtraccion[] = generarPedidosMuestra(110, 200);

export const pedidoPorCodigo = (codigo: string): PedidoExtraccion | undefined =>
  PEDIDOS_MUESTRA.find((p) => p.codigo === codigo) ?? PEDIDOS_REGISTROS.find((p) => p.codigo === codigo);

export const OPERARIOS_MUESTRA: OperarioExtraccion[] = [
  { codigo: 'OP-001', nombre: 'Argandoña Vásquez, Gianmarco' },
  { codigo: 'OP-002', nombre: 'Pérez Saravia, José Alberto' },
  { codigo: 'OP-003', nombre: 'Martínez Quispe, Carlos Martín' },
  { codigo: 'OP-004', nombre: 'Fernández Solís, Carlos Felipe' },
];

/** Operarios que se pueden elegir al reasignar: los de la creación y dos más. */
export const OPERARIOS_REASIGNACION: OperarioExtraccion[] = [
  ...OPERARIOS_MUESTRA,
  { codigo: 'OP-005', nombre: 'Quispe Ramos, Juan Carlos' },
  { codigo: 'OP-006', nombre: 'Torres Vega, Marco Antonio' },
];

export const POLITICAS_INVENTARIO = [
  { value: 'PEPS', label: 'PEPS (Primero en entrar, primero en salir)' },
  { value: 'FEFO', label: 'FEFO (primero en vencer, primero en salir)' },
  { value: 'OTRA', label: '[Otra política por definir]' },
];

/** LPN según la cartonización: sin cartonización son «LPN ciegos»; con cartonización, «LPN generados». */
export const etiquetaLpn = (cartonizacion: string): string =>
  cartonizacion === 'no' ? 'LPN ciegos' : cartonizacion === 'si' ? 'LPN generados' : '';

export const OPCIONES_METODO = [
  { label: 'Extracción por pedido', value: 'pedido' },
  { label: 'Extracción agrupada por bienes', value: 'agrupada' },
];

export const OPCIONES_CARTONIZACION = [
  { label: 'Con cartonización', value: 'si' },
  { label: 'Sin cartonización', value: 'no' },
];

export const ETIQUETA_METODO: Record<MetodoExtraccion, string> = {
  pedido: 'Extracción por pedido',
  agrupada: 'Extracción agrupada por bienes',
};

/** Volumen o peso con dos decimales y coma de millares, como en el diseño (`1.10 m³`). */
/** Separador de miles con espacio (1 250). */
export const formatoMiles = (valor: number): string => Math.round(valor).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Dos decimales y miles con espacio (1 250.00). */
export const formatoNumero = (valor: number): string => {
  const [entero, decimales] = valor.toFixed(2).split('.');
  return `${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${decimales}`;
};

const SEMILLA_ENTIDAD = 'Dirección General de Abastecimiento';
export const ENTE_RECTOR = SEMILLA_ENTIDAD;

/** Solicitudes de ejemplo que se ven al entrar la primera vez. */
export const SOLICITUDES_MUESTRA: SolicitudExtraccion[] = [
  {
    id: 'seb-0001',
    numero: 'SEB-00001-2026-MEF-DGA',
    estado: 'Aprobado',
    fecha: '12/05/2026',
    entidad: '0001 - Ministerio de Economía y Finanzas',
    pedidos: ['2026-PAA-D-002', '2026-OS-R-002'],
    metodo: 'agrupada',
    politica: 'PEPS',
    cartonizacion: 'no',
    operarios: ['OP-002'],
  },
  {
    id: 'seb-0002',
    numero: 'SEB-00002-2026-MEF-DGA',
    estado: 'Elaborado',
    fecha: '13/05/2026',
    entidad: '0001 - Ministerio de Economía y Finanzas',
    pedidos: ['2026-PAA-R-002'],
    metodo: 'pedido',
    politica: 'FEFO',
    cartonizacion: 'si',
    operarios: ['OP-001'],
  },
];

export type EstadoRegistroExtraccion = 'Registrado' | 'En proceso' | 'Finalizado';

/** Lista de extracción de un registro: un operario y los pedidos que extrae. */
export interface ListaExtraccion {
  le: string;
  operario: string;
  pedidos: string[];
}

/** Registro de una extracción ya generada: lo que lista la pestaña «Registros». */
export interface RegistroExtraccion {
  numero: string;
  tipo: 'Regular' | 'Devolución';
  cartonizacion: 'Sí' | 'No';
  metodo: MetodoExtraccion;
  politica: string;
  listas: ListaExtraccion[];
  pedidos: number;
  bienes: number;
  operarios: number;
  avance: number;
  fecha: string;
  estado: EstadoRegistroExtraccion;
}

/** Estado de cada lista de extracción en la pestaña Registros. */
export type EstadoListaExtraccion = 'Recibido' | 'Asignado' | 'Liberado';

/** La lista toma el estado de su registro: registrado → Recibido, en proceso → Asignado, finalizado → Liberado. */
export const ESTADO_LISTA: Record<EstadoRegistroExtraccion, EstadoListaExtraccion> = {
  Registrado: 'Recibido',
  'En proceso': 'Asignado',
  Finalizado: 'Liberado',
};

/** Solo los registros que aún no terminaron se pueden reasignar. */
export const ESTADOS_REASIGNABLES: EstadoRegistroExtraccion[] = ['Registrado', 'En proceso'];

/** Totales de la fila a partir de sus listas. */
export const conTotales = (r: Omit<RegistroExtraccion, 'pedidos' | 'bienes' | 'operarios'>): RegistroExtraccion => {
  const pedidos = r.listas.flatMap((l) => l.pedidos);
  return {
    ...r,
    pedidos: pedidos.length,
    bienes: pedidos.reduce((s, c) => s + (pedidoPorCodigo(c)?.bienes ?? 0), 0),
    operarios: r.listas.length,
  };
};

let siguientePedido = 0;
let siguienteLe = 1;
/** Listas de muestra: 10 pedidos por operario, con códigos LE correlativos. */
const listasMuestra = (operarios: string[]): ListaExtraccion[] =>
  operarios.map((operario) => {
    const pedidos = PEDIDOS_REGISTROS.slice(siguientePedido, siguientePedido + 10).map((p) => p.codigo);
    siguientePedido += 10;
    return { le: `LE-2026-A-${String(siguienteLe++).padStart(3, '0')}`, operario, pedidos };
  });

const registro = (
  numero: string,
  tipo: RegistroExtraccion['tipo'],
  cartonizacion: RegistroExtraccion['cartonizacion'],
  operarios: string[],
  avance: number,
  fecha: string,
  estado: EstadoRegistroExtraccion,
): RegistroExtraccion =>
  conTotales({ numero, tipo, cartonizacion, metodo: 'pedido', politica: 'PEPS', listas: listasMuestra(operarios), avance, fecha, estado });

export const REGISTROS_MUESTRA: RegistroExtraccion[] = [
  registro('2026-EXTR-A-001', 'Regular', 'No', ['OP-001', 'OP-002'], 100, '15/05/2026', 'Finalizado'),
  registro('2026-EXTR-A-002', 'Regular', 'Sí', ['OP-003'], 0, '16/05/2026', 'En proceso'),
  registro('2026-EXTR-A-003', 'Regular', 'Sí', ['OP-001', 'OP-004'], 0, '16/05/2026', 'En proceso'),
  registro('2026-EXTR-A-004', 'Devolución', 'No', ['OP-002', 'OP-003'], 50, '17/05/2026', 'En proceso'),
  registro('2026-EXTR-A-005', 'Regular', 'Sí', ['OP-003', 'OP-004'], 0, '18/05/2026', 'En proceso'),
  registro('2026-EXTR-A-006', 'Regular', 'Sí', ['OP-001', 'OP-002'], 0, '18/05/2026', 'Registrado'),
];

/** Lista de extracción con el registro al que pertenece: una modificación puede abarcar varios registros. */
export interface ListaModificacion extends ListaExtraccion {
  registro: string;
}

/** Criterios de modificación del documento (sección «Criterio de modificación»). */
export const TIPOS_MODIFICACION = [{ label: 'Reasignación de operario', value: 'reasignacion' }];

/** Documento de modificación: reasigna los operarios de las listas de uno o varios registros. */
export interface ModificacionExtraccion {
  id: string;
  numero: string;
  /** Registros incluidos en el documento (el primero es desde el que se abrió). */
  registros: string[];
  estado: EstadoSolicitudExtraccion;
  fecha: string;
  entidad: string;
  /** Las listas de los registros cuando se abrió la modificación: con ellas se sabe qué cambió. */
  originales: ListaModificacion[];
  /** Pedido → operario al que se reasigna. Las listas no se separan hasta verificar. */
  reasignaciones: Record<string, string>;
  /** Listas que resultan de aplicar las reasignaciones: son las que quedan al aprobar. */
  listas: ListaModificacion[];
}

/** Listas de un registro con el número del registro. */
export const listasDeRegistro = (r: RegistroExtraccion): ListaModificacion[] => r.listas.map((l) => ({ ...l, registro: r.numero }));

/** Aplica las reasignaciones registro por registro: un pedido solo pasa a otra lista de su mismo registro. */
export const aplicarReasignacionesPorRegistro = (
  originales: ListaModificacion[],
  reasignaciones: Record<string, string>,
): ListaModificacion[] =>
  [...new Set(originales.map((l) => l.registro))].flatMap((registro) =>
    aplicarReasignaciones(
      originales.filter((l) => l.registro === registro),
      reasignaciones,
    ).map((l) => ({ ...l, registro })),
  );

/**
 * Arma las listas finales: cada pedido reasignado sale de su lista y va a la del operario nuevo (si ese operario ya
 * tiene lista, se suma a ella; si no, se arma una nueva sin código). Las listas que quedan vacías desaparecen.
 */
export const aplicarReasignaciones = (originales: ListaExtraccion[], reasignaciones: Record<string, string>): ListaExtraccion[] => {
  const listas = originales.map((l) => ({ ...l, pedidos: l.pedidos.filter((p) => !reasignaciones[p] || reasignaciones[p] === l.operario) }));
  for (const l of originales) {
    for (const pedido of l.pedidos) {
      const destino = reasignaciones[pedido];
      if (!destino || destino === l.operario) continue;
      const lista = listas.find((x) => x.operario === destino);
      if (lista) lista.pedidos.push(pedido);
      else listas.push({ le: '', operario: destino, pedidos: [pedido] });
    }
  }
  return listas.filter((l) => l.pedidos.length > 0);
};

/** Mismo código, operario y pedidos: la lista no cambió y conserva su código LE al aprobar. */
export const mismaLista = (a: ListaExtraccion, originales: ListaExtraccion[]): boolean => {
  const b = originales.find((o) => o.le === a.le);
  return !!a.le && !!b && a.operario === b.operario && a.pedidos.length === b.pedidos.length && a.pedidos.every((p) => b.pedidos.includes(p));
};
