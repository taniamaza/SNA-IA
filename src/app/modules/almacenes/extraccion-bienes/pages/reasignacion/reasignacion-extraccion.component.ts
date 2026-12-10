import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import type { BreadcrumbItem } from '../../../../../shared/components/breadcrumb/breadcrumb.component';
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
import { TooltipDirective } from '../../../../../shared/ui/tooltip/tooltip.directive';
import { buildProcessBreadcrumbs } from '../../../../../shared/utils/breadcrumbs.util';
import { MODIFICATION_ROUTE, PROCESS_ID, PROCESS_ROUTE } from '../../config/extraccion-bienes.rutas';
import {
  ENTE_RECTOR,
  ESTADOS_REASIGNABLES,
  ETIQUETA_METODO,
  ListaExtraccion,
  NOMBRE_DOCUMENTO,
  OPERARIOS_REASIGNACION,
  PedidoExtraccion,
  RegistroExtraccion,
  formatoMiles,
  formatoNumero,
  mismaLista,
  pedidoPorCodigo,
} from '../../models/extraccion.model';
import { ExtraccionStore } from '../../services/extraccion.store';

/** PDF de ejemplo de la lista de extracción: es el mismo para todos los operarios (se abre para imprimirlo). */
const LISTA_EXTRACCION_PDF = 'assets/documentos/lista-extraccion-ejemplo.pdf';

/** A quién se le reasigna desde el panel: toda la lista de un operario o solo los pedidos marcados de ella. */
interface Reasignacion {
  tipo: 'lista' | 'pedidos';
  origen: string;
}

/** Foto estable de las reasignaciones, para saber si cambiaron desde lo grabado. */
const foto = (reasignaciones: Record<string, string>): string => JSON.stringify(Object.entries(reasignaciones).sort());

