import { Routes } from '@angular/router';

/** Gestión de Almacenes: Extracción y Acondicionamiento de bienes (Documentos y registros y la solicitud), con datos de muestra. */
export const ALMACENES_ROUTES: Routes = [
  {
    path: 'procesos/extraccion-bienes',
    loadComponent: () =>
      import('./extraccion-bienes/pages/documents/extraccion-bienes-documents.component').then(
        (m) => m.ExtraccionBienesDocumentsComponent,
      ),
  },
  {
    path: 'procesos/extraccion-bienes/solicitud',
    loadComponent: () =>
      import('./extraccion-bienes/pages/solicitud/solicitud-extraccion.component').then(
        (m) => m.SolicitudExtraccionComponent,
      ),
  },
  {
    path: 'procesos/acondicionamiento-bienes',
    loadComponent: () =>
      import('./acondicionamiento-bienes/pages/documents/acondicionamiento-bienes-documents.component').then(
        (m) => m.AcondicionamientoBienesDocumentsComponent,
      ),
  },
  {
    path: 'procesos/acondicionamiento-bienes/solicitud',
    loadComponent: () =>
      import('./acondicionamiento-bienes/pages/solicitud/solicitud-acondicionamiento.component').then(
        (m) => m.SolicitudAcondicionamientoComponent,
      ),
  },
  {
    path: 'procesos/acondicionamiento-bienes/solicitud/:id',
    loadComponent: () =>
      import('./acondicionamiento-bienes/pages/solicitud/solicitud-acondicionamiento.component').then(
        (m) => m.SolicitudAcondicionamientoComponent,
      ),
  },
  {
    path: 'procesos/extraccion-bienes/solicitud/:id',
    loadComponent: () =>
      import('./extraccion-bienes/pages/solicitud/solicitud-extraccion.component').then(
        (m) => m.SolicitudExtraccionComponent,
      ),
  },
];
