// Identifica una sala del campus para ubicar a los participantes.
export type SalaId = string;

// Describe los rasgos visuales que se muestran para un participante.
export interface Aspecto {
  colorPiel: string;
  colorCabello: string;
  colorRopa: string;
}

// Guarda las monedas y los objetos que posee un participante.
export interface Inventario {
  monedas: number;
  objetos: string[];
}

// Reúne la identidad y los datos visibles de un participante en el campus.
export interface Avatar {
  id: string;
  nombre: string;
  aspecto: Aspecto;
  inventario: Inventario;
  salaId: SalaId;
}