/**
 * Documento de modificación de Extracción de bienes (reasignación de operarios). Se abre desde el ícono «Reasignar» de
 * un registro y tiene la estructura del documento aprobado. En cada lista se puede cambiar el operario, o marcar algunos
 * de sus pedidos y asignarlos a otro. Mientras tanto las listas no se separan: cada pedido muestra a quién se reasigna
 * («Reasignado a»). Al grabar queda Elaborado en lectura; al verificar se aprueba automáticamente y recién entonces se
 * arman las listas nuevas (una por operario): las que cambiaron reciben un código LE nuevo. Con datos de muestra en `ExtraccionStore`, sin backend.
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

        <siaf-solicitude-form-card title="Datos de registro de extracción">
          <siaf-summary-card class="[&>section]:p-0! [&>section]:shadow-none! [&>section>div]:px-0!" [fields]="camposRegistro()" [maxPerRow]="4" [showIndicator]="false" [showClose]="false" />
        </siaf-solicitude-form-card>

        <siaf-solicitude-form-card title="Método de extracción">
          <siaf-summary-card class="[&>section]:p-0! [&>section]:shadow-none! [&>section>div]:px-0!" [fields]="camposMetodo()" [maxPerRow]="4" [showIndicator]="false" [showClose]="false" />
        </siaf-solicitude-form-card>

        <siaf-solicitude-form-card title="Pedidos a extraer">
          <div class="grid gap-siaf-md sm:grid-cols-2 xl:grid-cols-4">
            @for (t of tarjetasTotales(); track t.label) {
              <div class="flex min-h-10 items-center gap-siaf-sm rounded-siaf-md bg-[var(--sys-color-bg-surfaces-highlight)] px-siaf-md py-siaf-sm">
                <span class="min-w-0 flex-1 text-sm text-[var(--sys-color-text-neutral-low)]">{{ t.label }}</span>
                <span class="text-sm font-bold text-[var(--sys-color-text-neutral-medium)]">{{ t.valor }}</span>
              </div>
            }
          </div>
        </siaf-solicitude-form-card>

        <siaf-solicitude-form-card title="Listas de extracción por operario">
          @if (aprobada()) {
            <span card-actions siafTooltip="Imprimir todas las listas de extracción">
              <siaf-button variant="outline" size="md" icon="print" [iconOnly]="true" ariaLabel="Imprimir todas las listas de extracción" (click)="imprimir()" />
            </span>
          }

          @if (editable()) {
            <p class="m-0 text-sm text-[var(--sys-color-text-neutral-medium)]">
              Cambie el operario de una lista o despliéguela, marque algunos pedidos y asígnelos a otro operario. Las listas de extracción nuevas se generan al verificar.
            </p>
          }

          <siaf-records-search-toolbar [value]="busqueda()" placeholder="Buscar" (valueChange)="busqueda.set($event)" (searchSubmit)="busqueda.set($event)">
            <ng-container actions>
              <siaf-button variant="text" size="md" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" />
            </ng-container>
          </siaf-records-search-toolbar>

          <!-- Sin alto máximo: las listas desplegadas se leen de corrido, sin scroll dentro de la tabla. -->
          <div class="siaf-table-shell max-h-none!">
            <table class="siaf-table">
              <thead>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th w-12"></th>
                  <th class="siaf-table-th">Lista de extracción (LE)</th>
                  <th class="siaf-table-th">Código</th>
                  <th class="siaf-table-th">Operario</th>
                  <th class="siaf-table-th text-center">Pedidos</th>
                  <th class="siaf-table-th text-center">Bienes</th>
                  <th class="siaf-table-th text-center">Observación</th>
                  <th class="siaf-table-th siaf-table-sticky-cell"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (l of listasVisibles(); track l.operario) {
                  @let abierta = abiertas().includes(l.operario);
                  <tr class="siaf-table-row">
                    <td class="siaf-table-td">
                      <button
                        class="inline-flex size-6 items-center justify-center rounded-siaf-sm hover:bg-surface-muted"
                        type="button"
                        [attr.aria-expanded]="abierta"
                        [attr.aria-label]="(abierta ? 'Ocultar' : 'Ver') + ' los pedidos de ' + nombre(l.operario)"
                        (click)="alternar(l.operario)"
                      >
                        <siaf-icon [name]="abierta ? 'expand_less' : 'expand_more'" [size]="20" />
                      </button>
                    </td>
                    <td class="siaf-table-td whitespace-nowrap">
                      {{ l.le }}
                    </td>
                    <td class="siaf-table-td">{{ l.operario }}</td>
                    <td class="siaf-table-td">{{ nombre(l.operario) }}</td>
                    <td class="siaf-table-td text-center">{{ l.pedidos.length }}</td>
                    <td class="siaf-table-td text-center">{{ bienes(l) }}</td>
                    <td class="siaf-table-td text-center">{{ observacion(l) }}</td>
                    <td class="siaf-table-td siaf-table-sticky-cell bg-surface!">
                      @if (editable()) {
                        <span siafTooltip="Cambiar operario">
                          <siaf-button variant="text" size="sm" icon="manage_accounts" [iconOnly]="true" [ariaLabel]="'Cambiar el operario de la lista de ' + nombre(l.operario)" (click)="abrirPanel({ tipo: 'lista', origen: l.operario })" />
                        </span>
                      } @else if (aprobada()) {
                        <span siafTooltip="Imprimir lista de extracción">
                          <siaf-button variant="text" size="sm" icon="print" [iconOnly]="true" [ariaLabel]="'Imprimir la lista ' + l.le" (click)="imprimir()" />
                        </span>
                      }
                    </td>
                  </tr>
                  @if (abierta) {
                    <tr class="bg-[var(--sys-color-bg-surfaces-surface-low)]">
                      <td colspan="8" class="py-siaf-md pl-12 pr-siaf-md">
                        <div class="flex flex-col gap-siaf-xs">
                          @if (editable()) {
                            <siaf-table-controls
                              [selectAllLabel]="'Seleccionar todos los pedidos de ' + nombre(l.operario)"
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
                                  icon="person_add_alt"
                                  [iconOnly]="true"
                                  [disabled]="marcadosDe(l).length === 0"
                                  [ariaLabel]="'Asignar otro operario a los pedidos seleccionados de ' + nombre(l.operario)"
                                  (click)="abrirPanel({ tipo: 'pedidos', origen: l.operario })"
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
                                      <td class="siaf-table-td whitespace-nowrap">
                                        @if (destino) {
                                          <span class="font-medium">{{ destino }}</span> · {{ nombre(destino) }}
                                        } @else {
                                          -
                                        }
                                      </td>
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
                  <tr><td colspan="8" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </siaf-solicitude-form-card>

        @if (guardada() && !editando()) {
          <siaf-action-tracker [showSummaryCards]="true" [showTabs]="false" [summaryItems]="trazabilidad()" />
        }
      </siaf-solicitude-page-layout>

      <!-- Panel para elegir el operario nuevo (de la lista entera o de los pedidos marcados) -->
      <siaf-selection-side-nav
        [title]="reasignacion()?.tipo === 'pedidos' ? 'Asignar operario a ' + marcadosDeOrigen().length + ' pedidos' : 'Cambiar operario'"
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
  readonly breadcrumbs: BreadcrumbItem[] = buildProcessBreadcrumbs(PROCESS_ID, PROCESS_ROUTE, 'Extracción de bienes');
  readonly columnasOperarios: SelectionColumn<Record<string, unknown>>[] = [
    { key: 'codigo', label: 'Código', widthClass: 'w-[110px]' },
    { key: 'nombre', label: 'Operario' },
    { key: 'lista', label: 'Lista actual', widthClass: 'w-[150px]' },
    { key: 'disponibilidad', label: 'Disponibilidad', widthClass: 'w-[130px]' },
  ];

  /** Id de la modificación grabada (ruta `:id`); sin él, se está creando una para el registro de la ruta. */
  readonly id = signal(this.parametros.get('id') ?? '');
  readonly registro = signal<RegistroExtraccion | undefined>(undefined);
  /** Listas del registro al abrir la modificación. */
  readonly originales = signal<ListaExtraccion[]>([]);
  /** Pedido → operario al que se reasigna. */
  readonly reasignaciones = signal<Record<string, string>>({});
  /** Foto de lo último grabado, para saber si hay cambios al editar. */
  private readonly grabada = signal('');
  readonly editando = signal(false);

  readonly busqueda = signal('');
  readonly abiertas = signal<string[]>([]);
  readonly marcados = signal<string[]>([]);
  readonly detalle = signal<PedidoExtraccion | null>(null);
  readonly reasignacion = signal<Reasignacion | null>(null);
  readonly operarioElegido = signal<string[]>([]);
  readonly busquedaOperario = signal('');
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

  /** Hasta verificar se ven las listas del registro; aprobada, las que resultaron de la reasignación. */
  readonly listas = computed(() => (this.aprobada() ? (this.modificacion()?.listas ?? []) : this.originales()));
  readonly hayCambios = computed(() => Object.keys(this.reasignaciones()).length > 0);
  readonly puedeGrabar = computed(
    () => this.editable() && this.hayCambios() && (!this.guardada() || foto(this.reasignaciones()) !== this.grabada()),
  );

  readonly camposEntidad = computed<SolicitudeInfoField[]>(() => [
    { label: 'Fecha', value: this.modificacion()?.fecha ?? new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) },
    { label: 'Ente rector', value: ENTE_RECTOR },
  ]);

  readonly camposRegistro = computed<SummaryCardField[]>(() => [
    { label: 'N° de extracción', value: this.registro()?.numero ?? '' },
    { label: 'Fecha de registro', value: this.registro()?.fecha ?? '' },
    { label: 'Operarios asignados', value: this.listas().length },
  ]);

  readonly camposMetodo = computed<SummaryCardField[]>(() => {
    const r = this.registro();
    return [
      { label: 'Método de extracción', value: r ? ETIQUETA_METODO[r.metodo] : '' },
      { label: 'Política de inventario', value: r?.politica ?? '' },
      { label: 'Cartonización', value: r?.cartonizacion === 'Sí' ? 'SÍ' : 'NO' },
      { label: 'LPN', value: r?.cartonizacion === 'Sí' ? 'Generados' : 'Ciegos' },
    ];
  });

  readonly tarjetasTotales = computed(() => {
    const pedidos = this.listas().flatMap((l) => this.pedidosDe(l));
    return [
      { label: 'Pedidos totales:', valor: String(pedidos.length) },
      { label: 'Bienes totales:', valor: String(pedidos.reduce((s, p) => s + p.bienes, 0)) },
      { label: 'Volumen total:', valor: `${formatoNumero(pedidos.reduce((s, p) => s + p.volumen, 0))} m³` },
      { label: 'Peso total:', valor: `${formatoMiles(pedidos.reduce((s, p) => s + p.peso, 0))} kg` },
    ];
  });

  readonly listasVisibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.listas().filter((l) => !texto || [l.le, l.operario, this.nombre(l.operario)].some((v) => v.toLowerCase().includes(texto)));
  });

  /** Pedidos marcados de la lista desde la que se reasigna. */
  readonly marcadosDeOrigen = computed(() => {
    const origen = this.listas().find((l) => l.operario === this.reasignacion()?.origen);
    return origen ? this.marcadosDe(origen) : [];
  });

  readonly filasOperarios = computed(() => {
    const texto = this.busquedaOperario().trim().toLowerCase();
    return OPERARIOS_REASIGNACION.filter((o) => !texto || `${o.codigo} ${o.nombre}`.toLowerCase().includes(texto)).map((o) => {
      const lista = this.originales().find((l) => l.operario === o.codigo);
      return { ...o, lista: lista?.le ?? '-', disponibilidad: 'Disponible' };
    }) as unknown as Record<string, unknown>[];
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
    const registro = this.store.obtenerRegistro(modificacion?.registro ?? this.parametros.get('registro') ?? '');
    // Sin registro, o con uno que ya terminó (y sin modificación que ver), se vuelve a la bandeja.
    if (!registro || (!modificacion && !ESTADOS_REASIGNABLES.includes(registro.estado))) {
      void this.router.navigateByUrl(PROCESS_ROUTE);
      return;
    }
    this.registro.set(registro);
    this.originales.set(modificacion?.originales ?? registro.listas);
    this.reasignaciones.set({ ...(modificacion?.reasignaciones ?? {}) });
    this.grabada.set(foto(this.reasignaciones()));
    this.abiertas.set(this.listas().slice(0, 1).map((l) => l.operario));
  }

  // ── Tabla ─────────────────────────────────────────────────────────
  nombre(codigo: string): string {
    return OPERARIOS_REASIGNACION.find((o) => o.codigo === codigo)?.nombre ?? codigo;
  }

  pedidosDe(lista: ListaExtraccion): PedidoExtraccion[] {
    return lista.pedidos.map((c) => pedidoPorCodigo(c)).filter((p): p is PedidoExtraccion => !!p);
  }

  bienes(lista: ListaExtraccion): number {
    return this.pedidosDe(lista).reduce((s, p) => s + p.bienes, 0);
  }

  /** Operario al que se reasigna el pedido (vacío si no se reasigna o si ya se aprobó). */
  destinoDe(pedido: string): string {
    return this.aprobada() ? '' : (this.reasignaciones()[pedido] ?? '');
  }

  /** Antes de aprobar, cuántos pedidos de la lista se reasignan; aprobada, qué listas son nuevas. */
  observacion(lista: ListaExtraccion): string {
    if (this.aprobada()) return mismaLista(lista, this.originales()) ? '-' : 'Lista nueva';
    const n = lista.pedidos.filter((p) => this.reasignaciones()[p]).length;
    return n === 0 ? '-' : `${n} ${n === 1 ? 'reasignado' : 'reasignados'}`;
  }

  marcadosDe(lista: ListaExtraccion): string[] {
    return lista.pedidos.filter((p) => this.marcados().includes(p));
  }

  alternar(operario: string): void {
    this.abiertas.update((a) => (a.includes(operario) ? a.filter((c) => c !== operario) : [...a, operario]));
  }

  marcar(pedido: string, marcado: boolean): void {
    this.marcados.update((a) => (marcado ? [...new Set([...a, pedido])] : a.filter((c) => c !== pedido)));
  }

  marcarLista(lista: ListaExtraccion, marcar: boolean): void {
    this.marcados.update((a) => (marcar ? [...new Set([...a, ...lista.pedidos])] : a.filter((c) => !lista.pedidos.includes(c))));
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

  // ── Reasignación ──────────────────────────────────────────────────
  abrirPanel(reasignacion: Reasignacion): void {
    this.operarioElegido.set([]);
    this.busquedaOperario.set('');
    this.reasignacion.set(reasignacion);
  }

  /**
   * Marca a quién se reasignan los pedidos (toda la lista o los marcados); las listas no se separan hasta verificar.
   * Elegir al operario original de la lista quita la reasignación.
   */
  aplicar(destino: string | undefined): void {
    const reasignacion = this.reasignacion();
    this.reasignacion.set(null);
    if (!reasignacion || !destino) return;
    const origen = this.originales().find((l) => l.operario === reasignacion.origen);
    if (!origen) return;
    const pedidos = reasignacion.tipo === 'lista' ? origen.pedidos : this.marcadosDe(origen);
    if (pedidos.length === 0) return;

    this.reasignaciones.update((actual) => {
      const nuevo = { ...actual };
      for (const p of pedidos) {
        if (destino === origen.operario) delete nuevo[p];
        else nuevo[p] = destino;
      }
      return nuevo;
    });
    this.marcados.update((a) => a.filter((p) => !pedidos.includes(p)));
    const cuantos = `${pedidos.length} ${pedidos.length === 1 ? 'pedido' : 'pedidos'}`;
    this.aviso.set(
      destino === origen.operario
        ? `Se quitó la reasignación de ${cuantos}.`
        : `${cuantos[0].toUpperCase()}${cuantos.slice(1)} se ${pedidos.length === 1 ? 'reasignará' : 'reasignarán'} a ${this.nombre(destino)} al verificar.`,
    );
  }

  // ── Acciones ──────────────────────────────────────────────────────
  editar(): void {
    this.marcados.set([]);
    this.editando.set(true);
  }

  imprimir(): void {
    window.open(LISTA_EXTRACCION_PDF, '_blank', 'noopener');
  }

  grabar(): void {
    this.modalGrabar.set(false);
    const registro = this.registro();
    if (!registro || !this.puedeGrabar()) return;
    const guardada = this.store.grabarModificacion(registro.numero, this.originales(), this.reasignaciones(), this.id() || undefined);
    this.grabada.set(foto(this.reasignaciones()));
    this.marcados.set([]);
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
    this.abiertas.set(this.listas().slice(0, 1).map((l) => l.operario));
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
