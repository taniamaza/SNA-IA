import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';

import { SelectionSideNavComponent } from '../../../../shared/components/selection-side-nav/selection-side-nav.component';
import { CheckboxComponent } from '../../../../shared/ui/checkbox/checkbox.component';
import { SwitchComponent } from '../../../../shared/ui/switch/switch.component';
import { OPERARIOS_DISPONIBLES, OperarioAcondicionamiento } from '../models/acondicionamiento.model';

/** Panel «Asignar operario»: se eligen los operarios del pedido y, si se quiere, cuál es el líder (solo uno). */
@Component({
  selector: 'siaf-asignar-operario-panel',
  standalone: true,
  imports: [NgClass, SelectionSideNavComponent, CheckboxComponent, SwitchComponent],
  template: `
    <siaf-selection-side-nav
      [title]="'Asignar operario'"
      mode="multiple"
      [open]="abierto()"
      [customTable]="true"
      [searchValue]="busqueda()"
      [selectedIds]="marcados()"
      [showSelectAll]="true"
      selectAllLabel="Seleccionar todos los operarios"
      [selectAllChecked]="todos()"
      [selectAllIndeterminate]="marcados().length > 0 && !todos()"
      [paginated]="true"
      [totalItems]="visibles().length"
      [totalPages]="1"
      [page]="1"
      [pageSize]="25"
      [rowsPerPage]="25"
      (searchChange)="busqueda.set($event)"
      (selectAllChange)="marcarTodos($event)"
      (accepted)="aceptar()"
      (closed)="closed.emit()"
    >
      <div class="siaf-table-shell">
        <table class="siaf-table">
          <thead>
            <tr class="siaf-table-head-row">
              <th class="siaf-table-th w-12"></th>
              <th class="siaf-table-th">Código</th>
              <th class="siaf-table-th">Operario</th>
              <th class="siaf-table-th text-center">Líder</th>
              <th class="siaf-table-th text-center">Disponibilidad</th>
            </tr>
          </thead>
          <tbody>
            @for (o of visibles(); track o.codigo) {
              <tr class="siaf-table-row" [ngClass]="marcados().includes(o.codigo) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                <td class="siaf-table-td">
                  <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar a ' + o.nombre" [checked]="marcados().includes(o.codigo)" (checkedChange)="marcar(o.codigo, $event)" />
                </td>
                <td class="siaf-table-td">{{ o.codigo }}</td>
                <td class="siaf-table-td">{{ o.nombre }}</td>
                <td class="siaf-table-td text-center">
                  <siaf-switch [ariaLabel]="'Líder: ' + o.nombre" [checked]="lider() === o.codigo" (checkedChange)="elegirLider(o.codigo, $event)" />
                </td>
                <td class="siaf-table-td text-center">Disponible</td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="siaf-table-td text-center">No se encontraron resultados.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </siaf-selection-side-nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AsignarOperarioPanelComponent {
  /** Operarios que ya tiene el pedido: llegan marcados al abrir. */
  @Input() asignados: OperarioAcondicionamiento[] = [];

  @Input() set open(abierto: boolean) {
    if (abierto) {
      this.marcados.set(this.asignados.map((o) => o.codigo));
      this.lider.set(this.asignados.find((o) => o.lider)?.codigo ?? '');
      this.busqueda.set('');
    }
    this.abierto.set(abierto);
  }

  @Output() accepted = new EventEmitter<OperarioAcondicionamiento[]>();
  @Output() closed = new EventEmitter<void>();

  readonly abierto = signal(false);
  readonly marcados = signal<string[]>([]);
  readonly lider = signal('');
  readonly busqueda = signal('');
  readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return OPERARIOS_DISPONIBLES.filter((o) => !texto || `${o.codigo} ${o.nombre}`.toLowerCase().includes(texto));
  });
  readonly todos = computed(() => this.visibles().length > 0 && this.visibles().every((o) => this.marcados().includes(o.codigo)));

  marcar(codigo: string, marcado: boolean): void {
    this.marcados.update((a) => (marcado ? [...new Set([...a, codigo])] : a.filter((c) => c !== codigo)));
    if (!marcado && this.lider() === codigo) this.lider.set('');
  }

  marcarTodos(marcar: boolean): void {
    for (const o of this.visibles()) this.marcar(o.codigo, marcar);
  }

  elegirLider(codigo: string, activo: boolean): void {
    this.lider.set(activo ? codigo : '');
    if (activo) this.marcar(codigo, true);
  }

  aceptar(): void {
    this.accepted.emit(
      OPERARIOS_DISPONIBLES.filter((o) => this.marcados().includes(o.codigo)).map((o) => ({ ...o, lider: o.codigo === this.lider() })),
    );
  }
}
