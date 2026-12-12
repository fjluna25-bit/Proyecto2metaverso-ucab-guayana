// Datos que el cliente envía para crear una cuenta en el campus.
export interface SolicitudRegistro {
  nombre: string;
  clave: string;
}

// Motivos por los que el campus rechaza un alta antes de abrir sesión.
export type ErrorRegistro =
  | "solicitudInvalida"
  | "nombreInvalido"
  | "claveInvalida"
  | "usuarioDuplicado";

// Cuenta creada. La ficha asocia el socket con el estudiante y no es la clave.
export interface RegistroAceptado {
  usuarioId: number;
  nombre: string;
  ficha: string;
}

// Respuesta HTTP del alta, sin la clave ni el hash.
export type RespuestaRegistro =
  | { ok: true; cuenta: RegistroAceptado }
  | { ok: false; error: ErrorRegistro };

// El inicio usa los mismos campos del registro y devuelve la fecha de vencimiento.
export type SolicitudInicioSesion = SolicitudRegistro;

// Identidad y ficha opaca que el cliente presenta al conectarse a una sala.
export interface CuentaConSesion extends RegistroAceptado {
  venceEn: number;
}

// El mismo rechazo cubre usuario desconocido y contraseña incorrecta.
export type RespuestaInicioSesion =
  | { ok: true; cuenta: CuentaConSesion }
  | { ok: false; error: "credencialesInvalidas" | "solicitudInvalida" };

// Un movimiento transporta coordenadas en píxeles de la sala autenticada.
export type CargaMovimiento = import("./movimiento.js").Punto;

// Carga con la que una conexión ya autenticada pide entrar a una sala.
export interface CargaFicha {
  ficha: string;
}
// Texto que viaja dentro del sobre comun de mensajes cuando el tipo es "chat".
export interface CargaChat {
  readonly texto: string;
}

// Especializa el contrato generico existente sin crear un segundo protocolo de red.
export type MensajeChat =
  Omit<import("./mensaje.js").Mensaje<CargaChat>, "tipo"> & {
    readonly tipo: "chat";
  };

// Gestos que un estudiante puede mostrar a quienes comparten su sala.
export const gestosEmote = ["saludar", "bailar", "sentarse"] as const;

// Uno de los tres gestos publicados. Cualquier otro texto no entra al campus.
export type GestoEmote = (typeof gestosEmote)[number];

// Carga del aviso emote: solo el gesto, sin coordenadas ni texto de chat.
export interface CargaEmote {
  readonly gesto: GestoEmote;
}

// Especializa el sobre genérico para que el reenvío no mezcle el gesto con el chat.
export type MensajeEmote =
  Omit<import("./mensaje.js").Mensaje<CargaEmote>, "tipo"> & {
    readonly tipo: "emote";
  };

// Reconoce un gesto del campus y rechaza cualquier otro texto.
export function esGestoEmote(valor: string): valor is GestoEmote {
  return (gestosEmote as readonly string[]).includes(valor);
}

// Datos visibles del perfil que consume la vista de inventario.
export interface PerfilInventario {
  readonly avatar: import("./apariencia.js").AparienciaAvatar;
  readonly monedas: number;
  readonly inventario: readonly ItemInventario[];
}

// Un objeto obtenido por el estudiante y su cantidad disponible.
export interface ItemInventario {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
}

// Ruta protegida que entrega el perfil de la sesión presentada.
export const rutaPerfil = "/perfil";
// Ruta protegida que guarda color, ropa y accesorio del perfil activo.
export const rutaApariencia = "/apariencia";
// Carga con la que un estudiante autenticado presenta la evidencia de una partida.
export interface CargaRecompensa
  extends import("./recompensa.js").EvidenciaRecompensa {
  readonly ficha: string;
}

// Ruta protegida donde el servidor recibirá la evidencia de recompensa de una partida.
export const rutaRecompensa = "/recompensa";
// Motivos posibles de rechazo al solicitar la acreditación de una partida.
export type ErrorAcreditacion =
  | import("./recompensa.js").ErrorRecompensa
  | "sesionInvalida"
  | "solicitudInvalida";

// Respuesta del servidor tras validar y acreditar una partida una sola vez.
export type RespuestaAcreditacion =
  | {
      readonly ok: true;
      readonly partidaId: string;
      readonly salaId: import("./recompensa.js").SalaRecompensa;
      readonly rondaId: string;
      readonly aciertos: number;
      readonly monedasGanadas: number;
      readonly monedasTotales: number;
    }
  | {
      readonly ok: false;
      readonly error: ErrorAcreditacion;
    };
// Aviso de que un estudiante apareció en la sala.
export interface CargaEntradaJugador {
  jugadorId: string;
  nombre: string;
}

// Aviso de que un estudiante dejó la sala o se desconectó.
export interface CargaSalidaJugador {
  jugadorId: string;
}

// Ruta HTTP que crea la cuenta del estudiante.
export const rutaRegistro = "/registro";

// Rutas para verificar credenciales y revocar la ficha de una sesión.
export const rutaInicioSesion = "/sesion";
export const rutaCerrarSesion = "/salir";

// Ruta HTTP que confirma que el proceso del campus está en marcha.
export const rutaSalud = "/salud";

// Ruta del socket que comparte el mismo proceso y el mismo puerto.
export const rutaSocket = "/campus";

// Puerto local donde escucha el campus cuando se arranca el servidor.
export const puertoServidor = 8080;
