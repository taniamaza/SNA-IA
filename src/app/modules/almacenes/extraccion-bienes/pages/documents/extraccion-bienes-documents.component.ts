import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { DocumentsRecordsPageComponent } from '../../../../../shared/components/documents-records-page/documents-records-page.component';
import type { DocumentsRecordsConfig, DocumentsRecordsRow } from '../../../../../shared/types/documents-records.types';
import { SnackbarComponent } from '../../../../../shared/ui/snackbar/snackbar.component';
import { EXTRACCION_BIENES_DOCUMENTS_CONFIG } from '../../config/extraccion-bienes-documents.config';
import { MODIFICATION_ROUTE, REQUEST_ROUTE } from '../../config/extraccion-bienes.rutas';
import { ESTADOS_REASIGNABLES, EstadoRegistroExtraccion, NOMBRE_DOCUMENTO } from '../../models/extraccion.model';
import { ExtraccionStore } from '../../services/extraccion.store';

/**
 * «Documentos y registros» de Extracción de bienes. La pantalla entera la arma `siaf-documents-records-page`: esta
 * página pasa como filas las solicitudes, las modificaciones y los registros del almacén en memoria, y abre la
 * reasignación de operarios desde el ícono de cada registro.
 */
@Component({
  selector: 'siaf-extraccion-bienes-documents',
  standalone: true,
  imports: [DocumentsRecordsPageComponent, SnackbarComponent],
  template: `
    <siaf-documents-records-page [config]="pageConfig()" (recordAction)="alElegirAccion($event.action, $event.row)" />
    <siaf-snackbar tone="info" [message]="aviso()" [open]="aviso() !== ''" (closed)="aviso.set('')" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExtraccionBienesDocumentsComponent {
  private readonly store = inject(ExtraccionStore);
  private readonly router = inject(Router);

  readonly aviso = signal('');

  readonly pageConfig = computed((): DocumentsRecordsConfig => {
    const solicitudes: DocumentsRecordsRow[] = this.store.solicitudes().map((s) => ({
      document: NOMBRE_DOCUMENTO,
      documentId: s.id,
      number: s.numero,
      actionType: 'Creación',
      status: s.estado,
      system: 'Abastecimiento',
      date: s.fecha,
      entity: s.entidad,
      linkRoute: `${REQUEST_ROUTE}/${s.id}`,
    }));
    const modificaciones: DocumentsRecordsRow[] = this.store.modificaciones().map((m) => ({
      document: NOMBRE_DOCUMENTO,
      documentId: m.id,
      number: m.numero,
      actionType: 'Modificación',
      status: m.estado,
      system: 'Abastecimiento',
      date: m.fecha,
      entity: m.entidad,
      linkRoute: `${MODIFICATION_ROUTE}/${m.id}`,
    }));
    const recordRows: DocumentsRecordsRow[] = this.store.registros().map((r) => ({
      recordId: r.numero,
      number: r.numero,
      tipo: r.tipo,
      cartonizacion: r.cartonizacion,
      pedidos: String(r.pedidos),
      bienes: String(r.bienes),
      operarios: String(r.operarios),
      avance: `${r.avance}%`,
      fecha: r.fecha,
      status: r.estado,
    }));
    return { ...EXTRACCION_BIENES_DOCUMENTS_CONFIG, documentRows: [...modificaciones, ...solicitudes], recordRows };
  });

  /** «Reasignar» abre un documento de modificación del registro; un registro finalizado ya no se puede reasignar. */
  alElegirAccion(accion: string, fila: DocumentsRecordsRow): void {
    if (accion !== 'reasignar') return;
    const numero = String(fila['recordId']);
    if (!ESTADOS_REASIGNABLES.includes(fila['status'] as EstadoRegistroExtraccion)) {
      this.aviso.set(`El registro ${numero} está finalizado: ya no se pueden reasignar sus operarios.`);
      return;
    }
    void this.router.navigateByUrl(`${MODIFICATION_ROUTE}/nueva/${numero}`);
  }
}
