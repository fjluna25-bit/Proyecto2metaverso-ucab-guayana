import { evaluarComunicacionSocial, rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import type { RespuestaDecision, ResultadoRonda } from "../../shared/src/motorDecisiones.js";

// Prepara el formulario de la sala y devuelve una acción para limpiar cada nueva visita.
export function iniciarMinijuegoComunicacion(
  acreditar: (resultado: ResultadoRonda, respuestas: readonly RespuestaDecision[]) => Promise<string>,
): () => void {
  const formulario = document.querySelector<HTMLFormElement>("#formMinijuegoComunicacion");
  const preguntas = document.querySelector<HTMLElement>("#preguntasComunicacion");
  const resultado = document.querySelector<HTMLElement>("#resultadoComunicacion");
  if (formulario === null || preguntas === null || resultado === null) {
    throw new Error("No se encontró el formulario de Comunicación Social.");
  }
  let generacion = 0;
  let pendiente = false;
  let acreditada = false;

  for (const decision of rondaComunicacionSocial.decisiones) {
    const grupo = document.createElement("fieldset");
    const titulo = document.createElement("legend");
    titulo.textContent = decision.enunciado;
    grupo.append(titulo);
    for (const opcion of decision.opciones) {
      const etiqueta = document.createElement("label");
      const entrada = document.createElement("input");
      entrada.type = "radio";
      entrada.name = decision.id;
      entrada.value = opcion.id;
      etiqueta.append(entrada, document.createTextNode(opcion.texto));
      grupo.append(etiqueta, document.createElement("br"));
    }
    preguntas.append(grupo);
  }

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (pendiente || acreditada) return;
    const datos = new FormData(formulario);
    const respuestas: RespuestaDecision[] = rondaComunicacionSocial.decisiones.flatMap((decision) => {
      const opcion = datos.get(decision.id);
      return typeof opcion === "string" ? [{ decisionId: decision.id, opcionId: opcion }] : [];
    });
    const evaluacion = evaluarComunicacionSocial(respuestas);
    if (!evaluacion.ok) {
      resultado.textContent = "No se pudo evaluar el reto.";
    } else if (evaluacion.resultado.estado === "incompleta") {
      resultado.textContent = `Responde las cinco preguntas antes de terminar. Llevas ${evaluacion.resultado.respondidas} de 5.`;
    } else {
      const { aciertos, estado } = evaluacion.resultado;
      if (estado !== "correcta") {
        resultado.textContent = `Reto terminado: ${aciertos} de 5 respuestas correctas. Puedes cambiar tus respuestas e intentarlo de nuevo.`;
        return;
      }
      const visita = generacion;
      pendiente = true;
      resultado.textContent = "Reto completado. Comprobando la recompensa...";
      void acreditar(evaluacion.resultado, respuestas).then((mensaje) => {
        if (visita !== generacion) return;
        pendiente = false;
        acreditada = true;
        resultado.textContent = mensaje;
      }).catch(() => {
        if (visita !== generacion) return;
        pendiente = false;
        resultado.textContent = "No se pudo confirmar la recompensa. Inténtalo de nuevo.";
      });
    }
  });

  return () => {
    generacion += 1;
    pendiente = false;
    acreditada = false;
    formulario.reset();
    resultado.textContent = "";
  };
}
