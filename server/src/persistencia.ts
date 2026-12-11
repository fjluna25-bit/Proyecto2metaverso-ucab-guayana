import { DatabaseSync } from "node:sqlite";
import {
  aparienciaInicial,
  validarApariencia,
  type AparienciaAvatar,
  type ResultadoApariencia,
} from "../../shared/src/apariencia.js";

export type { AparienciaAvatar, ResultadoApariencia };

/**
 * Representa un objeto obtenido o desbloqueado por el jugador en las salas
 * temáticas para almacenarlo dentro de su inventario persistente.
 */
export interface ItemInventario {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
}

/**
 * Almacena los puntajes históricos acumulados por el jugador en cada
 * minijuego de desarrollo sustentable del metaverso.
 */
export type RegistroPuntajes = Readonly<Record<string, number>>;

/**
 * Agrupa el estado jugable de un estudiante (avatar, inventario, monedas y
 * puntajes) que se guarda y recupera desde la base de datos SQLite.
 */
export interface DatosPerfil {
  readonly avatar: AparienciaAvatar;
  readonly inventario: readonly ItemInventario[];
  readonly monedas: number;
  readonly puntajes: RegistroPuntajes;
}

/**
 * Representa un registro de la tabla usuarios con las credenciales usadas
 * por el servidor para validar el inicio de sesión.
 */
export interface UsuarioPersistido {
  readonly id: number;
  readonly nombreUsuario: string;
  readonly claveHash: string;
  readonly creadoEn: string;
}

/**
 * Representa el perfil completo asociado a un usuario registrado en el
 * metaverso UCAB Guayana tras leerlo desde SQLite.
 */
export interface PerfilPersistido extends DatosPerfil {
  readonly usuarioId: number;
  readonly actualizadoEn: string;
}

/** Registro persistido de entrada y salida de un estudiante en una sala. */
export interface ActividadSalaPersistida {
  readonly id: number;
  readonly usuarioId: number;
  readonly salaId: string;
  readonly entradaEn: string;
  readonly salidaEn: string | null;
  readonly duracionMs: number | null;
}

/**
 * Define el contrato público de persistencia que el servidor y el módulo de
 * cuentas utilizan para administrar usuarios y perfiles.
 */
export interface RepositorioPersistencia {
  crearUsuario(nombreUsuario: string, claveHash: string): UsuarioPersistido;
  consultarUsuarioPorNombre(nombreUsuario: string): UsuarioPersistido | null;
  consultarUsuarioPorId(usuarioId: number): UsuarioPersistido | null;
  guardarPerfil(usuarioId: number, perfil: DatosPerfil): PerfilPersistido;
  recuperarPerfil(usuarioId: number): PerfilPersistido | null;
  guardarApariencia(usuarioId: number, entrada: unknown): ResultadoApariencia;
  recuperarApariencia(usuarioId: number): ResultadoApariencia;
  registrarEntradaSala(usuarioId: number, salaId: string, entradaEn: string): number;
  registrarSalidaSala(actividadId: number, salidaEn: string, duracionMs: number): ActividadSalaPersistida;
  consultarActividadesPorUsuario(usuarioId: number): readonly ActividadSalaPersistida[];
  cerrar(): void;
}

/**
 * Contiene las sentencias SQL con columnas en snake_case que inicializan
 * las tablas de usuarios y perfiles e impiden nombres duplicados.
 */
const sqlInicializacionTablas = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_usuario TEXT NOT NULL UNIQUE COLLATE NOCASE,
    clave_hash TEXT NOT NULL,
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS perfiles (
    usuario_id INTEGER PRIMARY KEY,
    avatar_json TEXT NOT NULL,
    inventario_json TEXT NOT NULL,
    monedas INTEGER NOT NULL DEFAULT 0,
    puntajes_json TEXT NOT NULL,
    actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS actividad_salas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    sala_id TEXT NOT NULL,
    entrada_en TEXT NOT NULL,
    salida_en TEXT,
    duracion_ms INTEGER,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CHECK (duracion_ms IS NULL OR duracion_ms >= 0),
    CHECK (
      (salida_en IS NULL AND duracion_ms IS NULL) OR
      (salida_en IS NOT NULL AND duracion_ms IS NOT NULL)
    )
  );
  CREATE INDEX IF NOT EXISTS idx_actividad_salas_usuario_id
    ON actividad_salas(usuario_id, id);
