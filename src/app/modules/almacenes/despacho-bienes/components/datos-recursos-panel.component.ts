import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';

import { TableControlsComponent } from '../../../../shared/components/table-controls/table-controls.component';
import { CheckboxComponent } from '../../../../shared/ui/checkbox/checkbox.component';
import { SideNavComponent } from '../../../../shared/ui/side-nav/side-nav.component';
import { SwitchComponent } from '../../../../shared/ui/switch/switch.component';
import { TextFieldComponent } from '../../../../shared/ui/text-field/text-field.component';
import {
  MUELLES,
  OPERARIOS_DESPACHO,
  PUERTAS,
  RecursosDespacho,
  TIPOS_DOCUMENTO_CONDUCTOR,
  consultarConductor,
  consultarRazonSocial,
} from '../models/despacho.model';

type Campo = 'tipoDocumento' | 'numeroDocumento' | 'licencia' | 'ruc' | 'puerta' | 'muelle' | 'placa' | 'capacidad';

const VACIO: Record<Campo, string> = {
  tipoDocumento: '', numeroDocumento: '', licencia: '', ruc: '', puerta: '', muelle: '', placa: '', capacidad: '',
};

/**
 * Panel «Datos de recursos» del despacho con unidad de transporte: conductor, transportista, recurso y operarios.
 * «Aceptar» se habilita con todos los datos y al menos un operario; el líder es opcional y solo uno.
 */
