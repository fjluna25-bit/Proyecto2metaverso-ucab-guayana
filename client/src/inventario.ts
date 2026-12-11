import { rutaPerfil, type PerfilInventario } from "../../shared/src/contratoServidor.js";
import { validarApariencia } from "../../shared/src/apariencia.js";
import { crearMensaje, leerMensaje } from "../../shared/src/mensaje.js";
import { origenServidor, sesionDisponible, type SesionCliente } from "./acceso.js";

// Comprueba los datos recibidos antes de mostrarlos en el inventario.
export function leerPerfilInventario(valor: unknown): PerfilInventario | null {
  if (valor === null || typeof valor !== "object") return null;
  const campos = valor as Record<string, unknown>;
  const apariencia = validarApariencia(campos.avatar);
  if (!apariencia.ok || !Number.isSafeInteger(campos.monedas) ||
      (campos.monedas as number) < 0 || !Array.isArray(campos.inventario)) return null;
  const inventario = [];
  for (const valorObjeto of campos.inventario as unknown[]) {
    if (valorObjeto === null || typeof valorObjeto !== "object") return null;
    const objeto = valorObjeto as Record<string, unknown>;
    if (typeof objeto.id !== "string" || typeof objeto.nombre !== "string" ||
        !Number.isSafeInteger(objeto.cantidad) || (objeto.cantidad as number) < 0) return null;
    inventario.push({ id: objeto.id, nombre: objeto.nombre, cantidad: objeto.cantidad as number });
  }
  return { avatar: apariencia.apariencia, monedas: campos.monedas as number, inventario };
}

// Vincula el panel a la sesión y evita mostrar respuestas de cuentas anteriores.
export function iniciarInventario(): (sesion: SesionCliente | null) => void {
  const panel = document.querySelector<HTMLElement>("#panelInventario")!;
  const datos = document.querySelector<HTMLElement>("#datosInventario")!;
  const estado = document.querySelector<HTMLElement>("#estadoInventario")!;
  const monedas = document.querySelector<HTMLElement>("#monedasInventario")!;
  const objetos = document.querySelector<HTMLElement>("#objetosInventario")!;
  const vacio = document.querySelector<HTMLElement>("#inventarioVacio")!;
  const apariencia = document.querySelector<HTMLElement>("#aparienciaInventario")!;
  const actualizar = document.querySelector<HTMLButtonElement>("#actualizarInventario")!;
  let sesionActual: SesionCliente | null = null;
  let generacion = 0;

  // Vuelve a consultar el perfil para reflejar cambios de monedas, objetos o apariencia.
  async function cargar(): Promise<void> {
    const sesion = sesionActual;
    const solicitud = ++generacion;
    datos.hidden = true;
    if (!sesionDisponible(sesion) || sesion === null) {
      estado.textContent = "La sesión no está disponible. Inicia sesión de nuevo.";
      return;
    }
    estado.textContent = "Cargando inventario...";
    try {
      const respuesta = await fetch(`${origenServidor}${rutaPerfil}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(crearMensaje("perfil", String(sesion.usuarioId), "campus", { ficha: sesion.ficha })),
      });
      const mensaje = leerMensaje(await respuesta.json() as unknown);
      const perfil = respuesta.ok && mensaje?.tipo === "perfil" ? leerPerfilInventario(mensaje.carga) : null;
      if (solicitud !== generacion) return;
      if (perfil === null || !sesionDisponible(sesion)) throw new Error("Perfil no disponible");
      monedas.textContent = String(perfil.monedas);
      objetos.replaceChildren();
      for (const objeto of perfil.inventario) {
        const elemento = document.createElement("li");
        elemento.textContent = `${objeto.nombre} × ${objeto.cantidad}`;
        objetos.append(elemento);
      }
      vacio.hidden = perfil.inventario.length !== 0;
      apariencia.textContent = `Color: ${perfil.avatar.color}; ropa: ${perfil.avatar.ropa}; accesorio: ${perfil.avatar.accesorio}.`;
      datos.hidden = false;
      estado.textContent = "";
    } catch {
      if (solicitud === generacion) estado.textContent = "No se pudo cargar el inventario. Inténtalo de nuevo.";
    }
  }

  actualizar.addEventListener("click", () => { void cargar(); });
  return (sesion) => {
    sesionActual = sesion;
    generacion += 1;
    panel.hidden = sesion === null;
    datos.hidden = true;
    objetos.replaceChildren();
    monedas.textContent = "";
    apariencia.textContent = "";
    estado.textContent = "";
    if (sesion !== null) void cargar();
  };
}
