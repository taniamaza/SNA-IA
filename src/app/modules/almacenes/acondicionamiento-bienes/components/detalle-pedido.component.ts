import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { CollapsibleCardComponent } from '../../../../shared/ui/collapsible-card/collapsible-card.component';
import { StatusTagComponent } from '../../../../shared/ui/status-tag/status-tag.component';
import { PedidoExtraido, bienesDe, porAcondicionar } from '../models/acondicionamiento.model';

/** Detalle de un pedido extraído: sus datos y, por destino, los bienes y cuáles se acondicionan. */
@Component({
  selector: 'siaf-detalle-pedido',
  standalone: true,
  imports: [CollapsibleCardComponent, StatusTagComponent],
  template: `
    <div class="flex flex-col gap-siaf-md">
      <dl class="m-0 grid grid-cols-2 gap-siaf-md">
        @for (c of campos(); track c.label) {
          <div class="min-w-0">
            <dt class="text-[11px] font-medium uppercase tracking-[0.66px] text-[var(--sys-color-text-neutral-low)]">{{ c.label }}</dt>
            <dd class="m-0 mt-siaf-xxs text-sm font-bold text-[var(--sys-color-text-neutral-medium)]">{{ c.value }}</dd>
          </div>
        }
      </dl>

      @for (destino of pedido().destinos; track destino; let primero = $first) {
        <siaf-collapsible-card [closable]="false" [expanded]="primero">
          <div card-info class="flex min-w-0 flex-1 items-center gap-siaf-md">
            <div class="min-w-0 flex-1">
              <p class="m-0 text-[11px] font-medium uppercase tracking-[0.66px] text-[var(--sys-color-text-neutral-low)]">{{ destino.codigo }} · {{ destino.zona }}</p>
              <p class="m-0 truncate text-sm font-bold text-[var(--sys-color-text-neutral-medium)]">{{ destino.nombre }}</p>
            </div>
            <span class="shrink-0 text-sm">{{ porAcondicionar(destino.bienes) }} de {{ destino.bienes.length }} a acondicionar</span>
          </div>
          <div class="siaf-table-shell">
            <table class="siaf-table">
              <thead>
                <tr class="siaf-table-head-row">
                  <th class="siaf-table-th">Código CUBSO</th>
                  <th class="siaf-table-th">Descripción</th>
                  <th class="siaf-table-th">Cantidad</th>
                  <th class="siaf-table-th">Acondicionamiento</th>
                </tr>
              </thead>
              <tbody>
                @for (b of destino.bienes; track b.codigo) {
                  <tr class="siaf-table-row">
                    <td class="siaf-table-td">{{ b.codigo }}</td>
                    <td class="siaf-table-td">{{ b.descripcion }}</td>
                    <td class="siaf-table-td">{{ b.cantidad }}</td>
                    <td class="siaf-table-td">
                      <siaf-status-tag [tone]="b.acondicionar ? 'info' : 'default'" appearance="soft" size="small">{{ b.acondicionar ? 'Sí' : 'No' }}</siaf-status-tag>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </siaf-collapsible-card>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetallePedidoComponent {
  readonly pedido = input.required<PedidoExtraido>();
  readonly porAcondicionar = porAcondicionar;

  readonly campos = computed(() => {
    const p = this.pedido();
    const bienes = bienesDe(p);
    return [
      { label: 'N° pedido', value: p.codigo },
      { label: 'Tipo', value: p.tipo.toUpperCase() },
      { label: 'Prioridad', value: p.prioridad.toUpperCase() },
      { label: 'Fecha de pedido', value: p.fecha },
      { label: 'Política inventario', value: 'PEPS' },
      { label: 'Solicitante', value: 'Carlos Ramirez Briceño' },
      { label: 'Aprobador', value: 'Luis Reyes Martinez' },
      {
        label: 'Resumen',
        value: `${p.destinos.length} ${p.destinos.length === 1 ? 'destino' : 'destinos'} / ${porAcondicionar(bienes)} de ${bienes.length} bienes a acondicionar`,
      },
    ];
  });
}
