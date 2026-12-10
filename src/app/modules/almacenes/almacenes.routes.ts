import { Routes } from '@angular/router';

/** Gestión de Almacenes: Extracción, Acondicionamiento y Despacho de bienes (Documentos y registros y la solicitud), con datos de muestra. */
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
    path: 'procesos/despacho-entrega-bienes',
    loadComponent: () =>
      import('./despacho-bienes/pages/documents/despacho-bienes-documents.component').then(
        (m) => m.DespachoBienesDocumentsComponent,
      ),
  },
  {
    path: 'procesos/despacho-entrega-bienes/solicitud',
    loadComponent: () =>
      import('./despacho-bienes/pages/solicitud/solicitud-despacho.component').then((m) => m.SolicitudDespachoComponent),
  },
  {
    path: 'procesos/extraccion-bienes/modificacion/nueva/:registro',
    loadComponent: () =>
      import('./extraccion-bienes/pages/reasignacion/reasignacion-extraccion.component').then((m) => m.ReasignacionExtraccionComponent),
  },
  {
    path: 'procesos/extraccion-bienes/modificacion/:id',
    loadComponent: () =>
      import('./extraccion-bienes/pages/reasignacion/reasignacion-extraccion.component').then((m) => m.ReasignacionExtraccionComponent),
  },
  {
    path: 'procesos/extraccion-bienes/solicitud/:id',
    loadComponent: () =>
      import('./extraccion-bienes/pages/solicitud/solicitud-extraccion.component').then(
        (m) => m.SolicitudExtraccionComponent,
      ),
  },
];
