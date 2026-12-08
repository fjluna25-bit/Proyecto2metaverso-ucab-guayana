import { altoSala, anchoSala } from "../../shared/src/dimensionesSalas.js";
import type { Punto } from "../../shared/src/movimiento.js";
import { textoAMensaje } from "../../shared/src/mensaje.js";
export { siguientePaso } from "../../shared/src/movimiento.js";

// Convierte un clic visible en destino interior, limitado al lienzo de cualquiera de las salas.
export function destinoDesdeClic(clientX: number, clientY: number, rectangulo: DOMRect): Punto {
  if (rectangulo.width <= 0 || rectangulo.height <= 0 || ![clientX, clientY, rectangulo.left, rectangulo.top, rectangulo.width, rectangulo.height].every(Number.isFinite)) {
    throw new RangeError("El rectángulo y el clic deben tener medidas válidas.");
  }
  return {
    x: Math.max(0, Math.min(anchoSala, (clientX - rectangulo.left) * anchoSala / rectangulo.width)),
    y: Math.max(0, Math.min(altoSala, (clientY - rectangulo.top) * altoSala / rectangulo.height)),
  };
}

// Conserva los avisos de una sala para que la integración pueda dibujar a sus ocupantes.
export function actualizarPosiciones(posiciones: Readonly<Record<string, Punto>>, texto: string, salaId: string): Readonly<Record<string, Punto>> {
  const mensaje = textoAMensaje(texto);
  if (mensaje === null || mensaje.salaId !== salaId) return posiciones;
  if (mensaje.tipo === "salirSala") {
    const copia = { ...posiciones };
    delete copia[mensaje.origen];
    return copia;
  }
  if (mensaje.tipo !== "mover" || mensaje.carga === null || typeof mensaje.carga !== "object") return posiciones;
  const punto = mensaje.carga as Record<string, unknown>;
  if (typeof punto.x !== "number" || typeof punto.y !== "number" || !Number.isFinite(punto.x) || !Number.isFinite(punto.y) || punto.x < 0 || punto.x > anchoSala || punto.y < 0 || punto.y > altoSala) return posiciones;
  return { ...posiciones, [mensaje.origen]: { x: punto.x, y: punto.y } };
}
