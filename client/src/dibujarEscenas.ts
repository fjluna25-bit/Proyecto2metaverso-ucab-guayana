import {
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  type EscenaSala,
  type ZonaEscena,
} from "../../shared/src/dimensionesSalas.js";

// Colores planos de cada rincón. El dibujo sigue siendo Canvas 2D, sin motor.
const colorZona: Record<ZonaEscena["id"], string> = {
  redaccion: "#d9e7f2",
  cabina: "#f3e6c8",
  estudio: "#dfe8dc",
  barra: "#e7d3c0",
  mesas: "#e4efe4",
  fila: "#efe4d4",
};

// Dibuja escritorios, la barra o la fila para que el rincón se distinga del piso.
function dibujarDetalle(
  contexto: CanvasRenderingContext2D,
  zona: ZonaEscena,
): void {
  contexto.fillStyle = "#8aa0b4";
  if (zona.id === "redaccion" || zona.id === "mesas") {
    const columnas = zona.id === "redaccion" ? 1 : 2;
    const filas = zona.id === "redaccion" ? 3 : 2;
    const margen = 28;
    const anchoPieza = (zona.ancho - margen * (columnas + 1)) / columnas;
    for (let fila = 0; fila < filas; fila += 1) {
      for (let columna = 0; columna < columnas; columna += 1) {
        contexto.fillRect(
          zona.x + margen + columna * (anchoPieza + margen),
          zona.y + 70 + fila * 90,
          anchoPieza,
          36,
        );
      }
    }
    return;
  }
  if (zona.id === "cabina" || zona.id === "estudio") {
    contexto.fillRect(zona.x + 24, zona.y + 64, zona.ancho - 48, zona.alto - 96);
    return;
  }
  if (zona.id === "barra") {
    contexto.fillRect(zona.x + 16, zona.y + 48, zona.ancho - 32, 28);
    return;
  }
  for (let puesto = 0; puesto < 4; puesto += 1) {
    contexto.fillRect(zona.x + 48, zona.y + 64 + puesto * 70, zona.ancho - 96, 28);
  }
}

// Pinta una sala asignada: título, rincones y el nombre de cada uno.
export function dibujarEscena(
  contexto: CanvasRenderingContext2D,
  escena: EscenaSala,
): void {
  contexto.save();
  try {
    contexto.fillStyle = "#e6edf2";
    contexto.fillRect(0, 0, escena.ancho, escena.alto);
    contexto.fillStyle = "#172c3d";
    contexto.font = "16px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    contexto.fillText(escena.nombre, escena.ancho / 2, 24);

    contexto.strokeStyle = "#30465a";
    contexto.lineWidth = 2;
    contexto.font = "14px sans-serif";
    for (const zona of escena.zonas) {
      contexto.fillStyle = colorZona[zona.id];
      contexto.fillRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.strokeRect(zona.x, zona.y, zona.ancho, zona.alto);
      dibujarDetalle(contexto, zona);
      contexto.fillStyle = "#172c3d";
      contexto.fillText(zona.nombre, zona.x + zona.ancho / 2, zona.y + 28);
    }
  } finally {
    contexto.restore();
  }
}

// Muestra la redacción, la cabina y el estudio de Comunicación Social.
export function dibujarComunicacionSocial(
  contexto: CanvasRenderingContext2D,
): void {
  dibujarEscena(contexto, escenaComunicacionSocial);
}

// Muestra la barra, las mesas y la fila de la Casa del Estudiante.
export function dibujarCasaEstudiante(
  contexto: CanvasRenderingContext2D,
): void {
  dibujarEscena(contexto, escenaCasaEstudiante);
}
