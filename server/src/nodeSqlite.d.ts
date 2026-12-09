/**
 * Declara los tipos mínimos del módulo nativo node:sqlite de Node.js para
 * compilar el servidor en TypeScript estricto sin instalar paquetes externos.
 */
declare module "node:sqlite" {
  /**
   * Representa los tipos primitivos aceptados como parámetros en sentencias
   * SQL preparadas dentro de SQLite.
   */
  export type ValorSql = string | number | bigint | Uint8Array | null;

  /**
   * Describe el resumen devuelto por SQLite tras ejecutar una sentencia de
   * inserción, actualización o eliminación.
   */
  export interface ResultadoEjecucionSql {
    readonly changes: number | bigint;
    readonly lastInsertRowid: number | bigint;
  }

  /**
   * Representa una consulta SQL preparada para ejecutarse de forma síncrona
   * con parámetros vinculados.
   */
  export interface StatementSync {
    get(...parametros: readonly ValorSql[]): Record<string, unknown> | undefined;
    all(...parametros: readonly ValorSql[]): Record<string, unknown>[];
    run(...parametros: readonly ValorSql[]): ResultadoEjecucionSql;
  }

  /**
   * Proporciona acceso síncrono a una base de datos SQLite embebida usando el
   * motor integrado en Node.js.
   */
  export class DatabaseSync {
    constructor(rutaBaseDatos: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
