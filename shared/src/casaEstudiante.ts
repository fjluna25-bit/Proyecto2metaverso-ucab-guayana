import {
  evaluarRonda,
  type RespuestaDecision,
  type RondaDecisiones,
} from "./motorDecisiones.js";

// Guion del cafetín sobre consumo responsable y reducción del desperdicio (ODS 12).
export const rondaCasaEstudiante: RondaDecisiones = {
  id: "casa-estudiante-ods12",
  decisiones: [
    {
      id: "porcion",
      enunciado: "Vas a armar tu bandeja y no sabes cuánto comerás. ¿Qué haces?",
      opciones: [
        { id: "porcionRealista", texto: "Servir una porción que pueda terminar y repetir si aún tengo hambre." },
        { id: "llenarBandeja", texto: "Llenar la bandeja al máximo para tener muchas opciones." },
        { id: "tomarExtra", texto: "Tomar comida adicional aunque no piense consumirla." },
      ],
      idOpcionCorrecta: "porcionRealista",
    },
    {
      id: "acompanamiento",
      enunciado: "Te ofrecen un acompañamiento que normalmente dejas sin comer. ¿Qué eliges?",
      opciones: [
        { id: "aceptarlo", texto: "Aceptarlo igual y dejarlo en la bandeja." },
        { id: "ajustar", texto: "Pedir que no lo sirvan o solicitar una cantidad menor si es posible." },
        { id: "ocultarlo", texto: "Moverlo a otra bandeja para ocultar el desperdicio." },
      ],
      idOpcionCorrecta: "ajustar",
    },
    {
      id: "bebida",
      enunciado: "Tienes sed y llevas una botella reutilizable. Hay agua potable disponible. ¿Qué haces?",
      opciones: [
        { id: "variasBotellas", texto: "Comprar varias botellas desechables por si acaso." },
        { id: "vasoDesechable", texto: "Usar un vaso desechable nuevo cada vez que tome agua." },
        { id: "rellenar", texto: "Rellenar mi botella reutilizable con agua potable." },
      ],
      idOpcionCorrecta: "rellenar",
    },
    {
      id: "residuos",
      enunciado: "Al terminar tienes una servilleta usada, un envase reciclable y restos de comida. ¿Qué haces?",
      opciones: [
        { id: "separar", texto: "Separar los residuos según los contenedores e indicaciones del cafetín." },
        { id: "mezclar", texto: "Colocar todo en el mismo contenedor sin revisar las indicaciones." },
        { id: "mesa", texto: "Dejar los residuos sobre la mesa para que alguien más los clasifique." },
      ],
      idOpcionCorrecta: "separar",
    },
    {
      id: "aprendizaje",
      enunciado: "Te sobró comida pese a haber intentado ajustar tu bandeja. ¿Cómo evitas repetirlo?",
      opciones: [
        { id: "ignorar", texto: "Repetir la misma selección porque una sola bandeja no importa." },
        { id: "ajustarProxima", texto: "Identificar qué sobró y elegir una porción más adecuada la próxima vez." },
        { id: "masComida", texto: "Agregar más alimentos la próxima vez para tener mayor variedad." },
      ],
      idOpcionCorrecta: "ajustarProxima",
    },
  ],
};

// El motor común califica las respuestas; aquí no se conceden recompensas.
export function evaluarCasaEstudiante(respuestas: readonly RespuestaDecision[]) {
  return evaluarRonda(rondaCasaEstudiante, respuestas);
}
