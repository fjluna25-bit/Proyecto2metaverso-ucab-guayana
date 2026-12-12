import { evaluarComunicacionSocial, rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import type { RespuestaDecision } from "../../shared/src/motorDecisiones.js";

// Prepara el formulario de la sala y devuelve una acción para limpiar cada nueva visita.
export function iniciarMinijuegoComunicacion(): () => void {
  const formulario = document.querySelector<HTMLFormElement>("#formMinijuegoComunicacion");
  const preguntas = document.querySelector<HTMLElement>("#preguntasComunicacion");
  const resultado = document.querySelector<HTMLElement>("#resultadoComunicacion");
  if (formulario === null || preguntas === null || resultado === null) {
    throw new Error("No se encontró el formulario de Comunicación Social.");
  }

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
      resultado.textContent = estado === "correcta"
        ? `¡Reto completado! ${aciertos} de 5 respuestas correctas.`
        : `Reto terminado: ${aciertos} de 5 respuestas correctas. Puedes cambiar tus respuestas e intentarlo de nuevo.`;
    }
  });

  return () => {
    formulario.reset();
    resultado.textContent = "";
  };
}
