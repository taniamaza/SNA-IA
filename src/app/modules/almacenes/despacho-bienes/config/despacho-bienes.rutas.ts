import type { CreateDocumentProcessOption } from '../../../../shared/components/create-document/create-document.component';
import { NOMBRE_DOCUMENTO_DESPACHO } from '../models/despacho.model';

/** Rutas e ids del proceso «Despacho y entrega de bienes». El id existe en `DEFAULT_PROCESS_TREE` (shared/utils/process-tree.util.ts). */
export const PROCESS_ROUTE = '/procesos/despacho-entrega-bienes';
export const REQUEST_ROUTE = `${PROCESS_ROUTE}/solicitud`;

/** Hoja «Despacho y entrega de bienes» del árbol de procesos: arma las migas de pan. */
export const PROCESS_ID = 'despacho-entrega-bienes';

/** Opción del panel «Crear documento» (shell y botón «Crear documento» de la pantalla de documentos). */
export const CREATE_DOCUMENT_OPTIONS: CreateDocumentProcessOption[] = [
  {
    id: PROCESS_ID,
    label: 'Despacho y entrega de bienes',
    route: REQUEST_ROUTE,
    documents: [NOMBRE_DOCUMENTO_DESPACHO],
    documentOptions: [{ label: NOMBRE_DOCUMENTO_DESPACHO, route: REQUEST_ROUTE, actionTypes: ['Creación'] }],
    actionTypes: ['Creación'],
  },
];
