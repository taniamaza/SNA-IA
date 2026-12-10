import { Injectable, signal } from '@angular/core';

import {
  ListaModificacion,
  ModificacionExtraccion,
  REGISTROS_MUESTRA,
  RegistroExtraccion,
  SOLICITUDES_MUESTRA,
  SolicitudExtraccion,
  aplicarReasignacionesPorRegistro,
  conTotales,
  mismaLista,
} from '../models/extraccion.model';

/** Datos de lo que se graba: todo menos lo que asigna el almacén (id, número, estado y fecha). */
export type DatosSolicitudExtraccion = Omit<SolicitudExtraccion, 'id' | 'numero' | 'estado' | 'fecha' | 'entidad'>;

const ENTIDAD = '0001 - Ministerio de Economía y Finanzas';

const hoy = (): string => new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/**
 * Solicitudes de extracción en memoria: reemplazan al backend en la demostración. Viven mientras la página no se
 * recargue, igual que el resto de datos de muestra.
 */
@Injectable({ providedIn: 'root' })
export class ExtraccionStore {
  readonly solicitudes = signal<SolicitudExtraccion[]>([...SOLICITUDES_MUESTRA]);
  readonly registros = signal<RegistroExtraccion[]>([...REGISTROS_MUESTRA]);
  readonly modificaciones = signal<ModificacionExtraccion[]>([]);

  obtener(id: string): SolicitudExtraccion | undefined {
    return this.solicitudes().find((s) => s.id === id);
  }

  /** Crea la solicitud en estado Elaborado, o actualiza la que ya existe con ese `id`. */
  grabar(datos: DatosSolicitudExtraccion, id?: string): SolicitudExtraccion {
    const existente = id ? this.obtener(id) : undefined;
    if (existente) {
      const actualizada = { ...existente, ...datos, estado: 'Elaborado' as const };
      this.solicitudes.update((lista) => lista.map((s) => (s.id === existente.id ? actualizada : s)));
      return actualizada;
    }
    const correlativo = this.solicitudes().length + 1;
    const nueva: SolicitudExtraccion = {
      ...datos,
      id: `seb-${String(correlativo).padStart(4, '0')}`,
      numero: `SEB-${String(correlativo).padStart(5, '0')}-2026-MEF-DGA`,
      estado: 'Elaborado',
      fecha: hoy(),
      entidad: ENTIDAD,
    };
    this.solicitudes.update((lista) => [nueva, ...lista]);
    return nueva;
  }

  /** Verificar aprueba automáticamente la solicitud. */
  verificar(id: string): void {
    this.solicitudes.update((lista) => lista.map((s) => (s.id === id ? { ...s, estado: 'Aprobado' as const } : s)));
  }

  eliminar(id: string): void {
    this.solicitudes.update((lista) => lista.filter((s) => s.id !== id));
  }

  // ── Registros y modificaciones (reasignación de operarios) ─────────
  obtenerRegistro(numero: string): RegistroExtraccion | undefined {
    return this.registros().find((r) => r.numero === numero);
  }

  obtenerModificacion(id: string): ModificacionExtraccion | undefined {
    return this.modificaciones().find((m) => m.id === id);
  }

  /** Crea la modificación en estado Elaborado, o actualiza la que ya existe con ese `id`. */
  grabarModificacion(
    registros: string[],
    originales: ListaModificacion[],
    reasignaciones: Record<string, string>,
    id?: string,
  ): ModificacionExtraccion {
    const listas = aplicarReasignacionesPorRegistro(originales, reasignaciones);
    const existente = id ? this.obtenerModificacion(id) : undefined;
    if (existente) {
      const actualizada = { ...existente, registros, originales, reasignaciones, listas, estado: 'Elaborado' as const };
      this.modificaciones.update((lista) => lista.map((m) => (m.id === existente.id ? actualizada : m)));
      return actualizada;
    }
    const correlativo = this.modificaciones().length + 1;
    const nueva: ModificacionExtraccion = {
      id: `seb-m-${String(correlativo).padStart(4, '0')}`,
      numero: `SEB-M-${String(correlativo).padStart(5, '0')}-2026-MEF-DGA`,
      registros,
      estado: 'Elaborado',
      fecha: hoy(),
      entidad: ENTIDAD,
      originales,
      reasignaciones,
      listas,
    };
    this.modificaciones.update((lista) => [nueva, ...lista]);
    return nueva;
  }

  /**
   * Verificar aprueba automáticamente: las listas que cambiaron reciben un código LE nuevo, las demás conservan el
   * suyo, y cada registro pasa a tener sus listas nuevas.
   */
  verificarModificacion(id: string): void {
    const modificacion = this.obtenerModificacion(id);
    if (!modificacion) return;
    let siguiente = this.ultimoLe() + 1;
    const listas = modificacion.listas.map((l) =>
      mismaLista(l, modificacion.originales) ? l : { ...l, le: `LE-2026-A-${String(siguiente++).padStart(3, '0')}` },
    );
    this.modificaciones.update((lista) => lista.map((m) => (m.id === id ? { ...m, listas, estado: 'Aprobado' as const } : m)));
    this.registros.update((lista) =>
      lista.map((r) =>
        modificacion.registros.includes(r.numero)
          ? conTotales({ ...r, listas: listas.filter((l) => l.registro === r.numero).map((l) => ({ le: l.le, operario: l.operario, pedidos: l.pedidos })) })
          : r,
      ),
    );
  }

  eliminarModificacion(id: string): void {
    this.modificaciones.update((lista) => lista.filter((m) => m.id !== id));
  }

  private ultimoLe(): number {
    const codigos = this.registros().flatMap((r) => r.listas.map((l) => Number(l.le.split('-').pop()) || 0));
    return Math.max(0, ...codigos);
  }
}
