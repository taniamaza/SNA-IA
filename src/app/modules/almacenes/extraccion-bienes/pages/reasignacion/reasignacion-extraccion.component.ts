import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import type { BreadcrumbItem } from '../../../../../shared/components/breadcrumb/breadcrumb.component';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';
import { RecordsSearchToolbarComponent } from '../../../../../shared/components/records-search-toolbar/records-search-toolbar.component';
import { RequestApprovalModalsComponent } from '../../../../../shared/components/request-approval-modals/request-approval-modals.component';
import { SelectionColumn, SelectionSideNavComponent } from '../../../../../shared/components/selection-side-nav/selection-side-nav.component';
import { SolicitudeFormCardComponent } from '../../../../../shared/components/solicitude-form-card/solicitude-form-card.component';
import type { SolicitudeHeaderState } from '../../../../../shared/components/solicitude-header/solicitude-header.component';
import { SolicitudeInfoCardComponent, SolicitudeInfoField } from '../../../../../shared/components/solicitude-info-card/solicitude-info-card.component';
import { SolicitudePageLayoutComponent } from '../../../../../shared/components/solicitude-page-layout/solicitude-page-layout.component';
import { TableControlsComponent } from '../../../../../shared/components/table-controls/table-controls.component';
import { ActionTrackerComponent, ActionTrackerSummary } from '../../../../../shared/ui/action-tracker/action-tracker.component';
import { AlertComponent } from '../../../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CheckboxComponent } from '../../../../../shared/ui/checkbox/checkbox.component';
import { DocumentSummaryCardComponent } from '../../../../../shared/ui/document-summary-card/document-summary-card.component';
import type { FlowStatus } from '../../../../../shared/ui/flow-status-tag/flow-status-tag.component';
import { IconComponent } from '../../../../../shared/ui/icon/icon.component';
import { SideNavComponent } from '../../../../../shared/ui/side-nav/side-nav.component';
import { SnackbarComponent } from '../../../../../shared/ui/snackbar/snackbar.component';
import { StatusTagComponent } from '../../../../../shared/ui/status-tag/status-tag.component';
import { SummaryCardComponent, SummaryCardField } from '../../../../../shared/ui/summary-card/summary-card.component';
import { TagComponent } from '../../../../../shared/ui/tag/tag.component';
import { TextFieldComponent } from '../../../../../shared/ui/text-field/text-field.component';
import { TooltipDirective } from '../../../../../shared/ui/tooltip/tooltip.directive';
import { buildProcessBreadcrumbs } from '../../../../../shared/utils/breadcrumbs.util';
import { MODIFICATION_ROUTE, PROCESS_ID, PROCESS_ROUTE } from '../../config/extraccion-bienes.rutas';
import {
  ENTE_RECTOR,
  ESTADOS_REASIGNABLES,
  ESTADO_LISTA,
  ETIQUETA_METODO,
  ListaModificacion,
  NOMBRE_DOCUMENTO,
  OPERARIOS_REASIGNACION,
  PedidoExtraccion,
  RegistroExtraccion,
  TIPOS_MODIFICACION,
  formatoMiles,
  formatoNumero,
  listasDeRegistro,
  mismaLista,
  pedidoPorCodigo,
} from '../../models/extraccion.model';
import { ExtraccionStore } from '../../services/extraccion.store';

/**
 * Qué se reasigna desde el panel: listas enteras (una o las marcadas) o los pedidos marcados de una lista. Cada origen
 * es la clave `registro|operario` de una lista.
 */
interface Reasignacion {
  tipo: 'listas' | 'pedidos';
  origenes: string[];
}

/** Clave de una lista dentro de la modificación: el operario puede repetirse en otro registro. */
const claveDe = (l: ListaModificacion): string => `${l.registro}|${l.operario}`;

/** Foto estable de las reasignaciones, para saber si cambiaron desde lo grabado. */
const foto = (reasignaciones: Record<string, string>): string => JSON.stringify(Object.entries(reasignaciones).sort());

/**
 * Documento de modificación de Extracción de bienes (reasignación de operarios). Se abre desde el ícono «Reasignar» de
 * un registro, que llega cargado; con la lupa se suman otros registros para reasignar varios con el mismo documento.
 * «Criterio de modificación» indica el tipo (por ahora solo «Reasignación de operario»). En cada lista se puede cambiar
 * el operario, o marcar algunos de sus pedidos y asignarlos a otro operario del mismo registro. Mientras tanto las
 * listas no se separan: cada pedido muestra a quién se reasigna («Reasignado a»). Al grabar queda Elaborado en lectura;
 * al verificar se aprueba automáticamente y recién entonces se arman las listas nuevas (una por operario y registro):
 * las que cambiaron reciben un código LE nuevo. Con datos de muestra en `ExtraccionStore`, sin backend.
 */