@Component({
  selector: 'siaf-datos-recursos-panel',
  standalone: true,
  imports: [NgClass, SideNavComponent, TextFieldComponent, TableControlsComponent, CheckboxComponent, SwitchComponent],
  template: `
    <siaf-side-nav
      [title]="'Datos de recursos'"
      [open]="abierto()"
      [width]="960"
      [confirmDisabled]="!completo()"
      (confirmed)="aceptar()"
      (closed)="closed.emit()"
    >
      <div class="flex flex-col gap-siaf-lg">
        <section class="flex flex-col gap-siaf-md" aria-label="Datos del conductor">
          <h3 class="m-0 text-sm font-bold uppercase text-[var(--sys-color-text-neutral-high)]">Datos del conductor</h3>
          <div class="grid gap-siaf-md sm:grid-cols-2 lg:grid-cols-3">
            <siaf-input type="select" label="Tipo de documento" [options]="tiposDocumento" [value]="campos().tipoDocumento" (valueChange)="cambiar('tipoDocumento', $event)" />
            <siaf-input label="Número de documento" [value]="campos().numeroDocumento" (valueChange)="cambiar('numeroDocumento', $event)" />
            <siaf-input label="Nombres y apellidos" [value]="conductor()" [disabled]="true" />
            <siaf-input label="Licencia de conducir" [value]="campos().licencia" (valueChange)="cambiar('licencia', $event)" />
          </div>
        </section>

        <section class="flex flex-col gap-siaf-md" aria-label="Datos del transportista">
          <h3 class="m-0 text-sm font-bold uppercase text-[var(--sys-color-text-neutral-high)]">Datos del transportista</h3>
          <div class="grid gap-siaf-md sm:grid-cols-2 lg:grid-cols-3">
            <siaf-input label="RUC" [value]="campos().ruc" (valueChange)="cambiar('ruc', $event)" />
            <siaf-input label="Razón social" [value]="razonSocial()" [disabled]="true" />
          </div>
        </section>

        <section class="flex flex-col gap-siaf-md" aria-label="Datos del recurso">
          <h3 class="m-0 text-sm font-bold uppercase text-[var(--sys-color-text-neutral-high)]">Datos del recurso</h3>
          <div class="grid gap-siaf-md sm:grid-cols-2 lg:grid-cols-3">
            <siaf-input type="select" label="Puerta" [options]="puertas" [value]="campos().puerta" (valueChange)="cambiar('puerta', $event)" />
            <siaf-input type="select" label="Muelle" [options]="muelles" [value]="campos().muelle" (valueChange)="cambiar('muelle', $event)" />
            <siaf-input label="Placa" [value]="campos().placa" (valueChange)="cambiar('placa', $event)" />
            <siaf-input type="decimal" label="Capacidad (toneladas)" [value]="campos().capacidad" (valueChange)="cambiar('capacidad', $event)" />
          </div>
        </section>

        <section class="flex flex-col gap-siaf-xs" aria-label="Asignar operarios">
          <h3 class="m-0 text-sm font-bold uppercase text-[var(--sys-color-text-neutral-high)]">Asignar operarios</h3>
          <siaf-table-controls
            selectAllLabel="Seleccionar todos los operarios"
            [checked]="todos()"
            [indeterminate]="marcados().length > 0 && !todos()"
            [selectedCount]="marcados().length"
            [page]="1"
            [pageSize]="25"
            [totalItems]="operarios.length"
            [totalPages]="1"
            (selectionChange)="marcarTodos($event)"
          />
          <div class="siaf-table-shell">
            <table class="siaf-table">
              <thead>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th w-12"></th>
                  <th class="siaf-table-th">Operario</th>
                  <th class="siaf-table-th text-center">Líder</th>
                  <th class="siaf-table-th text-center">Disponibilidad</th>
                </tr>
              </thead>
              <tbody>
                @for (o of operarios; track o.codigo) {
                  <tr class="siaf-table-row" [ngClass]="marcados().includes(o.codigo) ? 'bg-[var(--sys-color-bg-states-light-selected)]!' : ''">
                    <td class="siaf-table-td">
                      <siaf-checkbox class="[&_label>span]:sr-only" [label]="'Seleccionar a ' + o.nombre" [checked]="marcados().includes(o.codigo)" (checkedChange)="marcar(o.codigo, $event)" />
                    </td>
                    <td class="siaf-table-td">{{ o.nombre }}</td>
                    <td class="siaf-table-td text-center">
                      <siaf-switch [ariaLabel]="'Líder: ' + o.nombre" [checked]="lider() === o.codigo" (checkedChange)="elegirLider(o.codigo, $event)" />
                    </td>
                    <td class="siaf-table-td text-center">Disponible</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </siaf-side-nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatosRecursosPanelComponent {
  /** Lo ya registrado para el pedido: llega cargado al abrir. */
  @Input() recursos: RecursosDespacho | null = null;
  /** Placa que el pedido trae de antes, si aún no se registraron recursos. */
  @Input() placaInicial = '';

  @Input() set open(abierto: boolean) {
    if (abierto && !this.abierto()) this.cargar();
    this.abierto.set(abierto);
  }

  @Output() accepted = new EventEmitter<RecursosDespacho>();
  @Output() closed = new EventEmitter<void>();

  readonly tiposDocumento = TIPOS_DOCUMENTO_CONDUCTOR;
  readonly puertas = PUERTAS;
  readonly muelles = MUELLES;
  readonly operarios = OPERARIOS_DESPACHO;

  readonly abierto = signal(false);
  readonly campos = signal<Record<Campo, string>>(VACIO);
  readonly marcados = signal<string[]>([]);
  readonly lider = signal('');

  readonly conductor = computed(() => consultarConductor(this.campos().tipoDocumento, this.campos().numeroDocumento));
  readonly razonSocial = computed(() => consultarRazonSocial(this.campos().ruc));
  readonly todos = computed(() => this.operarios.every((o) => this.marcados().includes(o.codigo)));
  readonly completo = computed(
    () => Object.values(this.campos()).every((v) => v.trim()) && !!this.conductor() && !!this.razonSocial() && this.marcados().length > 0,
  );

  cambiar(campo: Campo, valor: string | number | string[]): void {
    const texto = String(valor);
    this.campos.update((c) => ({ ...c, [campo]: campo === 'placa' ? texto.toUpperCase() : texto }));
  }

  marcar(codigo: string, marcado: boolean): void {
    this.marcados.update((a) => (marcado ? [...new Set([...a, codigo])] : a.filter((c) => c !== codigo)));
    if (!marcado && this.lider() === codigo) this.lider.set('');
  }

  marcarTodos(marcar: boolean): void {
    for (const o of this.operarios) this.marcar(o.codigo, marcar);
  }

  elegirLider(codigo: string, activo: boolean): void {
    this.lider.set(activo ? codigo : '');
    if (activo) this.marcar(codigo, true);
  }

  aceptar(): void {
    if (!this.completo()) return;
    this.accepted.emit({
      ...this.campos(),
      conductor: this.conductor(),
      razonSocial: this.razonSocial(),
      operarios: this.operarios.filter((o) => this.marcados().includes(o.codigo)).map((o) => ({ ...o, lider: o.codigo === this.lider() })),
    });
  }

  private cargar(): void {
    const r = this.recursos;
    this.campos.set(
      r
        ? {
            tipoDocumento: r.tipoDocumento, numeroDocumento: r.numeroDocumento, licencia: r.licencia, ruc: r.ruc,
            puerta: r.puerta, muelle: r.muelle, placa: r.placa, capacidad: r.capacidad,
          }
        : { ...VACIO, placa: this.placaInicial },
    );
    this.marcados.set(r?.operarios.map((o) => o.codigo) ?? []);
    this.lider.set(r?.operarios.find((o) => o.lider)?.codigo ?? '');
  }
}
