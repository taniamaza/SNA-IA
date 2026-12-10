import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { DocumentsRecordsPageComponent } from '../../../../../shared/components/documents-records-page/documents-records-page.component';
import type { DocumentsRecordsConfig, DocumentsRecordsRow } from '../../../../../shared/types/documents-records.types';
import { SnackbarComponent } from '../../../../../shared/ui/snackbar/snackbar.component';
import { EXTRACCION_BIENES_DOCUMENTS_CONFIG } from '../../config/extraccion-bienes-documents.config';
import { MODIFICATION_ROUTE, REQUEST_ROUTE } from '../../config/extraccion-bienes.rutas';
import {
  ESTADOS_REASIGNABLES,
  ESTADO_LISTA,
  ETIQUETA_METODO,
  EstadoRegistroExtraccion,
  NOMBRE_DOCUMENTO,
  OPERARIOS_REASIGNACION,
  formatoMiles,
  formatoNumero,
  pedidoPorCodigo,
} from '../../models/extraccion.model';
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
    <siaf-snackbar [tone]="tonoAviso()" [message]="aviso()" [open]="aviso() !== ''" (closed)="aviso.set('')" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExtraccionBienesDocumentsComponent {
  private readonly store = inject(ExtraccionStore);
  private readonly router = inject(Router);

  readonly aviso = signal('');
  readonly tonoAviso = signal<'info' | 'success'>('info');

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
    // Una fila por lista de extracción: el registro aporta el método y el estado; la lista, el operario y la carga.
    const recordRows: DocumentsRecordsRow[] = this.store.registros().flatMap((r) =>
      r.listas.map((l) => {
        const pedidos = l.pedidos.map((c) => pedidoPorCodigo(c)).filter((p) => !!p);
        return {
          recordId: l.le,
          registro: r.numero,
          estadoRegistro: r.estado,
          le: l.le,
          estadoLista: ESTADO_LISTA[r.estado],
          metodo: ETIQUETA_METODO[r.metodo],
          politica: r.politica,
          cartonizacion: r.cartonizacion === 'Sí' ? 'SI' : 'NO',
          lpn: r.cartonizacion === 'Sí' ? 'Generados' : 'Ciegos',
          codigo: l.operario,
          operario: OPERARIOS_REASIGNACION.find((o) => o.codigo === l.operario)?.nombre ?? l.operario,
          pedidos: String(pedidos.length),
          bienes: String(pedidos.reduce((s, p) => s + p.bienes, 0)),
          volumen: `${formatoNumero(pedidos.reduce((s, p) => s + p.volumen, 0))} m³`,
          peso: `${formatoMiles(pedidos.reduce((s, p) => s + p.peso, 0))} kg`,
        };
      }),
    );
    return { ...EXTRACCION_BIENES_DOCUMENTS_CONFIG, documentRows: [...modificaciones, ...solicitudes], recordRows };
  });

  /**
   * «Reasignar» abre un documento de modificación del registro (un registro finalizado ya no se puede reasignar).
   * Las confirmaciones de los tres puntos solo avisan: en la demo no cambian el registro.
   */
  alElegirAccion(accion: string, fila: DocumentsRecordsRow): void {
    const lista = String(fila['recordId']);
    const numero = String(fila['registro']);
    if (accion === 'confirmar-lista' || accion === 'confirmar-clasificacion') {
      const que = accion === 'confirmar-lista' ? 'la lista de extracción' : 'la clasificación de la lista';
      this.tonoAviso.set('success');
      this.aviso.set(`Se confirmó ${que} ${lista}.`);
      return;
    }
    if (accion !== 'reasignar') return;
    if (!ESTADOS_REASIGNABLES.includes(fila['estadoRegistro'] as EstadoRegistroExtraccion)) {
      this.tonoAviso.set('info');
      this.aviso.set(`La lista ${lista} ya fue liberada: no se pueden reasignar sus operarios.`);
      return;
    }
    void this.router.navigateByUrl(`${MODIFICATION_ROUTE}/nueva/${numero}`);
  }
}
