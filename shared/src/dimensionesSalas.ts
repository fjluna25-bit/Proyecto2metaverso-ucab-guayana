import type { IdSala } from "./catalogoSalas.js";

// Identifica un rincón dibujado dentro de Comunicación Social o del cafetín.
export type IdZonaEscena =
  | "redaccion"
  | "cabina"
  | "estudio"
  | "barra"
  | "mesas"
  | "fila";

// Rectángulo de un rincón, en píxeles, dentro del lienzo de la sala.
export interface ZonaEscena {
  id: IdZonaEscena;
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

// Lienzo de una sala jugable y los rincones que el estudiante puede ver.
export interface EscenaSala {
  salaId: IdSala;
  nombre: string;
  ancho: number;
  alto: number;
  zonas: readonly ZonaEscena[];
}

// Ancho común de las dos salas, para que el mapa interior y el movimiento coincidan.
export const anchoSala = 960;

// Alto común de las dos salas. La franja superior queda libre para el título.
export const altoSala = 540;

// Escuela de Comunicación Social: redacción, cabina de grabación y estudio.
export const escenaComunicacionSocial: EscenaSala = {
  salaId: "comunicacionSocial",
  nombre: "Escuela de Comunicación Social",
  ancho: anchoSala,
  alto: altoSala,
  zonas: [
    { id: "redaccion", nombre: "Redacción", x: 16, y: 48, ancho: 440, alto: 476 },
    { id: "cabina", nombre: "Cabina", x: 472, y: 48, ancho: 220, alto: 220 },
    { id: "estudio", nombre: "Estudio", x: 472, y: 284, ancho: 472, alto: 240 },
  ],
};

// Casa del Estudiante, el cafetín: barra, mesas y la fila para pedir.
export const escenaCasaEstudiante: EscenaSala = {
  salaId: "casaEstudiante",
  nombre: "Casa del Estudiante",
  ancho: anchoSala,
  alto: altoSala,
  zonas: [
    { id: "barra", nombre: "Barra", x: 16, y: 48, ancho: 928, alto: 110 },
    { id: "mesas", nombre: "Mesas", x: 16, y: 174, ancho: 680, alto: 350 },
    { id: "fila", nombre: "Fila", x: 712, y: 174, ancho: 232, alto: 350 },
  ],
};

// Las dos salas que el equipo abre. El resto del campus sigue en construcción.
export const escenasAsignadas: readonly EscenaSala[] = [
  escenaComunicacionSocial,
  escenaCasaEstudiante,
];

// Comprueba que cada rincón cabe en el lienzo publicado de su sala.
export function escenaCabeEnLienzo(escena: EscenaSala): boolean {
  if (escena.ancho !== anchoSala || escena.alto !== altoSala) {
    return false;
  }
  for (const zona of escena.zonas) {
    if (zona.ancho <= 0 || zona.alto <= 0) {
      return false;
    }
    if (zona.x < 0 || zona.y < 0) {
      return false;
    }
    if (zona.x + zona.ancho > escena.ancho) {
      return false;
    }
    if (zona.y + zona.alto > escena.alto) {
      return false;
    }
  }
  return true;
}
