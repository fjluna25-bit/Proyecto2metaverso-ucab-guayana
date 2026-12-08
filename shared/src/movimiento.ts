// Posición del avatar en píxeles dentro de una sala.
export interface Punto {
  readonly x: number;
  readonly y: number;
}

// Avanza hacia el destino sin modificar los puntos ni rebasarlo.
export function siguientePaso(origen: Punto, destino: Punto, avance: number): Punto {
  if (![origen.x, origen.y, destino.x, destino.y, avance].every(Number.isFinite) || avance < 0) {
    throw new RangeError("El movimiento requiere coordenadas finitas y avance no negativo.");
  }
  const distancia = Math.hypot(destino.x - origen.x, destino.y - origen.y);
  if (distancia === 0 || avance >= distancia) return { ...destino };
  const proporcion = avance / distancia;
  return { x: origen.x + (destino.x - origen.x) * proporcion, y: origen.y + (destino.y - origen.y) * proporcion };
}
