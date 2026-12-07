import type { CreateDocumentProcessOption } from '../../../../shared/components/create-document/create-document.component';
import { NOMBRE_DOCUMENTO_ACONDICIONAMIENTO } from '../models/acondicionamiento.model';

/** Rutas e ids del proceso «Acondicionamiento de bienes». El id existe en `DEFAULT_PROCESS_TREE` (shared/utils/process-tree.util.ts). */
export const PROCESS_ROUTE = '/procesos/acondicionamiento-bienes';
export const REQUEST_ROUTE = `${PROCESS_ROUTE}/solicitud`;

/** Hoja «Acondicionamiento de bienes» del árbol de procesos: arma las migas de pan. */
export const PROCESS_ID = 'acondicionamiento-bienes';

/** Opción del panel «Crear documento» (shell y botón «Crear documento» de la pantalla de documentos). */
export const CREATE_DOCUMENT_OPTIONS: CreateDocumentProcessOption[] = [
  {
    id: PROCESS_ID,
    label: 'Acondicionamiento de bienes',
    route: REQUEST_ROUTE,
    documents: [NOMBRE_DOCUMENTO_ACONDICIONAMIENTO],
    documentOptions: [{ label: NOMBRE_DOCUMENTO_ACONDICIONAMIENTO, route: REQUEST_ROUTE, actionTypes: ['Creación'] }],
    actionTypes: ['Creación'],
  },
];
