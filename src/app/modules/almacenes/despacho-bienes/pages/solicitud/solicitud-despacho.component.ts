import { NgClass, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import type { BreadcrumbItem } from '../../../../../shared/components/breadcrumb/breadcrumb.component';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';
import { RequestApprovalModalsComponent } from '../../../../../shared/components/request-approval-modals/request-approval-modals.component';
import { RecordsSearchToolbarComponent } from '../../../../../shared/components/records-search-toolbar/records-search-toolbar.component';
import { SelectionSideNavComponent } from '../../../../../shared/components/selection-side-nav/selection-side-nav.component';
import { SolicitudeFormCardComponent } from '../../../../../shared/components/solicitude-form-card/solicitude-form-card.component';
import { SolicitudeInfoCardComponent, SolicitudeInfoField } from '../../../../../shared/components/solicitude-info-card/solicitude-info-card.component';
import type { SolicitudeHeaderState } from '../../../../../shared/components/solicitude-header/solicitude-header.component';
import { SolicitudePageLayoutComponent } from '../../../../../shared/components/solicitude-page-layout/solicitude-page-layout.component';
import { TableControlsComponent } from '../../../../../shared/components/table-controls/table-controls.component';
import { ActionTrackerComponent, ActionTrackerSummary } from '../../../../../shared/ui/action-tracker/action-tracker.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CheckboxComponent } from '../../../../../shared/ui/checkbox/checkbox.component';
import { DocumentSummaryCardComponent } from '../../../../../shared/ui/document-summary-card/document-summary-card.component';
import { FocoDirective } from '../../../../../shared/ui/foco/foco.directive';
import { MenuComponent, MenuItem } from '../../../../../shared/ui/menu/menu.component';
import { SideNavComponent } from '../../../../../shared/ui/side-nav/side-nav.component';
import { SnackbarComponent } from '../../../../../shared/ui/snackbar/snackbar.component';
import { StatusTagComponent } from '../../../../../shared/ui/status-tag/status-tag.component';
import { TagComponent } from '../../../../../shared/ui/tag/tag.component';
import { TooltipDirective } from '../../../../../shared/ui/tooltip/tooltip.directive';
import { buildProcessBreadcrumbs } from '../../../../../shared/utils/breadcrumbs.util';
import { DetallePedidoComponent } from '../../../acondicionamiento-bienes/components/detalle-pedido.component';
import { ENTE_RECTOR } from '../../../extraccion-bienes/models/extraccion.model';
import { DatosRecursosPanelComponent } from '../../components/datos-recursos-panel.component';
import { PROCESS_ID, PROCESS_ROUTE } from '../../config/despacho-bienes.rutas';
import { NOMBRE_DOCUMENTO_DESPACHO, PEDIDOS_DESPACHO, PedidoDespacho, RecursosDespacho } from '../../models/despacho.model';

interface Paginacion {
  pagina: number;
  filas: number;
}

/** Menú de la fila abierto: el pedido y dónde dibujarlo. */
interface MenuFila {
  codigo: string;
  top: number;
  right: number;
}

const ANCHO_MENU = 280;

/**
 * Formulario «Registro de despacho»: empieza vacío; con la lupa se eligen los pedidos a despachar. Desde los tres puntos
 * de cada fila, «Despacho con unidad de transporte» abre los datos de recursos, y la placa registrada pasa a la tabla.
 * Con los datos de todos los pedidos se puede grabar: queda Elaborado, con la misma tabla en lectura. Con datos de
 * muestra y sin backend; verificar queda deshabilitado hasta tener su diseño.
 */
@Component({
  selector: 'siaf-solicitud-despacho',
  standalone: true,
  imports: [
    NgClass,
    NgTemplateOutlet,
    SolicitudePageLayoutComponent,
    SolicitudeInfoCardComponent,
    SolicitudeFormCardComponent,
    RecordsSearchToolbarComponent,
    TableControlsComponent,
    PaginationComponent,
    SelectionSideNavComponent,
    SideNavComponent,
    ButtonComponent,
    CheckboxComponent,
    MenuComponent,
    FocoDirective,
    StatusTagComponent,
    TagComponent,
    TooltipDirective,
    DetallePedidoComponent,
    DatosRecursosPanelComponent,
    DocumentSummaryCardComponent,
    ActionTrackerComponent,
    RequestApprovalModalsComponent,
    SnackbarComponent,
  ],
  template: `
    <div class="min-h-[calc(100vh-56px)] bg-[var(--sys-color-bg-surfaces-surface-lowest)] text-text">
      <siaf-solicitude-page-layout
        [breadcrumbs]="breadcrumbs"
        role="creator"
        [state]="estadoEncabezado()"
        heading="Despacho de bienes"
        secondaryText="Creación"
        [showReturn]="true"
        (returned)="regresar()"
        (canceled)="regresar()"
        [saveDisabled]="!puedeGrabar()"
        [verifyDisabled]="true"
        (saved)="modalGrabar.set(true)"
        (edited)="editando.set(true)"
        (deleted)="modalEliminar.set(true)"
      >
        @if (guardada()) {
          <section class="grid gap-siaf-md lg:grid-cols-[1fr_360px]">
            <siaf-solicitude-info-card [fields]="camposEntidad" />
            <siaf-document-summary-card documentNumber="2025-000001" status="Elaborado" />
          </section>
        } @else {
          <siaf-solicitude-info-card [fields]="camposEntidad" />
        }

        <siaf-solicitude-form-card title="Registro de pedidos a despachar">
          @if (editable()) {
            <span card-actions>
              <siaf-button variant="filled" size="md" icon="search" [iconOnly]="true" ariaLabel="Seleccionar pedido" (click)="abrirPanel()" />
            </span>
          }

          @if (seleccion().length === 0) {
            <div class="flex min-h-[49px] items-center rounded-siaf-md bg-[var(--sys-color-bg-surfaces-surface-low)] px-siaf-md py-siaf-sm">
              <p class="m-0 text-sm text-[var(--sys-color-text-neutral-medium)]">No se ha seleccionado ningún pedido. Haga clic en el botón para realizar una selección.</p>
            </div>
          } @else {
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
              [showDeleteAction]="editable()"
              [checked]="todosPedidos()"
              [indeterminate]="marcadas().length > 0 && !todosPedidos()"
              [selectedCount]="marcadas().length"
              [page]="pag().pagina"
              [pageSize]="pag().filas"
              [totalItems]="pedidos().length"
              [totalPages]="totalPaginas()"
              (selectionChange)="marcarTodos($event)"
              (delete)="quitarPedidos()"
              (previous)="irA(-1)"
              (next)="irA(1)"
            />

            <div class="siaf-table-shell">
              <table class="siaf-table">
                <ng-container [ngTemplateOutlet]="cabecera" [ngTemplateOutletContext]="{ seleccionable: editable() }" />
                <tbody>
                  @for (p of paginaPedidos(); track p.codigo) {
                    <tr class="siaf-table-row" [ngClass]="marcadas().includes(p.codigo) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                      @if (editable()) {
                        <td class="siaf-table-td">
                          <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + p.codigo" [checked]="marcadas().includes(p.codigo)" (checkedChange)="marcar(p.codigo, $event)" />
                        </td>
                      }
                      <ng-container [ngTemplateOutlet]="celdas" [ngTemplateOutletContext]="{ $implicit: p }" />
                      <td class="siaf-table-td siaf-table-sticky-cell bg-surface!">
                        <span class="inline-flex items-center">
                          <span siafTooltip="Ver detalle del pedido">
                            <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + p.codigo" (click)="detalleTabla.set(p)" />
                          </span>
                          @if (editable()) {
                            <siaf-button variant="text" size="sm" icon="more_vert" [iconOnly]="true" [ariaLabel]="'Más opciones del pedido ' + p.codigo" (click)="abrirMenu(p.codigo, $event)" />
                          }
                        </span>
                      </td>
                    </tr>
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
              [totalPages]="totalPaginas()"
              (previous)="irA(-1)"
              (next)="irA(1)"
              (rowsPerPageChange)="pag.set({ pagina: 1, filas: $event })"
            />
          }
        </siaf-solicitude-form-card>

        @if (guardada()) {
          <siaf-action-tracker [showSummaryCards]="true" [showTabs]="false" [summaryItems]="trazabilidad" />
        }
      </siaf-solicitude-page-layout>

      <!-- Columnas comunes de la tabla del formulario y la del panel. -->
      <ng-template #cabecera let-seleccionable="seleccionable">
        <thead>
          <tr class="siaf-table-head-row">
            @if (seleccionable) {
              <th class="siaf-table-th w-12"></th>
            }
            <th class="siaf-table-th">Código de pedido</th>
            <th class="siaf-table-th">Tipo</th>
            <th class="siaf-table-th">Prioridad</th>
            <th class="siaf-table-th">Destino</th>
            <th class="siaf-table-th">Bienes</th>
            <th class="siaf-table-th">Placa</th>
            <th class="siaf-table-th">Fecha</th>
            <th class="siaf-table-th text-center">Estado del pedido</th>
            <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
      </ng-template>

      <ng-template #celdas let-p>
        <td class="siaf-table-td whitespace-nowrap">{{ p.codigo }}</td>
        <td class="siaf-table-td">{{ p.tipo }}</td>
        <td class="siaf-table-td">{{ p.prioridad }}</td>
        <td class="siaf-table-td whitespace-nowrap">
          <siaf-tag size="small">{{ p.destinos.length }} {{ p.destinos.length === 1 ? 'Destino' : 'Destinos' }}</siaf-tag>
        </td>
        <td class="siaf-table-td">{{ bienes(p) }}</td>
        <td class="siaf-table-td whitespace-nowrap">{{ placaDe(p) || '-' }}</td>
        <td class="siaf-table-td">{{ p.fecha }}</td>
        <td class="siaf-table-td text-center"><siaf-status-tag tone="info" appearance="soft" size="small">{{ p.estado }}</siaf-status-tag></td>
      </ng-template>

      @if (menuFila(); as m) {
        <!-- El menú va fijo y fuera de la tabla para que su desplazamiento no lo recorte. -->
        <button class="fixed inset-0 z-20 cursor-default bg-transparent" type="button" data-capa-cierre tabindex="-1" aria-hidden="true" (mousedown)="$event.preventDefault()" (click)="menuFila.set(null)"></button>
        <div class="fixed z-30" [style.top.px]="m.top" [style.right.px]="m.right" siafFoco [siafFocoAtrapar]="false" (siafFocoEscape)="menuFila.set(null)" (siafFocoSalida)="menuFila.set(null)">
          <siaf-menu density="compact" [items]="opcionesFila" [width]="anchoMenu" [ariaLabel]="'Opciones del pedido ' + m.codigo" (selected)="elegirOpcion(m.codigo)" (closed)="menuFila.set(null)" />
        </div>
      }

      <!-- Panel «Seleccionar pedido» -->
      <siaf-selection-side-nav
        [title]="'Seleccionar pedido'"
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
            <ng-container [ngTemplateOutlet]="cabecera" [ngTemplateOutletContext]="{ seleccionable: true }" />
            <tbody>
              @for (p of paginaPanel(); track p.codigo) {
                <tr class="siaf-table-row cursor-pointer" [ngClass]="marcadasPanel().includes(p.codigo) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''" (click)="marcarPanel(p.codigo, !marcadasPanel().includes(p.codigo))">
                  <td class="siaf-table-td" (click)="$event.stopPropagation()">
                    <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar ' + p.codigo" [checked]="marcadasPanel().includes(p.codigo)" (checkedChange)="marcarPanel(p.codigo, $event)" />
                  </td>
                  <ng-container [ngTemplateOutlet]="celdas" [ngTemplateOutletContext]="{ $implicit: p }" />
                  <td class="siaf-table-td siaf-table-sticky-cell bg-surface!" (click)="$event.stopPropagation()">
                    <span siafTooltip="Ver detalle del pedido">
                      <siaf-button variant="text" size="sm" icon="visibility" [iconOnly]="true" [ariaLabel]="'Ver el pedido ' + p.codigo" (click)="detalle.set(p)" />
                    </span>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="10" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
              }
            </tbody>
          </table>
        </div>

        @if (detalle(); as d) {
          <siaf-detalle-pedido panelDetail [pedido]="d" />
        }
      </siaf-selection-side-nav>

      <siaf-side-nav [title]="'Detalle del pedido'" [open]="detalleTabla() !== null" [width]="640" [showFooter]="false" (closed)="detalleTabla.set(null)">
        @if (detalleTabla(); as d) {
          <siaf-detalle-pedido [pedido]="d" />
        }
      </siaf-side-nav>

      <siaf-datos-recursos-panel
        [recursos]="recursosPedido()"
        [placaInicial]="porDespachar()?.placa ?? ''"
        [open]="porDespachar() !== null"
        (accepted)="registrarRecursos($event)"
        (closed)="porDespachar.set(null)"
      />

      <siaf-request-approval-modals
        [saveOpen]="modalGrabar()"
        [deleteOpen]="modalEliminar()"
        [requestType]="nombreDocumento"
        requestNumber="2025-000001"
        (saveConfirmed)="grabar()"
        (deleteConfirmed)="regresar()"
        (saveClosed)="modalGrabar.set(false)"
        (deleteClosed)="modalEliminar.set(false)"
      />
      <siaf-snackbar tone="success" [message]="aviso()" [open]="aviso() !== ''" (closed)="aviso.set('')" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SolicitudDespachoComponent {
  private readonly router = inject(Router);

  readonly breadcrumbs: BreadcrumbItem[] = buildProcessBreadcrumbs(PROCESS_ID, PROCESS_ROUTE, NOMBRE_DOCUMENTO_DESPACHO);
  readonly camposEntidad: SolicitudeInfoField[] = [
    { label: 'Fecha', value: '16/05/2026 08:00:59' },
    { label: 'Ente rector', value: ENTE_RECTOR.toUpperCase() },
  ];

  readonly nombreDocumento = NOMBRE_DOCUMENTO_DESPACHO;
  readonly trazabilidad: ActionTrackerSummary[] = [
    { label: 'Elaborado por', actionBy: 'RICARDO JOHN DOE BUSTAMANTE', date: '16/05/2026 08:00:59' },
    { label: 'Verificado por', actionBy: '', date: '' },
    { label: 'Aprobado por', actionBy: '', date: '' },
  ];

  // Tabla «Registro de pedidos a despachar»
  readonly seleccion = signal<string[]>([]);
  readonly busqueda = signal('');
  readonly pag = signal<Paginacion>({ pagina: 1, filas: 25 });
  readonly marcadas = signal<string[]>([]);
  readonly pedidos = computed(() => this.filtrar(this.busqueda()).filter((p) => this.seleccion().includes(p.codigo)));
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.pedidos().length / this.pag().filas)));
  readonly paginaPedidos = computed(() => this.recortar(this.pedidos(), this.pag()));
  readonly todosPedidos = computed(() => this.pedidos().length > 0 && this.pedidos().every((p) => this.marcadas().includes(p.codigo)));
  readonly detalleTabla = signal<PedidoDespacho | null>(null);

  // Menú de la fila y datos de recursos
  readonly anchoMenu = ANCHO_MENU;
  readonly opcionesFila: MenuItem[] = [{ label: 'Despacho con unidad de transporte', value: 'transporte' }];
  readonly menuFila = signal<MenuFila | null>(null);
  readonly porDespachar = signal<PedidoDespacho | null>(null);
  readonly recursos = signal<Record<string, RecursosDespacho>>({});
  readonly recursosPedido = computed<RecursosDespacho | null>(() => {
    const codigo = this.porDespachar()?.codigo;
    return codigo && codigo in this.recursos() ? this.recursos()[codigo] : null;
  });

  // Grabado y modo lectura
  /** Foto de lo grabado, para saber si hay cambios. */
  private readonly grabada = signal('');
  readonly guardada = signal(false);
  readonly editando = signal(false);
  readonly editable = computed(() => !this.guardada() || this.editando());
  readonly puedeGrabar = computed(
    () =>
      this.seleccion().length > 0 &&
      this.seleccion().every((codigo) => codigo in this.recursos()) &&
      (!this.guardada() || this.foto() !== this.grabada()),
  );
  readonly estadoEncabezado = computed<SolicitudeHeaderState>(() => {
    if (!this.guardada()) return 'new';
    return this.editando() ? 'edit' : 'elaborated';
  });
  readonly modalGrabar = signal(false);
  readonly modalEliminar = signal(false);
  readonly aviso = signal('');

  // Panel «Seleccionar pedido»
  readonly panel = signal(false);
  readonly detalle = signal<PedidoDespacho | null>(null);
  readonly marcadasPanel = signal<string[]>([]);
  readonly busquedaPanel = signal('');
  readonly pagPanel = signal<Paginacion>({ pagina: 1, filas: 25 });
  readonly pedidosPanel = computed(() => this.filtrar(this.busquedaPanel()));
  readonly totalPaginasPanel = computed(() => Math.max(1, Math.ceil(this.pedidosPanel().length / this.pagPanel().filas)));
  readonly paginaPanel = computed(() => this.recortar(this.pedidosPanel(), this.pagPanel()));
  readonly todosPanel = computed(
    () => this.pedidosPanel().length > 0 && this.pedidosPanel().every((p) => this.marcadasPanel().includes(p.codigo)),
  );

  grabar(): void {
    this.modalGrabar.set(false);
    this.grabada.set(this.foto());
    this.marcadas.set([]);
    this.busqueda.set('');
    this.pag.update((p) => ({ ...p, pagina: 1 }));
    this.guardada.set(true);
    this.editando.set(false);
    this.aviso.set('La solicitud se grabó correctamente.');
  }

  private foto(): string {
    return JSON.stringify(this.seleccion().map((c) => [c, this.recursos()[c] ?? null]));
  }

  bienes(p: PedidoDespacho): number {
    return p.destinos.reduce((suma, d) => suma + d.bienes.length, 0);
  }

  placaDe(p: PedidoDespacho): string {
    return this.recursos()[p.codigo]?.placa ?? p.placa;
  }

  abrirMenu(codigo: string, evento: Event): void {
    const caja = (evento.currentTarget as HTMLElement).getBoundingClientRect();
    this.menuFila.set({ codigo, top: caja.bottom, right: window.innerWidth - caja.right });
  }

  elegirOpcion(codigo: string): void {
    this.menuFila.set(null);
    this.porDespachar.set(PEDIDOS_DESPACHO.find((p) => p.codigo === codigo) ?? null);
  }

  registrarRecursos(recursos: RecursosDespacho): void {
    const codigo = this.porDespachar()?.codigo;
    if (codigo) this.recursos.update((a) => ({ ...a, [codigo]: recursos }));
    this.porDespachar.set(null);
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    this.pag.update((p) => ({ ...p, pagina: 1 }));
  }

  irA(delta: number): void {
    this.pag.update((p) => ({ ...p, pagina: Math.min(Math.max(1, p.pagina + delta), this.totalPaginas()) }));
  }

  marcar(codigo: string, marcada: boolean): void {
    this.marcadas.update((a) => (marcada ? [...new Set([...a, codigo])] : a.filter((c) => c !== codigo)));
  }

  marcarTodos(marcar: boolean): void {
    this.marcadas.set(marcar ? this.pedidos().map((p) => p.codigo) : []);
  }

  quitarPedidos(): void {
    this.seleccion.update((a) => a.filter((c) => !this.marcadas().includes(c)));
    this.marcadas.set([]);
    this.pag.update((p) => ({ ...p, pagina: 1 }));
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
    this.seleccion.set(PEDIDOS_DESPACHO.map((p) => p.codigo).filter((c) => this.marcadasPanel().includes(c)));
    this.marcadas.set([]);
    this.panel.set(false);
  }

  regresar(): void {
    void this.router.navigateByUrl(PROCESS_ROUTE);
  }

  private filtrar(texto: string): PedidoDespacho[] {
    const buscado = texto.trim().toLowerCase();
    return PEDIDOS_DESPACHO.filter((p) => !buscado || [p.codigo, p.tipo, p.prioridad, p.estado].some((v) => v.toLowerCase().includes(buscado)));
  }

  private recortar(lista: PedidoDespacho[], { pagina, filas }: Paginacion): PedidoDespacho[] {
    return lista.slice((pagina - 1) * filas, pagina * filas);
  }
}
