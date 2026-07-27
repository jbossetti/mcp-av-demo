# Avalian · MCP Apps

Demo portable de **MCP Apps** con el branding de Avalian: dos tools que devuelven
componentes de interfaz renderizados por el host (Claude).

| Tool | Qué hace |
| --- | --- |
| `solicitar-reintegro` | Formulario para adjuntar comprobantes y enviar una solicitud de reintegro. Al enviar muestra la pantalla de **¡Enviado correctamente!** con el número de trámite. |
| `buscar-prestadores` | Listado de prestadores de la cartilla, filtrable por especialidad y localidad. |

Hay además un tool privado, `registrar-reintegro`, que sólo puede invocar la interfaz
(`visibility: ["app"]`): valida los adjuntos y genera el número de trámite en el servidor.

## Identidad visual

- Verde institucional `#00976B`, verde lima `#8ADC64`, fondo blanco.
- El isotipo (montaña con la onda en la base) se dibuja como SVG inline en
  [src/brand.ts](src/brand.ts); los tokens de color, tipografía y sombra viven en
  [src/brand.css](src/brand.css).
- Tipografías Outfit (títulos) y Figtree (texto) embebidas en base64 dentro de
  [src/fonts.css](src/fonts.css): cada recurso `ui://avalian/*.html` queda autocontenido y
  no hace ningún pedido externo desde el iframe del host.
- La UI mantiene siempre el fondo blanco de marca; del host sólo se adoptan los
  márgenes seguros (`safeAreaInsets`).

## Datos de demostración

- Especialidades: Traumatología, Cardiología, Pediatría.
- Localidades: Rosario, Santa Fe, Córdoba.
- 18 prestadores ficticios (2 por especialidad y localidad).

La búsqueda tolera lo que escriba el usuario: `traumatólogos`, `cardiologos`,
`médico de niños`, `cba` o `huesos` resuelven a la especialidad y localidad correctas.
Si se pide algo que no está en la cartilla (por ejemplo dermatología o Mendoza), el
servidor lo informa y la interfaz muestra un aviso con las opciones disponibles.

> Es una demostración: los archivos adjuntos no se almacenan ni se transmiten; se envía
> sólo su nombre, tamaño y tipo.

## Ejecutar localmente

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run build
npm start
```

Endpoint MCP:

```text
http://localhost:3001/mcp
```

Vistas previas sin host MCP (usan datos de ejemplo embebidos):

```text
http://localhost:3001/preview/reintegro
http://localhost:3001/preview/prestadores
```

## Probar con el basic-host oficial

En otra carpeta:

```bash
git clone https://github.com/modelcontextprotocol/ext-apps.git
cd ext-apps
npm install
SERVERS='["http://localhost:3001/mcp"]' npm start
```

Abrí `http://localhost:8080`, elegí `solicitar-reintegro` o `buscar-prestadores` y
ejecutá el tool.

## Deploy con Docker

```bash
docker build -t avalian-mcp-apps .
docker run --rm -p 3001:3001 avalian-mcp-apps
```

El Dockerfile se puede desplegar en Railway, Render, Fly.io, Cloud Run o ECS. El
servicio debe quedar públicamente accesible por HTTPS.

## Conectarlo a Claude

1. Desplegá el proyecto con HTTPS.
2. En Claude abrí **Customize / Connectors**.
3. Elegí **Add custom connector**.
4. Pegá `https://tu-dominio.example/mcp`.
5. Para esta demo, seleccioná conexión sin autenticación si Claude ofrece esa opción.
6. En un chat, activá el conector y probá:

```text
Quiero pedir un reintegro por una consulta con el traumatólogo.
Mostrame los traumatólogos que tengo en mi cartilla en Rosario.
```

## Estructura

```text
.
├── main.ts               # servidor HTTP/stdio y rutas de vista previa
├── server.ts             # tools, datos de demo y recursos MCP App
├── reintegro.html        # entrada de la UI de reintegros
├── prestadores.html      # entrada de la UI de cartilla
├── src/
│   ├── brand.ts          # isotipo SVG y utilidades compartidas
│   ├── brand.css         # tokens de marca Avalian
│   ├── fonts.css         # Outfit y Figtree embebidas (woff2 en base64)
│   ├── reintegro.ts/.css # formulario de adjuntos y confirmación
│   └── prestadores.ts/.css # listado filtrable de prestadores
├── Dockerfile
└── render.yaml
```

Cada entrada HTML se empaqueta por separado con `vite-plugin-singlefile`, de modo que
cada recurso `ui://avalian/*.html` viaja como un único archivo autocontenido.

## Solución de problemas

### `outputSchema` no acepta `z.object(...)`

Esta versión usa `@modelcontextprotocol/ext-apps` 1.7.4 con el SDK MCP 1.29.0. Los
helpers del servidor delegan en la API Zod del SDK 1.x, por lo que los schemas de salida
se pasan como shapes:

```ts
outputSchema: PrestadoresOutputSchema.shape
```

### `Cannot find module dist/main.js`

`dist/main.js` se genera recién cuando `npm run build` termina correctamente:

```bash
rm -rf dist
npm run build
npm start
```

### La interfaz queda en "Conectando…"

El host tiene que reenviar el resultado del tool al iframe. La UI lee primero
`structuredContent` y, como respaldo, un JSON marcado dentro de `content`
(`AVALIAN_REINTEGRO_DATA:`, `AVALIAN_TRAMITE_DATA:`, `AVALIAN_PRESTADORES_DATA:`).

## Compatibilidad con Claude

Ambas interfaces leen primero `structuredContent` y caen al payload marcado dentro de
`content` cuando el host no lo reenvía al iframe.
