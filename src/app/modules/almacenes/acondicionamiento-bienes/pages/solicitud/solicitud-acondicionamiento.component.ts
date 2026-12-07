import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import type { BreadcrumbItem } from '../../../../../shared/components/breadcrumb/breadcrumb.component';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';
import { RequestApprovalModalsComponent } from '../../../../../shared/components/request-approval-modals/request-approval-modals.component';
import { SelectionSideNavComponent } from '../../../../../shared/components/selection-side-nav/selection-side-nav.component';
import { RecordsSearchToolbarComponent } from '../../../../../shared/components/records-search-toolbar/records-search-toolbar.component';
import { SolicitudeFormCardComponent } from '../../../../../shared/components/solicitude-form-card/solicitude-form-card.component';
import { SolicitudeInfoCardComponent, SolicitudeInfoField } from '../../../../../shared/components/solicitude-info-card/solicitude-info-card.component';
import type { SolicitudeHeaderState } from '../../../../../shared/components/solicitude-header/solicitude-header.component';
import { SolicitudePageLayoutComponent } from '../../../../../shared/components/solicitude-page-layout/solicitude-page-layout.component';
import { TableControlsComponent } from '../../../../../shared/components/table-controls/table-controls.component';
import { buildProcessBreadcrumbs } from '../../../../../shared/utils/breadcrumbs.util';
import { ActionTrackerComponent, ActionTrackerSummary } from '../../../../../shared/ui/action-tracker/action-tracker.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CheckboxComponent } from '../../../../../shared/ui/checkbox/checkbox.component';
import { DocumentSummaryCardComponent } from '../../../../../shared/ui/document-summary-card/document-summary-card.component';
import { FlowStatusTagComponent } from '../../../../../shared/ui/flow-status-tag/flow-status-tag.component';
import { IconComponent } from '../../../../../shared/ui/icon/icon.component';
import { SideNavComponent } from '../../../../../shared/ui/side-nav/side-nav.component';
import { SnackbarComponent } from '../../../../../shared/ui/snackbar/snackbar.component';
import { StatusTagComponent } from '../../../../../shared/ui/status-tag/status-tag.component';
import { SummaryCardComponent, SummaryCardField } from '../../../../../shared/ui/summary-card/summary-card.component';
import { TagComponent } from '../../../../../shared/ui/tag/tag.component';
import { TooltipDirective } from '../../../../../shared/ui/tooltip/tooltip.directive';
import { AsignarOperarioPanelComponent } from '../../components/asignar-operario-panel.component';
import { DetallePedidoComponent } from '../../components/detalle-pedido.component';
import { PROCESS_ID, PROCESS_ROUTE } from '../../config/acondicionamiento-bienes.rutas';
import { ENTE_RECTOR, formatoMiles, formatoNumero } from '../../../extraccion-bienes/models/extraccion.model';
import {
  FILAS_ACONDICIONAMIENTO,
  NOMBRE_DOCUMENTO_ACONDICIONAMIENTO,
  OperarioAcondicionamiento,
  PEDIDOS_EXTRAIDOS,
  PedidoExtraido,
  bienesDe,
  porAcondicionar,
} from '../../models/acondicionamiento.model';

interface Paginacion {
  pagina: number;
  filas: number;
}

/**
 * Formulario «Acondicionamiento de bienes»: empieza vacío; con la lupa se eligen los pedidos extraídos y a cada uno se
 * le asignan operarios (por fila o en bloque). Con todos asignados se puede grabar: queda Elaborado, con la misma tabla
 * en lectura. Al verificar se aprueba automáticamente y muestra los datos del registro, los totales, la lista de
 * acondicionamiento, el resumen y la trazabilidad. Con datos de muestra y sin backend; imprimir es solo un ícono.
 */
