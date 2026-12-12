import { buscarSalaPorId } from "../../shared/src/catalogoSalas.js";
import type { IdSala } from "../../shared/src/catalogoSalas.js";
import {
  crearResultadoEleccionSala,
  dibujarAvisoConstruccion,
} from "./avisoConstruccion.js";
import { dibujarMapa } from "./dibujarMapa.js";
import { elegirSala } from "./elegirSala.js";
import type { PuntoMapa } from "./elegirSala.js";
import {
  iniciarInterfazAcceso,
  type ControlAcceso,
} from "./interfazAcceso.js";
import {
  avanzarSalaLocal,
  avatarEnDestino,
  buscarEscenaSala,
  crearEstadoSalaLocal,
  dibujarSalaLocal,
  entregarResultadoDeLaGuia,
  establecerDestinoSala,
  obtenerDestinoSalaDesdeEvento,
  type EstadoSalaLocal,
} from "./salaCliente.js";
import { listarZonas } from "./zonasMapa.js";
import { iniciarInventario } from "./inventario.js";
import { iniciarMinijuegoComunicacion } from "./minijuegoComunicacion.js";
import { iniciarMinijuegoCasaEstudiante } from "./minijuegoCasaEstudiante.js";
import { acreditarRecorridoCafetin } from "./recorridoCafetin.js";
import { acreditarRecompensaPartida, crearPartidaId } from "./recompensaCliente.js";
import { origenServidor } from "./acceso.js";
import { rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import type { Punto } from "../../shared/src/movimiento.js";
import {
  esGestoEmote,
  type GestoEmote,
} from "../../shared/src/contratoServidor.js";
import {
  conectarSala,
  type ControlMultijugador,
} from "./clienteMultijugador.js";

// Tiempo que saludar, bailar o sentarse permanece visible junto al avatar.
const duracionGestoMs = 4000;

/**
 * Describe la posición y el tamaño visible del canvas dentro del navegador.
 */
export interface RectanguloCanvasVisible {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Conserva el destino seleccionado para una futura conexión a una sala jugable.
 */
let destinoSala: IdSala | null = null;

/**
 * Convierte un clic visible del navegador a las coordenadas internas del mapa.
 */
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

/**
 * Localiza la zona del campus asociada a un punto para preparar el aviso visual.
 */
function buscarZonaEnPunto(
  punto: PuntoMapa,
) {
  return listarZonas().find(
    (zona) =>
      punto.x >= zona.x &&
      punto.x < zona.x + zona.ancho &&
      punto.y >= zona.y &&
      punto.y < zona.y + zona.alto,
  );
}

/**
 * Redibuja el mapa para retirar cualquier aviso mostrado por una selección anterior.
 */
function restaurarMapa(
  contexto: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
): void {
  contexto.clearRect(
    0,
    0,
    canvas.width,
    canvas.height,
  );

  dibujarMapa(contexto);
}

/**
 * Procesa un clic del usuario y conecta selección, aviso y destino de sala.
 */
function procesarClicMapa(
  evento: MouseEvent,
  canvas: HTMLCanvasElement,
  contexto: CanvasRenderingContext2D,
  estado: HTMLElement,
  alSeleccionarSala?: (
    salaId: IdSala,
  ) => boolean,
): void {
  const rectangulo =
    canvas.getBoundingClientRect();

  const punto =
    convertirPuntoVisibleAMapa(
      evento.clientX,
      evento.clientY,
      rectangulo,
      canvas.width,
      canvas.height,
    );

  const resultado =
    elegirSala(punto);

  restaurarMapa(
    contexto,
    canvas,
  );

  if (
    resultado.tipo === "entrar"
  ) {
    const entradaPermitida =
      alSeleccionarSala === undefined ||
      alSeleccionarSala(
        resultado.salaId,
      );

    if (!entradaPermitida) {
      estado.textContent =
        "Debes iniciar sesión para entrar a una sala.";
      return;
    }

    destinoSala =
      resultado.salaId;

    estado.textContent =
      `Destino preparado: ${resultado.salaId}`;

    estado.dataset.salaId =
      resultado.salaId;

    return;
  }

  const zona =
    buscarZonaEnPunto(punto);

  if (zona === undefined) {
    estado.textContent =
      "Punto fuera de las zonas del campus.";

    return;
  }

  const sala =
    buscarSalaPorId(zona.id);

  if (sala === undefined) {
    estado.textContent =
      "Zona no registrada.";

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

  estado.textContent =
    `En construcción: ${sala.nombre}`;
}

/**
 * Inicializa el canvas del mapa y permite integrar una acción al elegir una sala.
 */
export function iniciarMapa(
  alSeleccionarSala?: (
    salaId: IdSala,
  ) => boolean,
): void {
  const canvas =
    document.querySelector<HTMLCanvasElement>(
      "#mapaCampus",
    );

  const estado =
    document.querySelector<HTMLElement>(
      "#estadoSeleccion",
    );

  if (
    canvas === null ||
    estado === null
  ) {
    return;
  }

  const contexto =
    canvas.getContext("2d");

  if (contexto === null) {
    return;
  }

  dibujarMapa(contexto);

  canvas.addEventListener(
    "click",
    (evento) => {
      procesarClicMapa(
        evento,
        canvas,
        contexto,
        estado,
        alSeleccionarSala,
      );
    },
  );
}

/**
 * Devuelve el destino actual sin permitir modificarlo desde fuera del módulo.
 */
export function obtenerDestinoSala():
  IdSala | null {
  return destinoSala;
}

/**
 * Busca un elemento obligatorio de la interfaz integrada del cliente.
 */
function obtenerElemento<
  T extends Element,
>(
  selector: string,
): T {
  const elemento =
    document.querySelector<T>(
      selector,
    );

  if (elemento === null) {
    throw new Error(
      `No se encontró ${selector}.`,
    );
  }

  return elemento;
}

/**
 * Inicia el cliente completo con acceso, mapa, escenas y movimiento del avatar.
 */
export function iniciarAplicacion():
  void {
  const vistaMapa =
    obtenerElemento<HTMLElement>(
      "#vistaMapa",
    );

  const vistaSala =
    obtenerElemento<HTMLElement>(
      "#vistaSala",
    );

  const canvasSala =
    obtenerElemento<HTMLCanvasElement>(
      "#salaCampus",
    );

  const tituloSala =
    obtenerElemento<HTMLElement>(
      "#tituloSala",
    );

  const estadoSala =
    obtenerElemento<HTMLElement>(
      "#estadoSala",
    );

  const estadoSeleccion =
    obtenerElemento<HTMLElement>(
      "#estadoSeleccion",
    );

  const botonVolver =
    obtenerElemento<HTMLButtonElement>(
      "#volverMapa",
    );

  const formularioChat = obtenerElemento<HTMLFormElement>("#formChat");
  const panelMinijuego = obtenerElemento<HTMLElement>("#minijuegoComunicacion");
  const reiniciarMinijuego = iniciarMinijuegoComunicacion(async (resultado, respuestas) => {
    const sesion = controlAcceso?.exigirSesionActual();
    if (sesion === undefined || estadoSalaActual === null || partidaComunicacionId === null) {
      throw new Error("La partida o la sesión no están disponibles.");
    }
    const conexion = entregarResultadoDeLaGuia(
      estadoSalaActual, resultado, partidaComunicacionId,
      (evidencia) => acreditarRecompensaPartida({
        urlBase: origenServidor,
        usuarioId: sesion.usuarioId,
        ficha: sesion.ficha,
        partidaId: evidencia.partidaId,
        salaId: evidencia.salaId,
        rondaId: rondaComunicacionSocial.id,
        respuestas,
      }),
    );
    if (!conexion.conectado) throw new Error("La guía no abrió esta partida.");
    const acreditacion = await conexion.respuesta;
    if (acreditacion.ok || acreditacion.error === "partidaDuplicada") {
      if (controlAcceso?.obtenerSesion()?.ficha === sesion.ficha) actualizarSesionInventario(sesion);
      return acreditacion.ok
        ? `¡Reto completado! Ganaste ${acreditacion.monedasGanadas} monedas. Saldo: ${acreditacion.monedasTotales}.`
        : "Esta partida ya fue acreditada. Consulta tu saldo en el inventario.";
    }
    throw new Error(`No se pudo acreditar la partida: ${acreditacion.error}`);
  });
  const panelMinijuegoCasa = obtenerElemento<HTMLElement>("#minijuegoCasaEstudiante");
  const reiniciarMinijuegoCasa = iniciarMinijuegoCasaEstudiante(async (resultado, respuestas) => {
    const sesion = controlAcceso?.exigirSesionActual();
    if (sesion === undefined || estadoSalaActual === null || partidaCafetinId === null) {
      throw new Error("La partida o la sesión no están disponibles.");
    }
    const acreditacion = await acreditarRecorridoCafetin(
      estadoSalaActual, resultado, partidaCafetinId, sesion, respuestas, origenServidor,
    );
    if (acreditacion.ok || acreditacion.error === "partidaDuplicada") {
      if (controlAcceso?.obtenerSesion()?.ficha === sesion.ficha) actualizarSesionInventario(sesion);
      return acreditacion.ok
        ? `¡Bandeja completada! Ganaste ${acreditacion.monedasGanadas} monedas. Saldo: ${acreditacion.monedasTotales}.`
        : "Esta partida ya fue acreditada. Consulta tu saldo en el inventario.";
    }
    throw new Error(`No se pudo acreditar la partida: ${acreditacion.error}`);
  });
  const textoChat = obtenerElemento<HTMLInputElement>("#textoChat");
  const botonesEmote = [
    obtenerElemento<HTMLButtonElement>("#emoteSaludar"),
    obtenerElemento<HTMLButtonElement>("#emoteBailar"),
    obtenerElemento<HTMLButtonElement>("#emoteSentarse"),
  ];

  const contextoSala =
  canvasSala.getContext("2d");

if (contextoSala === null) {
  return;
}

const contextoSalaActivo: CanvasRenderingContext2D =
  contextoSala;

  let estadoSalaActual:
    EstadoSalaLocal | null = null;

  let animacionActual:
    number | null = null;

  let controlAcceso:
    ControlAcceso | null = null;

  let conexionMultijugador:
    ControlMultijugador | null = null;

  let posicionesRemotas:
    Readonly<Record<string, Punto>> = {};

  // Cada emisor conserva su mensaje y vencimiento sin afectar a los demás.
  let burbujas: Readonly<Record<string, string>> = {};
  const vencimientosBurbuja = new Map<string, ReturnType<typeof setTimeout>>();
  let gestos: Readonly<Record<string, GestoEmote>> = {};
  const vencimientosGesto = new Map<string, ReturnType<typeof setTimeout>>();

  let jugadorLocalId: string | null = null;
  let generacionConexion = 0;
  let partidaComunicacionId: string | null = null;
  let partidaCafetinId: string | null = null;

  /**
   * Detiene cualquier animación activa del avatar.
   */
  function detenerAnimacion():
    void {
    if (
      animacionActual !== null
    ) {
      cancelAnimationFrame(
        animacionActual,
      );

      animacionActual = null;
    }
  }

  function redibujarSalaActual(): void {
    if (estadoSalaActual === null) return;

    dibujarSalaLocal(
      contextoSalaActivo,
      estadoSalaActual,
      posicionesRemotas,
      jugadorLocalId ?? undefined,
      burbujas,
      gestos,
    );
  }

  function cerrarConexionMultijugador(): void {
    generacionConexion += 1;

    const conexion = conexionMultijugador;
    conexionMultijugador = null;
    conexion?.cerrar();

    posicionesRemotas = {};
    jugadorLocalId = null;
    for (const vencimiento of vencimientosBurbuja.values()) clearTimeout(vencimiento);
    vencimientosBurbuja.clear();
    burbujas = {};
    for (const vencimiento of vencimientosGesto.values()) clearTimeout(vencimiento);
    vencimientosGesto.clear();
    gestos = {};
    textoChat.value = "";
  }

  /**
   * Devuelve al estudiante al mapa y limpia el estado de la sala actual.
   */
  function volverAlMapa():
    void {
    detenerAnimacion();
    cerrarConexionMultijugador();

    estadoSalaActual = null;
    partidaComunicacionId = null;
    partidaCafetinId = null;
    destinoSala = null;

    delete estadoSeleccion.dataset
      .salaId;

    vistaSala.hidden = true;
    panelMinijuego.hidden = true;
    panelMinijuegoCasa.hidden = true;
    reiniciarMinijuegoCasa();
    reiniciarMinijuego();
    vistaMapa.hidden = false;
    const sesion = controlAcceso?.obtenerSesion();
    if (sesion !== null && sesion !== undefined) actualizarSesionInventario(sesion);

    estadoSeleccion.textContent =
      "Selecciona una zona del campus.";
  }

  /**
   * Avanza el avatar cuadro a cuadro hasta alcanzar el destino seleccionado.
   */
  function animarAvatar():
    void {
    if (
      estadoSalaActual === null
    ) {
      animacionActual = null;
      return;
    }

    estadoSalaActual =
      avanzarSalaLocal(
        estadoSalaActual,
      );

    const alcanzado = avatarEnDestino(estadoSalaActual);
    conexionMultijugador?.enviarPosicion(
      estadoSalaActual.posicion,
      alcanzado,
    );
    redibujarSalaActual();

    if (alcanzado) {
      animacionActual = null;

      estadoSala.textContent =
        "Destino alcanzado.";

      return;
    }

    animacionActual =
      requestAnimationFrame(
        animarAvatar,
      );
  }

  /**
   * Abre una de las dos escenas asignadas después de comprobar la sesión.
   */
  function abrirSala(
    salaId: IdSala,
  ): boolean {
    if (
      controlAcceso === null
    ) {
      return false;
    }

    let sesion: ReturnType<ControlAcceso["exigirSesionActual"]>;

    try {
      sesion = controlAcceso.exigirSesionActual();
    } catch {
      return false;
    }

    const escena =
      buscarEscenaSala(
        salaId,
      );

    if (escena === null) {
      return false;
    }

    detenerAnimacion();
    cerrarConexionMultijugador();

    const generacionActual = generacionConexion;
    jugadorLocalId = String(sesion.usuarioId);

    const estadoInicial = crearEstadoSalaLocal(salaId);
    const columnaSpawn = sesion.usuarioId % 4;
    const filaSpawn = Math.floor(sesion.usuarioId / 4) % 4;
    const posicionInicial: Punto = {
      x: Math.max(
        14,
        Math.min(
          escena.ancho - 14,
          escena.ancho / 2 + (columnaSpawn - 1.5) * 28,
        ),
      ),
      y: Math.max(
        14,
        Math.min(
          escena.alto - 14,
          escena.alto / 2 + (filaSpawn - 1.5) * 28,
        ),
      ),
    };

    estadoSalaActual = {
      ...estadoInicial,
      posicion: posicionInicial,
      destino: posicionInicial,
    };

    canvasSala.width =
      escena.ancho;

    canvasSala.height =
      escena.alto;

    tituloSala.textContent =
      escena.nombre;

    estadoSala.textContent =
      "Haz clic dentro de la sala para mover el avatar.";

    vistaMapa.hidden = true;
    vistaSala.hidden = false;
    panelMinijuego.hidden = true;
    partidaComunicacionId = salaId === "comunicacionSocial" ? crearPartidaId("comunicacionSocial") : null;
    panelMinijuegoCasa.hidden = true;
    partidaCafetinId = null;
    reiniciarMinijuegoCasa();
    reiniciarMinijuego();

    redibujarSalaActual();
    estadoSala.textContent = "Conectando al servidor multijugador...";

    try {
      conexionMultijugador = conectarSala(
        sesion,
        salaId,
        () => estadoSalaActual?.posicion ?? posicionInicial,
        (posiciones) => {
          if (
            generacionActual !== generacionConexion ||
            estadoSalaActual?.salaId !== salaId
          ) {
            return;
          }

          posicionesRemotas = posiciones;
          redibujarSalaActual();
        },
        (mensaje) => {
          if (
            generacionActual !== generacionConexion ||
            estadoSalaActual?.salaId !== salaId
          ) {
            return;
          }

          estadoSala.textContent = mensaje;
        },
        (jugadorId, texto) => {
          if (generacionActual !== generacionConexion || estadoSalaActual?.salaId !== salaId) return;
          const anterior = vencimientosBurbuja.get(jugadorId);
          if (anterior !== undefined) clearTimeout(anterior);
          burbujas = { ...burbujas, [jugadorId]: texto };
          vencimientosBurbuja.set(jugadorId, setTimeout(() => {
            const siguientes = { ...burbujas };
            delete siguientes[jugadorId];
            burbujas = siguientes;
            vencimientosBurbuja.delete(jugadorId);
            redibujarSalaActual();
          }, 5000));
          redibujarSalaActual();
        },
        (jugadorId, gesto) => {
          if (generacionActual !== generacionConexion || estadoSalaActual?.salaId !== salaId) return;
          const anterior = vencimientosGesto.get(jugadorId);
          if (anterior !== undefined) clearTimeout(anterior);
          gestos = { ...gestos, [jugadorId]: gesto };
          vencimientosGesto.set(jugadorId, setTimeout(() => {
            const siguientes = { ...gestos };
            delete siguientes[jugadorId];
            gestos = siguientes;
            vencimientosGesto.delete(jugadorId);
            redibujarSalaActual();
          }, duracionGestoMs));
          redibujarSalaActual();
        },
      );
    } catch {
      estadoSala.textContent =
        "No se pudo iniciar la conexion multijugador.";
    }

    return true;
  }

  /**
   * Convierte el clic dentro de una sala en un nuevo destino del avatar.
   */
  function procesarClicSala(
    evento: MouseEvent,
  ): void {
    if (
      estadoSalaActual === null
    ) {
      return;
    }

    if (
      controlAcceso === null
    ) {
      volverAlMapa();
      return;
    }

    try {
      controlAcceso
        .exigirSesionActual();
    } catch {
      estadoSala.textContent =
        "La sesión ya no es válida.";

      volverAlMapa();
      return;
    }

    const destino =
      obtenerDestinoSalaDesdeEvento(
        evento,
        canvasSala,
      );

    const minijuegoAntes =
      estadoSalaActual.minijuegoAbierto;

    estadoSalaActual =
      establecerDestinoSala(
        estadoSalaActual,
        destino,
      );

    const minijuegoAbierto =
      estadoSalaActual.minijuegoAbierto;

    if (minijuegoAbierto?.minijuegoId === "contrastarNoticia") {
      panelMinijuego.hidden = false;
    }
    if (estadoSalaActual.salaId === "casaEstudiante" &&
        minijuegoAbierto?.minijuegoId === "bandejaSinDesperdicio") {
      if (partidaCafetinId === null) partidaCafetinId = crearPartidaId("casaEstudiante");
      panelMinijuegoCasa.hidden = false;
    }

    estadoSala.textContent =
      minijuegoAntes === null &&
      minijuegoAbierto !== null
        ? minijuegoAbierto.aviso
        : "Moviendo avatar...";

    if (
      animacionActual === null
    ) {
      animacionActual =
        requestAnimationFrame(
          animarAvatar,
        );
    }
  }

  canvasSala.addEventListener(
    "click",
    procesarClicSala,
  );

  // Conserva el texto si la conexión no está disponible para que pueda reenviarse.
  formularioChat.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (conexionMultijugador?.enviarChat(textoChat.value)) {
      textoChat.value = "";
    } else {
      estadoSala.textContent = "Escribe un mensaje y espera la conexión a la sala.";
    }
  });

  for (const boton of botonesEmote) {
    boton.addEventListener("click", () => {
      const gesto = boton.dataset.gesto;
      if (gesto === undefined || !esGestoEmote(gesto)) return;
      if (!conexionMultijugador?.enviarEmote(gesto)) {
        estadoSala.textContent = "Espera la conexión a la sala para usar un gesto.";
      }
    });
  }

  botonVolver.addEventListener(
    "click",
    volverAlMapa,
  );

  const actualizarSesionInventario = iniciarInventario();

  controlAcceso =
    iniciarInterfazAcceso(
      (sesion) => {
        actualizarSesionInventario(sesion);
        if (
          sesion === null &&
          estadoSalaActual !== null
        ) {
          volverAlMapa();
        }
      },
    );

  iniciarMapa(
    abrirSala,
  );
}

/**
 * Arranca automáticamente el cliente completo únicamente dentro del navegador.
 */
function iniciarEnNavegador():
  void {
  if (
    typeof document !==
    "undefined"
  ) {
    iniciarAplicacion();
  }
}

iniciarEnNavegador();
