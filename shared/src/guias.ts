import type { IdSala } from "./catalogoSalas.js";
import { decisionesPorRonda, type ResultadoRonda } from "./motorDecisiones.js";

// Sala en la que un guía puede abrir su minijuego. Las otras zonas siguen en construcción.
export type SalaConGuia = "comunicacionSocial" | "casaEstudiante";

// Minijuego propio de cada guía. Contrastar la noticia no es la bandeja del cafetín.
export type IdMinijuego = "contrastarNoticia" | "bandejaSinDesperdicio";

// Guía que ya habita la sala. El diálogo de apertura es el que deja salir su minijuego.
export interface GuiaSala {
  readonly id: string;
  readonly nombre: string;
  readonly salaId: SalaConGuia;
  readonly minijuegoId: IdMinijuego;
  readonly dialogos: readonly string[];
  readonly indiceApertura: number;
  readonly avisoApertura: string;
}

// Aviso que el recorrido recibe cuando el clic sobre el guía abre el minijuego de esa sala.
export interface AperturaMinijuego {
  readonly salaId: SalaConGuia;
  readonly guiaId: string;
  readonly minijuegoId: IdMinijuego;
  readonly aviso: string;
}

// Partida que puede registrarse. La guía solo la arma con una ronda correcta y consistente.
export interface EvidenciaAcreditacion {
  readonly partidaId: string;
  readonly salaId: SalaConGuia;
  readonly guiaId: string;
  readonly minijuegoId: IdMinijuego;
  readonly resultado: ResultadoRonda;
}

// Motivo por el que la guía no llama a la acreditación y no inventa un saldo.
export type MotivoSinAcreditacion = "guiaAjena" | "partidaInvalida" | "noVerificable";

// Entrega hecha a la acreditación, o el rechazo antes de llamarla.
export type ConexionAcreditacion<Respuesta> =
  | {
      readonly conectado: true;
      readonly evidencia: EvidenciaAcreditacion;
      readonly respuesta: Respuesta;
    }
  | {
      readonly conectado: false;
      readonly motivo: MotivoSinAcreditacion;
    };

// Profesora de Comunicación Social. Conserva su bienvenida y abre contrastar la noticia.
export const guiaComunicacionSocial: GuiaSala = {
  id: "npc-valeria",
  nombre: "Profa. Valeria",
  salaId: "comunicacionSocial",
  minijuegoId: "contrastarNoticia",
  dialogos: [
    "Bienvenida a Comunicación Social. Haz clic en cualquier punto para caminar.",
    "Aquí preparamos crónicas sobre sostenibilidad en la UCAB Guayana.",
    "Otro clic sobre mí abre el minijuego de contrastar la noticia.",
  ],
  indiceApertura: 2,
  avisoApertura: "Minijuego abierto: contrastar la noticia.",
};

// Guía de la Casa del Estudiante. Su clic final abre la bandeja y no el juego de la otra sala.
export const guiaCasaEstudiante: GuiaSala = {
  id: "npc-mateo",
  nombre: "Mateo",
  salaId: "casaEstudiante",
  minijuegoId: "bandejaSinDesperdicio",
  dialogos: [
    "Hola, estás en la Casa del Estudiante. Puedes seguir caminando libremente.",
    "Junto a la barra está el reto de consumo responsable, sin desperdiciar.",
    "Otro clic sobre mí abre el minijuego de la bandeja.",
  ],
  indiceApertura: 2,
  avisoApertura: "Minijuego abierto: bandeja sin desperdicio.",
};

// Localiza al guía de cada sala jugable sin recorrer el catálogo en cada clic.
const guiasPorSala: Readonly<Record<SalaConGuia, GuiaSala>> = {
  comunicacionSocial: guiaComunicacionSocial,
  casaEstudiante: guiaCasaEstudiante,
};

// Reconoce las dos salas con guía. Una zona en construcción no tiene minijuego.
export function esSalaConGuia(salaId: IdSala): salaId is SalaConGuia {
  return salaId === "comunicacionSocial" || salaId === "casaEstudiante";
}

// Devuelve el guía que Fabio o Andrés unen al recorrido. Fuera de esas salas no hay.
export function guiaDeSala(salaId: IdSala): GuiaSala | null {
  if (!esSalaConGuia(salaId)) {
    return null;
  }
  return guiasPorSala[salaId];
}

// Abre solo el minijuego de esa guía cuando el diálogo de apertura ya está visible.
export function abrirMinijuegoDesdeGuia(
  salaId: IdSala,
  clicSobreGuia: boolean,
  dialogoVisible: boolean,
  indiceDialogo: number,
): AperturaMinijuego | null {
  const guia = guiaDeSala(salaId);
  if (guia === null || !clicSobreGuia || !dialogoVisible) {
    return null;
  }
  if (indiceDialogo !== guia.indiceApertura) {
    return null;
  }
  return {
    salaId: guia.salaId,
    guiaId: guia.id,
    minijuegoId: guia.minijuegoId,
    aviso: guia.avisoApertura,
  };
}

// Exige que la ronda diga correcta y que cada paso figure respondido y acertado.
function rondaVerificable(resultado: ResultadoRonda): boolean {
  if (resultado.estado !== "correcta") {
    return false;
  }
  if (resultado.aciertos !== decisionesPorRonda || resultado.respondidas !== decisionesPorRonda) {
    return false;
  }
  if (resultado.detalles.length !== decisionesPorRonda) {
    return false;
  }
  for (const detalle of resultado.detalles) {
    if (!detalle.respondida || !detalle.acertada || detalle.decisionId.trim().length === 0) {
      return false;
    }
  }
  return true;
}

// Comprueba que la apertura nombra al guía de esa sala y a su minijuego.
function aperturaDeSuGuia(apertura: AperturaMinijuego): boolean {
  const guia = guiaDeSala(apertura.salaId);
  if (guia === null) {
    return false;
  }
  return guia.id === apertura.guiaId && guia.minijuegoId === apertura.minijuegoId;
}

// Copia el dictamen para que la evidencia no comparta el arreglo recibido.
function copiarResultado(resultado: ResultadoRonda): ResultadoRonda {
  return {
    estado: resultado.estado,
    aciertos: resultado.aciertos,
    respondidas: resultado.respondidas,
    detalles: resultado.detalles.map((detalle) => ({
      decisionId: detalle.decisionId,
      respondida: detalle.respondida,
      acertada: detalle.acertada,
    })),
  };
}

// Llama a la acreditación de Fredery solo con una partida identificable y una ronda verificable.
export function conectarResultadoVerificable<Respuesta>(
  apertura: AperturaMinijuego,
  resultado: ResultadoRonda,
  partidaId: string,
  acreditar: (evidencia: EvidenciaAcreditacion) => Respuesta,
): ConexionAcreditacion<Respuesta> {
  if (!aperturaDeSuGuia(apertura)) {
    return { conectado: false, motivo: "guiaAjena" };
  }
  const identificador = partidaId.trim();
  if (identificador.length === 0) {
    return { conectado: false, motivo: "partidaInvalida" };
  }
  if (!rondaVerificable(resultado)) {
    return { conectado: false, motivo: "noVerificable" };
  }

  const evidencia: EvidenciaAcreditacion = {
    partidaId: identificador,
    salaId: apertura.salaId,
    guiaId: apertura.guiaId,
    minijuegoId: apertura.minijuegoId,
    resultado: copiarResultado(resultado),
  };
  return {
    conectado: true,
    evidencia,
    respuesta: acreditar(evidencia),
  };
}
