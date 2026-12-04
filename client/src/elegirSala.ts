
import { esSalaJugable } from "../../shared/src/catalogoSalas.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import { listarZonas } from "./zonasMapa.js";
import type { ZonaMapa } from "./zonasMapa.js";

/** Representa la posición del cursor o jugador dentro del mapa del campus. */
export interface PuntoMapa {
  readonly x: number;
  readonly y: number;
}

/** Describe si una selección permite entrar a una sala o informa que está en construcción. */
export type ResultadoSeleccionSala =
  | { readonly tipo: "entrar"; readonly salaId: IdSala }
  | { readonly tipo: "construccion" };

/** Comprueba si una posición está dentro de los límites de una zona del campus. */
function contienePunto(punto: PuntoMapa, zona: ZonaMapa): boolean {
  return (
    punto.x >= zona.x &&
    punto.x < zona.x + zona.ancho &&
    punto.y >= zona.y &&
    punto.y < zona.y + zona.alto
  );
}

/** Resuelve el acceso a una zona según su ubicación y disponibilidad en el campus. */
export function elegirSala(
  punto: PuntoMapa
): ResultadoSeleccionSala {
  if (!Number.isFinite(punto.x) || !Number.isFinite(punto.y)) {
    return { tipo: "construccion" };
  }

  const zonaEncontrada = listarZonas().find((zona) =>
    contienePunto(punto, zona)
  );

  if (
    zonaEncontrada === undefined ||
    !esSalaJugable(zonaEncontrada.id)
  ) {
    return { tipo: "construccion" };
  }

  return {
    tipo: "entrar",
    salaId: zonaEncontrada.id,
  };
}
