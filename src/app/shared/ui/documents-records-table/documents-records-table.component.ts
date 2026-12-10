import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { NotificationsStateService } from '../../../core/realtime/notifications-state.service';
import type { DocumentsRecordsColumn, DocumentsRecordsRow, DocumentsRecordsRowAction, DocumentsRecordsTab } from '../../types/documents-records.types';
import { FlowStatus, FlowStatusTagComponent } from '../flow-status-tag/flow-status-tag.component';
import { FocoDirective } from '../foco/foco.directive';
import { IconComponent } from '../icon/icon.component';
import { MenuComponent, MenuItem } from '../menu/menu.component';
import { RecordStatus, RecordStatusTagComponent } from '../record-status-tag/record-status-tag.component';
import { StatusTagComponent } from '../status-tag/status-tag.component';
import { TooltipDirective } from '../tooltip/tooltip.directive';

export type DocumentsRecordsSelectionChange = {
  row: DocumentsRecordsRow;
  selected: boolean;
};

/**
 * Tabla de las pestañas Documentos / Registros: columnas configurables, celdas por tipo
 * (enlace al documento, tag de flujo, tag de registro, check/equis), checkbox de selección y botón de historial.
 * Con `rowActions`, la fila de Registros trae en su lugar las acciones de la configuración (ver detalle, reasignar,
 * anular…), cada una como botón de ícono; la elegida sale por `rowAction`. Una acción con `options` (los tres puntos)
 * abre un `siaf-menu` flotante, fijo a la ventana para que la tabla con scroll no lo recorte; si no entra debajo del
 * botón, se abre hacia arriba.
 *
 * Con `headerGroup` en las columnas, el encabezado lleva una fila más arriba que agrupa columnas seguidas
 * (Registro, Asignación…), con divisores entre grupos; `kind: 'tag'` pinta el valor como etiqueta con `tagTones`.
 *
 * Es la tabla interna de `siaf-documents-records-page`; para una grilla nueva compón la grilla
 * estándar (`siaf-table-controls` arriba + `siaf-pagination Bottom` abajo) alrededor de ella.
 *
 * @usar
 * - En las pestañas Documentos / Registros de `siaf-documents-records-page` (plan de cuentas, asiento de ajuste,
 *   catálogo de ajuste, catálogos de eventos, apertura contable y contabilización).
 * - Cuando las columnas vienen de configuración (`DocumentsRecordsColumn` con `kind`, `align` y `widthClass`) y el
 *   panel de columnas decide cuáles se ven.
 * - Con `selectionDisabled` para dejar marcables solo los documentos de la acción masiva: Elaborados para el creador
 *   (Verificar) y Verificados para el aprobador (Aprobar).
 * @evitar
 * - Para un listado de solo lectura con texto plano: `siaf-table`.
 * - Usarla sola, sin barra ni paginado: va dentro de la grilla estándar (`siaf-table-controls` arriba, con el
 *   seleccionar todo, y `siaf-pagination` con `position="Bottom"` y `rowPage` abajo).
 * - Mientras llegan las filas: `siaf-table-skeleton` con las mismas columnas y `minWidthClass`, no la tabla vacía.
 * - Copiar su marcado en otra pantalla: `siaf-tray-documents-view` todavía tiene una tabla parecida hecha a mano.
 * @teclado
 * - **Tab**: recorre, fila por fila, el checkbox (solo en Documentos), el enlace al documento y el botón de historial;
 *   un checkbox deshabilitado queda fuera.
 * - **Espacio**: marca o desmarca el checkbox de la fila (emite `selectionChanged`).
 * - **Enter**: en el enlace, abre el documento (`routerLink`).
 * - **Enter / Espacio**: en el botón de historial, emiten `historyOpened`.
 * @accesibilidad
 * - **1.3.1 Información y relaciones (A)**: `<table>` con `<thead>` y un `<th>` por columna (sin `scope`, que con una
 *   sola fila de cabecera no hace falta); las columnas del checkbox y del historial tienen el `<th>` vacío. No ordena
 *   columnas, así que no aplica `aria-sort`.
 * - **Pendiente · 4.1.2 Nombre, función y valor (A)**: el checkbox de cada fila no tiene nombre (ni `aria-label` ni
 *   `<label>`). El botón de historial sí lleva `aria-label`, pero en Registros dice siempre «Ver historial de cuenta
 *   contable», también en los asientos de ajuste.
 * - **Pendiente · 2.1.1 Teclado (A)**: la fila no es clicable y sus acciones son nativas, pero el texto completo de
 *   las cabeceras y celdas cortadas solo sale con `siafTooltip` al pasar el mouse: esas celdas no reciben foco (el
 *   enlace sí lo muestra al enfocarlo).
 * - **1.4.13 Contenido en hover o foco (AA)**: ese tooltip se cierra con Escape y se puede recorrer con el puntero.
 * - **Pendiente · 1.4.3 Contraste mínimo (AA)**: el enlace va en `text-neutral-high` (16.29:1 / 16.53:1) y «Nuevo» en
 *   blanco sobre `bg-brand-primary` (8.79:1 / 6.67:1), pero la etiqueta Observado de `siaf-flow-status-tag` (también
 *   Pendiente y Fallido) da 3.39:1 en claro, y el enlace en hover (`text-brand-primary`) pinta en oscuro con
 *   `bg-brand-primary` (2.66:1 sobre la superficie).
 * - **1.4.1 Uso del color (A)**: los estados llevan su nombre en la etiqueta y «Nuevo» es texto.
 * - **2.4.7 Foco visible (AA)**: sin estilo propio: enlace, checkbox y botón muestran el anillo nativo del navegador.
 * - **2.5.8 Tamaño del objetivo (AA)**: botón de historial de 32 px; el checkbox mide 16 px, pero cumple por
 *   espaciado (celda de 40 × 58 px).
 */
