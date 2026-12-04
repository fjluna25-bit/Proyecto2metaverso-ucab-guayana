import { buscarSalaPorId } from "../../shared/src/catalogoSalas.js";
import { listarZonas } from "./zonasMapa.js";

// Representa las zonas del campus con la geometría compartida y sus nombres.
export function dibujarMapa(contexto: CanvasRenderingContext2D): void {
  contexto.save();
  try {
    contexto.fillStyle = "#e6edf2";
    contexto.strokeStyle = "#30465a";
    contexto.lineWidth = 2;
    contexto.font = "14px sans-serif";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";

    for (const zona of listarZonas()) {
      contexto.fillStyle = "#e6edf2";
      contexto.fillRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.strokeRect(zona.x, zona.y, zona.ancho, zona.alto);
      contexto.fillStyle = "#172c3d";
      contexto.fillText(
        buscarSalaPorId(zona.id)?.nombre ?? zona.id,
        zona.x + zona.ancho / 2,
        zona.y + zona.alto / 2,
        zona.ancho - 16,
      );
    }
  } finally {
    contexto.restore();
  }
}
