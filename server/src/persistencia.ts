import { DatabaseSync } from "node:sqlite";

/**
 * Define los colores y accesorios visuales del avatar del estudiante dentro
 * del campus virtual para conservar su apariencia entre sesiones.
 */
export interface AspectoAvatar {
  readonly colorPiel: string;
  readonly colorCamisa: string;
  readonly colorPantalon: string;
  readonly accesorio: string;
}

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
  readonly avatar: AspectoAvatar;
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
  cerrar(): void;
}

/**
 * Establece la apariencia predeterminada asignada a todo avatar nuevo al
 * registrarse en el metaverso antes de personalizar su vestimenta.
 */
const avatarInicial: AspectoAvatar = {
  colorPiel: "#f1c27d",
  colorCamisa: "#1d4ed8",
  colorPantalon: "#1e293b",
  accesorio: "ninguno",
};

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
      avatar: JSON.parse(String(fila["avatar_json"])) as AspectoAvatar,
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
        JSON.stringify(avatarInicial),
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

  return {
    crearUsuario,
    consultarUsuarioPorNombre,
    consultarUsuarioPorId,
    guardarPerfil,
    recuperarPerfil,
    cerrar: () => baseDatos.close(),
  };
}
