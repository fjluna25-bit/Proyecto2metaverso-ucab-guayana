import type { IdSala } from "../../shared/src/catalogoSalas.js";
import type { GestoEmote } from "../../shared/src/contratoServidor.js";
import {
  altoSala,
  anchoSala,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  type EscenaSala,
} from "../../shared/src/dimensionesSalas.js";
import {
  abrirMinijuegoDesdeGuia,
  conectarResultadoVerificable,
  guiaCasaEstudiante,
  guiaComunicacionSocial,
  type AperturaMinijuego,
  type ConexionAcreditacion,
  type EvidenciaAcreditacion,
} from "../../shared/src/guias.js";
import type { ResultadoRonda } from "../../shared/src/motorDecisiones.js";
import type { Punto } from "../../shared/src/movimiento.js";
import { dibujarEscena } from "./dibujarEscenas.js";
import {
  destinoDesdeClic,
  siguientePaso,
} from "./movimiento.js";

/**
- Describe el habitante interactivo colocado en una sala jugable del campus.
 */
export interface NpcSala {
  readonly id: string;
  readonly nombre: string;
  readonly posicion: Punto;
  readonly dialogos: readonly string[];
  readonly indiceDialogo: number;
  readonly dialogoVisible: boolean;
  readonly dentroDeRango: boolean;
}

/**
- Conserva el estado inmutable del avatar, del guía y del minijuego que ese guía abrió.
 */
export interface EstadoSalaLocal {
  readonly salaId: IdSala;
  readonly posicion: Punto;
  readonly destino: Punto;
  readonly npc: NpcSala;
  readonly minijuegoAbierto: AperturaMinijuego | null;
}

/**
- Define cuántos píxeles avanza el avatar en cada actualización visual.
 */
const avanceAvatar = 6;

/**
- Define el radio visible del avatar local sobre Canvas 2D.
 */
const radioAvatar = 14;

/**
- Define el radio visible del NPC en Canvas 2D.
 */
const radioNpc = 15;

/**
- Define la distancia en píxeles para activar el diálogo al hacer clic sobre el NPC.
 */
const radioClicNpc = 28;

/**
- Define la distancia en píxeles para mostrar saludo al pasar cerca sin detener el paso.
 */
const rangoProximidadNpc = 58;

/**
- Define el color principal utilizado para distinguir al jugador local.
 */
const colorAvatar = "#2563eb";

/**
- Define el color utilizado para distinguir a jugadores remotos en sala.
 */
const colorAvatarRemoto = "#dc2626";

/**
- Define el borde del avatar y del NPC para mantener contraste con las escenas.
 */
const bordeAvatar = "#ffffff";

/**
- Guía de Comunicación Social, en redacción y fuera del punto de aparición.
 */
const npcComunicacionSocial: NpcSala = {
  id: guiaComunicacionSocial.id,
  nombre: guiaComunicacionSocial.nombre,
  posicion: { x: 230, y: 150 },
  dialogos: guiaComunicacionSocial.dialogos,
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
};

/**
- Guía de la Casa del Estudiante, junto a la barra y fuera del punto de aparición.
 */
const npcCasaEstudiante: NpcSala = {
  id: guiaCasaEstudiante.id,
  nombre: guiaCasaEstudiante.nombre,
  posicion: { x: 220, y: 118 },
  dialogos: guiaCasaEstudiante.dialogos,
  indiceDialogo: 0,
  dialogoVisible: false,
  dentroDeRango: false,
};

/**
- Calcula la distancia euclidiana entre dos puntos de la sala.
 */
function distanciaEntrePuntos(origen: Punto, destino: Punto): number {
  return Math.hypot(destino.x - origen.x, destino.y - origen.y);
}

/**
- Localiza la escena correspondiente a una de las dos salas habilitadas.
 */
export function buscarEscenaSala(
  salaId: IdSala,
): EscenaSala | null {
  if (salaId === "comunicacionSocial") {
    return escenaComunicacionSocial;
  }

  if (salaId === "casaEstudiante") {
    return escenaCasaEstudiante;
  }

  return null;
}

/**
- Comprueba si una zona dispone de una escena jugable implementada.
 */
export function salaTieneEscena(
  salaId: IdSala,
): boolean {
  return buscarEscenaSala(salaId) !== null;
}

/**
- Crea el estado inicial del jugador y del NPC en el centro de la sala seleccionada.
 */
export function crearEstadoSalaLocal(
  salaId: IdSala,
): EstadoSalaLocal {
  if (!salaTieneEscena(salaId)) {
    throw new Error("La sala indicada no tiene una escena disponible.");
  }

  const posicionInicial: Punto = {
    x: anchoSala / 2,
    y: altoSala / 2,
  };

  const npcInicial =
    salaId === "comunicacionSocial"
      ? npcComunicacionSocial
      : npcCasaEstudiante;

  return {
    salaId,
    posicion: posicionInicial,
    destino: posicionInicial,
    npc: npcInicial,
    minijuegoAbierto: null,
  };
}

/**
- Reemplaza el destino del avatar, avanza el diálogo del guía y abre su minijuego sin impedir caminar.
 */
