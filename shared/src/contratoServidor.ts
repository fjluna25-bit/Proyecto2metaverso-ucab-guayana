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

// Carga con la que una conexión ya autenticada pide entrar a una sala.
export interface CargaFicha {
  ficha: string;
}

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

// Ruta HTTP que confirma que el proceso del campus está en marcha.
export const rutaSalud = "/salud";

// Ruta del socket que comparte el mismo proceso y el mismo puerto.
export const rutaSocket = "/campus";

// Puerto local donde escucha el campus cuando se arranca el servidor.
export const puertoServidor = 8080;