@Component({
  selector: 'siaf-solicitud-acondicionamiento',
  standalone: true,
  imports: [
    SolicitudePageLayoutComponent,
    SolicitudeInfoCardComponent,
    SolicitudeFormCardComponent,
    DocumentSummaryCardComponent,
    SummaryCardComponent,
    RecordsSearchToolbarComponent,
    TableControlsComponent,
    PaginationComponent,
    ActionTrackerComponent,
    ButtonComponent,
    CheckboxComponent,
    FlowStatusTagComponent,
    IconComponent,
    StatusTagComponent,
    TagComponent,
    TooltipDirective,
    SelectionSideNavComponent,
    DetallePedidoComponent,
    SideNavComponent,
    AsignarOperarioPanelComponent,
    RequestApprovalModalsComponent,
    SnackbarComponent,
  ],
  template: `
    <div class="min-h-[calc(100vh-56px)] bg-[var(--sys-color-bg-surfaces-surface-lowest)] text-text">
      <siaf-solicitude-page-layout
        [breadcrumbs]="breadcrumbs"
        role="creator"
        [state]="estadoEncabezado()"
        heading="Acondicionamiento de bienes"
        secondaryText="Creación"
        [showReturn]="true"
        (returned)="regresar()"
        (canceled)="regresar()"
        [saveDisabled]="!puedeGrabar()"
        [verifyDisabled]="!guardada()"
        (saved)="modalGrabar.set(true)"
        (edited)="marcadas.set([]); editando.set(true)"
        (verified)="modalVerificar.set(true)"
        (deleted)="modalEliminar.set(true)"
      >
        @if (guardada()) {
          <section class="grid gap-siaf-md lg:grid-cols-[1fr_360px]">
            <siaf-solicitude-info-card [fields]="camposEntidad" />
            <siaf-document-summary-card documentNumber="2025-000001" [status]="aprobada() ? 'Aprobado' : 'Elaborado'" />
          </section>
        }

        @if (!guardada() && seleccion().length > 0) {
          <siaf-solicitude-info-card [fields]="camposEntidad" />
        }

        @if (seleccion().length === 0) {
          <siaf-solicitude-form-card title="Registro de pedidos extraídos">
            <span card-actions>
              <siaf-button variant="filled" size="md" icon="search" [iconOnly]="true" ariaLabel="Seleccionar pedido" (click)="abrirPanel()" />
            </span>
            <div class="flex min-h-[49px] items-center rounded-siaf-md bg-[var(--sys-color-bg-surfaces-surface-low)] px-siaf-md py-siaf-sm">
              <p class="m-0 text-sm text-[var(--sys-color-text-neutral-medium)]">No se ha seleccionado ningún pedido. Haga clic en el botón para realizar una selección.</p>
            </div>
          </siaf-solicitude-form-card>
        } @else if (!aprobada()) {

        <siaf-solicitude-form-card title="Registro de pedidos extraídos">
          @if (editable()) {
            <span card-actions>
              <siaf-button variant="filled" size="md" icon="search" [iconOnly]="true" ariaLabel="Seleccionar pedido" (click)="abrirPanel()" />
            </span>
          }

          <siaf-records-search-toolbar [value]="busqueda()" placeholder="Buscar" (valueChange)="buscar($event)" (searchSubmit)="buscar($event)">
            <ng-container actions>
              <siaf-button variant="text" size="md" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" />
              <siaf-button variant="text" size="md" icon="more_vert" [iconOnly]="true" ariaLabel="Más opciones" />
            </ng-container>
          </siaf-records-search-toolbar>

          <siaf-table-controls
            selectAllLabel="Seleccionar todos los pedidos"
            deleteLabel="Quitar los pedidos seleccionados"
            [showSelection]="editable()"
            [showDeleteAction]="true"
            [checked]="todosPedidos()"
            [indeterminate]="marcadas().length > 0 && !todosPedidos()"
            [selectedCount]="marcadas().length"
            [page]="pag().pagina"
            [pageSize]="pag().filas"
            [totalItems]="pedidos().length"
            [totalPages]="totalPaginasPedidos()"
            (selectionChange)="marcarTodosPedidos($event)"
            (delete)="quitarPedidos()"
            (previous)="irAPedidos(-1)"
            (next)="irAPedidos(1)"
          >
            <span tableAction siafTooltip="Asignar operario">
              <siaf-button variant="text" size="md" icon="person_add_alt" [iconOnly]="true" ariaLabel="Asignar operario a los pedidos seleccionados" (click)="asignarA(marcadas())" />
            </span>
          </siaf-table-controls>

          <div class="siaf-table-shell">
            <table class="siaf-table">
              <thead>
                <tr class="siaf-table-head-row">
                  @if (editable()) {
                    <th class="siaf-table-th w-12"></th>
                  }
                  <th class="siaf-table-th w-10"></th>
                  <th class="siaf-table-th">N° documento</th>
                  <th class="siaf-table-th">Tipo</th>
                  <th class="siaf-table-th">Prioridad</th>
                  <th class="siaf-table-th text-center">Operario</th>
                  <th class="siaf-table-th text-center">Bienes a acondicionar</th>
                  <th class="siaf-table-th">Fecha</th>
                  <th class="siaf-table-th">Estado de pedido</th>
                  <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (p of paginaPedidos(); track p.codigo) {
                  <tr class="siaf-table-row">
                    @if (editable()) {
                      <td class="siaf-table-td">
                        <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + p.codigo" [checked]="marcadas().includes(p.codigo)" (checkedChange)="marcar(p.codigo, $event)" />
                      </td>
                    }
                    <td class="siaf-table-td">
                      @if (operariosDe(p.codigo).length) {
                        <button
                          class="inline-flex size-6 items-center justify-center rounded-siaf-sm hover:bg-surface-muted"
                          type="button"
                          [attr.aria-expanded]="expandidas().includes(p.codigo)"
                          [attr.aria-label]="(expandidas().includes(p.codigo) ? 'Ocultar' : 'Ver') + ' operarios de ' + p.codigo"
                          (click)="alternar(p.codigo)"
                        >
                          <siaf-icon [name]="expandidas().includes(p.codigo) ? 'expand_less' : 'expand_more'" [size]="20" />
                        </button>
                      }
                    </td>
                    <td class="siaf-table-td">{{ p.codigo }}</td>
                    <td class="siaf-table-td">{{ p.tipo }}</td>
                    <td class="siaf-table-td">{{ p.prioridad }}</td>
                    <td class="siaf-table-td text-center">
                      <siaf-tag size="small">{{ etiquetaOperarios(p.codigo) }}</siaf-tag>
                    </td>
                    <td class="siaf-table-td text-center">{{ porAcondicionar(bienesDe(p)) }} de {{ bienesDe(p).length }}</td>
                    <td class="siaf-table-td">{{ p.fecha }}</td>
                    <td class="siaf-table-td"><siaf-status-tag tone="info" appearance="soft" size="small">Extraído</siaf-status-tag></td>
                    <td class="siaf-table-td siaf-table-sticky-cell">
                      <span class="inline-flex items-center">
                        <span siafTooltip="Ver detalle del pedido">
                          <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + p.codigo" (click)="detalleTabla.set(p)" />
                        </span>
                        @if (editable()) {
                          <span siafTooltip="Asignar operario">
                            <siaf-button variant="text" size="sm" icon="person_add_alt" [iconOnly]="true" [ariaLabel]="'Asignar operario al pedido ' + p.codigo" (click)="asignarA([p.codigo])" />
                          </span>
                        }
                      </span>
                    </td>
                  </tr>
                  @if (expandidas().includes(p.codigo) && operariosDe(p.codigo).length) {
                    <tr class="bg-[var(--sys-color-bg-surfaces-surface-low)]">
                      @if (editable()) {
                        <td></td>
                      }
                      <td colspan="9" class="px-siaf-md py-siaf-md">
                        <div class="siaf-table-shell">
                          <table class="siaf-table">
                            <thead>
                              <tr class="siaf-table-head-row">
                                <th class="siaf-table-th w-[150px]">Código</th>
                                <th class="siaf-table-th">Nombre de operario</th>
                                <th class="siaf-table-th w-[160px]">Líder</th>
                              </tr>
                            </thead>
                            <tbody>
                              @for (o of operariosDe(p.codigo); track o.codigo) {
                                <tr class="siaf-table-row">
                                  <td class="siaf-table-td">{{ o.codigo }}</td>
                                  <td class="siaf-table-td">{{ o.nombre }}</td>
                                  <td class="siaf-table-td">{{ o.lider ? 'Sí' : 'No' }}</td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  }
                } @empty {
                  <tr><td [attr.colspan]="editable() ? 10 : 9" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
                }
              </tbody>
            </table>
          </div>

          <siaf-pagination
            position="Bottom"
            [rowPage]="true"
            [page]="pag().pagina"
            [pageSize]="pag().filas"
            [rowsPerPage]="pag().filas"
            [totalItems]="pedidos().length"
            [totalPages]="totalPaginasPedidos()"
            (previous)="irAPedidos(-1)"
            (next)="irAPedidos(1)"
            (rowsPerPageChange)="cambiarFilas($event)"
          />
        </siaf-solicitude-form-card>

        } @else {

        <!-- ── Datos de registro de acondicionamiento ── -->
        <siaf-solicitude-form-card title="Datos de registro de acondicionamiento">
          <siaf-summary-card [fields]="camposRegistro()" [bordered]="false" [showIndicator]="false" [showClose]="false" />
        </siaf-solicitude-form-card>

        <!-- ── Pedidos ── -->
        <siaf-solicitude-form-card title="Pedidos">
          <div class="grid gap-siaf-md sm:grid-cols-2 xl:grid-cols-4">
            @for (t of totales(); track t.label) {
              <div class="flex min-h-10 items-start gap-siaf-sm rounded-siaf-md bg-[var(--sys-color-bg-surfaces-highlight)] px-siaf-md py-siaf-sm">
                <span class="min-w-0 flex-1 text-sm font-medium text-[var(--sys-color-text-neutral-low)]">{{ t.label }}</span>
                <span class="text-sm font-bold text-[var(--sys-color-text-neutral-medium)]">{{ t.valor }}</span>
              </div>
            }
          </div>
        </siaf-solicitude-form-card>

        <!-- ── Lista de acondicionamiento ── -->
        <siaf-solicitude-form-card title="Lista de acondicionamiento">
          <siaf-records-search-toolbar [value]="busqueda()" placeholder="Buscar" (valueChange)="buscar($event)" (searchSubmit)="buscar($event)">
            <ng-container actions>
              <siaf-button variant="text" size="md" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" />
              <siaf-button variant="text" size="md" icon="more_vert" [iconOnly]="true" ariaLabel="Más opciones" />
            </ng-container>
          </siaf-records-search-toolbar>

          <siaf-table-controls
            selectAllLabel="Seleccionar todas las filas"
            [checked]="todasMarcadas()"
            [indeterminate]="marcadas().length > 0 && !todasMarcadas()"
            [selectedCount]="marcadas().length"
            [page]="pag().pagina"
            [pageSize]="pag().filas"
            [totalItems]="filtradas().length"
            [totalPages]="totalPaginas()"
            (selectionChange)="marcarTodas($event)"
            (previous)="irA(-1)"
            (next)="irA(1)"
          />

          <div class="siaf-table-shell">
            <table class="siaf-table">
              <thead>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th w-12"></th>
                  <th class="siaf-table-th w-10"></th>
                  <th class="siaf-table-th">Lista</th>
                  <th class="siaf-table-th">Operario líder</th>
                  <th class="siaf-table-th">Pedido</th>
                  <th class="siaf-table-th"></th>
                  <th class="siaf-table-th text-right">Bienes</th>
                  <th class="siaf-table-th"></th>
                  <th class="siaf-table-th">Estado</th>
                  <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (f of pagina(); track f.id) {
                  <tr class="siaf-table-row">
                    <td class="siaf-table-td">
                      <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + f.codigo" [checked]="marcadas().includes(f.id)" (checkedChange)="marcar(f.id, $event)" />
                    </td>
                    <td class="siaf-table-td">
                      <button
                        class="inline-flex size-6 items-center justify-center rounded-siaf-sm hover:bg-surface-muted"
                        type="button"
                        [attr.aria-expanded]="expandidas().includes(f.id)"
                        [attr.aria-label]="(expandidas().includes(f.id) ? 'Ocultar' : 'Ver') + ' operarios de ' + f.codigo"
                        (click)="alternar(f.id)"
                      >
                        <siaf-icon [name]="expandidas().includes(f.id) ? 'expand_less' : 'expand_more'" [size]="20" />
                      </button>
                    </td>
                    <td class="siaf-table-td">{{ f.codigo }}</td>
                    <td class="siaf-table-td">{{ f.segundo }}</td>
                    <td class="siaf-table-td">{{ f.tercero }}</td>
                    <td class="siaf-table-td">
                      @if (f.destino) {
                        <siaf-tag size="small">{{ f.destino }}</siaf-tag>
                      }
                    </td>
                    <td class="siaf-table-td text-right">{{ f.bienes }}</td>
                    <td class="siaf-table-td">{{ f.fecha }}</td>
                    <td class="siaf-table-td">
                      @if (f.estado === 'En proceso') {
                        <siaf-flow-status-tag status="En proceso" />
                      } @else {
                        <siaf-status-tag tone="info" appearance="soft" size="small">{{ f.estado }}</siaf-status-tag>
                      }
                    </td>
                    <td class="siaf-table-td siaf-table-sticky-cell">
                      @if (f.tipo === 'lista') {
                        <span siafTooltip="Imprimir lista">
                          <siaf-button variant="text" size="sm" icon="print" [iconOnly]="true" [ariaLabel]="'Imprimir la lista ' + f.codigo" />
                        </span>
                      } @else {
                        <span class="inline-flex items-center">
                          <span siafTooltip="Ver detalle del pedido">
                            <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + f.codigo" (click)="verPedido(f.codigo)" />
                          </span>
                          <span siafTooltip="Asignar operario">
                            <siaf-button variant="text" size="sm" icon="person_add_alt" [iconOnly]="true" [ariaLabel]="'Asignar operario al pedido ' + f.codigo" />
                          </span>
                        </span>
                      }
                    </td>
                  </tr>
                  @if (expandidas().includes(f.id)) {
                    <tr class="bg-[var(--sys-color-bg-surfaces-surface-low)]">
                      <td></td>
                      <td colspan="9" class="px-siaf-md py-siaf-md">
                        <div class="siaf-table-shell">
                          <table class="siaf-table">
                            <thead>
                              <tr class="siaf-table-head-row">
                                <th class="siaf-table-th w-[150px]">Código</th>
                                <th class="siaf-table-th">Nombre de operario</th>
                                <th class="siaf-table-th w-[160px]">Líder</th>
                              </tr>
                            </thead>
                            <tbody>
                              @for (o of f.operarios; track o.codigo) {
                                <tr class="siaf-table-row">
                                  <td class="siaf-table-td">{{ o.codigo }}</td>
                                  <td class="siaf-table-td">{{ o.nombre }}</td>
                                  <td class="siaf-table-td">{{ o.lider ? 'Sí' : 'No' }}</td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>

          <siaf-pagination
            position="Bottom"
            [rowPage]="true"
            [page]="pag().pagina"
            [pageSize]="pag().filas"
            [rowsPerPage]="pag().filas"
            [totalItems]="filtradas().length"
            [totalPages]="totalPaginas()"
            (previous)="irA(-1)"
            (next)="irA(1)"
            (rowsPerPageChange)="cambiarFilas($event)"
          />
        </siaf-solicitude-form-card>

        <!-- ── Resumen ── -->
        <siaf-solicitude-form-card title="Resumen">
          <siaf-summary-card [fields]="camposResumen()" [bordered]="true" [showIndicator]="true" [showClose]="false" />

          <h3 class="m-0 mt-siaf-md text-base font-bold uppercase text-[var(--sys-color-text-neutral-high)]">Lista de acondicionamiento</h3>
          <div class="siaf-table-shell">
            <table class="siaf-table">
              <thead>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th w-[444px]">Operario</th>
                  <th class="siaf-table-th">Lista de acondicionamiento (LA)</th>
                </tr>
              </thead>
              <tbody>
                @for (o of operariosLista(); track o.codigo) {
                  <tr class="siaf-table-row">
                    <td class="siaf-table-td">
                      <span class="inline-flex items-center gap-siaf-sm">
                        {{ o.nombre }}
                        @if (o.lider) {
                          <siaf-tag size="small">Líder</siaf-tag>
                        }
                      </span>
                    </td>
                    <td class="siaf-table-td">-</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </siaf-solicitude-form-card>

        }

        @if (guardada()) {
          <siaf-action-tracker [showSummaryCards]="true" [showTabs]="false" [summaryItems]="trazabilidad()" />
        }
      </siaf-solicitude-page-layout>

      <!-- Panel «Seleccionar pedido» -->
      <siaf-selection-side-nav
        title="Seleccionar pedido"
        mode="multiple"
        [open]="panel()"
        [customTable]="true"
        [searchValue]="busquedaPanel()"
        [selectedIds]="marcadasPanel()"
        [showSelectAll]="true"
        selectAllLabel="Seleccionar todos los pedidos"
        [selectAllChecked]="todosPanel()"
        [selectAllIndeterminate]="marcadasPanel().length > 0 && !todosPanel()"
        [paginated]="true"
        [totalItems]="pedidosPanel().length"
        [totalPages]="totalPaginasPanel()"
        [page]="pagPanel().pagina"
        [pageSize]="pagPanel().filas"
        [rowsPerPage]="pagPanel().filas"
        (searchChange)="buscarPanel($event)"
        (selectAllChange)="marcarTodosPanel($event)"
        (previousPage)="irAPanel(-1)"
        (nextPage)="irAPanel(1)"
        (rowsPerPageChange)="pagPanel.set({ pagina: 1, filas: $event })"
        (accepted)="aceptarPedidos()"
        [detailOpen]="detalle() !== null"
        detailTitle="Detalle del pedido"
        (detailClosed)="detalle.set(null)"
        (closed)="panel.set(false)"
      >
        <div class="siaf-table-shell">
          <table class="siaf-table">
            <thead>
              <tr class="siaf-table-head-row">
                <th class="siaf-table-th w-12"></th>
                <th class="siaf-table-th">N° pedido</th>
                <th class="siaf-table-th">Tipo</th>
                <th class="siaf-table-th">Prioridad</th>
                <th class="siaf-table-th text-center">Bienes a acondicionar</th>
                <th class="siaf-table-th">Fecha</th>
                <th class="siaf-table-th">Estado de pedido</th>
                <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (p of paginaPanel(); track p.codigo) {
                <tr class="siaf-table-row">
                  <td class="siaf-table-td">
                    <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + p.codigo" [checked]="marcadasPanel().includes(p.codigo)" (checkedChange)="marcarPanel(p.codigo, $event)" />
                  </td>
                  <td class="siaf-table-td">{{ p.codigo }}</td>
                  <td class="siaf-table-td">{{ p.tipo }}</td>
                  <td class="siaf-table-td">{{ p.prioridad }}</td>
                  <td class="siaf-table-td text-center">{{ porAcondicionar(bienesDe(p)) }} de {{ bienesDe(p).length }}</td>
                  <td class="siaf-table-td">{{ p.fecha }}</td>
                  <td class="siaf-table-td"><siaf-status-tag tone="info" appearance="soft" size="small">Extraído</siaf-status-tag></td>
                  <td class="siaf-table-td siaf-table-sticky-cell">
                    <span siafTooltip="Ver detalle del pedido">
                      <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + p.codigo" (click)="detalle.set(p)" />
                    </span>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
              }
            </tbody>
          </table>
        </div>

        @if (detalle(); as d) {
          <siaf-detalle-pedido panelDetail [pedido]="d" />
        }
      </siaf-selection-side-nav>

      <siaf-side-nav
        title="Detalle del pedido"
        [open]="detalleTabla() !== null"
        [width]="640"
        [showFooter]="false"
        (closed)="detalleTabla.set(null)"
      >
        @if (detalleTabla(); as d) {
          <siaf-detalle-pedido [pedido]="d" />
        }
      </siaf-side-nav>

      <siaf-asignar-operario-panel
        [asignados]="asignadosPanel()"
        [open]="porAsignar().length > 0"
        (accepted)="asignar($event)"
        (closed)="porAsignar.set([])"
      />

      <siaf-request-approval-modals
        [saveOpen]="modalGrabar()"
        [verifyOpen]="modalVerificar()"
        [deleteOpen]="modalEliminar()"
        [requestType]="nombreDocumento"
        requestNumber="2025-000001"
        (saveConfirmed)="grabar()"
        (verifyConfirmed)="verificar()"
        (deleteConfirmed)="regresar()"
        (saveClosed)="modalGrabar.set(false)"
        (verifyClosed)="modalVerificar.set(false)"
        (deleteClosed)="modalEliminar.set(false)"
      />
      <siaf-snackbar tone="success" [message]="aviso()" [open]="aviso() !== ''" (closed)="aviso.set('')" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SolicitudAcondicionamientoComponent {
  private readonly router = inject(Router);
  /** Con `:id` se abre un documento ya grabado; sin él, una solicitud nueva y vacía. */
  private readonly existente = !!inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly nombreDocumento = NOMBRE_DOCUMENTO_ACONDICIONAMIENTO;

  readonly seleccion = signal<string[]>(this.existente ? PEDIDOS_EXTRAIDOS.map((p) => p.codigo) : []);
  /** Operarios por pedido. Un documento ya grabado llega con los de muestra. */
  readonly asignaciones = signal<Record<string, OperarioAcondicionamiento[]>>(
    this.existente ? Object.fromEntries(FILAS_ACONDICIONAMIENTO.map((f) => [f.codigo, f.operarios])) : {},
  );
  /** Foto de lo grabado, para saber si hay cambios. */
  private readonly grabada = signal(this.foto());
  readonly guardada = signal(this.existente);
  readonly editando = signal(false);
  /** Al verificar, la aprobación es automática. */
  readonly aprobada = signal(false);
  readonly editable = computed(() => !this.guardada() || this.editando());
  readonly puedeGrabar = computed(
    () =>
      this.seleccion().length > 0 &&
      this.seleccion().every((codigo) => this.operariosDe(codigo).length > 0) &&
      (!this.guardada() || this.foto() !== this.grabada()),
  );
  readonly estadoEncabezado = computed<SolicitudeHeaderState>(() => {
    if (!this.guardada()) return 'new';
    if (this.editando()) return 'edit';
    return this.aprobada() ? 'approved' : 'elaborated';
  });

  readonly modalGrabar = signal(false);
  readonly modalVerificar = signal(false);
  readonly modalEliminar = signal(false);
  readonly aviso = signal('');

  // Panel «Seleccionar pedido»
  readonly porAcondicionar = porAcondicionar;
  readonly bienesDe = bienesDe;
  readonly detalle = signal<PedidoExtraido | null>(null);
  /** Pedido que se está viendo desde la tabla del formulario, en su propio panel. */
  readonly detalleTabla = signal<PedidoExtraido | null>(null);
  readonly panel = signal(false);
  readonly marcadasPanel = signal<string[]>([]);
  readonly busquedaPanel = signal('');
  readonly pagPanel = signal<Paginacion>({ pagina: 1, filas: 25 });
  readonly pedidosPanel = computed(() => {
    const texto = this.busquedaPanel().trim().toLowerCase();
    return PEDIDOS_EXTRAIDOS.filter((p) => !texto || [p.codigo, p.tipo, p.prioridad].some((v) => v.toLowerCase().includes(texto)));
  });
  readonly totalPaginasPanel = computed(() => Math.max(1, Math.ceil(this.pedidosPanel().length / this.pagPanel().filas)));
  readonly paginaPanel = computed(() => {
    const { pagina, filas } = this.pagPanel();
    return this.pedidosPanel().slice((pagina - 1) * filas, pagina * filas);
  });
  readonly todosPanel = computed(
    () => this.pedidosPanel().length > 0 && this.pedidosPanel().every((p) => this.marcadasPanel().includes(p.codigo)),
  );

  readonly breadcrumbs: BreadcrumbItem[] = buildProcessBreadcrumbs(PROCESS_ID, PROCESS_ROUTE, NOMBRE_DOCUMENTO_ACONDICIONAMIENTO);

  readonly camposEntidad: SolicitudeInfoField[] = [
    { label: 'Fecha', value: '29/09/2026 08:00:59' },
    { label: 'Ente rector', value: ENTE_RECTOR.toUpperCase() },
  ];

  readonly camposRegistro = computed<SummaryCardField[]>(() => [
    { label: 'Código', value: '2026-EXTR-A-006' },
    { label: 'Fecha de registro', value: '20/05/2026' },
    { label: 'Operarios asignados', value: new Set(this.seleccion().flatMap((c) => this.operariosDe(c).map((o) => o.codigo))).size },
  ]);

  private readonly sumas = computed(() => {
    const p = PEDIDOS_EXTRAIDOS.filter((x) => this.seleccion().includes(x.codigo));
    return {
      pedidos: p.length,
      bienes: p.reduce((s, x) => s + porAcondicionar(bienesDe(x)), 0),
      volumen: `${formatoNumero(p.reduce((s, x) => s + x.volumen, 0))} m³`,
      peso: `${formatoMiles(p.reduce((s, x) => s + x.peso, 0))} kg`,
    };
  });

  readonly totales = computed(() => [
    { label: 'Pedidos totales:', valor: String(this.sumas().pedidos) },
    { label: 'Bienes totales:', valor: String(this.sumas().bienes) },
    { label: 'Volumen total:', valor: this.sumas().volumen },
    { label: 'Peso total:', valor: this.sumas().peso },
  ]);

  readonly camposResumen = computed<SummaryCardField[]>(() => [
    { label: 'Número de documento', value: '2026-ACON-A-005' },
    { label: 'Pedidos', value: this.sumas().pedidos },
    { label: 'Bienes', value: this.sumas().bienes },
    { label: 'Volumen', value: this.sumas().volumen },
    { label: 'Peso', value: this.sumas().peso },
  ]);

  readonly operariosLista = computed(() => this.operariosDe(this.seleccion()[0]));

  readonly trazabilidad = computed<ActionTrackerSummary[]>(() => [
    { label: 'Elaborado por', actionBy: 'RICARDO JOHN DOE BUSTAMANTE', date: '29/09/2026 08:00:59' },
    { label: 'Verificado por', actionBy: this.aprobada() ? 'RICARDO JOHN DOE BUSTAMANTE' : '', date: this.aprobada() ? '29/09/2026 08:00:59' : '' },
    { label: 'Aprobado por', actionBy: this.aprobada() ? 'APROBACIÓN AUTOMÁTICA' : '', date: this.aprobada() ? '29/09/2026 08:00:59' : '' },
  ]);

  readonly busqueda = signal('');
  readonly pag = signal<Paginacion>({ pagina: 1, filas: 25 });
  readonly marcadas = signal<string[]>([]);
  readonly expandidas = signal<string[]>([]);

  readonly filtradas = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const filas = FILAS_ACONDICIONAMIENTO.filter((f) => this.seleccion().includes(f.codigo)).map((f) => {
      const operarios = this.operariosDe(f.codigo);
      return f.tipo === 'lista'
        ? { ...f, operarios, segundo: operarios.find((o) => o.lider)?.nombre ?? 'Sin líder' }
        : { ...f, operarios, destino: this.etiquetaOperarios(f.codigo) };
    });
    return filas.filter((f) => !texto || [f.codigo, f.segundo, f.tercero, f.estado].some((v) => v.toLowerCase().includes(texto)));
  });
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.filtradas().length / this.pag().filas)));
  readonly pagina = computed(() => {
    const { pagina, filas } = this.pag();
    return this.filtradas().slice((pagina - 1) * filas, pagina * filas);
  });
  readonly todasMarcadas = computed(() => this.filtradas().length > 0 && this.filtradas().every((f) => this.marcadas().includes(f.id)));

  // Tabla «Registro de pedidos extraídos» y asignación de operarios
  readonly pedidos = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return PEDIDOS_EXTRAIDOS.filter((p) => this.seleccion().includes(p.codigo)).filter(
      (p) => !texto || [p.codigo, p.tipo, p.prioridad].some((v) => v.toLowerCase().includes(texto)),
    );
  });
  readonly totalPaginasPedidos = computed(() => Math.max(1, Math.ceil(this.pedidos().length / this.pag().filas)));
  readonly paginaPedidos = computed(() => {
    const { pagina, filas } = this.pag();
    return this.pedidos().slice((pagina - 1) * filas, pagina * filas);
  });
  readonly todosPedidos = computed(() => this.pedidos().length > 0 && this.pedidos().every((p) => this.marcadas().includes(p.codigo)));

  /** Pedidos a los que se está asignando operarios; con alguno, el panel está abierto. */
  readonly porAsignar = signal<string[]>([]);
  /** Con un solo pedido, sus operarios llegan marcados; en bloque, el panel empieza limpio. */
  readonly asignadosPanel = computed(() => (this.porAsignar().length === 1 ? this.operariosDe(this.porAsignar()[0]) : []));

  operariosDe(codigo: string): OperarioAcondicionamiento[] {
    return this.asignaciones()[codigo] ?? [];
  }

  etiquetaOperarios(codigo: string): string {
    const n = this.operariosDe(codigo).length;
    return n === 0 ? 'No asignado' : `${n} ${n === 1 ? 'operario' : 'operarios'}`;
  }

  verPedido(codigo: string): void {
    this.detalleTabla.set(PEDIDOS_EXTRAIDOS.find((p) => p.codigo === codigo) ?? null);
  }

  asignarA(codigos: string[]): void {
    this.porAsignar.set(codigos);
  }

  asignar(operarios: OperarioAcondicionamiento[]): void {
    const codigos = this.porAsignar();
    this.asignaciones.update((a) => ({ ...a, ...Object.fromEntries(codigos.map((c) => [c, operarios])) }));
    this.porAsignar.set([]);
    this.marcadas.set([]);
  }

  marcarTodosPedidos(marcar: boolean): void {
    this.marcadas.set(marcar ? this.pedidos().map((p) => p.codigo) : []);
  }

  quitarPedidos(): void {
    this.seleccion.update((a) => a.filter((c) => !this.marcadas().includes(c)));
    this.marcadas.set([]);
    this.pag.update((p) => ({ ...p, pagina: 1 }));
  }

  irAPedidos(delta: number): void {
    this.pag.update((p) => ({ ...p, pagina: Math.min(Math.max(1, p.pagina + delta), this.totalPaginasPedidos()) }));
  }

  private foto(): string {
    return JSON.stringify(this.seleccion().map((c) => [c, this.asignaciones()[c] ?? []]));
  }

  abrirPanel(): void {
    this.marcadasPanel.set(this.seleccion());
    this.detalle.set(null);
    this.busquedaPanel.set('');
    this.pagPanel.update((p) => ({ ...p, pagina: 1 }));
    this.panel.set(true);
  }

  buscarPanel(texto: string): void {
    this.busquedaPanel.set(texto);
    this.pagPanel.update((p) => ({ ...p, pagina: 1 }));
  }

  irAPanel(delta: number): void {
    this.pagPanel.update((p) => ({ ...p, pagina: Math.min(Math.max(1, p.pagina + delta), this.totalPaginasPanel()) }));
  }

  marcarPanel(codigo: string, marcado: boolean): void {
    this.marcadasPanel.update((a) => (marcado ? [...new Set([...a, codigo])] : a.filter((c) => c !== codigo)));
  }

  marcarTodosPanel(marcar: boolean): void {
    const visibles = this.pedidosPanel().map((p) => p.codigo);
    this.marcadasPanel.update((a) => (marcar ? [...new Set([...a, ...visibles])] : a.filter((c) => !visibles.includes(c))));
  }

  aceptarPedidos(): void {
    // En el orden del catálogo, para que volver a elegir lo mismo no cuente como cambio.
    this.seleccion.set(PEDIDOS_EXTRAIDOS.map((p) => p.codigo).filter((c) => this.marcadasPanel().includes(c)));
    this.marcadas.set([]);
    this.panel.set(false);
  }

  grabar(): void {
    this.modalGrabar.set(false);
    this.grabada.set(this.foto());
    this.marcadas.set([]);
    this.busqueda.set('');
    this.guardada.set(true);
    this.editando.set(false);
    this.aviso.set('La solicitud se grabó correctamente.');
  }

  verificar(): void {
    this.modalVerificar.set(false);
    this.aprobada.set(true);
    this.busqueda.set('');
    this.pag.update((p) => ({ ...p, pagina: 1 }));
    this.expandidas.set([FILAS_ACONDICIONAMIENTO[0].id]);
    this.aviso.set('La solicitud se verificó y se aprobó automáticamente.');
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    this.pag.update((p) => ({ ...p, pagina: 1 }));
  }

  marcar(id: string, marcada: boolean): void {
    this.marcadas.update((a) => (marcada ? [...new Set([...a, id])] : a.filter((x) => x !== id)));
  }

  marcarTodas(marcar: boolean): void {
    this.marcadas.set(marcar ? this.filtradas().map((f) => f.id) : []);
  }

  alternar(id: string): void {
    this.expandidas.update((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  }

  irA(delta: number): void {
    this.pag.update((p) => ({ ...p, pagina: Math.min(Math.max(1, p.pagina + delta), this.totalPaginas()) }));
  }

  cambiarFilas(filas: number): void {
    this.pag.set({ pagina: 1, filas });
  }

  regresar(): void {
    void this.router.navigateByUrl(PROCESS_ROUTE);
  }
}