export function establecerDestinoSala(
  estado: EstadoSalaLocal,
  destino: Punto,
): EstadoSalaLocal {
  const clicEnNpc =
    distanciaEntrePuntos(estado.npc.posicion, destino) <= radioClicNpc;
  const apertura = abrirMinijuegoDesdeGuia(
    estado.salaId,
    clicEnNpc,
    estado.npc.dialogoVisible,
    estado.npc.indiceDialogo,
  );
  const ultimoDialogo = estado.npc.dialogos.length - 1;
  const siguienteIndice =
    clicEnNpc && estado.npc.dialogoVisible && apertura === null
      ? Math.min(estado.npc.indiceDialogo + 1, ultimoDialogo)
      : estado.npc.indiceDialogo;

  return {
    ...estado,
    destino: {
      x: destino.x,
      y: destino.y,
    },
    minijuegoAbierto: apertura ?? estado.minijuegoAbierto,
    npc: clicEnNpc
      ? {
          ...estado.npc,
          indiceDialogo: siguienteIndice,
          dialogoVisible: true,
        }
      : estado.npc,
  };
}

/**
- Entrega el resultado del minijuego abierto a la acreditación. No suma monedas en la sala.
 */
export function entregarResultadoDeLaGuia<Respuesta>(
  estado: EstadoSalaLocal,
  resultado: ResultadoRonda,
  partidaId: string,
  acreditar: (evidencia: EvidenciaAcreditacion) => Respuesta,
): ConexionAcreditacion<Respuesta> {
  if (estado.minijuegoAbierto === null) {
    return { conectado: false, motivo: "noVerificable" };
  }
  return conectarResultadoVerificable(
    estado.minijuegoAbierto,
    resultado,
    partidaId,
    acreditar,
  );
}

/**
- Calcula la siguiente posición local y actualiza la cercanía con el NPC sin detener el movimiento.
 */
export function avanzarSalaLocal(
  estado: EstadoSalaLocal,
): EstadoSalaLocal {
  const nuevaPosicion = siguientePaso(
    estado.posicion,
    estado.destino,
    avanceAvatar,
  );
  const cerca =
    distanciaEntrePuntos(estado.npc.posicion, nuevaPosicion) <= rangoProximidadNpc;

  return {
    ...estado,
    posicion: nuevaPosicion,
    npc:
      cerca === estado.npc.dentroDeRango
        ? estado.npc
        : {
            ...estado.npc,
            dentroDeRango: cerca,
            dialogoVisible: cerca,
          },
  };
}

/**
- Convierte un clic visible del canvas en un destino interior de la sala.
 */
export function obtenerDestinoSalaDesdeEvento(
  evento: MouseEvent,
  canvas: HTMLCanvasElement,
): Punto {
  return destinoDesdeClic(
    evento.clientX,
    evento.clientY,
    canvas.getBoundingClientRect(),
  );
}

/**
- Dibuja el NPC de la sala, su etiqueta y su globo de diálogo en Canvas 2D.
 */
function dibujarNpc(
  contexto: CanvasRenderingContext2D,
  npc: NpcSala,
): void {
  contexto.save();

  contexto.beginPath();
  contexto.arc(npc.posicion.x, npc.posicion.y, radioNpc, 0, Math.PI * 2);
  contexto.fillStyle = "#0f766e";
  contexto.fill();
  contexto.strokeStyle = bordeAvatar;
  contexto.lineWidth = 3;
  contexto.stroke();

  contexto.font = "12px sans-serif";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  contexto.fillStyle = "#172c3d";
  contexto.fillText(npc.nombre, npc.posicion.x, npc.posicion.y + radioNpc + 4);

  if (npc.dialogoVisible) {
    const texto = npc.dialogos[npc.indiceDialogo] ?? "";
    const anchoGlobo = Math.min(460, Math.max(220, texto.length * 6.2));
    const altoGlobo = 34;
    const xGlobo = Math.max(12, Math.min(anchoSala - anchoGlobo - 12, npc.posicion.x - anchoGlobo / 2));
    const yGlobo = Math.max(8, npc.posicion.y - radioNpc - altoGlobo - 10);

    contexto.fillStyle = "#ffffff";
    contexto.fillRect(xGlobo, yGlobo, anchoGlobo, altoGlobo);
    contexto.strokeStyle = "#0f766e";
    contexto.lineWidth = 2;
    contexto.strokeRect(xGlobo, yGlobo, anchoGlobo, altoGlobo);

    contexto.fillStyle = "#172c3d";
    contexto.textBaseline = "middle";
    contexto.fillText(texto, xGlobo + anchoGlobo / 2, yGlobo + altoGlobo / 2);
  }

  contexto.restore();
}

/**
- Dibuja el avatar del jugador sobre la escena actual.
 */
function dibujarAvatar(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  color: string = colorAvatar,
): void {
  contexto.save();

  contexto.beginPath();
  contexto.arc(
    posicion.x,
    posicion.y,
    radioAvatar,
    0,
    Math.PI * 2,
  );

  contexto.fillStyle = color;
  contexto.fill();

  contexto.strokeStyle = bordeAvatar;
  contexto.lineWidth = 3;
  contexto.stroke();

  contexto.restore();
}

