import { buscarSalaPorId, type IdSala } from "../../shared/src/catalogoSalas.js";
import { crearMensaje, type Mensaje } from "../../shared/src/mensaje.js";
import type {
  CargaEntradaJugador,
  CargaSalidaJugador,
} from "../../shared/src/contratoServidor.js";

// Estudiante ubicado en una sala jugable, atado a una conexión del servidor.
export interface JugadorEnSala {
  conexionId: string;
  jugadorId: string;
  nombre: string;
  salaId: IdSala;
}

// Pedido ya autenticado para aparecer en una sala del campus.
export interface EntradaJugador {
  conexionId: string;
  jugadorId: string;
  nombre: string;
  salaId: string;
}

// Mapa inmutable de quién está en el campus, indexado por la conexión.
export type EstadoPresencia = Readonly<Record<string, JugadorEnSala>>;

// Aviso que el servidor debe entregar a una conexión concreta.
export interface AvisoPresencia {
  conexionId: string;
  mensaje: Mensaje<CargaEntradaJugador | CargaSalidaJugador>;
}

// Siguiente mapa de presencia y los avisos que produce el cambio.
export interface ResultadoPresencia {
  estado: EstadoPresencia;
  avisos: readonly AvisoPresencia[];
  conexionesACerrar: readonly string[];
}

// Campus vacío, antes de que entre el primer estudiante.
export const estadoVacio: EstadoPresencia = {};

// Deja afuera una conexión sin modificar el mapa recibido.
function sinConexion(estado: EstadoPresencia, conexionId: string): EstadoPresencia {
  const siguiente: Record<string, JugadorEnSala> = {};
  for (const [id, jugador] of Object.entries(estado)) {
    if (id === conexionId || jugador === undefined) {
      continue;
    }
    siguiente[id] = jugador;
  }
  return siguiente;
}

// Lista a quienes ya están en la sala, salvo la conexión indicada.
function ocupantesDe(
  estado: EstadoPresencia,
  salaId: string,
  excepto: string,
): JugadorEnSala[] {
  const lista: JugadorEnSala[] = [];
  for (const [conexionId, jugador] of Object.entries(estado)) {
    if (jugador === undefined || conexionId === excepto) {
      continue;
    }
    if (jugador.salaId === salaId) {
      lista.push(jugador);
    }
  }
  return lista;
}

// Busca si ese estudiante ya tiene otra conexión abierta en el campus.
function buscarJugador(estado: EstadoPresencia, jugadorId: string): string | null {
  for (const [conexionId, jugador] of Object.entries(estado)) {
    if (jugador !== undefined && jugador.jugadorId === jugadorId) {
      return conexionId;
    }
  }
  return null;
}

// Traduce el texto de la sala solo si el catálogo la marca como jugable.
function salaJugable(salaId: string): IdSala | null {
  const sala = buscarSalaPorId(salaId as IdSala);
  if (sala === undefined || sala.id !== salaId || sala.estado !== "Jugable") {
    return null;
  }
  return sala.id;
}

// Arma el aviso de entrada que ven los demás estudiantes de la sala.
function mensajeEntrada(jugador: JugadorEnSala): Mensaje<CargaEntradaJugador> {
  return crearMensaje("entrarSala", jugador.jugadorId, jugador.salaId, {
    jugadorId: jugador.jugadorId,
    nombre: jugador.nombre,
  });
}

// Arma el aviso de salida cuando el estudiante cambia de sala o se va.
function mensajeSalida(jugador: JugadorEnSala): Mensaje<CargaSalidaJugador> {
  return crearMensaje("salirSala", jugador.jugadorId, jugador.salaId, {
    jugadorId: jugador.jugadorId,
  });
}

// Resultado vacío cuando la sala no se abre o el estudiante ya estaba ahí.
function sinCambio(estado: EstadoPresencia): ResultadoPresencia {
  return { estado, avisos: [], conexionesACerrar: [] };
}

// Anota la entrada, avisa a la sala y retira una presencia vieja del mismo estudiante.
export function entrarJugador(
  estado: EstadoPresencia,
  entrada: EntradaJugador,
): ResultadoPresencia {
  const salaId = salaJugable(entrada.salaId);
  if (salaId === null) {
    return sinCambio(estado);
  }

  const jugador: JugadorEnSala = {
    conexionId: entrada.conexionId,
    jugadorId: entrada.jugadorId,
    nombre: entrada.nombre,
    salaId,
  };
  const yaEnEsta = estado[entrada.conexionId];
  if (
    yaEnEsta !== undefined &&
    yaEnEsta.jugadorId === jugador.jugadorId &&
    yaEnEsta.salaId === jugador.salaId &&
    yaEnEsta.nombre === jugador.nombre
  ) {
    return sinCambio(estado);
  }

  const avisos: AvisoPresencia[] = [];
  const conexionesACerrar: string[] = [];
  let siguiente = sinConexion(estado, entrada.conexionId);

  if (yaEnEsta !== undefined) {
    for (const ocupante of ocupantesDe(estado, yaEnEsta.salaId, entrada.conexionId)) {
      avisos.push({
        conexionId: ocupante.conexionId,
        mensaje: mensajeSalida(yaEnEsta),
      });
    }
  }

  const otraConexion = buscarJugador(siguiente, jugador.jugadorId);
  if (otraConexion !== null) {
    const anterior = siguiente[otraConexion];
    siguiente = sinConexion(siguiente, otraConexion);
    conexionesACerrar.push(otraConexion);
    if (anterior !== undefined) {
      for (const ocupante of ocupantesDe(siguiente, anterior.salaId, otraConexion)) {
        avisos.push({
          conexionId: ocupante.conexionId,
          mensaje: mensajeSalida(anterior),
        });
      }
    }
  }

  siguiente = { ...siguiente, [jugador.conexionId]: jugador };
  avisos.push({
    conexionId: jugador.conexionId,
    mensaje: mensajeEntrada(jugador),
  });
  for (const ocupante of ocupantesDe(siguiente, salaId, jugador.conexionId)) {
    avisos.push({
      conexionId: ocupante.conexionId,
      mensaje: mensajeEntrada(jugador),
    });
    avisos.push({
      conexionId: jugador.conexionId,
      mensaje: mensajeEntrada(ocupante),
    });
  }

  return { estado: siguiente, avisos, conexionesACerrar };
}

// Quita la conexión y avisa a quien sigue en esa sala. Si ya no estaba, no cambia nada.
export function salirJugador(
  estado: EstadoPresencia,
  conexionId: string,
): ResultadoPresencia {
  const jugador = estado[conexionId];
  if (jugador === undefined) {
    return sinCambio(estado);
  }
  const siguiente = sinConexion(estado, conexionId);
  const avisos: AvisoPresencia[] = ocupantesDe(siguiente, jugador.salaId, conexionId).map(
    (ocupante) => ({
      conexionId: ocupante.conexionId,
      mensaje: mensajeSalida(jugador),
    }),
  );
  return { estado: siguiente, avisos, conexionesACerrar: [] };
}

// Devuelve los estudiantes que el campus tiene ahora en una sala.
export function ocupantesDeSala(
  estado: EstadoPresencia,
  salaId: string,
): readonly JugadorEnSala[] {
  return ocupantesDe(estado, salaId, "");
}
