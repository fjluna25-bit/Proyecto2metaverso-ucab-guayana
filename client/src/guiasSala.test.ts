import { equal } from "node:assert/strict";
import { test } from "node:test";
import { decisionesPorRonda, evaluarRonda, type Decision, type RondaDecisiones } from "../../shared/src/motorDecisiones.js";
import {
  crearEstadoSalaLocal,
  entregarResultadoDeLaGuia,
  establecerDestinoSala,
  type EstadoSalaLocal,
} from "./salaCliente.js";

function clicsSobreGuia(estado: EstadoSalaLocal, veces: number): EstadoSalaLocal {
  let actual = estado;
  for (let indice = 0; indice < veces; indice += 1) {
    actual = establecerDestinoSala(actual, actual.npc.posicion);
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
  equal(tresClics.npc.indiceDialogo, 2);
  equal(abierta.minijuegoAbierto?.minijuegoId, "contrastarNoticia");
  equal(abierta.minijuegoAbierto?.salaId, "comunicacionSocial");
  equal(abierta.npc.dialogos[0], comunicacion.npc.dialogos[0]);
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
