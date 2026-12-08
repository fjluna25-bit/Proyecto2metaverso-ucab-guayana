# Proyecto2metaverso-ucab-guayana

Metaverso del campus UCAB Guayana. Asignatura: Tópicos Especiales de Programación, NRC 15591.

Esta configuración cubre `shared`, `client` y `server` con TypeScript estricto. El servidor registra estudiantes, dibuja las dos salas asignadas y atiende HTTP y WebSocket en el mismo proceso.

## Requisitos

Node.js 22.18 o superior. Las pruebas de TypeScript se ejecutan con `node --test`, incluido en esa versión. No hace falta otro ejecutor.

## Dependencias

Hay una sola dependencia de desarrollo:

- `typescript` 7.0.2, licencia Apache-2.0, gratuita. Sirve para comprobar tipos con `tsc --noEmit`. No forma parte del metaverso en ejecución.

No se incorporaron Phaser, PixiJS, Express, el paquete `ws` ni un runner de pruebas. HTTP sale de `node:http`. El WebSocket comparte ese proceso: el navegador pide el cambio de protocolo y el servidor contesta el apretón de manos. Las cuentas usan la persistencia SQLite de `server/src/persistencia.ts` (`node:sqlite`) y la contraseña solo se guarda como hash scrypt de `node:crypto`. Esas APIs vienen con Node.js 22.18 o superior, así que no suman paquetes ni licencias. `@types/node` no se instaló: SQLite está declarado en `server/src/nodeSqlite.d.ts` y el resto del servidor en `server/src/tiposNodo.d.ts`.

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

Compilar y ejecutar las pruebas:

```bash
npm test
```

Levantar el campus en el puerto 8080:

```bash
npm run servidor
```

`POST /registro` crea la cuenta en la tabla `usuarios` y el perfil inicial. El socket está en `/campus`. Las medidas de las salas viven en `shared/src/dimensionesSalas.ts` y el contrato de mensajes en `shared/src/contratoServidor.ts`.

Los imports relativos usan la extensión `.js`. `NodeNext` es la resolución con la que el compilador revisa los tipos, y `npm test` emite el JavaScript en `dist` para ejecutarlo.
