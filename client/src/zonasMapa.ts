export type IdZona =
  | "plazaBibliotecaJardin"
  | "biblioteca"
  | "cajaNegra"
  | "canchas"
  | "casaEstudiante"
  | "anfiteatro"
  | "constanzaVerolini"
  | "moduloAr"
  | "moduloA2"
  | "moduloA4"
  | "escuelaIngenieriaInformatica"
  | "padelEstacionamiento"
  | "escuelaIngenieriaIndustrial"
  | "comunicacionSocial"
  | "desarrolloEstudiantil";

type ListaQueCubreZonas<Lista extends readonly IdZona[]> =
  Exclude<IdZona, Lista[number]> extends never ? Lista : never;

export const idsZona: ListaQueCubreZonas<
  [
    "plazaBibliotecaJardin",
    "biblioteca",
    "cajaNegra",
    "canchas",
    "casaEstudiante",
    "anfiteatro",
    "constanzaVerolini",
    "moduloAr",
    "moduloA2",
    "moduloA4",
    "escuelaIngenieriaInformatica",
    "padelEstacionamiento",
    "escuelaIngenieriaIndustrial",
    "comunicacionSocial",
    "desarrolloEstudiantil",
  ]
> = [
  "plazaBibliotecaJardin",
  "biblioteca",
  "cajaNegra",
  "canchas",
  "casaEstudiante",
  "anfiteatro",
  "constanzaVerolini",
  "moduloAr",
  "moduloA2",
  "moduloA4",
  "escuelaIngenieriaInformatica",
  "padelEstacionamiento",
  "escuelaIngenieriaIndustrial",
  "comunicacionSocial",
  "desarrolloEstudiantil",
];

export interface RectanguloMapa {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface ZonaMapa extends RectanguloMapa {
  id: IdZona;
}

export const anchoMapa = 960;
export const altoMapa = 640;

export const zonasMapa: Record<IdZona, RectanguloMapa> = {
  plazaBibliotecaJardin: { x: 208, y: 138, ancho: 372, alto: 150 },
  biblioteca: { x: 16, y: 138, ancho: 180, alto: 150 },
  cajaNegra: { x: 592, y: 300, ancho: 352, alto: 140 },
  canchas: { x: 16, y: 452, ancho: 372, alto: 172 },
  casaEstudiante: { x: 208, y: 300, ancho: 180, alto: 140 },
  anfiteatro: { x: 592, y: 218, ancho: 352, alto: 70 },
  constanzaVerolini: { x: 592, y: 138, ancho: 352, alto: 68 },
  moduloAr: { x: 16, y: 16, ancho: 180, alto: 110 },
  moduloA2: { x: 208, y: 16, ancho: 180, alto: 110 },
  moduloA4: { x: 400, y: 16, ancho: 180, alto: 110 },
  escuelaIngenieriaInformatica: { x: 592, y: 16, ancho: 180, alto: 110 },
  padelEstacionamiento: { x: 400, y: 452, ancho: 544, alto: 172 },
  escuelaIngenieriaIndustrial: { x: 784, y: 16, ancho: 160, alto: 110 },
  comunicacionSocial: { x: 16, y: 300, ancho: 180, alto: 140 },
  desarrolloEstudiantil: { x: 400, y: 300, ancho: 180, alto: 140 },
};

function copiarRectangulo(rectangulo: RectanguloMapa): RectanguloMapa {
  return {
    x: rectangulo.x,
    y: rectangulo.y,
    ancho: rectangulo.ancho,
    alto: rectangulo.alto,
  };
}

export function rectanguloDe(id: IdZona): RectanguloMapa {
  return copiarRectangulo(zonasMapa[id]);
}

export function zonaDe(id: IdZona): ZonaMapa {
  return {
    id,
    ...rectanguloDe(id),
  };
}

export function listarZonas(): ZonaMapa[] {
  const zonas: ZonaMapa[] = [];
  for (const id of idsZona) {
    zonas.push(zonaDe(id));
  }
  return zonas;
}

export function bordeDerecho(rectangulo: RectanguloMapa): number {
  return rectangulo.x + rectangulo.ancho;
}

export function bordeInferior(rectangulo: RectanguloMapa): number {
  return rectangulo.y + rectangulo.alto;
}

// Recibe un rectángulo y devuelve true si queda entero dentro del mapa, con ancho y alto positivos.
export function zonaCabeEnMapa(rectangulo: RectanguloMapa): boolean {
  if (rectangulo.ancho <= 0 || rectangulo.alto <= 0) {
    return false;
  }
  if (rectangulo.x < 0 || rectangulo.y < 0) {
    return false;
  }
  if (bordeDerecho(rectangulo) > anchoMapa) {
    return false;
  }
  return bordeInferior(rectangulo) <= altoMapa;
}

export function todasCabenEnMapa(): boolean {
  for (const id of idsZona) {
    if (!zonaCabeEnMapa(zonasMapa[id])) {
      return false;
    }
  }
  return true;
}
