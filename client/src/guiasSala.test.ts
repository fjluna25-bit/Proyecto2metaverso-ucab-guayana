import { equal } from "node:assert/strict";
import { test } from "node:test";
import { decisionesPorRonda, evaluarRonda, type Decision, type RondaDecisiones } from "../../shared/src/motorDecisiones.js";
import {
  avanzarSalaLocal,
  avatarEnDestino,
  crearEstadoSalaLocal,
  entregarResultadoDeLaGuia,
  establecerDestinoSala,
  type EstadoSalaLocal,
  type NpcSala,
} from "./salaCliente.js";

// Localiza al guía de la sala para pulsar sus diálogos sin confundirlo con los demás NPC.
function guiaDe(estado: EstadoSalaLocal): NpcSala {
  const guia = estado.npcs.find((npc) => npc.esGuia);
  if (guia === undefined) {
    throw new Error("la sala no tiene guía");
  }
  return guia;
}

function clicsSobreGuia(estado: EstadoSalaLocal, veces: number): EstadoSalaLocal {
  let actual = estado;
  for (let indice = 0; indice < veces; indice += 1) {
    actual = establecerDestinoSala(actual, guiaDe(actual).posicion);
  }
  return actual;
}

function rondaCorrecta(): RondaDecisiones {
  const decisiones: Decision[] = [1, 2, 3, 4, 5].map((numero) => ({
    id: `decision-${numero}`,
    enunciado: `Enunciado ${numero}`,
    opciones: [
      { id: `opcion-${numero}-a`, texto: "Primera" },
      { id: `opcion-${numero}-b`, texto: "Segunda" },
    ],
    idOpcionCorrecta: `opcion-${numero}-a`,
  }));
  return { id: "ronda-sala", decisiones };
}

test("el clic sobre cada guía abre su minijuego y el suelo no lo abre", () => {
  const comunicacion = crearEstadoSalaLocal("comunicacionSocial");
  const antes = comunicacion.minijuegoAbierto;
  const tresClics = clicsSobreGuia(comunicacion, 3);
  const abierta = clicsSobreGuia(comunicacion, 4);
  const suelo = establecerDestinoSala(abierta, { x: 20, y: 20 });

  equal(antes, null);
  equal(tresClics.minijuegoAbierto, null);
  equal(guiaDe(tresClics).indiceDialogo, 2);
  equal(abierta.minijuegoAbierto?.minijuegoId, "contrastarNoticia");
  equal(abierta.minijuegoAbierto?.salaId, "comunicacionSocial");
  equal(guiaDe(abierta).dialogos[0], guiaDe(comunicacion).dialogos[0]);
  equal(suelo.minijuegoAbierto?.minijuegoId, "contrastarNoticia");
  equal(comunicacion.minijuegoAbierto, null);

  const cafetin = clicsSobreGuia(crearEstadoSalaLocal("casaEstudiante"), 4);
  equal(cafetin.minijuegoAbierto?.minijuegoId, "bandejaSinDesperdicio");
  equal(cafetin.minijuegoAbierto?.guiaId, "npc-mateo");
});

test("el resultado verificable de Comunicación Social llega a la acreditación sin abrir el otro juego", () => {
  const abierta = clicsSobreGuia(crearEstadoSalaLocal("comunicacionSocial"), 4);
  const evaluacion = evaluarRonda(
    rondaCorrecta(),
    rondaCorrecta().decisiones.map((decision) => ({
      decisionId: decision.id,
      opcionId: decision.idOpcionCorrecta,
    })),
  );
  if (!evaluacion.ok) {
    throw new Error("la ronda de la sala debe calificarse");
  }

  let llamadas = 0;
  const conexion = entregarResultadoDeLaGuia(
    abierta,
    evaluacion.resultado,
    "partida-ecs-sala",
    (evidencia) => {
      llamadas += 1;
      equal(evidencia.salaId, "comunicacionSocial");
      equal(evidencia.minijuegoId, "contrastarNoticia");
      equal(evidencia.resultado.aciertos, decisionesPorRonda);
      return { monedas: 8 };
    },
  );
  const cerrada = entregarResultadoDeLaGuia(
    crearEstadoSalaLocal("comunicacionSocial"),
    evaluacion.resultado,
    "partida-ecs-sala",
    () => {
      llamadas += 1;
      return { monedas: 8 };
    },
  );

  equal(llamadas, 1);
  equal(conexion.conectado, true);
  if (!conexion.conectado) {
    return;
  }
  equal(conexion.respuesta.monedas, 8);
  equal(cerrada.conectado, false);
});

test("comunicacion social muestra al guia y a otro npc que reacciona sin bloquear el paso", () => {
  const inicial = crearEstadoSalaLocal("comunicacionSocial");
  const guia = guiaDe(inicial);
  const locutora = inicial.npcs.find((npc) => !npc.esGuia);
  if (locutora === undefined) {
    throw new Error("falta el segundo npc de comunicacion social");
  }

  const instruccion = locutora.dialogos[0];
  equal(inicial.npcs.length >= 2, true);
  equal(guia.id, "npc-valeria");
  equal(instruccion !== undefined && instruccion.length > 0, true);
  equal(inicial.npcs.every((npc) => !npc.dentroDeRango && !npc.dialogoVisible), true);

  const separacion = Math.hypot(
    guia.posicion.x - locutora.posicion.x,
    guia.posicion.y - locutora.posicion.y,
  );
  equal(separacion > 120, true);

  const cruce = {
    ...inicial,
    posicion: { x: locutora.posicion.x, y: locutora.posicion.y + 90 },
    destino: { x: locutora.posicion.x, y: locutora.posicion.y - 90 },
  };
  let actual = cruce;
  let mostroInstruccion = false;
  for (let paso = 0; paso < 80 && !avatarEnDestino(actual); paso += 1) {
    actual = avanzarSalaLocal(actual);
    const habitante = actual.npcs.find((npc) => npc.id === locutora.id);
    const texto = habitante === undefined ? "" : habitante.dialogos[habitante.indiceDialogo] ?? "";
    if (habitante !== undefined && habitante.dentroDeRango && habitante.dialogoVisible && texto.length > 0) {
      mostroInstruccion = true;
    }
  }

  const alTerminar = actual.npcs.find((npc) => npc.id === locutora.id);
  equal(avatarEnDestino(actual), true);
  equal(actual.posicion.x, locutora.posicion.x);
  equal(actual.posicion.y, locutora.posicion.y - 90);
  equal(mostroInstruccion, true);
  equal(alTerminar?.dentroDeRango, false);
  equal(alTerminar?.dialogoVisible, false);

  let juntoALocutora = establecerDestinoSala(inicial, locutora.posicion);
  juntoALocutora = establecerDestinoSala(juntoALocutora, locutora.posicion);
  juntoALocutora = establecerDestinoSala(juntoALocutora, locutora.posicion);
  juntoALocutora = establecerDestinoSala(juntoALocutora, locutora.posicion);
  equal(juntoALocutora.minijuegoAbierto, null);
  equal(guiaDe(juntoALocutora).indiceDialogo, 0);
});
