import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import { conectarSala } from "./clienteMultijugador.js";
import { crearEstadoSalaLocal, dibujarSalaLocal } from "./salaCliente.js";

// Simula el canal para comprobar el contrato del cliente sin abrir conexiones reales.
class SocketFalso extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static ultimo: SocketFalso;
  readyState = SocketFalso.CONNECTING;
  enviados: string[] = [];
  constructor(_url: string) { super(); SocketFalso.ultimo = this; }
  send(texto: string): void { this.enviados.push(texto); }
  close(): void { this.readyState = 3; }
}

test("el cliente envía chat autenticado y acepta solo eventos válidos de su sala", () => {
  const original = globalThis.WebSocket;
  globalThis.WebSocket = SocketFalso as unknown as typeof WebSocket;
  try {
    const recibidos: string[][] = [];
    const gestos: string[][] = [];
    const control = conectarSala(
      { usuarioId: 1, nombre: "Ana", ficha: "ficha", venceEn: null },
      "comunicacionSocial", () => ({ x: 20, y: 30 }), () => {}, () => {},
      (jugador, texto) => recibidos.push([jugador, texto]),
      (jugador, gesto) => gestos.push([jugador, gesto]),
    );
    const socket = SocketFalso.ultimo;
    equal(control.enviarChat("antes"), false);
    socket.readyState = SocketFalso.OPEN;
    socket.dispatchEvent(new Event("open"));
    equal(control.enviarChat("  "), false);
    equal(control.enviarChat("Hola"), true);
    deepEqual(textoAMensaje(socket.enviados[2]!), crearMensaje("chat", "1", "comunicacionSocial", { texto: "Hola" }));
    for (const mensaje of [
      crearMensaje("chat", "2", "casaEstudiante", { texto: "otra sala" }),
      crearMensaje("chat", "2", "comunicacionSocial", { texto: 4 }),
      crearMensaje("chat", "2", "comunicacionSocial", { texto: "Hola Ana" }),
    ]) socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(mensaje) }));
    deepEqual(recibidos, [["2", "Hola Ana"]]);
    equal(control.enviarEmote("saludar"), true);
    deepEqual(textoAMensaje(socket.enviados[3]!), crearMensaje("emote", "1", "comunicacionSocial", { gesto: "saludar" }));
    for (const mensaje of [
      crearMensaje("emote", "2", "casaEstudiante", { gesto: "bailar" }),
      crearMensaje("emote", "2", "comunicacionSocial", { gesto: "correr" }),
      crearMensaje("emote", "2", "comunicacionSocial", { gesto: "sentarse" }),
    ]) socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(mensaje) }));
    deepEqual(gestos, [["2", "sentarse"]]);
    control.cerrar();
    equal(control.enviarEmote("bailar"), false);
    equal(control.enviarChat("después"), false);
  } finally {
    globalThis.WebSocket = original;
  }
});

test("dibuja las burbujas de cada jugador junto a su propio avatar", () => {
  const textos: Array<{ texto: string; x: number; y: number }> = [];
  const contexto = {
    save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
    beginPath() {}, arc() {}, fill() {}, stroke() {},
    measureText(texto: string) { return { width: texto.length * 7 }; },
    fillText(texto: string, x: number, y: number) { textos.push({ texto, x, y }); },
  } as unknown as CanvasRenderingContext2D;
  const estado = { ...crearEstadoSalaLocal("comunicacionSocial"), posicion: { x: 100, y: 200 } };
  dibujarSalaLocal(contexto, estado, { "2": { x: 400, y: 250 } }, "1", { "1": "Hola", "2": "Saludos" });
  deepEqual(textos.find((entrada) => entrada.texto === "Hola"), { texto: "Hola", x: 100, y: 163 });
  deepEqual(textos.find((entrada) => entrada.texto === "Saludos"), { texto: "Saludos", x: 400, y: 213 });
  dibujarSalaLocal(contexto, estado, { "2": { x: 400, y: 250 } }, "1", {}, { "1": "bailar", "2": "saludar" });
  deepEqual(textos.find((entrada) => entrada.texto === "Baila"), { texto: "Baila", x: 100, y: 218 });
  deepEqual(textos.find((entrada) => entrada.texto === "Saluda"), { texto: "Saluda", x: 400, y: 268 });
});
