# Proyecto2metaverso-ucab-guayana

Metaverso del campus UCAB Guayana. Asignatura: Tópicos Especiales de Programación, NRC 15591.

Esta configuración cubre `shared`, `client` y `server` con TypeScript estricto. No implementa el servidor ni las salas.

## Requisitos

Node.js 22.18 o superior. Las pruebas de TypeScript se ejecutan con `node --test`, incluido en esa versión. No hace falta otro ejecutor.

## Dependencias

Hay una sola dependencia de desarrollo:

- `typescript` 7.0.2, licencia Apache-2.0, gratuita. Sirve para comprobar tipos con `tsc --noEmit`. No forma parte del metaverso en ejecución.

No se incorporaron Phaser, PixiJS, Express, SQLite ni un runner de pruebas. Esas piezas pertenecen a otras tareas. `@types/node` queda pendiente hasta que el servidor, o una prueba, importe APIs de Node. Mientras tanto `types` está vacío y el chequeo no arrastra tipos globales de más.

## Instalación

Desde la raíz del repositorio, con la red disponible:

```bash
npm install
```

## Comandos

Comprobar los tipos de `shared`, `client` y `server`:

```bash
npm run comprobarTipos
```

Ejecutar las pruebas `*.test.ts` de esas tres carpetas:

```bash
npm test
```

Si todavía no hay archivos de prueba, el comando termina sin fallos. Los archivos nuevos que coincidan con el patrón se ejecutan solos.

Los imports relativos usan la extensión `.js`. `NodeNext` es la resolución con la que Node y el navegador cargan los módulos, y el compilador no genera JavaScript: solo informa errores de tipos.
