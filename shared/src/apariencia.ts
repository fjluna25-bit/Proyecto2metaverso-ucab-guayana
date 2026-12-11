// Tonos de piel que el campus acepta para que todos los clientes dibujen el mismo avatar.
export const coloresAvatar = [
  "#f1c27d",
  "#ffdbac",
  "#e0ac69",
  "#c68642",
  "#8d5524",
  "#3d2314",
] as const;

// Prendas que el estudiante puede vestir en Comunicación Social y en el cafetín.
export const ropasAvatar = ["camiseta", "camisa", "uniforme"] as const;

// Adornos visibles. «ninguno» deja el avatar sin complemento.
export const accesoriosAvatar = ["ninguno", "gafas", "gorra", "mochila"] as const;

// Un tono de la paleta cerrada del campus.
export type ColorAvatar = (typeof coloresAvatar)[number];

// Una prenda del catálogo, no un color libre de ropa.
export type RopaAvatar = (typeof ropasAvatar)[number];

// Un adorno del catálogo, incluido el caso sin accesorio.
export type AccesorioAvatar = (typeof accesoriosAvatar)[number];

// Color, ropa y accesorio que identifican al avatar dentro del perfil.
export interface AparienciaAvatar {
  readonly color: ColorAvatar;
  readonly ropa: RopaAvatar;
  readonly accesorio: AccesorioAvatar;
}

// Aspecto con el que nace un perfil, antes de que el estudiante lo personalice.
export const aparienciaInicial: AparienciaAvatar = {
  color: "#f1c27d",
  ropa: "camiseta",
  accesorio: "ninguno",
};

// Motivo por el que el campus rechaza un cambio de apariencia.
export type ErrorApariencia =
  | "aparienciaInvalida"
  | "colorInvalido"
  | "ropaInvalida"
  | "accesorioInvalido"
  | "perfilInexistente";

// Aspecto aceptado o el motivo del rechazo, tanto al validar como al guardarlo.
export type ResultadoApariencia =
  | { ok: true; apariencia: AparienciaAvatar }
  | { ok: false; error: ErrorApariencia };

// Reconoce un objeto plano. Un arreglo o un nulo no traen campos de avatar.
function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

// Comprueba si el texto es uno de los tonos publicados para el avatar.
function esColorAvatar(valor: string): valor is ColorAvatar {
  return (coloresAvatar as readonly string[]).includes(valor);
}

// Comprueba si el texto nombra una prenda del catálogo.
function esRopaAvatar(valor: string): valor is RopaAvatar {
  return (ropasAvatar as readonly string[]).includes(valor);
}

// Comprueba si el texto nombra un accesorio del catálogo.
function esAccesorioAvatar(valor: string): valor is AccesorioAvatar {
  return (accesoriosAvatar as readonly string[]).includes(valor);
}

// Revisa color, ropa y accesorio y devuelve una copia canónica, sin mutar la entrada.
export function validarApariencia(entrada: unknown): ResultadoApariencia {
  if (!esRegistro(entrada)) {
    return { ok: false, error: "aparienciaInvalida" };
  }

  const color = entrada["color"];
  if (typeof color !== "string") {
    return { ok: false, error: "colorInvalido" };
  }
  const colorCanonico = color.toLowerCase();
  if (!esColorAvatar(colorCanonico)) {
    return { ok: false, error: "colorInvalido" };
  }

  const ropa = entrada["ropa"];
  if (typeof ropa !== "string" || !esRopaAvatar(ropa)) {
    return { ok: false, error: "ropaInvalida" };
  }

  const accesorio = entrada["accesorio"];
  if (typeof accesorio !== "string" || !esAccesorioAvatar(accesorio)) {
    return { ok: false, error: "accesorioInvalido" };
  }

  return {
    ok: true,
    apariencia: {
      color: colorCanonico,
      ropa,
      accesorio,
    },
  };
}
