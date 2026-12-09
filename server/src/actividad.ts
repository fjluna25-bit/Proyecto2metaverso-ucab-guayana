import type { ActividadSalaPersistida, RepositorioPersistencia } from "./persistencia.js";

/** Reloj inyectable para medir duraciones y probarlas sin esperas reales. */
export interface RelojActividad {
  ahoraMonotono(): number;
  ahoraIso(): string;
}

interface ActividadAbierta {
  readonly actividadId: number;
  readonly inicioMonotono: number;
}

const relojSistema: RelojActividad = {
  ahoraMonotono: () => performance.now(),
  ahoraIso: () => new Date().toISOString(),
};

/** Registra entradas y salidas de usuarios autenticados en salas del campus. */
export function crearGestorActividad(
  persistencia: RepositorioPersistencia,
  reloj: RelojActividad = relojSistema,
) {
  const abiertas = new Map<string, ActividadAbierta>();

  /** Abre una actividad nueva; si la conexion cambia de sala, cierra la anterior. */
  function registrarEntrada(conexionId: string, usuarioId: number, salaId: string): number {
    if (!conexionId.trim() || !Number.isSafeInteger(usuarioId) || usuarioId <= 0 || !salaId.trim()) {
      throw new Error("Los datos de la actividad no son validos.");
    }
    registrarSalida(conexionId);
    const inicioMonotono = reloj.ahoraMonotono();
    if (!Number.isFinite(inicioMonotono)) throw new Error("El reloj monotono no es valido.");
    const actividadId = persistencia.registrarEntradaSala(usuarioId, salaId, reloj.ahoraIso());
    abiertas.set(conexionId, { actividadId, inicioMonotono });
    return actividadId;
  }

  /** Cierra y persiste una actividad; repetir el cierre no duplica registros. */
  function registrarSalida(conexionId: string): ActividadSalaPersistida | null {
    const abierta = abiertas.get(conexionId);
    if (abierta === undefined) return null;
    const finMonotono = reloj.ahoraMonotono();
    if (!Number.isFinite(finMonotono)) throw new Error("El reloj monotono no es valido.");
    const duracionMs = Math.max(0, Math.floor(finMonotono - abierta.inicioMonotono));
    const cerrada = persistencia.registrarSalidaSala(
      abierta.actividadId,
      reloj.ahoraIso(),
      duracionMs,
    );
    abiertas.delete(conexionId);
    return cerrada;
  }

  /** Finaliza todas las actividades cuando se apaga el servidor. */
  function cerrarTodas(): void {
    for (const conexionId of [...abiertas.keys()]) registrarSalida(conexionId);
  }

  return { registrarEntrada, registrarSalida, cerrarTodas };
}