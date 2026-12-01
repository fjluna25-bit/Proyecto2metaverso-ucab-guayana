// Representa la parte mínima de un inventario que necesita la regla de monedas.
export type InventarioConMonedas = Readonly<{
  monedas: number;
}>;

// Define una colección inmutable de términos que deben ocultarse antes de mostrar un texto.
export type PalabrasProhibidas = readonly string[];

// Conserva los demás datos del inventario y devuelve uno nuevo con las monedas actualizadas.
export function sumarMonedas<T extends InventarioConMonedas>(
  inventario: T,
  cantidad: number
): Omit<T, "monedas"> & InventarioConMonedas {
  return {
    ...inventario,
    monedas: inventario.monedas + cantidad
  };
}

// Escapa caracteres especiales para utilizarlos de forma segura en una expresión regular.
function escaparExpresionRegular(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Devuelve una copia censurada del texto sin modificar el mensaje original ni la lista recibida.
export function filtrarPalabras(
  texto: string,
  palabrasProhibidas: PalabrasProhibidas
): string {
  return palabrasProhibidas.reduce((textoFiltrado, palabra) => {
    const termino = palabra.trim();

    if (termino.length === 0) {
      return textoFiltrado;
    }

    const patron = new RegExp(
      escaparExpresionRegular(termino),
      "gi"
    );

    return textoFiltrado.replace(
      patron,
      coincidencia => "*".repeat(coincidencia.length)
    );
  }, texto);
}