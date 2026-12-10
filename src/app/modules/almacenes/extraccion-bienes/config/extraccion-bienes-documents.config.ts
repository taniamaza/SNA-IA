import { ESTADO } from '../../../../core/models/documento.model';
import type { DocumentsRecordsColumn, DocumentsRecordsConfig, DocumentsRecordsFilterOption, DocumentsRecordsRowAction } from '../../../../shared/types/documents-records.types';
import { buildProcessBreadcrumbs } from '../../../../shared/utils/breadcrumbs.util';
import { CREATE_DOCUMENT_OPTIONS, PROCESS_ID, PROCESS_ROUTE, REQUEST_ROUTE } from './extraccion-bienes.rutas';

/**
 * Configuración de «Documentos y registros» de Extracción de bienes. La pantalla completa la pinta
 * `siaf-documents-records-page`: aquí solo se dice qué columnas, filtros y opciones tiene.
 */

const documentColumns: DocumentsRecordsColumn[] = [
  { key: 'document', label: 'Documento', visibility: 'visible', group: 'default', widthClass: 'w-[320px]', kind: 'document-link' },
  { key: 'number', label: 'Número', visibility: 'visible', group: 'default', widthClass: 'w-[220px]' },
  { key: 'actionType', label: 'Tipo de acción', visibility: 'visible', group: 'default', widthClass: 'w-[140px]' },
  { key: 'status', label: 'Estado', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', kind: 'flow-status' },
  { key: 'system', label: 'Sistema', visibility: 'visible', group: 'default', widthClass: 'w-[150px]' },
  { key: 'date', label: 'Fecha de registro', visibility: 'visible', group: 'default', widthClass: 'w-[140px]' },
  { key: 'entity', label: 'Entidad', visibility: 'visible', group: 'default', widthClass: 'w-[280px]' },
];

/** Registros: una fila por lista de extracción, con los encabezados agrupados del diseño. */
const recordColumns: DocumentsRecordsColumn[] = [
  { key: 'le', label: 'Lista de extracción', visibility: 'visible', group: 'default', widthClass: 'w-[180px]', headerGroup: 'Registro' },
  {
    key: 'estadoLista',
    label: 'Estado',
    visibility: 'visible',
    group: 'default',
    widthClass: 'w-[120px]',
    kind: 'tag',
    tagTones: { Liberado: 'info' },
    headerGroup: 'Registro',
  },
  { key: 'metodo', label: 'Método', visibility: 'visible', group: 'default', widthClass: 'w-[180px]', headerGroup: 'Método de extracción' },
  { key: 'politica', label: 'Política de inventario', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', headerGroup: 'Método de extracción' },
  { key: 'cartonizacion', label: 'Cartonización', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', headerGroup: 'Método de extracción' },
  { key: 'lpn', label: 'LPN', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', headerGroup: 'Método de extracción' },
  { key: 'codigo', label: 'Código', visibility: 'visible', group: 'default', widthClass: 'w-[100px]', headerGroup: 'Asignación' },
  { key: 'operario', label: 'Operario', visibility: 'visible', group: 'default', widthClass: 'w-[260px]', headerGroup: 'Asignación' },
  { key: 'pedidos', label: 'Pedidos', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', align: 'center', headerGroup: 'Carga' },
  { key: 'bienes', label: 'Bienes', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', align: 'center', headerGroup: 'Carga' },
  { key: 'volumen', label: 'Volumen', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', align: 'center', headerGroup: 'Carga' },
  { key: 'peso', label: 'Peso', visibility: 'visible', group: 'default', widthClass: 'w-[120px]', align: 'center', headerGroup: 'Carga' },
];

/** Acciones de cada lista: reasignar, historial y, en los tres puntos, las confirmaciones. */
export const ACCIONES_REGISTRO: DocumentsRecordsRowAction[] = [
  { value: 'reasignar', label: 'Reasignar', icon: 'change_circle' },
  { value: 'historial', label: 'Ver historial', icon: 'history', opensHistory: true },
  {
    value: 'mas',
    label: 'Más opciones',
    icon: 'more_vert',
    options: [
      { value: 'confirmar-lista', label: 'Confirmar lista de extracción' },
      { value: 'confirmar-clasificacion', label: 'Confirmar clasificación' },
    ],
  },
];

const filterCampoOptions: DocumentsRecordsFilterOption[] = [
  { label: 'Documento', value: 'document' },
  { label: 'Número', value: 'number' },
  { label: 'Tipo de acción', value: 'actionType' },
  { label: 'Estado', value: 'status' },
  { label: 'Entidad', value: 'entity' },
];

const filterValorOptions: DocumentsRecordsFilterOption[] = [
  { label: ESTADO.ELABORADO, value: ESTADO.ELABORADO },
  { label: ESTADO.APROBADO, value: ESTADO.APROBADO },
  { label: 'Creación', value: 'Creación' },
  { label: 'Modificación', value: 'Modificación' },
];

export const EXTRACCION_BIENES_DOCUMENTS_CONFIG: DocumentsRecordsConfig = {
  title: 'Extracción de bienes',
  processId: PROCESS_ID,
  defaultRequestRoute: REQUEST_ROUTE,
  createDocumentOptions: CREATE_DOCUMENT_OPTIONS,
  breadcrumbs: buildProcessBreadcrumbs(PROCESS_ID, PROCESS_ROUTE),
  // Las filas salen del almacén de solicitudes (`ExtraccionStore`), no de esta configuración.
  documentRows: [],
  recordRows: [],
  documentColumns,
  recordColumns,
  documentTableMinWidthClass: 'min-w-[1300px]',
  recordTableMinWidthClass: 'min-w-[1720px]',
  recordRowActions: ACCIONES_REGISTRO,
  recordTrackKey: 'recordId',
  recordHistoryDocumentLabel: 'Solicitud de Extracción de bienes',
  statusFilterOptions: [ESTADO.ELABORADO, ESTADO.APROBADO],
  actionTypeFilterOptions: ['Creación', 'Modificación'],
  filterCampoOptions,
  filterValorOptions,
  fieldsMenuOptions: [{ label: 'Documento' }, { label: 'Tipo de acción' }, { label: 'Estado' }, { label: 'Fecha de registro' }, { label: 'Entidad' }],
};