@Component({
  selector: 'siaf-reasignacion-extraccion',
  standalone: true,
  imports: [
    NgClass,
    SolicitudePageLayoutComponent,
    SolicitudeInfoCardComponent,
    SolicitudeFormCardComponent,
    DocumentSummaryCardComponent,
    SummaryCardComponent,
    PaginationComponent,
    RecordsSearchToolbarComponent,
    TableControlsComponent,
    SelectionSideNavComponent,
    SideNavComponent,
    ActionTrackerComponent,
    AlertComponent,
    ButtonComponent,
    CheckboxComponent,
    IconComponent,
    StatusTagComponent,
    TagComponent,
    TextFieldComponent,
    TooltipDirective,
    RequestApprovalModalsComponent,
    SnackbarComponent,
  ],
  template: `
    <div class="min-h-[calc(100vh-56px)] bg-[var(--sys-color-bg-surfaces-surface-lowest)] text-text">
      <siaf-solicitude-page-layout
        [breadcrumbs]="breadcrumbs"
        role="creator"
        [state]="estadoEncabezado()"
        heading="Extracción de bienes"
        secondaryText="Modificación"
        [showReturn]="true"
        [saveDisabled]="!puedeGrabar()"
        [verifyDisabled]="!guardada()"
        (returned)="regresar()"
        (canceled)="regresar()"
        (saved)="modalGrabar.set(true)"
        (edited)="editar()"
        (verified)="modalVerificar.set(true)"
        (deleted)="modalEliminar.set(true)"
      >
        @if (aprobada()) {
          <siaf-alert
            tone="info"
            title="Listas de extracción generadas por el sistema"
            description="El sistema generó las nuevas listas de extracción y asignó a cada operario sus pedidos."
          />
        }

        @if (guardada()) {
          <section class="grid gap-siaf-md lg:grid-cols-[1fr_360px]">
            <siaf-solicitude-info-card [fields]="camposEntidad()" />
            <siaf-document-summary-card [documentNumber]="numero()" [status]="estadoDocumento()" />
          </section>
        } @else {
          <siaf-solicitude-info-card [fields]="camposEntidad()" />
        }

        <!-- Criterio de modificación: patrón del escritorio virtual; por ahora el único tipo es la reasignación. -->
        <siaf-solicitude-form-card title="Criterio de modificación">
          <div class="max-w-[320px]">
            <siaf-input type="select" label="Tipo de modificación" [options]="tiposModificacion" value="reasignacion" [disabled]="true" />
          </div>
        </siaf-solicitude-form-card>

        <siaf-solicitude-form-card title="Registros de listas de extracción">
          @if (editable()) {
            <span card-actions siafTooltip="Agregar registros">
              <siaf-button variant="filled" size="md" icon="search" [iconOnly]="true" ariaLabel="Agregar registros de extracción" (click)="abrirRegistros()" />
            </span>
          }

          <siaf-records-search-toolbar [value]="busqueda()" placeholder="Buscar" (valueChange)="busqueda.set($event)" (searchSubmit)="busqueda.set($event)">
            <ng-container actions>
              <siaf-button variant="text" size="md" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" />
            </ng-container>
          </siaf-records-search-toolbar>

          @if (editable()) {
            <siaf-table-controls
              selectAllLabel="Seleccionar todas las listas de extracción"
              [checked]="listasVisibles().length > 0 && listasMarcadas().length === listasVisibles().length"
              [indeterminate]="listasMarcadas().length > 0 && listasMarcadas().length < listasVisibles().length"
              [selectedCount]="listasMarcadas().length"
              [page]="1"
              [pageSize]="25"
              [totalItems]="listasVisibles().length"
              [totalPages]="1"
              (selectionChange)="marcarTodasLasListas($event)"
            >
              <span tableAction siafTooltip="Cambiar operario de las listas seleccionadas">
                <siaf-button
                  variant="text"
                  size="md"
                  icon="manage_accounts"
                  [iconOnly]="true"
                  ariaLabel="Cambiar el operario de las listas seleccionadas"
                  (click)="abrirPanel({ tipo: 'listas', origenes: listasMarcadas() })"
                />
              </span>
            </siaf-table-controls>
          }

          <!-- Sin alto máximo: las listas desplegadas se leen de corrido, sin scroll dentro de la tabla. -->
          <div class="siaf-table-shell max-h-none!">
            <table class="siaf-table min-w-[1720px]">
              <!-- Encabezado agrupado como la tabla de registros: Registro, Método de extracción, Asignación y Carga. -->
              <thead>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th border-b border-r border-[var(--sys-color-divider-strong)]" rowspan="2" [attr.colspan]="editable() ? 3 : 2">
                    <span class="sr-only">Selección y detalle</span>
                  </th>
                  <th class="siaf-table-th border-b border-r border-[var(--sys-color-divider-strong)] text-center" colspan="2">Registro</th>
                  <th class="siaf-table-th border-b border-r border-[var(--sys-color-divider-strong)] text-center" colspan="4">Método de extracción</th>
                  <th class="siaf-table-th border-b border-r border-[var(--sys-color-divider-strong)] text-center" colspan="2">Asignación</th>
                  <th class="siaf-table-th border-b border-[var(--sys-color-divider-strong)] text-center" colspan="4">Carga</th>
                  @if (editable()) {
                    <th class="siaf-table-th siaf-table-sticky-cell" rowspan="2"><span class="sr-only">Acciones</span></th>
                  }
                </tr>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th">Lista de extracción</th>
                  <th class="siaf-table-th border-r border-[var(--sys-color-divider-strong)]">Estado</th>
                  <th class="siaf-table-th">Método</th>
                  <th class="siaf-table-th">Política de inventario</th>
                  <th class="siaf-table-th">Cartonización</th>
                  <th class="siaf-table-th border-r border-[var(--sys-color-divider-strong)]">LPN</th>
                  <th class="siaf-table-th">Código</th>
                  <th class="siaf-table-th border-r border-[var(--sys-color-divider-strong)]">Operario</th>
                  <th class="siaf-table-th text-center">Pedidos</th>
                  <th class="siaf-table-th text-center">Bienes</th>
                  <th class="siaf-table-th text-center">Volumen</th>
                  <th class="siaf-table-th text-center">Peso</th>
                </tr>
              </thead>
              <tbody>
                @for (l of listasVisibles(); track clave(l)) {
                  @let abierta = abiertas().includes(clave(l));
                  @let carga = cargaDe(l);
                  @let metodo = metodoDe(l);
                  @let cambio = cambioDe(l);
                  <tr class="siaf-table-row" [ngClass]="listasMarcadas().includes(clave(l)) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                    @if (editable()) {
                      <td class="siaf-table-td w-12">
                        <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar la lista ' + l.le" [checked]="listasMarcadas().includes(clave(l))" (checkedChange)="marcarListaEntera(l, $event)" />
                      </td>
                    }
                    <td class="siaf-table-td w-12">
                      <button
                        class="inline-flex size-6 items-center justify-center rounded-siaf-sm hover:bg-surface-muted"
                        type="button"
                        [attr.aria-expanded]="abierta"
                        [attr.aria-label]="(abierta ? 'Ocultar' : 'Ver') + ' los pedidos de la lista ' + (l.le || nombre(l.operario))"
                        (click)="alternar(l)"
                      >
                        <siaf-icon [name]="abierta ? 'expand_less' : 'expand_more'" [size]="20" />
                      </button>
                    </td>
                    <!-- Indicador de la lista: sin cambios, o con pedidos reasignados (antes de aprobar) / lista nueva (aprobada). -->
                    <td class="siaf-table-td w-12 border-r border-[var(--sys-color-divider-strong)]">
                      <span class="inline-flex text-[var(--sys-color-text-neutral-medium)]" [siafTooltip]="cambio || 'Sin cambios'" tabindex="0" [attr.aria-label]="cambio || 'Sin cambios'">
                        <siaf-icon [name]="cambio ? 'edit_note' : 'notes'" [size]="20" />
                      </span>
                    </td>
                    <td class="siaf-table-td whitespace-nowrap">{{ l.le || '-' }}</td>
                    <td class="siaf-table-td border-r border-[var(--sys-color-divider-strong)]">
                      <siaf-status-tag tone="default" appearance="soft" size="small">{{ estadoDe(l) }}</siaf-status-tag>
                    </td>
                    <td class="siaf-table-td whitespace-nowrap">{{ metodo.metodo }}</td>
                    <td class="siaf-table-td">{{ metodo.politica }}</td>
                    <td class="siaf-table-td">{{ metodo.cartonizacion }}</td>
                    <td class="siaf-table-td border-r border-[var(--sys-color-divider-strong)]">{{ metodo.lpn }}</td>
                    <td class="siaf-table-td whitespace-nowrap">{{ l.operario }}</td>
                    <td class="siaf-table-td min-w-[220px] border-r border-[var(--sys-color-divider-strong)]">{{ nombre(l.operario) }}</td>
                    <td class="siaf-table-td text-center">{{ carga.pedidos }}</td>
                    <td class="siaf-table-td text-center">{{ carga.bienes }}</td>
                    <td class="siaf-table-td whitespace-nowrap text-center">{{ carga.volumen }}</td>
                    <td class="siaf-table-td whitespace-nowrap text-center">{{ carga.peso }}</td>
                    @if (editable()) {
                      <td class="siaf-table-td siaf-table-sticky-cell bg-surface!">
                        <span siafTooltip="Cambiar operario">
                          <siaf-button variant="text" size="sm" icon="manage_accounts" [iconOnly]="true" [ariaLabel]="'Cambiar el operario de la lista ' + l.le" (click)="abrirPanel({ tipo: 'listas', origenes: [clave(l)] })" />
                        </span>
                      </td>
                    }
                  </tr>
                  @if (abierta) {
                    <tr class="bg-[var(--sys-color-bg-surfaces-surface-low)]">
                      <td [attr.colspan]="columnas()" class="py-siaf-md pl-12 pr-siaf-md">
                        <div class="flex flex-col gap-siaf-xs">
                          @if (editable()) {
                            <siaf-table-controls
                              [selectAllLabel]="'Seleccionar todos los pedidos de la lista ' + l.le"
                              [checked]="marcadosDe(l).length === l.pedidos.length"
                              [indeterminate]="marcadosDe(l).length > 0 && marcadosDe(l).length < l.pedidos.length"
                              [selectedCount]="marcadosDe(l).length"
                              [page]="1"
                              [pageSize]="l.pedidos.length"
                              [totalItems]="l.pedidos.length"
                              [totalPages]="1"
                              (selectionChange)="marcarLista(l, $event)"
                            >
                              <span tableAction siafTooltip="Asignar operario a los pedidos seleccionados">
                                <siaf-button
                                  variant="text"
                                  size="md"
                                  icon="manage_accounts"
                                  [iconOnly]="true"
                                  [disabled]="marcadosDe(l).length === 0"
                                  [ariaLabel]="'Asignar otro operario a los pedidos seleccionados de la lista ' + l.le"
                                  (click)="abrirPanel({ tipo: 'pedidos', origenes: [clave(l)] })"
                                />
                              </span>
                            </siaf-table-controls>
                          }
                          <div class="siaf-table-shell max-h-none!">
                            <table class="siaf-table">
                              <thead>
                                <tr class="siaf-table-head-row">
                                  @if (editable()) {
                                    <th class="siaf-table-th w-12"></th>
                                  }
                                  <th class="siaf-table-th">Código de pedido</th>
                                  <th class="siaf-table-th">Tipo</th>
                                  <th class="siaf-table-th">Prioridad</th>
                                  <th class="siaf-table-th">Destino</th>
                                  <th class="siaf-table-th text-center">Bienes</th>
                                  <th class="siaf-table-th text-center">Fecha</th>
                                  <th class="siaf-table-th text-center">Estado</th>
                                  @if (!aprobada()) {
                                    <th class="siaf-table-th">Reasignado a</th>
                                  }
                                  <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
                                </tr>
                              </thead>
                              <tbody>
                                @for (p of pedidosDe(l); track p.codigo) {
                                  <tr class="siaf-table-row" [ngClass]="marcados().includes(p.codigo) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                                    @if (editable()) {
                                      <td class="siaf-table-td">
                                        <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + p.codigo" [checked]="marcados().includes(p.codigo)" (checkedChange)="marcar(p.codigo, $event)" />
                                      </td>
                                    }
                                    <td class="siaf-table-td whitespace-nowrap">{{ p.codigo }}</td>
                                    <td class="siaf-table-td">{{ p.tipo }}</td>
                                    <td class="siaf-table-td">{{ p.prioridad }}</td>
                                    <td class="siaf-table-td whitespace-nowrap"><siaf-tag size="small">{{ p.destinos }} {{ p.destinos === 1 ? 'destino' : 'destinos' }}</siaf-tag></td>
                                    <td class="siaf-table-td text-center">{{ p.bienes }}</td>
                                    <td class="siaf-table-td text-center">{{ p.fecha }}</td>
                                    @let destino = destinoDe(p.codigo);
                                    <td class="siaf-table-td text-center">
                                      @if (destino) {
                                        <siaf-status-tag tone="info" appearance="soft" size="small">Reasignado</siaf-status-tag>
                                      } @else {
                                        <siaf-status-tag tone="default" appearance="soft" size="small">Recibido</siaf-status-tag>
                                      }
                                    </td>
                                    @if (!aprobada()) {
                                      <td class="siaf-table-td min-w-[200px]">{{ destino ? nombre(destino) : '-' }}</td>
                                    }
                                    <td class="siaf-table-td siaf-table-sticky-cell bg-surface!">
                                      <span siafTooltip="Ver detalle del pedido">
                                        <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + p.codigo" (click)="detalle.set(p)" />
                                      </span>
                                    </td>
                                  </tr>
                                }
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  }
                } @empty {
                  <tr><td [attr.colspan]="columnas()" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <siaf-pagination
            navigation="Activate"
            position="Bottom"
            [rowPage]="true"
            [page]="1"
            [pageSize]="25"
            [rowsPerPage]="25"
            [totalItems]="listasVisibles().length"
            [totalPages]="1"
          />
        </siaf-solicitude-form-card>

        @if (guardada() && !editando()) {
          <siaf-action-tracker [showSummaryCards]="true" [showTabs]="false" [summaryItems]="trazabilidad()" />
        }
      </siaf-solicitude-page-layout>

      <!-- Panel de la lupa: registros que se suman a la modificación (los que aún no terminaron). -->
      <siaf-selection-side-nav
        title="Seleccionar registros de extracción"
        mode="multiple"
        idKey="numero"
        [open]="panelRegistros()"
        [rows]="filasRegistros()"
        [columns]="columnasRegistros"
        [searchValue]="busquedaRegistro()"
        [selectedIds]="registrosElegidos()"
        (searchChange)="busquedaRegistro.set($event)"
        (selectionChange)="registrosElegidos.set($event)"
        (accepted)="aplicarRegistros($event)"
        (closed)="panelRegistros.set(false)"
      />

      <!-- Panel para elegir el operario nuevo (de listas enteras o de los pedidos marcados) -->
      <siaf-selection-side-nav
        [title]="tituloPanel()"
        mode="single"
        idKey="codigo"
        [open]="reasignacion() !== null"
        [rows]="filasOperarios()"
        [columns]="columnasOperarios"
        [searchValue]="busquedaOperario()"
        [selectedIds]="operarioElegido()"
        (searchChange)="busquedaOperario.set($event)"
        (selectionChange)="operarioElegido.set($event)"
        (accepted)="aplicar($event[0])"
        (closed)="reasignacion.set(null)"
      />

      <siaf-side-nav title="Detalle del pedido" [open]="detalle() !== null" [showFooter]="false" (closed)="detalle.set(null)">
        @if (detalle(); as p) {
          <siaf-summary-card [fields]="camposDetalle(p)" [bordered]="true" [showIndicator]="true" [showClose]="false" />
        }
      </siaf-side-nav>

      <siaf-request-approval-modals
        [saveOpen]="modalGrabar()"
        [verifyOpen]="modalVerificar()"
        [deleteOpen]="modalEliminar()"
        [requestType]="nombreDocumento"
        [requestNumber]="numero()"
        (saveConfirmed)="grabar()"
        (verifyConfirmed)="verificar()"
        (deleteConfirmed)="eliminar()"
        (saveClosed)="modalGrabar.set(false)"
        (verifyClosed)="modalVerificar.set(false)"
        (deleteClosed)="modalEliminar.set(false)"
      />
      <siaf-snackbar tone="success" [message]="aviso()" [open]="aviso() !== ''" (closed)="aviso.set('')" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReasignacionExtraccionComponent {
  private readonly router = inject(Router);
  private readonly store = inject(ExtraccionStore);
  private readonly parametros = inject(ActivatedRoute).snapshot.paramMap;

  readonly nombreDocumento = NOMBRE_DOCUMENTO;
  readonly tiposModificacion = TIPOS_MODIFICACION;
  readonly clave = claveDe;
  readonly breadcrumbs: BreadcrumbItem[] = buildProcessBreadcrumbs(PROCESS_ID, PROCESS_ROUTE, 'Extracción de bienes');
  readonly columnasOperarios: SelectionColumn<Record<string, unknown>>[] = [
    { key: 'codigo', label: 'Código', widthClass: 'w-[110px]' },
    { key: 'nombre', label: 'Operario' },
    { key: 'lista', label: 'Lista actual', widthClass: 'w-[150px]' },
    { key: 'disponibilidad', label: 'Disponibilidad', widthClass: 'w-[130px]' },
  ];
  readonly columnasRegistros: SelectionColumn<Record<string, unknown>>[] = [
    { key: 'numero', label: 'N° de extracción', widthClass: 'w-[160px]' },
    { key: 'tipo', label: 'Tipo', widthClass: 'w-[110px]' },
    { key: 'listasTexto', label: 'Listas de extracción' },
    { key: 'fecha', label: 'Fecha', widthClass: 'w-[110px]' },
    { key: 'estadoTexto', label: 'Estado', widthClass: 'w-[110px]' },
  ];

  /** Id de la modificación grabada (ruta `:id`); sin él, se está creando una desde el registro de la ruta. */
  readonly id = signal(this.parametros.get('id') ?? '');
  /** Registros incluidos en el documento, en el orden en que se sumaron. */
  readonly registros = signal<string[]>([]);
  /** Listas de los registros al sumarlos a la modificación. */
  readonly originales = signal<ListaModificacion[]>([]);
  /** Pedido → operario al que se reasigna. */
  readonly reasignaciones = signal<Record<string, string>>({});
  /** Foto de lo último grabado, para saber si hay cambios al editar. */
  private readonly grabada = signal('');
  readonly editando = signal(false);

  readonly busqueda = signal('');
  readonly abiertas = signal<string[]>([]);
  readonly marcados = signal<string[]>([]);
  readonly listasMarcadas = signal<string[]>([]);
  readonly detalle = signal<PedidoExtraccion | null>(null);
  readonly reasignacion = signal<Reasignacion | null>(null);
  readonly operarioElegido = signal<string[]>([]);
  readonly busquedaOperario = signal('');
  readonly panelRegistros = signal(false);
  readonly registrosElegidos = signal<string[]>([]);
  readonly busquedaRegistro = signal('');
  readonly modalGrabar = signal(false);
  readonly modalVerificar = signal(false);
  readonly modalEliminar = signal(false);
  readonly aviso = signal('');

  readonly modificacion = computed(() => this.store.obtenerModificacion(this.id()));
  readonly guardada = computed(() => this.modificacion() !== undefined);
  readonly aprobada = computed(() => this.modificacion()?.estado === 'Aprobado');
  readonly editable = computed(() => !this.guardada() || this.editando());
  readonly numero = computed(() => this.modificacion()?.numero ?? '');
  readonly estadoDocumento = computed<FlowStatus>(() => (this.modificacion()?.estado ?? 'Elaborado') as FlowStatus);
  readonly estadoEncabezado = computed<SolicitudeHeaderState>(() => {
    if (!this.guardada()) return 'new';
    if (this.editando()) return 'edit';
    return this.aprobada() ? 'approved' : 'elaborated';
  });
  /** Columnas de la tabla de listas, para el colspan de la fila desplegada. */
  readonly columnas = computed(() => (this.editable() ? 16 : 14));

  /** Hasta verificar se ven las listas de los registros; aprobada, las que resultaron de la reasignación. */
  readonly listas = computed<ListaModificacion[]>(() => (this.aprobada() ? (this.modificacion()?.listas ?? []) : this.originales()));
  readonly hayCambios = computed(() => Object.keys(this.reasignaciones()).length > 0);
  readonly puedeGrabar = computed(
    () => this.editable() && this.hayCambios() && (!this.guardada() || foto(this.reasignaciones()) !== this.grabada()),
  );

  readonly camposEntidad = computed<SolicitudeInfoField[]>(() => [
    { label: 'Fecha', value: this.modificacion()?.fecha ?? new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) },
    { label: 'Ente rector', value: ENTE_RECTOR },
  ]);

  readonly listasVisibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.listas().filter(
      (l) => !texto || [l.le, l.registro, l.operario, this.nombre(l.operario)].some((v) => v.toLowerCase().includes(texto)),
    );
  });

  /** Pedidos marcados de la lista desde la que se reasignan pedidos. */
  readonly marcadosDeOrigen = computed(() => {
    const r = this.reasignacion();
    const origen = r?.tipo === 'pedidos' ? this.listas().find((l) => claveDe(l) === r.origenes[0]) : undefined;
    return origen ? this.marcadosDe(origen) : [];
  });

  readonly tituloPanel = computed(() => {
    const r = this.reasignacion();
    if (r?.tipo === 'pedidos') return `Asignar operario a ${this.marcadosDeOrigen().length} pedidos`;
    return r && r.origenes.length > 1 ? `Cambiar operario de ${r.origenes.length} listas` : 'Cambiar operario';
  });

  readonly filasOperarios = computed(() => {
    const texto = this.busquedaOperario().trim().toLowerCase();
    // «Lista actual» del operario en el registro de la lista de origen.
    const registro = this.reasignacion()?.origenes[0]?.split('|')[0];
    return OPERARIOS_REASIGNACION.filter((o) => !texto || `${o.codigo} ${o.nombre}`.toLowerCase().includes(texto)).map((o) => {
      const lista = this.originales().find((l) => l.registro === registro && l.operario === o.codigo);
      return { ...o, lista: lista?.le ?? '-', disponibilidad: 'Disponible' };
    }) as unknown as Record<string, unknown>[];
  });

  /** Registros que se pueden sumar con la lupa: los que aún no terminaron. */
  readonly filasRegistros = computed(() => {
    const texto = this.busquedaRegistro().trim().toLowerCase();
    return this.store
      .registros()
      .filter((r) => ESTADOS_REASIGNABLES.includes(r.estado))
      .filter((r) => !texto || [r.numero, r.tipo, ...r.listas.map((l) => l.le)].some((v) => v.toLowerCase().includes(texto)))
      .map((r) => ({
        ...r,
        listasTexto: r.listas.map((l) => l.le).join(', '),
        estadoTexto: ESTADO_LISTA[r.estado],
      })) as unknown as Record<string, unknown>[];
  });

  readonly trazabilidad = computed<ActionTrackerSummary[]>(() => {
    const fecha = this.modificacion()?.fecha ?? '';
    const aprobada = this.aprobada();
    return [
      { label: 'Elaborado por', actionBy: 'RICARDO JOHN DOE BUSTAMANTE', date: fecha },
      { label: 'Verificado por', actionBy: aprobada ? 'RICARDO JOHN DOE BUSTAMANTE' : '', date: aprobada ? fecha : '' },
      { label: 'Aprobado por', actionBy: aprobada ? 'APROBACIÓN AUTOMÁTICA' : '', date: aprobada ? fecha : '' },
    ];
  });

  constructor() {
    const modificacion = this.store.obtenerModificacion(this.id());
    if (modificacion) {
      this.registros.set([...modificacion.registros]);
      this.originales.set(modificacion.originales);
      this.reasignaciones.set({ ...modificacion.reasignaciones });
    } else {
      const registro = this.store.obtenerRegistro(this.parametros.get('registro') ?? '');
      // Sin registro, o con uno que ya terminó, se vuelve a la bandeja.
      if (!registro || !ESTADOS_REASIGNABLES.includes(registro.estado)) {
        void this.router.navigateByUrl(PROCESS_ROUTE);
        return;
      }
      this.registros.set([registro.numero]);
      this.originales.set(listasDeRegistro(registro));
    }
    this.grabada.set(foto(this.reasignaciones()));
    this.abiertas.set(this.listas().slice(0, 1).map(claveDe));
  }

  // ── Tabla ─────────────────────────────────────────────────────────
  nombre(codigo: string): string {
    return OPERARIOS_REASIGNACION.find((o) => o.codigo === codigo)?.nombre ?? codigo;
  }

  private registroDe(lista: ListaModificacion): RegistroExtraccion | undefined {
    return this.store.obtenerRegistro(lista.registro);
  }

  /** Estado de la lista: el de su registro (Recibido, Asignado o Liberado). */
  estadoDe(lista: ListaModificacion): string {
    const r = this.registroDe(lista);
    return r ? ESTADO_LISTA[r.estado] : '';
  }

  /** Método de extracción de la lista: lo define su registro. */
  metodoDe(lista: ListaModificacion): { metodo: string; politica: string; cartonizacion: string; lpn: string } {
    const r = this.registroDe(lista);
    return {
      metodo: r ? ETIQUETA_METODO[r.metodo] : '',
      politica: r?.politica ?? '',
      cartonizacion: r?.cartonizacion === 'Sí' ? 'SÍ' : 'NO',
      lpn: r?.cartonizacion === 'Sí' ? 'Generados' : 'Ciegos',
    };
  }

  pedidosDe(lista: ListaModificacion): PedidoExtraccion[] {
    return lista.pedidos.map((c) => pedidoPorCodigo(c)).filter((p): p is PedidoExtraccion => !!p);
  }

  /** Carga de una lista: pedidos, bienes, volumen y peso. */
  cargaDe(lista: ListaModificacion): { pedidos: number; bienes: number; volumen: string; peso: string } {
    const pedidos = this.pedidosDe(lista);
    return {
      pedidos: pedidos.length,
      bienes: pedidos.reduce((s, p) => s + p.bienes, 0),
      volumen: `${formatoNumero(pedidos.reduce((s, p) => s + p.volumen, 0))} m³`,
      peso: `${formatoMiles(pedidos.reduce((s, p) => s + p.peso, 0))} kg`,
    };
  }

  /** Operario al que se reasigna el pedido (vacío si no se reasigna o si ya se aprobó). */
  destinoDe(pedido: string): string {
    return this.aprobada() ? '' : (this.reasignaciones()[pedido] ?? '');
  }

  /** Texto del indicador de la fila: cuántos pedidos se reasignan o, aprobada, si es una lista nueva. Vacío si no cambió. */
  cambioDe(lista: ListaModificacion): string {
    if (this.aprobada()) return mismaLista(lista, this.originales()) ? '' : 'Lista nueva';
    const n = lista.pedidos.filter((p) => this.reasignaciones()[p]).length;
    return n === 0 ? '' : `${n} ${n === 1 ? 'pedido reasignado' : 'pedidos reasignados'}`;
  }

  marcadosDe(lista: ListaModificacion): string[] {
    return lista.pedidos.filter((p) => this.marcados().includes(p));
  }

  alternar(lista: ListaModificacion): void {
    const k = claveDe(lista);
    this.abiertas.update((a) => (a.includes(k) ? a.filter((c) => c !== k) : [...a, k]));
  }

  marcar(pedido: string, marcado: boolean): void {
    this.marcados.update((a) => (marcado ? [...new Set([...a, pedido])] : a.filter((c) => c !== pedido)));
  }

  marcarLista(lista: ListaModificacion, marcar: boolean): void {
    this.marcados.update((a) => (marcar ? [...new Set([...a, ...lista.pedidos])] : a.filter((c) => !lista.pedidos.includes(c))));
  }

  marcarListaEntera(lista: ListaModificacion, marcada: boolean): void {
    const k = claveDe(lista);
    this.listasMarcadas.update((a) => (marcada ? [...new Set([...a, k])] : a.filter((c) => c !== k)));
  }

  marcarTodasLasListas(marcar: boolean): void {
    this.listasMarcadas.set(marcar ? this.listasVisibles().map(claveDe) : []);
  }

  camposDetalle(p: PedidoExtraccion): SummaryCardField[] {
    return [
      { label: 'Código de pedido', value: p.codigo },
      { label: 'Tipo', value: p.tipo },
      { label: 'Prioridad', value: p.prioridad },
      { label: 'Destino', value: `${p.destinos} ${p.destinos === 1 ? 'destino' : 'destinos'}` },
      { label: 'Bienes', value: p.bienes },
      { label: 'Volumen', value: `${formatoNumero(p.volumen)} m³` },
      { label: 'Peso', value: `${p.peso} kg` },
      { label: 'Fecha', value: p.fecha },
    ];
  }

  // ── Registros (lupa) ──────────────────────────────────────────────
  abrirRegistros(): void {
    this.busquedaRegistro.set('');
    this.registrosElegidos.set([...this.registros()]);
    this.panelRegistros.set(true);
  }

  /**
   * Deja en el documento los registros elegidos: los nuevos se cargan con sus listas actuales y los que se quitan
   * pierden sus reasignaciones.
   */
  aplicarRegistros(elegidos: string[]): void {
    this.panelRegistros.set(false);
    if (elegidos.length === 0) return;
    const quedan = this.registros().filter((n) => elegidos.includes(n));
    const nuevos = elegidos.filter((n) => !quedan.includes(n));
    const quitados = this.registros().length - quedan.length;
    const listasNuevas = nuevos.flatMap((n) => {
      const r = this.store.obtenerRegistro(n);
      return r ? listasDeRegistro(r) : [];
    });
    const originales = [...this.originales().filter((l) => quedan.includes(l.registro)), ...listasNuevas];
    const pedidos = new Set(originales.flatMap((l) => l.pedidos));
    const claves = new Set(originales.map(claveDe));

    this.registros.set([...quedan, ...nuevos]);
    this.originales.set(originales);
    this.reasignaciones.update((a) => Object.fromEntries(Object.entries(a).filter(([p]) => pedidos.has(p))));
    this.marcados.update((a) => a.filter((p) => pedidos.has(p)));
    this.listasMarcadas.update((a) => a.filter((k) => claves.has(k)));
    this.abiertas.update((a) => a.filter((k) => claves.has(k)));

    const partes = [
      nuevos.length ? `Se ${nuevos.length === 1 ? 'agregó 1 registro' : `agregaron ${nuevos.length} registros`}` : '',
      quitados > 0 ? `se ${quitados === 1 ? 'quitó 1 registro' : `quitaron ${quitados} registros`}` : '',
    ].filter(Boolean);
    if (partes.length) this.aviso.set(`${partes.join(' y ')}.`.replace(/^s/, 'S'));
  }

  // ── Reasignación ──────────────────────────────────────────────────
  abrirPanel(reasignacion: Reasignacion): void {
    if (reasignacion.origenes.length === 0) return;
    this.operarioElegido.set([]);
    this.busquedaOperario.set('');
    this.reasignacion.set(reasignacion);
  }

  /**
   * Marca a quién se reasignan los pedidos (de las listas enteras o los marcados); las listas no se separan hasta
   * verificar. Elegir al operario original de una lista quita la reasignación de sus pedidos.
   */
  aplicar(destino: string | undefined): void {
    const reasignacion = this.reasignacion();
    this.reasignacion.set(null);
    if (!reasignacion || !destino) return;
    const origenes = this.originales().filter((l) => reasignacion.origenes.includes(claveDe(l)));
    const cambios = origenes.flatMap((l) =>
      (reasignacion.tipo === 'listas' ? l.pedidos : this.marcadosDe(l)).map((pedido) => ({ pedido, propio: destino === l.operario })),
    );
    if (cambios.length === 0) return;

    this.reasignaciones.update((actual) => {
      const nuevo = { ...actual };
      for (const c of cambios) {
        if (c.propio) delete nuevo[c.pedido];
        else nuevo[c.pedido] = destino;
      }
      return nuevo;
    });
    const tocados = cambios.map((c) => c.pedido);
    this.marcados.update((a) => a.filter((p) => !tocados.includes(p)));
    this.listasMarcadas.set([]);
    const n = cambios.length;
    const cuantos = `${n} ${n === 1 ? 'pedido' : 'pedidos'}`;
    this.aviso.set(
      cambios.every((c) => c.propio)
        ? `Se quitó la reasignación de ${cuantos}.`
        : `${cuantos[0].toUpperCase()}${cuantos.slice(1)} se ${n === 1 ? 'reasignará' : 'reasignarán'} a ${this.nombre(destino)} al verificar.`,
    );
  }

  // ── Acciones ──────────────────────────────────────────────────────
  editar(): void {
    this.marcados.set([]);
    this.listasMarcadas.set([]);
    this.editando.set(true);
  }

  grabar(): void {
    this.modalGrabar.set(false);
    if (!this.puedeGrabar()) return;
    const guardada = this.store.grabarModificacion(this.registros(), this.originales(), this.reasignaciones(), this.id() || undefined);
    this.grabada.set(foto(this.reasignaciones()));
    this.marcados.set([]);
    this.listasMarcadas.set([]);
    this.editando.set(false);
    if (this.id() !== guardada.id) {
      this.id.set(guardada.id);
      void this.router.navigateByUrl(`${MODIFICATION_ROUTE}/${guardada.id}`, { replaceUrl: true });
    }
    this.aviso.set('La solicitud se grabó correctamente.');
  }

  verificar(): void {
    this.modalVerificar.set(false);
    this.store.verificarModificacion(this.id());
    const n = this.listas().length;
    this.abiertas.set(this.listas().slice(0, 1).map(claveDe));
    this.aviso.set(`La solicitud se verificó y se aprobó automáticamente. Quedaron ${n} listas de extracción, una por operario.`);
  }

  eliminar(): void {
    this.store.eliminarModificacion(this.id());
    this.modalEliminar.set(false);
    void this.router.navigateByUrl(PROCESS_ROUTE);
  }

  regresar(): void {
    void this.router.navigateByUrl(PROCESS_ROUTE);
  }
}
