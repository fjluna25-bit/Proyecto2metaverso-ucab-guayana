# Proyecto2metaverso-ucab-guayana

Metaverso del campus UCAB Guayana. Asignatura: Tópicos Especiales de Programación, NRC 15591.

Esta configuración cubre `shared`, `client` y `server` con TypeScript estricto. El servidor registra estudiantes, dibuja las dos salas asignadas y atiende HTTP y WebSocket en el mismo proceso.

## Equipo

- Nadim Naser Nasser
- Fabio Gorgone
- Fredery Luna
- Andrés Chavarri

[Informe técnico del proyecto](docs/Informe_Tecnico_Metaverso_UCAB_Guayana.docx)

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
Despliegue de prueba
Entorno acordado con el equipo: Railway (plan Free con volumen persistente de 0.5 GB, costo $0).
URL pública de prueba:
https://proyecto2metaverso-ucab-guayana-production.up.railway.app
Persistencia SQLite:
La base de datos vive en datos/campus.sqlite dentro del directorio de trabajo (/app/datos/campus.sqlite en el contenedor, respaldado por un volumen persistente montado en /app/datos).
Compilación y arranque en el entorno:
- Compilación: npm install --include=dev && npx tsc -p tsconfig.json --noEmit false --outDir dist
- Arranque: node dist/server/src/servidor.js (puerto 8080, variable RAILWAY_DEPLOYMENT_OVERLAP_SECONDS=0)
Verificación de HTTP y WebSocket:
- Salud HTTP: GET https://proyecto2metaverso-ucab-guayana-production.up.railway.app/salud
- Cuentas y perfil: POST /registro, POST /sesion y POST /perfil
- Tiempo real: WebSocket en wss://proyecto2metaverso-ucab-guayana-production.up.railway.app/campus
Cómo reiniciar el servicio:
En el panel de Railway, abrir el servicio Proyecto2metaverso-ucab-guayana, entrar a la pestaña Despliegues, abrir el menú de opciones (⋮) del despliegue activo y seleccionar Reiniciar. Al volver a estar en línea, los usuarios y perfiles registrados permanecen disponibles en /app/datos/campus.sqlite.