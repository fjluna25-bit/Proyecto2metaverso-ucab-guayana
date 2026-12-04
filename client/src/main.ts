import { buscarSalaPorId } from "../../shared/src/catalogoSalas.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import {
  crearResultadoEleccionSala,
  dibujarAvisoConstruccion,
} from "./avisoConstruccion.js";
import { dibujarMapa } from "./dibujarMapa.js";
import { elegirSala } from "./elegirSala.js";
import type { PuntoMapa } from "./elegirSala.js";
import { listarZonas } from "./zonasMapa.js";

/** Describe la posición y el tamaño visible del canvas dentro del navegador. */
export interface RectanguloCanvasVisible {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Conserva el destino seleccionado para una futura conexión a una sala jugable. */
let destinoSala: IdSala | null = null;

/** Convierte un clic visible del navegador a las coordenadas internas del mapa. */
export function convertirPuntoVisibleAMapa(
  clientX: number,
  clientY: number,
  rectangulo: RectanguloCanvasVisible,
  anchoInterno: number,
  altoInterno: number,
): PuntoMapa {
  const escalaX = anchoInterno / rectangulo.width;
  const escalaY = altoInterno / rectangulo.height;

  return {
    x: (clientX - rectangulo.left) * escalaX,
    y: (clientY - rectangulo.top) * escalaY,
  };
}

/** Localiza la zona del campus asociada a un punto para preparar el aviso visual. */
function buscarZonaEnPunto(punto: PuntoMapa) {
  return listarZonas().find(
    (zona) =>
      punto.x >= zona.x &&
      punto.x < zona.x + zona.ancho &&
      punto.y >= zona.y &&
      punto.y < zona.y + zona.alto,
  );
}

/** Redibuja el mapa para retirar cualquier aviso mostrado por una selección anterior. */
function restaurarMapa(
  contexto: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
): void {
  contexto.clearRect(0, 0, canvas.width, canvas.height);
  dibujarMapa(contexto);
}

/** Procesa un clic del usuario y conecta selección, aviso y destino de sala. */
function procesarClicMapa(
  evento: MouseEvent,
  canvas: HTMLCanvasElement,
  contexto: CanvasRenderingContext2D,
  estado: HTMLElement,
): void {
  const rectangulo = canvas.getBoundingClientRect();

  const punto = convertirPuntoVisibleAMapa(
    evento.clientX,
    evento.clientY,
    rectangulo,
    canvas.width,
    canvas.height,
  );

  const resultado = elegirSala(punto);

  restaurarMapa(contexto, canvas);

  if (resultado.tipo === "entrar") {
    destinoSala = resultado.salaId;
    estado.textContent = `Destino preparado: ${resultado.salaId}`;
    estado.dataset.salaId = resultado.salaId;
    return;
  }

  const zona = buscarZonaEnPunto(punto);

  if (zona === undefined) {
    estado.textContent = "Punto fuera de las zonas del campus.";
    return;
  }

  const sala = buscarSalaPorId(zona.id);

  if (sala === undefined) {
    estado.textContent = "Zona no registrada.";
    return;
  }

  dibujarAvisoConstruccion(
    contexto,
    crearResultadoEleccionSala(sala),
    {
      ancho: canvas.width,
      alto: canvas.height,
    },
  );

  estado.textContent = `En construcción: ${sala.nombre}`;
}

/** Inicializa el canvas, dibuja el campus y conecta la interacción de selección. */
export function iniciarMapa(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#mapaCampus");
  const estado = document.querySelector<HTMLElement>("#estadoSeleccion");

  if (canvas === null || estado === null) {
    return;
  }

  const contexto = canvas.getContext("2d");

  if (contexto === null) {
    return;
  }

  dibujarMapa(contexto);

  canvas.addEventListener("click", (evento) => {
    procesarClicMapa(evento, canvas, contexto, estado);
  });
}

/** Devuelve el destino actual sin permitir modificarlo desde fuera del módulo. */
export function obtenerDestinoSala(): IdSala | null {
  return destinoSala;
}

/** Arranca automáticamente el mapa únicamente cuando el módulo se ejecuta en navegador. */
function iniciarEnNavegador(): void {
  if (typeof document !== "undefined") {
    iniciarMapa();
  }
}

iniciarEnNavegador();