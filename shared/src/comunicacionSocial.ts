import {
  evaluarRonda,
  type RespuestaDecision,
  type RondaDecisiones,
} from "./motorDecisiones.js";

// Guion sobre acceso a información confiable y rendición de cuentas, vinculados al ODS 16.
export const rondaComunicacionSocial: RondaDecisiones = {
  id: "comunicacion-social-ods16",
  decisiones: [
    {
      id: "fuente",
      enunciado: "Una publicación afirma que cerrarán un servicio público del campus. ¿Qué haces primero?",
      opciones: [
        { id: "verificar", texto: "Identificar la fuente original y consultar el anuncio oficial." },
        { id: "compartir", texto: "Compartirla de inmediato porque mucha gente la comenta." },
        { id: "ignorar", texto: "Dar por cierto el titular sin revisar su origen." },
      ],
      idOpcionCorrecta: "verificar",
    },
    {
      id: "fecha",
      enunciado: "Encuentras un anuncio parecido de hace dos años. ¿Cómo compruebas si sigue vigente?",
      opciones: [
        { id: "antiguo", texto: "Presentar el anuncio antiguo como si fuera de hoy." },
        { id: "actualizar", texto: "Revisar la fecha y buscar información oficial actualizada." },
        { id: "foto", texto: "Confiar únicamente en que la imagen parece reciente." },
      ],
      idOpcionCorrecta: "actualizar",
    },
    {
      id: "contraste",
      enunciado: "Una autoridad confirma el cierre, pero estudiantes lo cuestionan. ¿Cómo contrastas la noticia?",
      opciones: [
        { id: "autoridad", texto: "Publicar solo la versión de la autoridad." },
        { id: "rumor", texto: "Sustituir los hechos por rumores anónimos." },
        { id: "versiones", texto: "Consultar ambas versiones y buscar documentos o datos independientes." },
      ],
      idOpcionCorrecta: "versiones",
    },
    {
      id: "evidencia",
      enunciado: "Una captura circula como prueba de la decisión. ¿Qué deberías hacer?",
      opciones: [
        { id: "original", texto: "Buscar el documento original y confirmar su contexto y autenticidad." },
        { id: "recortar", texto: "Recortar la captura para que parezca más convincente." },
        { id: "asumir", texto: "Suponer que es auténtica porque tiene un logotipo." },
      ],
      idOpcionCorrecta: "original",
    },
    {
      id: "publicacion",
      enunciado: "Queda un dato sin confirmar antes de publicar. ¿Qué haces para informar responsablemente?",
      opciones: [
        { id: "inventar", texto: "Completar el dato con una suposición y no mencionarlo." },
        { id: "transparencia", texto: "Atribuir lo confirmado, aclarar lo que falta y corregir si aparece nueva evidencia." },
        { id: "ocultar", texto: "Ocultar las fuentes para que nadie cuestione la noticia." },
      ],
      idOpcionCorrecta: "transparencia",
    },
  ],
};

// Ofrece a la sala el mismo contrato de evaluación que podrá usar el cafetín.
export function evaluarComunicacionSocial(respuestas: readonly RespuestaDecision[]) {
  return evaluarRonda(rondaComunicacionSocial, respuestas);
}
