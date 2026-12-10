import { NgClass, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import type { BreadcrumbItem } from '../../../../../shared/components/breadcrumb/breadcrumb.component';
import { RecordsSearchToolbarComponent } from '../../../../../shared/components/records-search-toolbar/records-search-toolbar.component';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';
import { TableControlsComponent } from '../../../../../shared/components/table-controls/table-controls.component';
import { RequestApprovalModalsComponent } from '../../../../../shared/components/request-approval-modals/request-approval-modals.component';
import { SelectionColumn, SelectionSideNavComponent } from '../../../../../shared/components/selection-side-nav/selection-side-nav.component';
import { SolicitudeFormCardComponent } from '../../../../../shared/components/solicitude-form-card/solicitude-form-card.component';
import { SolicitudeInfoCardComponent, SolicitudeInfoField } from '../../../../../shared/components/solicitude-info-card/solicitude-info-card.component';
import type { SolicitudeHeaderState } from '../../../../../shared/components/solicitude-header/solicitude-header.component';
import { SolicitudePageLayoutComponent } from '../../../../../shared/components/solicitude-page-layout/solicitude-page-layout.component';
import { buildProcessBreadcrumbs } from '../../../../../shared/utils/breadcrumbs.util';
import { ActionTrackerComponent, ActionTrackerSummary } from '../../../../../shared/ui/action-tracker/action-tracker.component';
import { AlertComponent } from '../../../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CheckboxComponent } from '../../../../../shared/ui/checkbox/checkbox.component';
import { DocumentSummaryCardComponent } from '../../../../../shared/ui/document-summary-card/document-summary-card.component';
import type { FlowStatus } from '../../../../../shared/ui/flow-status-tag/flow-status-tag.component';
import { IconComponent } from '../../../../../shared/ui/icon/icon.component';
import { RadioComponent } from '../../../../../shared/ui/radio/radio.component';
import { SideNavComponent } from '../../../../../shared/ui/side-nav/side-nav.component';
import { SwitchComponent } from '../../../../../shared/ui/switch/switch.component';
import { SnackbarComponent } from '../../../../../shared/ui/snackbar/snackbar.component';
import { StatusTagComponent } from '../../../../../shared/ui/status-tag/status-tag.component';
import { TagComponent } from '../../../../../shared/ui/tag/tag.component';
import { SummaryCardComponent, SummaryCardField } from '../../../../../shared/ui/summary-card/summary-card.component';
import { TextFieldComponent } from '../../../../../shared/ui/text-field/text-field.component';
import { TooltipDirective } from '../../../../../shared/ui/tooltip/tooltip.directive';
import { PROCESS_ID, PROCESS_ROUTE } from '../../config/extraccion-bienes.rutas';
import {
  ENTE_RECTOR,
  NOMBRE_DOCUMENTO,
  ETIQUETA_METODO,
  MetodoExtraccion,
  OPCIONES_METODO,
  OPCIONES_CARTONIZACION,
  OPERARIOS_MUESTRA,
  PEDIDOS_MUESTRA,
  POLITICAS_INVENTARIO,
  PedidoExtraccion,
  etiquetaLpn,
  formatoMiles,
  formatoNumero,
} from '../../models/extraccion.model';
import { ExtraccionStore } from '../../services/extraccion.store';

interface Paginacion {
  pagina: number;
  filas: number;
}

/** PDF de ejemplo de la lista de extracción: es el mismo para todos los operarios (se abre para imprimirlo). */
const LISTA_EXTRACCION_PDF = 'assets/documentos/lista-extraccion-ejemplo.pdf';
const PAGINACION_INICIAL: Paginacion = { pagina: 1, filas: 10 };

/**
 * Solicitud de Extracción de bienes: el responsable de logística elige los pedidos a extraer, define el método de
 * extracción y asigna operarios. Al grabar queda Elaborada y se ve lo mismo en lectura; al verificar se aprueba
 * automáticamente y el sistema genera las listas de extracción por operario, cada una con sus pedidos. Con datos de
 * muestra y sin backend: la solicitud vive en `ExtraccionStore` mientras la página no se recargue.
 */
@Component({
  selector: 'siaf-solicitud-extraccion',
  standalone: true,
  imports: [
    NgClass,
    NgTemplateOutlet,
    SolicitudePageLayoutComponent,
    RecordsSearchToolbarComponent,
    IconComponent,
    StatusTagComponent,
    TagComponent,
    SolicitudeInfoCardComponent,
    SolicitudeFormCardComponent,
    DocumentSummaryCardComponent,
    SummaryCardComponent,
    SelectionSideNavComponent,
    PaginationComponent,
    TableControlsComponent,
    ButtonComponent,
    CheckboxComponent,
    RadioComponent,
    TextFieldComponent,
    AlertComponent,
    ActionTrackerComponent,
    SideNavComponent,
    RequestApprovalModalsComponent,
    SnackbarComponent,
    SwitchComponent,
    TooltipDirective,
  ],
  template: `
    <div class="min-h-[calc(100vh-56px)] bg-[var(--sys-color-bg-surfaces-surface-lowest)] text-text">
      <siaf-solicitude-page-layout
        [breadcrumbs]="breadcrumbs()"
        role="creator"
        [state]="estadoEncabezado()"
        heading="Extracción de bienes"
        secondaryText="Creación"
        [showReturn]="true"
        [saveDisabled]="!puedeGrabar()"
        [verifyDisabled]="!guardada()"
        (returned)="regresar()"
        (canceled)="regresar()"
        (saved)="modalGrabar.set(true)"
        (edited)="editando.set(true)"
        (verified)="modalVerificar.set(true)"
        (deleted)="modalEliminar.set(true)"
      >
        @if (aprobada()) {
          <siaf-alert
            tone="info"
            title="Listas de extracción generadas por el sistema"
            description="El sistema generó las listas de extracción y asignó a cada operario los pedidos seleccionados."
          />
        }

        @if (guardada()) {
          <section class="grid gap-siaf-md lg:grid-cols-[1fr_360px]">
            <siaf-solicitude-info-card [fields]="camposEntidad()" />
            <siaf-document-summary-card [documentNumber]="numero()" [status]="estadoDocumento()" />
          </section>
        } @else {
          <siaf-solicitude-info-card [fields]="camposEntidad()" [captureOpenDate]="true" />
        }

        <!-- Totales de los pedidos: se repiten en la creación, en lectura y en la vista aprobada. -->
        <ng-template #totalesPedidos>
          <div class="grid gap-siaf-md sm:grid-cols-2 xl:grid-cols-4">
            @for (t of tarjetasTotales(); track t.label) {
              <div class="flex min-h-10 items-center gap-siaf-sm rounded-siaf-md bg-[var(--sys-color-bg-surfaces-highlight)] px-siaf-md py-siaf-sm">
                <span class="min-w-0 flex-1 text-sm text-[var(--sys-color-text-neutral-low)]">{{ t.label }}</span>
                <span class="text-sm font-bold text-[var(--sys-color-text-neutral-medium)]">{{ t.valor }}</span>
              </div>
            }
          </div>
        </ng-template>

        <!-- Cabecera y celdas de la tabla de pedidos (la del formulario y la de cada lista de extracción). -->
        <ng-template #cabeceraPedidos let-seleccionable="seleccionable">
          <thead>
            <tr class="siaf-table-head-row">
              @if (seleccionable) {
                <th class="siaf-table-th w-12"></th>
              }
              <th class="siaf-table-th">Código de pedido</th>
              <th class="siaf-table-th">Tipo</th>
              <th class="siaf-table-th">Prioridad</th>
              <th class="siaf-table-th">Destino</th>
              <th class="siaf-table-th text-center">Bienes</th>
              <th class="siaf-table-th text-center">Fecha</th>
              <th class="siaf-table-th text-center">Estado</th>
              <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
        </ng-template>

        <ng-template #celdasPedido let-p>
          <td class="siaf-table-td whitespace-nowrap">{{ p.codigo }}</td>
          <td class="siaf-table-td">{{ p.tipo }}</td>
          <td class="siaf-table-td">{{ p.prioridad }}</td>
          <td class="siaf-table-td whitespace-nowrap"><siaf-tag size="small">{{ destino(p) }}</siaf-tag></td>
          <td class="siaf-table-td text-center">{{ p.bienes }}</td>
          <td class="siaf-table-td text-center">{{ p.fecha }}</td>
          <td class="siaf-table-td text-center"><siaf-status-tag tone="default" appearance="soft" size="small">Recibido</siaf-status-tag></td>
          <td class="siaf-table-td siaf-table-sticky-cell bg-surface!">
            <span siafTooltip="Ver detalle del pedido">
              <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + p.codigo" (click)="detallePedido.set(p)" />
            </span>
          </td>
        </ng-template>

        @if (aprobada()) {
          <!-- ── Aprobada: método y registros de las listas de extracción (con los totales) ── -->
          <siaf-solicitude-form-card title="Método de extracción">
            <!-- Sin recuadro ni sombra: los datos van directo en la tarjeta, como en el diseño. -->
            <siaf-summary-card class="[&>section]:p-0! [&>section]:shadow-none! [&>section>div]:px-0!" [fields]="camposMetodo()" [maxPerRow]="4" [showIndicator]="false" [showClose]="false" />
          </siaf-solicitude-form-card>

          <siaf-solicitude-form-card title="Registros de listas de extracción">
            <span card-actions siafTooltip="Imprimir todas las listas de extracción">
              <siaf-button variant="outline" size="md" icon="print" [iconOnly]="true" ariaLabel="Imprimir todas las listas de extracción" (click)="imprimirListas()" />
            </span>

            <ng-container [ngTemplateOutlet]="totalesPedidos" />

            <siaf-records-search-toolbar [value]="busquedaListas()" placeholder="Buscar" (valueChange)="busquedaListas.set($event)" (searchSubmit)="busquedaListas.set($event)">
              <ng-container actions>
                <siaf-button variant="text" size="md" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" />
              </ng-container>
            </siaf-records-search-toolbar>

            <!-- Sin alto máximo: la lista desplegada se lee de corrido. Encabezado agrupado como en el diseño. -->
            <div class="siaf-table-shell max-h-none!">
              <table class="siaf-table">
                <thead>
                  <tr class="siaf-table-head-row">
                    <th class="siaf-table-th w-12 border-b border-[var(--sys-color-divider-strong)]" rowspan="2"></th>
                    <th class="siaf-table-th border-b border-r border-[var(--sys-color-divider-strong)] text-center" colspan="2">Registro</th>
                    <th class="siaf-table-th border-b border-r border-[var(--sys-color-divider-strong)] text-center" colspan="2">Asignación</th>
                    <th class="siaf-table-th border-b border-[var(--sys-color-divider-strong)] text-center" colspan="4">Carga</th>
                    <th class="siaf-table-th siaf-table-sticky-cell" rowspan="2"><span class="sr-only">Acciones</span></th>
                  </tr>
                  <tr class="siaf-table-head-row">
                    <th class="siaf-table-th">Lista de extracción</th>
                    <th class="siaf-table-th border-r border-[var(--sys-color-divider-strong)]">Estado</th>
                    <th class="siaf-table-th">Código</th>
                    <th class="siaf-table-th border-r border-[var(--sys-color-divider-strong)]">Operario</th>
                    <th class="siaf-table-th text-center">Pedidos</th>
                    <th class="siaf-table-th text-center">Bienes</th>
                    <th class="siaf-table-th text-center">Volumen</th>
                    <th class="siaf-table-th text-center">Peso</th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of listasVisibles(); track l.operario.codigo) {
                    @let abierta = listasAbiertas().includes(l.operario.codigo);
                    <tr class="siaf-table-row">
                      <td class="siaf-table-td">
                        <button
                          class="inline-flex size-6 items-center justify-center rounded-siaf-sm hover:bg-surface-muted"
                          type="button"
                          [attr.aria-expanded]="abierta"
                          [attr.aria-label]="(abierta ? 'Ocultar' : 'Ver') + ' los pedidos de ' + l.le"
                          (click)="alternarLista(l.operario.codigo)"
                        >
                          <siaf-icon [name]="abierta ? 'expand_less' : 'expand_more'" [size]="20" />
                        </button>
                      </td>
                      @let carga = cargaDe(l.operario.codigo);
                      <td class="siaf-table-td whitespace-nowrap">{{ l.le }}</td>
                      <td class="siaf-table-td"><siaf-status-tag tone="default" appearance="soft" size="small">Asignado</siaf-status-tag></td>
                      <td class="siaf-table-td">{{ l.operario.codigo }}</td>
                      <td class="siaf-table-td">{{ l.operario.nombre }}</td>
                      <td class="siaf-table-td text-center">{{ carga.pedidos }}</td>
                      <td class="siaf-table-td text-center">{{ carga.bienes }}</td>
                      <td class="siaf-table-td whitespace-nowrap text-center">{{ carga.volumen }}</td>
                      <td class="siaf-table-td whitespace-nowrap text-center">{{ carga.peso }}</td>
                      <td class="siaf-table-td siaf-table-sticky-cell bg-surface!">
                        <span siafTooltip="Imprimir lista de extracción">
                          <siaf-button variant="text" size="sm" icon="print" [iconOnly]="true" [ariaLabel]="'Imprimir la lista ' + l.le" (click)="imprimirListas(l.operario.codigo)" />
                        </span>
                      </td>
                    </tr>
                    @if (abierta) {
                      <tr class="bg-[var(--sys-color-bg-surfaces-surface-low)]">
                        <td colspan="10" class="py-siaf-md pl-12 pr-siaf-md">
                          <div class="siaf-table-shell">
                            <table class="siaf-table">
                              <ng-container [ngTemplateOutlet]="cabeceraPedidos" [ngTemplateOutletContext]="{ seleccionable: false }" />
                              <tbody>
                                @for (p of pedidosDe(l.operario.codigo); track p.codigo) {
                                  <tr class="siaf-table-row">
                                    <ng-container [ngTemplateOutlet]="celdasPedido" [ngTemplateOutletContext]="{ $implicit: p }" />
                                  </tr>
                                } @empty {
                                  <tr><td colspan="8" class="siaf-table-td text-center">Sin pedidos asignados.</td></tr>
                                }
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    }
                  } @empty {
                    <tr><td colspan="10" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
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
        } @else {
          <!-- ── Pedidos a extraer ── -->
          <siaf-solicitude-form-card title="Pedidos a extraer">
            @if (!soloLectura()) {
              <span card-actions>
                <siaf-button variant="filled" size="md" icon="search" [iconOnly]="true" ariaLabel="Seleccionar pedidos" (click)="abrirPanelPedidos()" />
              </span>
            }

            @if (pedidos().length === 0) {
              <div class="flex min-h-[49px] items-center rounded-siaf-md bg-[var(--sys-color-bg-surfaces-surface-low)] px-siaf-md py-siaf-sm">
                <p class="m-0 text-sm text-[var(--sys-color-text-neutral-medium)]">No se ha seleccionado ningún pedido. Haga clic en el botón para realizar una selección.</p>
              </div>
            } @else {
              <ng-container [ngTemplateOutlet]="totalesPedidos" />

              <siaf-records-search-toolbar [value]="busquedaTabla()" placeholder="Buscar" (valueChange)="buscarEnTabla($event)" (searchSubmit)="buscarEnTabla($event)">
                <ng-container actions>
                  <siaf-button variant="text" size="md" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" />
                </ng-container>
              </siaf-records-search-toolbar>

              <siaf-table-controls
                selectAllLabel="Seleccionar todos los pedidos"
                deleteLabel="Quitar pedidos seleccionados"
                [showSelection]="!soloLectura()"
                [showDeleteAction]="!soloLectura()"
                [checked]="todosMarcados()"
                [indeterminate]="marcados().length > 0 && !todosMarcados()"
                [selectedCount]="marcados().length"
                [page]="pagPedidos().pagina"
                [pageSize]="pagPedidos().filas"
                [totalItems]="pedidosTabla().length"
                [totalPages]="totalPaginas(pedidosTabla().length, pagPedidos().filas)"
                (selectionChange)="marcarTodos($event)"
                (delete)="quitarMarcados()"
                (previous)="irA(pagPedidos, -1, pedidosTabla().length)"
                (next)="irA(pagPedidos, 1, pedidosTabla().length)"
              />

              <div class="siaf-table-shell">
                <table class="siaf-table">
                  <ng-container [ngTemplateOutlet]="cabeceraPedidos" [ngTemplateOutletContext]="{ seleccionable: !soloLectura() }" />
                  <tbody>
                    @for (p of paginaPedidos(); track p.codigo) {
                      <tr class="siaf-table-row" [ngClass]="marcados().includes(p.codigo) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                        @if (!soloLectura()) {
                          <td class="siaf-table-td">
                            <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + p.codigo" [checked]="marcados().includes(p.codigo)" (checkedChange)="marcar(p.codigo, $event)" />
                          </td>
                        }
                        <ng-container [ngTemplateOutlet]="celdasPedido" [ngTemplateOutletContext]="{ $implicit: p }" />
                      </tr>
                    } @empty {
                      <tr><td [attr.colspan]="soloLectura() ? 8 : 9" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
                    }
                  </tbody>
                </table>
              </div>

              <siaf-pagination
                position="Bottom"
                [rowPage]="true"
                [page]="pagPedidos().pagina"
                [pageSize]="pagPedidos().filas"
                [rowsPerPage]="pagPedidos().filas"
                [totalItems]="pedidosTabla().length"
                [totalPages]="totalPaginas(pedidosTabla().length, pagPedidos().filas)"
                (previous)="irA(pagPedidos, -1, pedidosTabla().length)"
                (next)="irA(pagPedidos, 1, pedidosTabla().length)"
                (rowsPerPageChange)="cambiarFilas(pagPedidos, $event)"
              />
            }
          </siaf-solicitude-form-card>

          <!-- ── Método de extracción ── -->
          <siaf-solicitude-form-card title="Método de extracción">
            @if (pedidos().length === 0) {
              <div class="flex min-h-[49px] items-center rounded-siaf-md bg-[var(--sys-color-bg-surfaces-surface-low)] px-siaf-md py-siaf-sm">
                <p class="m-0 text-sm text-[var(--sys-color-text-neutral-medium)]">Seleccione al menos un pedido para configurar el método de extracción.</p>
              </div>
            } @else {
              <div class="flex flex-col gap-siaf-md">
                <siaf-radio-group
                  label="Método"
                  name="metodo-extraccion"
                  [inline]="true"
                  [disabled]="soloLectura()"
                  [options]="opcionesMetodo"
                  [value]="metodo()"
                  (valueChange)="metodo.set($any($event))"
                />
                <div class="grid gap-siaf-md md:grid-cols-3">
                  <siaf-input
                    label="Política de inventario"
                    type="select"
                    [required]="true"
                    [disabled]="soloLectura()"
                    [options]="politicas"
                    [value]="politica()"
                    (valueChange)="politica.set($any($event))"
                  />
                  <siaf-input
                    label="Cartonización"
                    type="select"
                    [required]="true"
                    [disabled]="soloLectura()"
                    [options]="opcionesCartonizacion"
                    [value]="cartonizacion()"
                    (valueChange)="cartonizacion.set($any($event))"
                  />
                  <siaf-input label="LPN" [required]="!lpn()" [disabled]="true" [value]="lpn()" />
                </div>
              </div>
            }
          </siaf-solicitude-form-card>

          <!-- ── Asignación de operarios ── -->
          <siaf-solicitude-form-card title="Asignación de operarios">
            @if (soloLectura()) {
              <div class="siaf-table-shell">
                <table class="siaf-table">
                  <thead>
                    <tr class="siaf-table-head-row">
                      <th class="siaf-table-th w-[150px]">Código</th>
                      <th class="siaf-table-th">Operario</th>
                      <th class="siaf-table-th w-[120px] text-center">Zona</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (o of operariosElegidos(); track o.codigo) {
                      <tr class="siaf-table-row">
                        <td class="siaf-table-td">{{ o.codigo }}</td>
                        <td class="siaf-table-td">{{ o.nombre }}</td>
                        <td class="siaf-table-td text-center">-</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <siaf-switch label="Asignar a todos" [checked]="todosAsignados()" (checkedChange)="asignarTodos($event)" />
              <div class="siaf-table-shell">
                <table class="siaf-table">
                  <thead>
                    <tr class="siaf-table-head-row">
                      <th class="siaf-table-th w-[100px]">Asignar</th>
                      <th class="siaf-table-th w-[150px]">Código</th>
                      <th class="siaf-table-th">Operario</th>
                      <th class="siaf-table-th w-[120px] text-center">Zona</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (o of operarios; track o.codigo) {
                      @let asignado = operariosAsignados().includes(o.codigo);
                      <tr class="siaf-table-row" [ngClass]="asignado ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                        <td class="siaf-table-td">
                          <siaf-switch [ariaLabel]="'Asignar a ' + o.nombre" [checked]="asignado" (checkedChange)="alternarOperario(o.codigo)" />
                        </td>
                        <td class="siaf-table-td">{{ o.codigo }}</td>
                        <td class="siaf-table-td">{{ o.nombre }}</td>
                        <td class="siaf-table-td text-center">-</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </siaf-solicitude-form-card>
        }

        @if (guardada() && !editando()) {
          <siaf-action-tracker [showSummaryCards]="true" [showTabs]="false" [summaryItems]="trazabilidad()" />
        }
      </siaf-solicitude-page-layout>

      <!-- Panel «Seleccionar pedidos» -->
      <siaf-selection-side-nav
        title="Seleccionar pedidos"
        mode="multiple"
        idKey="codigo"
        [open]="panelPedidos()"
        [rows]="paginaPanel()"
        [columns]="columnasPedidos"
        [searchValue]="busquedaPedidos()"
        [selectedIds]="seleccionPanel()"
        [showSelectAll]="true"
        [selectAllChecked]="seleccionPanel().length === pedidosFiltrados().length && pedidosFiltrados().length > 0"
        [selectAllIndeterminate]="seleccionPanel().length > 0 && seleccionPanel().length < pedidosFiltrados().length"
        [paginated]="true"
        [showTopPagination]="true"
        [totalItems]="pedidosFiltrados().length"
        [page]="pagPanel().pagina"
        [pageSize]="pagPanel().filas"
        [rowsPerPage]="pagPanel().filas"
        (previousPage)="irA(pagPanel, -1, pedidosFiltrados().length)"
        (nextPage)="irA(pagPanel, 1, pedidosFiltrados().length)"
        (rowsPerPageChange)="cambiarFilas(pagPanel, $event)"
        (searchChange)="buscarPedidos($event)"
        (selectionChange)="seleccionPanel.set($event)"
        (selectAllChange)="seleccionarTodosPanel($event)"
        (accepted)="aceptarPedidos($event)"
        (closed)="panelPedidos.set(false)"
      />

      <!-- Panel «Detalle del pedido» -->
      <siaf-side-nav title="Detalle del pedido" [open]="detallePedido() !== null" [showFooter]="false" (closed)="detallePedido.set(null)">
        @if (detallePedido(); as p) {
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
export class SolicitudExtraccionComponent {
  readonly formatoNumero = formatoNumero;
  readonly formatoMiles = formatoMiles;

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(ExtraccionStore);

  readonly nombreDocumento = NOMBRE_DOCUMENTO;
  readonly operarios = OPERARIOS_MUESTRA;
  readonly opcionesMetodo = OPCIONES_METODO;
  readonly opcionesCartonizacion = OPCIONES_CARTONIZACION;
  readonly politicas = POLITICAS_INVENTARIO;
  readonly columnasPedidos: SelectionColumn<Record<string, unknown>>[] = [
    { key: 'codigo', label: 'Código de pedido', widthClass: 'w-[170px]' },
    { key: 'tipo', label: 'Tipo', widthClass: 'w-[110px]' },
    { key: 'prioridad', label: 'Prioridad', widthClass: 'w-[100px]' },
    { key: 'destino', label: 'Destino', widthClass: 'w-[110px]' },
    { key: 'bienes', label: 'Bienes', widthClass: 'w-[70px]', cellClass: 'text-right' },
    { key: 'fecha', label: 'Fecha', widthClass: 'w-[110px]' },
  ];

  /** Id de la solicitud abierta (ruta `:id`); sin él, se está creando una nueva. */
  readonly id = signal(this.route.snapshot.paramMap.get('id') ?? '');
  readonly editando = signal(false);

  // Formulario
  readonly pedidos = signal<PedidoExtraccion[]>([]);
  readonly marcados = signal<string[]>([]);
  readonly metodo = signal<MetodoExtraccion | ''>('');
  readonly politica = signal('');
  readonly cartonizacion = signal('');
  readonly operariosAsignados = signal<string[]>([]);

  // Paneles, modales y paginación
  readonly panelPedidos = signal(false);
  readonly seleccionPanel = signal<string[]>([]);
  readonly busquedaPedidos = signal('');
  readonly detallePedido = signal<PedidoExtraccion | null>(null);
  readonly modalGrabar = signal(false);
  readonly modalVerificar = signal(false);
  readonly modalEliminar = signal(false);
  readonly aviso = signal('');
  readonly pagPedidos = signal<Paginacion>({ ...PAGINACION_INICIAL });

  readonly busquedaTabla = signal('');
  readonly busquedaListas = signal('');
  readonly listasAbiertas = signal<string[]>([]);

  readonly guardada = computed(() => this.id() !== '' && this.store.obtener(this.id()) !== undefined);
  readonly aprobada = computed(() => this.store.obtener(this.id())?.estado === 'Aprobado');
  readonly numero = computed(() => this.store.obtener(this.id())?.numero ?? '');
  readonly soloLectura = computed(() => this.guardada() && !this.editando());
  readonly estadoDocumento = computed<FlowStatus>(() => (this.store.obtener(this.id())?.estado ?? 'Elaborado') as FlowStatus);
  readonly estadoEncabezado = computed<SolicitudeHeaderState>(() => {
    if (!this.guardada()) return 'new';
    if (this.editando()) return 'edit';
    return this.aprobada() ? 'approved' : 'elaborated';
  });
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => buildProcessBreadcrumbs(PROCESS_ID, PROCESS_ROUTE, 'Extracción de bienes'));

  readonly camposEntidad = computed<SolicitudeInfoField[]>(() => [
    { label: 'Fecha', value: this.store.obtener(this.id())?.fecha ?? '' },
    { label: 'Ente rector', value: ENTE_RECTOR },
  ]);

  readonly pedidosFiltrados = computed(() => {
    const texto = this.busquedaPedidos().trim().toLowerCase();
    return PEDIDOS_MUESTRA.filter((p) => !texto || [p.codigo, p.tipo, p.prioridad].some((v) => v.toLowerCase().includes(texto))).map((p) => ({
      ...p,
      destino: this.destino(p),
    })) as unknown as Record<string, unknown>[];
  });

  readonly pagPanel = signal<Paginacion>({ ...PAGINACION_INICIAL });
  readonly paginaPanel = computed(() => this.cortar(this.pedidosFiltrados(), this.pagPanel()));
  /** Pedidos de la tabla del formulario, con la búsqueda aplicada. */
  readonly pedidosTabla = computed(() => {
    const texto = this.busquedaTabla().trim().toLowerCase();
    return this.pedidos().filter((p) => !texto || [p.codigo, p.tipo, p.prioridad].some((v) => v.toLowerCase().includes(texto)));
  });
  readonly paginaPedidos = computed(() => this.cortar(this.pedidosTabla(), this.pagPedidos()));
  readonly todosMarcados = computed(() => this.pedidos().length > 0 && this.marcados().length === this.pedidos().length);
  readonly operariosElegidos = computed(() => this.operarios.filter((o) => this.operariosAsignados().includes(o.codigo)));

  readonly totales = computed(() => {
    const p = this.pedidos();
    return {
      pedidos: p.length,
      bienes: p.reduce((s, x) => s + x.bienes, 0),
      volumen: p.reduce((s, x) => s + x.volumen, 0),
      peso: p.reduce((s, x) => s + x.peso, 0),
    };
  });

  readonly tarjetasTotales = computed(() => {
    const t = this.totales();
    return [
      { label: 'Pedidos totales:', valor: String(t.pedidos) },
      { label: 'Bienes totales:', valor: String(t.bienes) },
      { label: 'Volumen total:', valor: `${formatoNumero(t.volumen)} m³` },
      { label: 'Peso total:', valor: `${formatoMiles(t.peso)} kg` },
    ];
  });

  /** Reparto: los pedidos, en orden, se dividen en bloques seguidos entre los operarios asignados. */
  private readonly reparto = computed(() => {
    const asignados = this.operariosElegidos();
    const mapa = new Map<string, PedidoExtraccion[]>();
    const pedidos = this.pedidos();
    const porOperario = Math.ceil(pedidos.length / Math.max(1, asignados.length));
    asignados.forEach((o, i) => mapa.set(o.codigo, pedidos.slice(i * porOperario, (i + 1) * porOperario)));
    return mapa;
  });

  /** El LPN no se elige: depende de la cartonización (sin cartonización, LPN ciegos; con cartonización, LPN generados). */
  readonly lpn = computed(() => etiquetaLpn(this.cartonizacion()));
  readonly opcionesLpn = computed(() => (this.lpn() ? [{ label: this.lpn(), value: this.lpn() }] : []));

  readonly puedeGrabar = computed(
    () =>
      !this.soloLectura() &&
      this.pedidos().length > 0 &&
      !!this.metodo() &&
      !!this.politica() &&
      !!this.cartonizacion() &&
      this.operariosAsignados().length > 0,
  );

  /** «Datos de registro de extracción» de la vista aprobada. */
  readonly camposMetodo = computed<SummaryCardField[]>(() => {
    const m = this.metodo();
    return [
      { label: 'Método de extracción', value: m ? ETIQUETA_METODO[m] : '' },
      { label: 'Política de inventario', value: this.politica() },
      { label: 'Cartonización', value: this.cartonizacion() === 'si' ? 'SÍ' : 'NO' },
      { label: 'LPN', value: this.cartonizacion() === 'si' ? 'Generados' : 'Ciegos' },
    ];
  });

  /** Una lista de extracción (LE) por operario asignado, numeradas en el orden de la tabla. */
  readonly listas = computed(() =>
    this.operariosElegidos().map((operario, i) => ({ operario, le: `LE-2026-A-${String(25 + i).padStart(3, '0')}` })),
  );
  readonly listasVisibles = computed(() => {
    const texto = this.busquedaListas().trim().toLowerCase();
    return this.listas().filter((l) => !texto || [l.operario.codigo, l.operario.nombre, l.le].some((v) => v.toLowerCase().includes(texto)));
  });

  readonly trazabilidad = computed<ActionTrackerSummary[]>(() => {
    const registro = this.store.obtener(this.id());
    const aprobada = registro?.estado === 'Aprobado';
    return [
      { label: 'Elaborado por', actionBy: 'RICARDO JOHN DOE BUSTAMANTE', date: registro?.fecha ?? '' },
      { label: 'Verificado por', actionBy: aprobada ? 'RICARDO JOHN DOE BUSTAMANTE' : '', date: aprobada ? (registro?.fecha ?? '') : '' },
      { label: 'Aprobado por', actionBy: aprobada ? 'APROBACIÓN AUTOMÁTICA' : '', date: aprobada ? (registro?.fecha ?? '') : '' },
    ];
  });

  constructor() {
    const existente = this.store.obtener(this.id());
    if (this.id() && !existente) {
      void this.router.navigateByUrl(PROCESS_ROUTE);
      return;
    }
    if (existente) {
      this.cargar(existente.id);
      // La primera lista llega abierta, como en el diseño.
      this.listasAbiertas.set(this.listas().slice(0, 1).map((l) => l.operario.codigo));
    }
  }

  private cargar(id: string): void {
    const s = this.store.obtener(id);
    if (!s) return;
    this.pedidos.set(PEDIDOS_MUESTRA.filter((p) => s.pedidos.includes(p.codigo)));
    this.metodo.set(s.metodo);
    this.politica.set(s.politica);
    this.cartonizacion.set(s.cartonizacion);
    this.operariosAsignados.set([...s.operarios]);
  }

  // ── Tablas ────────────────────────────────────────────────────────
  destino(p: PedidoExtraccion): string {
    return `${p.destinos} destino${p.destinos === 1 ? '' : 's'}`;
  }

  camposDetalle(p: PedidoExtraccion): SummaryCardField[] {
    return [
      { label: 'Código de pedido', value: p.codigo },
      { label: 'Tipo', value: p.tipo },
      { label: 'Prioridad', value: p.prioridad },
      { label: 'Destino', value: this.destino(p) },
      { label: 'Bienes', value: p.bienes },
      { label: 'Volumen', value: `${formatoNumero(p.volumen)} m³` },
      { label: 'Peso', value: `${p.peso} kg` },
      { label: 'Fecha', value: p.fecha },
    ];
  }

  totalPaginas(total: number, filas: number): number {
    return Math.max(1, Math.ceil(total / filas));
  }

  private cortar<T>(lista: readonly T[], p: Paginacion): T[] {
    const inicio = (p.pagina - 1) * p.filas;
    return lista.slice(inicio, inicio + p.filas);
  }

  irA(estado: ReturnType<typeof signal<Paginacion>>, delta: number, total: number): void {
    estado.update((p) => ({ ...p, pagina: Math.min(Math.max(1, p.pagina + delta), this.totalPaginas(total, p.filas)) }));
  }

  cambiarFilas(estado: ReturnType<typeof signal<Paginacion>>, filas: number): void {
    estado.set({ pagina: 1, filas });
  }

  // ── Pedidos ───────────────────────────────────────────────────────
  abrirPanelPedidos(): void {
    this.seleccionPanel.set(this.pedidos().map((p) => p.codigo));
    this.busquedaPedidos.set('');
    this.pagPanel.set({ ...PAGINACION_INICIAL });
    this.panelPedidos.set(true);
  }

  buscarPedidos(texto: string): void {
    this.busquedaPedidos.set(texto);
    this.pagPanel.update((p) => ({ ...p, pagina: 1 }));
  }

  /** El checkbox masivo del panel marca (o desmarca) todas las filas que muestra, respetando la búsqueda. */
  seleccionarTodosPanel(marcar: boolean): void {
    const visibles = this.pedidosFiltrados().map((p) => p['codigo'] as string);
    this.seleccionPanel.update((actual) => (marcar ? Array.from(new Set([...actual, ...visibles])) : actual.filter((c) => !visibles.includes(c))));
  }

  aceptarPedidos(codigos: string[]): void {
    this.pedidos.set(PEDIDOS_MUESTRA.filter((p) => codigos.includes(p.codigo)));
    this.marcados.set([]);
    this.panelPedidos.set(false);
    this.pagPedidos.set({ ...PAGINACION_INICIAL });
  }

  marcar(codigo: string, marcado: boolean): void {
    this.marcados.update((m) => (marcado ? [...m, codigo] : m.filter((c) => c !== codigo)));
  }

  marcarTodos(marcado: boolean): void {
    this.marcados.set(marcado ? this.pedidos().map((p) => p.codigo) : []);
  }

  buscarEnTabla(texto: string): void {
    this.busquedaTabla.set(texto);
    this.pagPedidos.update((p) => ({ ...p, pagina: 1 }));
  }

  quitarMarcados(): void {
    this.pedidos.update((lista) => lista.filter((p) => !this.marcados().includes(p.codigo)));
    this.marcados.set([]);
  }

  // ── Operarios ─────────────────────────────────────────────────────
  alternarOperario(codigo: string): void {
    this.operariosAsignados.update((a) => (a.includes(codigo) ? a.filter((c) => c !== codigo) : [...a, codigo]));
  }

  readonly todosAsignados = computed(() => this.operariosAsignados().length === this.operarios.length);

  asignarTodos(asignar: boolean): void {
    this.operariosAsignados.set(asignar ? this.operarios.map((o) => o.codigo) : []);
  }

  /** Cantidad de bienes de los pedidos que le tocan al operario. */
  /** Carga de la lista de un operario: pedidos, bienes, volumen y peso. */
  cargaDe(codigo: string): { pedidos: number; bienes: number; volumen: string; peso: string } {
    const pedidos = this.pedidosDe(codigo);
    return {
      pedidos: pedidos.length,
      bienes: pedidos.reduce((s, p) => s + p.bienes, 0),
      volumen: `${formatoNumero(pedidos.reduce((s, p) => s + p.volumen, 0))} m³`,
      peso: `${formatoMiles(pedidos.reduce((s, p) => s + p.peso, 0))} kg`,
    };
  }

  pedidosDe(codigo: string): PedidoExtraccion[] {
    return this.reparto().get(codigo) ?? [];
  }

  alternarLista(codigo: string): void {
    this.listasAbiertas.update((a) => (a.includes(codigo) ? a.filter((c) => c !== codigo) : [...a, codigo]));
  }

  // ── Impresión ─────────────────────────────────────────────────────
  /** Abre la lista de extracción de ejemplo para imprimirla (el mismo PDF para todas las listas). */
  imprimirListas(_operario?: string): void {
    window.open(LISTA_EXTRACCION_PDF, '_blank', 'noopener');
  }

  // ── Acciones ──────────────────────────────────────────────────────
  grabar(): void {
    this.modalGrabar.set(false);
    if (!this.puedeGrabar()) return;
    const guardada = this.store.grabar(
      {
        pedidos: this.pedidos().map((p) => p.codigo),
        metodo: this.metodo() as MetodoExtraccion,
        politica: this.politica(),
        cartonizacion: this.cartonizacion() as 'si' | 'no',
        operarios: this.operariosAsignados(),
      },
      this.id() || undefined,
    );
    this.editando.set(false);
    if (this.id() !== guardada.id) {
      this.id.set(guardada.id);
      void this.router.navigateByUrl(`${PROCESS_ROUTE}/solicitud/${guardada.id}`, { replaceUrl: true });
    }
    this.busquedaTabla.set('');
    this.aviso.set('La solicitud se grabó correctamente.');
  }

  verificar(): void {
    this.store.verificar(this.id());
    this.modalVerificar.set(false);
    this.listasAbiertas.set(this.listas().slice(0, 1).map((l) => l.operario.codigo));
    this.aviso.set('La solicitud se verificó y se aprobó automáticamente.');
  }

  eliminar(): void {
    this.store.eliminar(this.id());
    this.modalEliminar.set(false);
    void this.router.navigateByUrl(PROCESS_ROUTE);
  }

  regresar(): void {
    void this.router.navigateByUrl(PROCESS_ROUTE);
  }
}