`;

/**
 * Envuelve una operación de escritura en una transacción SQLite atómica
 * para asegurar consistencia en altas de usuarios y acreditación de monedas.
 */
function ejecutarEnTransaccion<T>(
  baseDatos: DatabaseSync,
  operacion: () => T,
): T {
  baseDatos.exec("BEGIN IMMEDIATE");
  try {
    const resultado = operacion();
    baseDatos.exec("COMMIT");
    return resultado;
  } catch (error) {
    baseDatos.exec("ROLLBACK");
    throw error;
  }
}

/**
 * Convierte una fila cruda de la tabla usuarios en una estructura tipada
 * con propiedades en camelCase para el servidor.
 */
function mapearUsuario(fila: Record<string, unknown>): UsuarioPersistido {
  return {
    id: Number(fila["id"]),
    nombreUsuario: String(fila["nombre_usuario"]),
    claveHash: String(fila["clave_hash"]),
    creadoEn: String(fila["creado_en"]),
  };
}

/** Convierte una fila SQLite en un registro de actividad tipado. */
function mapearActividadSala(fila: Record<string, unknown>): ActividadSalaPersistida {
  const salida = fila["salida_en"];
  const duracion = fila["duracion_ms"];
  return {
    id: Number(fila["id"]),
    usuarioId: Number(fila["usuario_id"]),
    salaId: String(fila["sala_id"]),
    entradaEn: String(fila["entrada_en"]),
    salidaEn: salida === null || salida === undefined ? null : String(salida),
    duracionMs: duracion === null || duracion === undefined ? null : Number(duracion),
  };
}

/**
 * Abre la conexión SQLite indicada, inicializa las tablas requeridas y
 * devuelve las operaciones tipadas de usuarios y perfiles del metaverso.
 */
export function abrirPersistencia(
  rutaBaseDatos: string,
): RepositorioPersistencia {
  const baseDatos = new DatabaseSync(rutaBaseDatos);
  baseDatos.exec(sqlInicializacionTablas);

  const insertarUsuarioStmt = baseDatos.prepare(
    "INSERT INTO usuarios (nombre_usuario, clave_hash) VALUES (?, ?)",
  );
  const insertarPerfilStmt = baseDatos.prepare(
    `INSERT INTO perfiles (usuario_id, avatar_json, inventario_json, monedas, puntajes_json)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const buscarPorNombreStmt = baseDatos.prepare(
    "SELECT id, nombre_usuario, clave_hash, creado_en FROM usuarios WHERE nombre_usuario = ?",
  );
  const buscarPorIdStmt = baseDatos.prepare(
    "SELECT id, nombre_usuario, clave_hash, creado_en FROM usuarios WHERE id = ?",
  );
  const actualizarPerfilStmt = baseDatos.prepare(
    `UPDATE perfiles
     SET avatar_json = ?, inventario_json = ?, monedas = ?, puntajes_json = ?,
         actualizado_en = CURRENT_TIMESTAMP
     WHERE usuario_id = ?`,
  );
  const buscarPerfilStmt = baseDatos.prepare(
    `SELECT usuario_id, avatar_json, inventario_json, monedas, puntajes_json, actualizado_en
     FROM perfiles WHERE usuario_id = ?`,
  );
  const actualizarAparienciaStmt = baseDatos.prepare(
    `UPDATE perfiles
     SET avatar_json = ?, actualizado_en = CURRENT_TIMESTAMP
     WHERE usuario_id = ?`,
  );
  const buscarAparienciaStmt = baseDatos.prepare(
    "SELECT avatar_json FROM perfiles WHERE usuario_id = ?",
  );
  const insertarActividadSalaStmt = baseDatos.prepare(
    "INSERT INTO actividad_salas (usuario_id, sala_id, entrada_en) VALUES (?, ?, ?)",
  );
  const finalizarActividadSalaStmt = baseDatos.prepare(
    `UPDATE actividad_salas SET salida_en = ?, duracion_ms = ?
     WHERE id = ? AND salida_en IS NULL`,
  );
  const buscarActividadSalaPorIdStmt = baseDatos.prepare(
    `SELECT id, usuario_id, sala_id, entrada_en, salida_en, duracion_ms
     FROM actividad_salas WHERE id = ?`,
  );
  const buscarActividadesUsuarioStmt = baseDatos.prepare(
    `SELECT id, usuario_id, sala_id, entrada_en, salida_en, duracion_ms
     FROM actividad_salas WHERE usuario_id = ? ORDER BY id`,
  );

  /**
   * Consulta un usuario registrado a partir de su identificador numérico
   * para validar sesiones activas dentro del servidor.
   */
  function consultarUsuarioPorId(usuarioId: number): UsuarioPersistido | null {
    const fila = buscarPorIdStmt.get(usuarioId);
    return fila === undefined ? null : mapearUsuario(fila);
  }

  /**
   * Consulta un usuario por su nombre sin distinguir mayúsculas para
   * autenticar el acceso o detectar registros duplicados.
   */
  function consultarUsuarioPorNombre(nombreUsuario: string): UsuarioPersistido | null {
    const fila = buscarPorNombreStmt.get(nombreUsuario.trim());
    return fila === undefined ? null : mapearUsuario(fila);
  }

  /**
   * Recupera el avatar, inventario, monedas y puntajes de un estudiante
   * almacenados en la tabla perfiles.
   */
  function recuperarPerfil(usuarioId: number): PerfilPersistido | null {
    const fila = buscarPerfilStmt.get(usuarioId);
    if (fila === undefined) return null;
    return {
      usuarioId: Number(fila["usuario_id"]),
      avatar: JSON.parse(String(fila["avatar_json"])) as AparienciaAvatar,
      inventario: JSON.parse(String(fila["inventario_json"])) as ItemInventario[],
      monedas: Number(fila["monedas"]),
      puntajes: JSON.parse(String(fila["puntajes_json"])) as RegistroPuntajes,
      actualizadoEn: String(fila["actualizado_en"]),
    };
  }

  /**
   * Registra un nuevo usuario junto con su perfil inicial dentro de una
   * transacción, rechazando nombres vacíos o duplicados.
   */
  function crearUsuario(nombreUsuario: string, claveHash: string): UsuarioPersistido {
    const nombreLimpio = nombreUsuario.trim();
    if (nombreLimpio.length === 0 || claveHash.trim().length === 0) {
      throw new Error("El nombre de usuario y la clave no pueden estar vacíos.");
    }
    return ejecutarEnTransaccion(baseDatos, () => {
      if (consultarUsuarioPorNombre(nombreLimpio) !== null) {
        throw new Error(`El usuario "${nombreLimpio}" ya existe.`);
      }
      const resultado = insertarUsuarioStmt.run(nombreLimpio, claveHash);
      const nuevoId = Number(resultado.lastInsertRowid);
      insertarPerfilStmt.run(
        nuevoId,
        JSON.stringify(aparienciaInicial),
        JSON.stringify([]),
        0,
        JSON.stringify({}),
      );
      const usuarioCreado = consultarUsuarioPorId(nuevoId);
      if (usuarioCreado === null) {
        throw new Error("No se pudo recuperar el usuario recién creado.");
      }
      return usuarioCreado;
    });
  }

  /**
   * Guarda de forma atómica el avatar, inventario, monedas y puntajes de
   * un usuario existente en la base de datos.
   */
  function guardarPerfil(usuarioId: number, perfil: DatosPerfil): PerfilPersistido {
    if (!Number.isFinite(perfil.monedas) || perfil.monedas < 0) {
      throw new Error("La cantidad de monedas del perfil no es válida.");
    }
    return ejecutarEnTransaccion(baseDatos, () => {
      const resultado = actualizarPerfilStmt.run(
        JSON.stringify(perfil.avatar),
        JSON.stringify(perfil.inventario),
        Math.floor(perfil.monedas),
        JSON.stringify(perfil.puntajes),
        usuarioId,
      );
      if (Number(resultado.changes) === 0) {
        throw new Error(`No existe un perfil para el usuario ${usuarioId}.`);
      }
      const perfilActualizado = recuperarPerfil(usuarioId);
      if (perfilActualizado === null) {
        throw new Error("No se pudo recuperar el perfil guardado.");
      }
      return perfilActualizado;
    });
  }

  /**
   * Sustituye solo el color, la ropa y el accesorio de un perfil ya creado.
   * Inventario, monedas y puntajes no entran en esta escritura.
   */
  function guardarApariencia(usuarioId: number, entrada: unknown): ResultadoApariencia {
    const validada = validarApariencia(entrada);
    if (!validada.ok) return validada;
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      return { ok: false, error: "perfilInexistente" };
    }
    const resultado = actualizarAparienciaStmt.run(
      JSON.stringify(validada.apariencia),
      usuarioId,
    );
    if (Number(resultado.changes) === 0) {
      return { ok: false, error: "perfilInexistente" };
    }
    return validada;
  }

  /**
   * Lee la apariencia guardada en el perfil y la vuelve a validar, sin abrir
   * el inventario, las monedas ni los puntajes.
   */
  function recuperarApariencia(usuarioId: number): ResultadoApariencia {
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      return { ok: false, error: "perfilInexistente" };
    }
    const fila = buscarAparienciaStmt.get(usuarioId);
    if (fila === undefined) {
      return { ok: false, error: "perfilInexistente" };
    }
    let parseado: unknown;
    try {
      parseado = JSON.parse(String(fila["avatar_json"]));
    } catch {
      return { ok: false, error: "aparienciaInvalida" };
    }
    return validarApariencia(parseado);
  }

  /** Abre un tramo de actividad para un usuario y una sala existentes. */
  function registrarEntradaSala(usuarioId: number, salaId: string, entradaEn: string): number {
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0 ||
        !salaId.trim() || !Number.isFinite(Date.parse(entradaEn))) {
      throw new Error("Los datos de entrada a la sala no son validos.");
    }
    const resultado = insertarActividadSalaStmt.run(usuarioId, salaId, entradaEn);
    return Number(resultado.lastInsertRowid);
  }

  /** Finaliza una sola vez el tramo abierto y devuelve el registro actualizado. */
  function registrarSalidaSala(
    actividadId: number,
    salidaEn: string,
    duracionMs: number,
  ): ActividadSalaPersistida {
    if (!Number.isSafeInteger(actividadId) || actividadId <= 0 ||
        !Number.isFinite(Date.parse(salidaEn)) ||
        !Number.isSafeInteger(duracionMs) || duracionMs < 0) {
      throw new Error("Los datos de salida de la actividad no son validos.");
    }
    const resultado = finalizarActividadSalaStmt.run(salidaEn, duracionMs, actividadId);
    if (Number(resultado.changes) === 0) {
      throw new Error("La actividad no existe o ya fue finalizada.");
    }
    const fila = buscarActividadSalaPorIdStmt.get(actividadId);
    if (fila === undefined) throw new Error("No se pudo recuperar la actividad finalizada.");
    return mapearActividadSala(fila);
  }

  /** Consulta unicamente la actividad del usuario solicitado. */
  function consultarActividadesPorUsuario(usuarioId: number): readonly ActividadSalaPersistida[] {
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      throw new Error("El identificador del usuario no es valido.");
    }
    return buscarActividadesUsuarioStmt.all(usuarioId).map(mapearActividadSala);
  }

  return {
    crearUsuario,
    consultarUsuarioPorNombre,
    consultarUsuarioPorId,
    guardarPerfil,
    recuperarPerfil,
    guardarApariencia,
    recuperarApariencia,
    registrarEntradaSala,
    registrarSalidaSala,
    consultarActividadesPorUsuario,
    cerrar: () => baseDatos.close(),
  };
}
