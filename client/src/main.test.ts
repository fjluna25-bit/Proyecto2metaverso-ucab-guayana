import { elegirSala } from "./elegirSala.js";
import { convertirPuntoVisibleAMapa } from "./main.js";

/** Detiene la prueba cuando una condición esperada no se cumple. */
function exigir(condicion: boolean, mensaje: string): void {
  if (!condicion) {
    throw new Error(mensaje);
  }
}

/** Comprueba las dos salas jugables, construcción, exterior y escalado del canvas. */
function ejecutarPruebasSeleccion(): void {
  const comunicacion = elegirSala({ x: 100, y: 370 });
  exigir(
    comunicacion.tipo === "entrar" &&
      comunicacion.salaId === "comunicacionSocial",
    "Comunicación Social debe ser jugable.",
  );

  const casaEstudiante = elegirSala({ x: 298, y: 370 });
  exigir(
    casaEstudiante.tipo === "entrar" &&
      casaEstudiante.salaId === "casaEstudiante",
    "Casa del Estudiante debe ser jugable.",
  );

  const biblioteca = elegirSala({ x: 100, y: 200 });
  exigir(
    biblioteca.tipo === "construccion",
    "Biblioteca debe estar en construcción.",
  );

  const fuera = elegirSala({ x: 950, y: 630 });
  exigir(
    fuera.tipo === "construccion",
    "Un punto fuera de las zonas no debe permitir entrar.",
  );

  const puntoEscalado = convertirPuntoVisibleAMapa(
    50,
    185,
    {
      left: 0,
      top: 0,
      width: 480,
      height: 320,
    },
    960,
    640,
  );

  exigir(
    puntoEscalado.x === 100 && puntoEscalado.y === 370,
    "El clic debe convertirse correctamente cuando el canvas está escalado.",
  );

  const seleccionEscalada = elegirSala(puntoEscalado);

  exigir(
    seleccionEscalada.tipo === "entrar" &&
      seleccionEscalada.salaId === "comunicacionSocial",
    "El canvas escalado debe conservar la selección correcta.",
  );

  console.log("Pruebas de selección del mapa superadas.");
}

ejecutarPruebasSeleccion();