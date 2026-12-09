import {
  cerrarSesion as cerrarSesionRemota,
  exigirSesion,
  iniciarSesion,
  registrar,
  sesionDisponible,
  type SesionCliente,
} from "./acceso.js";

/**
 * Expone el estado de autenticación al resto del cliente sin permitir
 * modificar directamente la sesión activa.
 */
export interface ControlAcceso {
  obtenerSesion(): SesionCliente | null;
  exigirSesionActual(): SesionCliente;
}

/**
 * Notifica a la aplicación cuando cambia la cuenta autenticada.
 */
export type AlCambiarSesion = (
  sesion: SesionCliente | null,
) => void;

/**
 * Busca un elemento obligatorio de la interfaz y falla claramente si
 * el documento no contiene el contrato esperado por el cliente.
 */
function obtenerElemento<T extends Element>(
  selector: string,
): T {
  const elemento = document.querySelector<T>(selector);

  if (elemento === null) {
    throw new Error(`No se encontró ${selector}.`);
  }

  return elemento;
}

/**
 * Lee los valores de un formulario de acceso sin conservar la contraseña
 * fuera del instante necesario para enviar la solicitud.
 */
function leerCredenciales(
  nombre: HTMLInputElement,
  clave: HTMLInputElement,
): {
  readonly nombre: string;
  readonly clave: string;
} {
  return {
    nombre: nombre.value.trim(),
    clave: clave.value,
  };
}

/**
 * Limpia únicamente el campo sensible después de utilizarlo.
 */
function limpiarClave(
  campo: HTMLInputElement,
): void {
  campo.value = "";
}

/**
 * Inicializa los formularios de registro e inicio de sesión y conserva
 * en memoria la ficha emitida por el servidor durante esta ejecución.
 */
export function iniciarInterfazAcceso(
  alCambiarSesion: AlCambiarSesion,
): ControlAcceso {
  const formularioRegistro =
    obtenerElemento<HTMLFormElement>("#formRegistro");

  const registroNombre =
    obtenerElemento<HTMLInputElement>("#registroNombre");

  const registroClave =
    obtenerElemento<HTMLInputElement>("#registroClave");

  const formularioSesion =
    obtenerElemento<HTMLFormElement>("#formSesion");

  const sesionNombre =
    obtenerElemento<HTMLInputElement>("#sesionNombre");

  const sesionClave =
    obtenerElemento<HTMLInputElement>("#sesionClave");

  const botonCerrar =
    obtenerElemento<HTMLButtonElement>("#cerrarSesion");

  const estadoAcceso =
    obtenerElemento<HTMLElement>("#estadoAcceso");

  const usuarioActual =
    obtenerElemento<HTMLElement>("#usuarioActual");

  let sesionActual: SesionCliente | null = null;

  /**
   * Cambia la sesión visible y comunica el nuevo estado a la aplicación.
   */
  function establecerSesion(
    sesion: SesionCliente | null,
  ): void {
    sesionActual = sesion;

    if (sesion === null) {
      usuarioActual.textContent = "Sin sesión iniciada.";
      botonCerrar.disabled = true;
    } else {
      usuarioActual.textContent =
        `Sesión activa: ${sesion.nombre}`;
      botonCerrar.disabled = false;
    }

    alCambiarSesion(sesion);
  }

  formularioRegistro.addEventListener(
    "submit",
    (evento) => {
      evento.preventDefault();

      const credenciales = leerCredenciales(
        registroNombre,
        registroClave,
      );

      estadoAcceso.textContent = "Creando cuenta...";

      void registrar(
        credenciales.nombre,
        credenciales.clave,
      ).then((resultado) => {
        limpiarClave(registroClave);

        if (!resultado.ok) {
          estadoAcceso.textContent = resultado.mensaje;
          return;
        }

        establecerSesion(resultado.sesion);

        estadoAcceso.textContent =
          "Cuenta creada y sesión iniciada.";
      });
    },
  );

  formularioSesion.addEventListener(
    "submit",
    (evento) => {
      evento.preventDefault();

      const credenciales = leerCredenciales(
        sesionNombre,
        sesionClave,
      );

      estadoAcceso.textContent = "Iniciando sesión...";

      void iniciarSesion(
        credenciales.nombre,
        credenciales.clave,
      ).then((resultado) => {
        limpiarClave(sesionClave);

        if (!resultado.ok) {
          estadoAcceso.textContent = resultado.mensaje;
          return;
        }

        establecerSesion(resultado.sesion);

        estadoAcceso.textContent =
          "Inicio de sesión correcto.";
      });
    },
  );

  botonCerrar.addEventListener(
    "click",
    () => {
      if (!sesionDisponible(sesionActual)) {
        establecerSesion(null);
        estadoAcceso.textContent =
          "No había una sesión válida.";
        return;
      }

      const sesion = exigirSesion(sesionActual);

      estadoAcceso.textContent = "Cerrando sesión...";

      void cerrarSesionRemota(sesion).then(
        (cerrada) => {
          establecerSesion(null);

          estadoAcceso.textContent = cerrada
            ? "Sesión cerrada."
            : "La sesión local fue cerrada.";
        },
      );
    },
  );

  establecerSesion(null);

  return {
    /**
     * Devuelve la sesión únicamente mientras siga siendo utilizable.
     */
    obtenerSesion(): SesionCliente | null {
      if (!sesionDisponible(sesionActual)) {
        if (sesionActual !== null) {
          establecerSesion(null);
        }

        return null;
      }

      return sesionActual;
    },

    /**
     * Protege las acciones del campus que requieren autenticación.
     */
    exigirSesionActual(): SesionCliente {
      return exigirSesion(sesionActual);
    },
  };
}