@Component({
  selector: 'siaf-documents-records-table',
  standalone: true,
  imports: [FlowStatusTagComponent, FocoDirective, IconComponent, MenuComponent, NgClass, RecordStatusTagComponent, RouterLink, StatusTagComponent, TooltipDirective],
  template: `
    <div class="siaf-table-scroll min-w-0">
      <table class="w-full border-collapse text-left text-sm" [ngClass]="minWidthClass">
        <thead>
          @if (gruposEncabezado().length) {
            <!-- Fila de grupos: cada grupo abarca sus columnas seguidas; divisor a la derecha de cada grupo. -->
            <tr class="bg-surface-high text-[10px] font-bold uppercase text-text">
              @if (activeTab === 'documents') {
                <th class="w-10 border-b border-[var(--sys-color-divider-strong)]" rowspan="2"></th>
              }
              @for (grupo of gruposEncabezado(); track $index) {
                <th class="border-b border-r border-[var(--sys-color-divider-strong)] px-siaf-md py-siaf-sm text-center" [attr.colspan]="grupo.span">{{ grupo.label }}</th>
              }
              <th class="sticky right-0 w-14 border-l border-[var(--sys-color-divider-strong)] bg-surface-high px-siaf-sm py-siaf-sm" rowspan="2"><span class="sr-only">Acciones</span></th>
            </tr>
          }
          <tr class="bg-surface-high text-[10px] font-bold uppercase text-text">
            @if (activeTab === 'documents' && !gruposEncabezado().length) {
              <th class="w-10 rounded-l-siaf-sm px-siaf-sm py-siaf-sm"></th>
            }
            @for (column of columns; track column.key; let i = $index) {
              <!-- MFD RF-01: al superponer el mouse se muestra el texto completo de la columna -->
              <th
                class="truncate px-siaf-md py-siaf-sm"
                siafTooltip
                [class.border-r]="finDeGrupo(i)"
                [class.border-[var(--sys-color-divider-strong)]]="finDeGrupo(i)"
                [ngClass]="[column.widthClass || 'w-[180px]', column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : 'text-left']"
              >{{ column.label }}</th>
            }
            @if (!gruposEncabezado().length) {
              <th class="sticky right-0 w-14 rounded-r-siaf-sm border-l border-[var(--sys-color-divider-strong)] bg-surface-high px-siaf-sm py-siaf-sm"></th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows; track rowTrackValue(row, $index)) {
            <tr class="border-b border-[var(--sys-color-divider-default)] bg-surface hover:bg-[var(--sys-color-bg-states-light-hover)]" [class.h-12]="activeTab === 'records'">
              @if (activeTab === 'documents') {
                <td class="h-[58px] px-siaf-sm py-siaf-xs">
                  <input
                    class="size-4 disabled:cursor-not-allowed"
                    type="checkbox"
                    [checked]="row.selected"
                    [disabled]="selectionDisabled(row)"
                    (change)="onSelectionChange(row, $event)"
                  />
                </td>
              }
              @for (column of columns; track column.key) {
                <td class="px-siaf-md py-siaf-sm" [ngClass]="[column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : 'text-left', column.kind === 'document-link' ? 'max-w-[440px]' : '']">
                  @if (column.kind === 'document-link') {
                    <span class="flex min-w-0 items-center gap-siaf-xs">
                      <a class="min-w-0 flex-1 truncate text-sm leading-normal text-text hover:text-brand-primary" siafTooltip [routerLink]="documentRoute(row)" (click)="onDocumentClick(row)">{{ row[column.key] }}</a>
                      @if (row['isNew']) {
                        <span class="inline-flex shrink-0 items-center rounded-full bg-brand-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Nuevo</span>
                      }
                    </span>
                  } @else if (column.kind === 'flow-status') {
                    <siaf-flow-status-tag [status]="flowStatus(row[column.key])" size="small" />
                  } @else if (column.kind === 'record-status') {
                    <siaf-record-status-tag [status]="recordStatus(row[column.key])" [size]="activeTab === 'records' ? 'small' : 'standard'" />
                  } @else if (column.kind === 'tag') {
                    <siaf-status-tag size="small" appearance="soft" [tone]="column.tagTones?.[$any(row[column.key])] ?? 'default'">{{ row[column.key] }}</siaf-status-tag>
                  } @else if (column.kind === 'boolean-icon') {
                    <siaf-icon [name]="row[column.key] === 'Sí' ? 'check' : 'close'" [size]="20" />
                    <span class="sr-only">{{ row[column.key] === 'Sí' ? 'Sí' : 'No' }}</span>
                  } @else {
                    <span class="block truncate" siafTooltip>{{ row[column.key] }}</span>
                  }
                </td>
              }
              <td class="sticky right-0 border-l border-[var(--sys-color-divider-strong)] bg-surface px-siaf-sm py-siaf-xs">
                @if (activeTab === 'records' && rowActions.length) {
                  <span class="inline-flex items-center gap-siaf-xxs">
                    @for (accion of rowActions; track accion.value) {
                      @if (accion.options?.length) {
                        <button
                          class="inline-flex size-8 items-center justify-center rounded-siaf-md transition hover:bg-surface-muted active:bg-[var(--sys-color-bg-states-dark-pressed)]"
                          type="button"
                          aria-haspopup="menu"
                          [attr.aria-expanded]="menuFila()?.row === row"
                          [attr.aria-label]="accion.label"
                          [title]="accion.label"
                          [class.bg-surface-muted]="menuFila()?.row === row"
                          (click)="abrirMenu(accion, row, $event)"
                        >
                          <siaf-icon [name]="accion.icon ?? 'more_vert'" [size]="20" />
                        </button>
                      } @else {
                        <button class="inline-flex size-8 items-center justify-center rounded-siaf-md transition hover:bg-surface-muted active:bg-[var(--sys-color-bg-states-dark-pressed)]" type="button" [attr.aria-label]="accion.label" [title]="accion.label" (click)="accion.opensHistory ? historyOpened.emit(row) : rowAction.emit({ action: accion.value, row })">
                          <siaf-icon [name]="accion.icon ?? 'more_horiz'" [size]="20" />
                        </button>
                      }
                    }
                  </span>
                } @else {
                <button class="inline-flex size-8 items-center justify-center rounded-siaf-md transition hover:bg-surface-muted active:bg-[var(--sys-color-bg-states-dark-pressed)]" type="button" [attr.aria-label]="activeTab === 'records' ? 'Ver historial del registro' : 'Historial de documento'" [title]="activeTab === 'records' ? 'Ver historial del registro' : 'Historial de documento'" (click)="historyOpened.emit(row)">
                  <siaf-icon name="history" [size]="20" />
                </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    @if (menuFila(); as m) {
      <button class="fixed inset-0 z-20 cursor-default bg-transparent" type="button" data-capa-cierre tabindex="-1" aria-hidden="true" (mousedown)="$event.preventDefault()" (click)="menuFila.set(null)"></button>
      <div class="fixed z-30" [style.top.px]="m.top" [style.bottom.px]="m.bottom" [style.right.px]="m.right" siafFoco [siafFocoAtrapar]="false" (siafFocoEscape)="menuFila.set(null)" (siafFocoSalida)="menuFila.set(null)">
        <siaf-menu density="compact" [items]="m.items" [leading]="m.conIconos ? 'icon' : 'none'" [width]="280" [ariaLabel]="m.label" (selected)="elegirOpcion($event)" (closed)="menuFila.set(null)" />
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DocumentsRecordsTableComponent {
  private readonly notificationsState = inject(NotificationsStateService);

  @Input() activeTab: DocumentsRecordsTab = 'documents';
  private readonly columnas = signal<DocumentsRecordsColumn[]>([]);
  @Input() set columns(value: DocumentsRecordsColumn[]) {
    this.columnas.set(value ?? []);
  }
  get columns(): DocumentsRecordsColumn[] {
    return this.columnas();
  }

  /** Grupos del encabezado (columnas seguidas con el mismo `headerGroup`); vacío si ninguna columna lo tiene. */
  readonly gruposEncabezado = computed(() => {
    const columnas = this.columnas();
    if (!columnas.some((c) => c.headerGroup)) return [];
    const grupos: { label: string; span: number; fin: number }[] = [];
    columnas.forEach((c, i) => {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.label === (c.headerGroup ?? '')) {
        ultimo.span++;
        ultimo.fin = i;
      } else grupos.push({ label: c.headerGroup ?? '', span: 1, fin: i });
    });
    return grupos;
  });

  /** La columna cierra un grupo del encabezado: lleva el divisor a su derecha. */
  finDeGrupo(indice: number): boolean {
    return this.gruposEncabezado().some((g) => g.fin === indice);
  }
  @Input() rows: DocumentsRecordsRow[] = [];
  @Input() minWidthClass = '';
  @Input() recordTrackKey = '';
  @Input() documentRoute: (row: DocumentsRecordsRow) => string = () => '';
  @Input() selectionDisabled: (row: DocumentsRecordsRow) => boolean = () => false;

  @Output() selectionChanged = new EventEmitter<DocumentsRecordsSelectionChange>();
  @Output() historyOpened = new EventEmitter<DocumentsRecordsRow>();
  /** Acción elegida en una fila de Registros (solo con `rowActions`). */
  @Output() rowAction = new EventEmitter<{ action: string; row: DocumentsRecordsRow }>();

  private readonly acciones = signal<DocumentsRecordsRowAction[]>([]);
  /** Acciones de la fila en Registros: cada una va como botón de ícono. */
  @Input() set rowActions(value: DocumentsRecordsRowAction[]) {
    this.acciones.set(value ?? []);
  }
  get rowActions(): DocumentsRecordsRowAction[] {
    return this.acciones();
  }

  /** Menú abierto de una acción con `options`: la fila y dónde se dibuja (debajo del botón, alineado a su derecha). */
  readonly menuFila = signal<{ row: DocumentsRecordsRow; items: MenuItem[]; conIconos: boolean; label: string; top: number | null; bottom: number | null; right: number } | null>(null);

  abrirMenu(accion: DocumentsRecordsRowAction, row: DocumentsRecordsRow, evento: Event): void {
    if (this.menuFila()?.row === row) {
      this.menuFila.set(null);
      return;
    }
    const caja = (evento.currentTarget as HTMLElement).getBoundingClientRect();
    const opciones = accion.options ?? [];
    // Alto aproximado del menú compacto (32 px por opción + relleno): si no entra debajo del botón, se abre hacia arriba.
    const alto = opciones.length * 32 + 16;
    const haciaArriba = caja.bottom + 4 + alto > window.innerHeight && caja.top - 4 - alto >= 0;
    this.menuFila.set({
      row,
      items: opciones.map((o) => ({ label: o.label, value: o.value, icon: o.icon })),
      conIconos: opciones.some((o) => !!o.icon),
      label: accion.label,
      top: haciaArriba ? null : caja.bottom + 4,
      bottom: haciaArriba ? window.innerHeight - caja.top + 4 : null,
      right: window.innerWidth - caja.right,
    });
  }

  elegirOpcion(valor: string): void {
    const fila = this.menuFila()?.row;
    this.menuFila.set(null);
    if (fila) this.rowAction.emit({ action: valor, row: fila });
  }

  rowTrackValue(row: DocumentsRecordsRow, index: number): string | number {
    const key = this.activeTab === 'documents' ? 'number' : this.recordTrackKey;
    const value = row[key];
    // Si el valor está vacío o es placeholder ("—", "-"), usar index para evitar colisiones
    if (!value || value === '—' || value === '-') {
      return `idx-${index}`;
    }
    return String(value);
  }

  onDocumentClick(row: DocumentsRecordsRow): void {
    const documentId = row['documentId'];
    if (typeof documentId === 'string' && documentId) {
      void this.notificationsState.marcarLeidaPorDocumento(documentId);
    }
  }

  onSelectionChange(row: DocumentsRecordsRow, event: Event): void {
    this.selectionChanged.emit({
      row,
      selected: (event.target as HTMLInputElement).checked
    });
  }

  recordStatus(value: unknown): RecordStatus {
    const statuses: RecordStatus[] = ['Activo', 'Inactivo', 'Anulado', 'En Proceso', 'Validado', 'Eliminado', 'Abierto', 'Cerrado', 'Procesado'];
    return statuses.includes(value as RecordStatus) ? (value as RecordStatus) : 'Activo';
  }

  flowStatus(value: unknown): FlowStatus {
    const statuses: FlowStatus[] = [
      'Elaborado',
      'Registrado',
      'Finalizado',
      'Verificado',
      'Validado',
      'Revisado',
      'Generado',
      'En proceso',
      'Autorizado',
      'Firmado',
      'Aprobado',
      'Aceptado',
      'Publicado',
      'Procesado',
      'Observado',
      'Pendiente',
      'Fallido',
      'Eliminado',
      'Rechazado',
      'Anulado'
    ];

    return statuses.includes(value as FlowStatus) ? (value as FlowStatus) : 'Elaborado';
  }
}