// Palabra visible bajo el avatar cuando la sala recibe saludar, bailar o sentarse.
const rotuloGesto: Record<GestoEmote, string> = {
  saludar: "Saluda",
  bailar: "Baila",
  sentarse: "Sentado",
};

// Escribe el gesto bajo el avatar para que no tape la burbuja del chat.
function dibujarGesto(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  gesto: GestoEmote,
): void {
  contexto.save();
  contexto.font = "12px sans-serif";
  contexto.fillStyle = "#172c3d";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  contexto.fillText(rotuloGesto[gesto], posicion.x, posicion.y + radioAvatar + 4);
  contexto.restore();
}

// Mantiene el texto junto al avatar y dentro del lienzo aun cerca de sus bordes.
function dibujarBurbuja(contexto: CanvasRenderingContext2D, posicion: Punto, texto: string): void {
  contexto.save();
  contexto.font = "14px sans-serif";
  const lineas: string[] = [];
  let linea = "";
  for (const caracter of texto) {
    if (linea !== "" && contexto.measureText(linea + caracter).width > 264) {
      lineas.push(linea);
      linea = "";
    }
    linea += caracter;
  }
  if (linea !== "") lineas.push(linea);
  const ancho = Math.max(60, ...lineas.map((contenido) => contexto.measureText(contenido).width + 20));
  const alto = lineas.length * 18 + 12;
  const x = Math.max(4, Math.min(anchoSala - ancho - 4, posicion.x - ancho / 2));
  const y = Math.max(4, posicion.y - radioAvatar - alto - 8);
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(x, y, ancho, alto);
  contexto.strokeStyle = "#30465a";
  contexto.lineWidth = 1;
  contexto.strokeRect(x, y, ancho, alto);
  contexto.fillStyle = "#172c3d";
  contexto.textAlign = "center";
  contexto.textBaseline = "middle";
  lineas.forEach((contenido, indice) => contexto.fillText(contenido, x + ancho / 2, y + 15 + indice * 18));
  contexto.restore();
}

/**
- Muestra en el lienzo que el guía ya abrió el minijuego de esta sala.
 */
function dibujarAvisoMinijuego(
  contexto: CanvasRenderingContext2D,
  aviso: string,
): void {
  contexto.save();
  contexto.font = "14px sans-serif";
  contexto.textAlign = "left";
  contexto.textBaseline = "middle";
  const ancho = Math.min(anchoSala - 24, contexto.measureText(aviso).width + 16);
  const y = altoSala - 36;
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(12, y, ancho, 24);
  contexto.strokeStyle = "#0f766e";
  contexto.lineWidth = 2;
  contexto.strokeRect(12, y, ancho, 24);
  contexto.fillStyle = "#172c3d";
  contexto.fillText(aviso, 20, y + 12);
  contexto.restore();
}

/**
 * Redibuja la escena, el NPC, los avatares, el chat y el gesto activo de cada uno.
 */
export function dibujarSalaLocal(
  contexto: CanvasRenderingContext2D,
  estado: EstadoSalaLocal,
  posicionesRemotas: Readonly<Record<string, Punto>> = {},
  jugadorLocalId?: string,
  burbujas: Readonly<Record<string, string>> = {},
  gestos: Readonly<Record<string, GestoEmote>> = {},
): void {
  const escena = buscarEscenaSala(estado.salaId);

  if (escena === null) {
    throw new Error("No existe una escena para la sala seleccionada.");
  }

  contexto.clearRect(
    0,
    0,
    escena.ancho,
    escena.alto,
  );

  dibujarEscena(contexto, escena);
  dibujarNpc(contexto, estado.npc);
  if (estado.minijuegoAbierto !== null) {
    dibujarAvisoMinijuego(contexto, estado.minijuegoAbierto.aviso);
  }
  dibujarAvatar(contexto, estado.posicion);

  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    if (jugadorId === jugadorLocalId) continue;
    dibujarAvatar(contexto, posicion, colorAvatarRemoto);
  }

  if (jugadorLocalId !== undefined && burbujas[jugadorLocalId] !== undefined) {
    dibujarBurbuja(contexto, estado.posicion, burbujas[jugadorLocalId]);
  }
  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    const texto = burbujas[jugadorId];
    if (jugadorId !== jugadorLocalId && texto !== undefined) dibujarBurbuja(contexto, posicion, texto);
  }

  if (jugadorLocalId !== undefined) {
    const gestoLocal = gestos[jugadorLocalId];
    if (gestoLocal !== undefined) {
      dibujarGesto(contexto, estado.posicion, gestoLocal);
    }
  }
  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    const gesto = gestos[jugadorId];
    if (jugadorId !== jugadorLocalId && gesto !== undefined) {
      dibujarGesto(contexto, posicion, gesto);
    }
  }
}

/**
- Comprueba si el avatar ya alcanzó el destino seleccionado.
 */
export function avatarEnDestino(
  estado: EstadoSalaLocal,
): boolean {
  return (
    estado.posicion.x === estado.destino.x &&
    estado.posicion.y === estado.destino.y
  );
}
