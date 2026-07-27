import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type {
  CallToolResult,
  ReadResourceResult
} from "@modelcontextprotocol/sdk/types.js";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const DIST_DIR = import.meta.filename.endsWith(".ts")
  ? path.join(import.meta.dirname, "dist")
  : import.meta.dirname;

export const REINTEGRO_URI = "ui://avalian/reintegro.html";
export const PRESTADORES_URI = "ui://avalian/prestadores.html";

const REINTEGRO_MARKER = "AVALIAN_REINTEGRO_DATA:";
const TRAMITE_MARKER = "AVALIAN_TRAMITE_DATA:";
const PRESTADORES_MARKER = "AVALIAN_PRESTADORES_DATA:";

/* -------------------------------------------------------------------------- */
/* Datos de demostración                                                       */
/* -------------------------------------------------------------------------- */

const TIPOS_COMPROBANTE = [
  "Consulta médica",
  "Estudios y prácticas",
  "Farmacia",
  "Odontología",
  "Óptica",
  "Kinesiología",
  "Salud mental"
];

const REQUISITOS = [
  "Factura o ticket a nombre del afiliado titular.",
  "Orden médica o prescripción cuando la práctica lo requiera.",
  "Comprobante de pago (recibo, ticket o transferencia)."
];

const FORMATOS = ["PDF", "JPG", "PNG", "HEIC", "WEBP"];
const TAMANO_MAXIMO_MB = 10;
const PLAZO_HABILES = 15;

const AFILIADO = {
  nombre: "Juan Bossetti",
  credencial: "AV 4410 2287 03",
  plan: "Avalian Integral"
};

type Prestador = {
  id: string;
  nombre: string;
  especialidad: string;
  subespecialidad: string;
  institucion: string;
  direccion: string;
  localidad: string;
  telefono: string;
  planes: string[];
  atencion: string;
  proximoTurno: string;
  copago: string;
  telemedicina: boolean;
};

const ESPECIALIDADES = ["Traumatología", "Cardiología", "Pediatría"];
const LOCALIDADES = ["Rosario", "Santa Fe", "Córdoba"];

const PRESTADORES: Prestador[] = [
  {
    id: "trau-ros-1",
    nombre: "Dra. Carolina Vera",
    especialidad: "Traumatología",
    subespecialidad: "Rodilla y artroscopía",
    institucion: "Sanatorio Parque",
    direccion: "Bv. Oroño 860",
    localidad: "Rosario",
    telefono: "0341 420-7788",
    planes: ["A200", "Integral", "Plus"],
    atencion: "Lun a Vie · 08:00 a 14:00",
    proximoTurno: "Mié 29/07 · 09:20",
    copago: "Sin copago",
    telemedicina: false
  },
  {
    id: "trau-ros-2",
    nombre: "Dr. Martín Iglesias",
    especialidad: "Traumatología",
    subespecialidad: "Columna y cirugía mínimamente invasiva",
    institucion: "Grupo Oroño",
    direccion: "Av. Pellegrini 1750",
    localidad: "Rosario",
    telefono: "0341 425-3010",
    planes: ["Integral", "Plus"],
    atencion: "Mar y Jue · 14:00 a 19:00",
    proximoTurno: "Jue 30/07 · 15:40",
    copago: "Copago $3.200",
    telemedicina: true
  },
  {
    id: "trau-sfe-1",
    nombre: "Dr. Fernando Quiroga",
    especialidad: "Traumatología",
    subespecialidad: "Hombro y codo",
    institucion: "Sanatorio Santa Fe",
    direccion: "Av. Freyre 2350",
    localidad: "Santa Fe",
    telefono: "0342 455-9021",
    planes: ["A200", "Integral"],
    atencion: "Lun, Mié y Vie · 09:00 a 13:00",
    proximoTurno: "Vie 31/07 · 11:00",
    copago: "Sin copago",
    telemedicina: false
  },
  {
    id: "trau-sfe-2",
    nombre: "Dra. Sofía Ledesma",
    especialidad: "Traumatología",
    subespecialidad: "Traumatología infantil",
    institucion: "Clínica de Niños Santa Fe",
    direccion: "25 de Mayo 3120",
    localidad: "Santa Fe",
    telefono: "0342 456-1188",
    planes: ["Integral", "Plus"],
    atencion: "Lun a Jue · 15:00 a 20:00",
    proximoTurno: "Lun 03/08 · 16:10",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "trau-cba-1",
    nombre: "Dr. Ignacio Ferreyra",
    especialidad: "Traumatología",
    subespecialidad: "Pie y tobillo",
    institucion: "Sanatorio Allende",
    direccion: "Obispo Oro 42",
    localidad: "Córdoba",
    telefono: "0351 426-9900",
    planes: ["Integral", "Plus"],
    atencion: "Mar a Sáb · 08:30 a 13:30",
    proximoTurno: "Mar 28/07 · 10:05",
    copago: "Copago $2.800",
    telemedicina: false
  },
  {
    id: "trau-cba-2",
    nombre: "Dra. Valeria Ortiz",
    especialidad: "Traumatología",
    subespecialidad: "Medicina deportiva",
    institucion: "Centro Médico Avalian Córdoba",
    direccion: "Av. Hipólito Yrigoyen 380",
    localidad: "Córdoba",
    telefono: "0351 421-4477",
    planes: ["A200", "Integral", "Plus"],
    atencion: "Lun a Vie · 14:00 a 19:00",
    proximoTurno: "Mié 29/07 · 17:30",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "card-ros-1",
    nombre: "Dr. Alejandro Mansilla",
    especialidad: "Cardiología",
    subespecialidad: "Cardiología clínica",
    institucion: "Sanatorio Británico",
    direccion: "Paraguay 40",
    localidad: "Rosario",
    telefono: "0341 430-2020",
    planes: ["A200", "Integral", "Plus"],
    atencion: "Lun a Vie · 08:00 a 13:00",
    proximoTurno: "Mar 28/07 · 08:40",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "card-ros-2",
    nombre: "Dra. Lucía Bermúdez",
    especialidad: "Cardiología",
    subespecialidad: "Ecocardiografía y Doppler",
    institucion: "Instituto Cardiovascular Rosario",
    direccion: "Córdoba 2255",
    localidad: "Rosario",
    telefono: "0341 448-7654",
    planes: ["Integral", "Plus"],
    atencion: "Mié y Vie · 14:00 a 18:00",
    proximoTurno: "Vie 31/07 · 14:20",
    copago: "Copago $4.100",
    telemedicina: false
  },
  {
    id: "card-sfe-1",
    nombre: "Dr. Ramiro Sánchez",
    especialidad: "Cardiología",
    subespecialidad: "Arritmias y electrofisiología",
    institucion: "Sanatorio Santa Fe",
    direccion: "Bv. Gálvez 1180",
    localidad: "Santa Fe",
    telefono: "0342 458-3344",
    planes: ["Integral", "Plus"],
    atencion: "Lun, Mar y Jue · 09:00 a 14:00",
    proximoTurno: "Jue 30/07 · 12:15",
    copago: "Sin copago",
    telemedicina: false
  },
  {
    id: "card-sfe-2",
    nombre: "Dra. Marina Duarte",
    especialidad: "Cardiología",
    subespecialidad: "Hipertensión arterial",
    institucion: "Centro Médico Avalian Santa Fe",
    direccion: "San Martín 2255",
    localidad: "Santa Fe",
    telefono: "0342 459-6600",
    planes: ["A200", "Integral"],
    atencion: "Lun a Vie · 15:00 a 19:30",
    proximoTurno: "Lun 03/08 · 15:00",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "card-cba-1",
    nombre: "Dr. Esteban Roldán",
    especialidad: "Cardiología",
    subespecialidad: "Rehabilitación cardiovascular",
    institucion: "Hospital Privado Universitario",
    direccion: "Naciones Unidas 346",
    localidad: "Córdoba",
    telefono: "0351 468-8200",
    planes: ["Integral", "Plus"],
    atencion: "Mar a Vie · 08:00 a 12:30",
    proximoTurno: "Mié 29/07 · 09:00",
    copago: "Copago $3.900",
    telemedicina: false
  },
  {
    id: "card-cba-2",
    nombre: "Dra. Paula Genta",
    especialidad: "Cardiología",
    subespecialidad: "Cardiología clínica",
    institucion: "Sanatorio Allende Nueva Córdoba",
    direccion: "Independencia 757",
    localidad: "Córdoba",
    telefono: "0351 426-1010",
    planes: ["A200", "Integral", "Plus"],
    atencion: "Lun a Jue · 16:00 a 20:00",
    proximoTurno: "Mar 28/07 · 18:45",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "pedi-ros-1",
    nombre: "Dra. Julieta Ricci",
    especialidad: "Pediatría",
    subespecialidad: "Pediatría general",
    institucion: "Centro Médico Avalian Rosario",
    direccion: "Santa Fe 1470",
    localidad: "Rosario",
    telefono: "0341 411-9000",
    planes: ["A200", "Integral", "Plus"],
    atencion: "Lun a Sáb · 08:00 a 14:00",
    proximoTurno: "Hoy · 12:30",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "pedi-ros-2",
    nombre: "Dr. Nicolás Ayala",
    especialidad: "Pediatría",
    subespecialidad: "Neumonología infantil",
    institucion: "Sanatorio de Niños",
    direccion: "Alvear 863",
    localidad: "Rosario",
    telefono: "0341 425-8080",
    planes: ["Integral", "Plus"],
    atencion: "Lun, Mié y Vie · 15:00 a 19:00",
    proximoTurno: "Mié 29/07 · 16:00",
    copago: "Copago $2.500",
    telemedicina: false
  },
  {
    id: "pedi-sfe-1",
    nombre: "Dra. Camila Peralta",
    especialidad: "Pediatría",
    subespecialidad: "Pediatría general",
    institucion: "Clínica de Niños Santa Fe",
    direccion: "25 de Mayo 3120",
    localidad: "Santa Fe",
    telefono: "0342 456-1190",
    planes: ["A200", "Integral", "Plus"],
    atencion: "Lun a Vie · 08:30 a 13:00",
    proximoTurno: "Mar 28/07 · 09:10",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "pedi-sfe-2",
    nombre: "Dr. Hernán Villalba",
    especialidad: "Pediatría",
    subespecialidad: "Gastroenterología infantil",
    institucion: "Sanatorio Santa Fe",
    direccion: "Av. Freyre 2350",
    localidad: "Santa Fe",
    telefono: "0342 455-9044",
    planes: ["Integral", "Plus"],
    atencion: "Mar y Jue · 14:30 a 18:30",
    proximoTurno: "Jue 30/07 · 15:00",
    copago: "Copago $3.000",
    telemedicina: false
  },
  {
    id: "pedi-cba-1",
    nombre: "Dra. Agustina Moyano",
    especialidad: "Pediatría",
    subespecialidad: "Pediatría general",
    institucion: "Nueva Clínica del Sol",
    direccion: "Av. Colón 1234",
    localidad: "Córdoba",
    telefono: "0351 489-2211",
    planes: ["A200", "Integral"],
    atencion: "Lun a Vie · 09:00 a 14:00",
    proximoTurno: "Mié 29/07 · 10:40",
    copago: "Sin copago",
    telemedicina: true
  },
  {
    id: "pedi-cba-2",
    nombre: "Dr. Tomás Bregante",
    especialidad: "Pediatría",
    subespecialidad: "Neonatología y seguimiento",
    institucion: "Hospital Privado Universitario",
    direccion: "Naciones Unidas 346",
    localidad: "Córdoba",
    telefono: "0351 468-8255",
    planes: ["Integral", "Plus"],
    atencion: "Lun a Jue · 15:00 a 19:00",
    proximoTurno: "Lun 03/08 · 17:20",
    copago: "Sin copago",
    telemedicina: false
  }
];

/* -------------------------------------------------------------------------- */
/* Búsqueda tolerante (el modelo manda "traumatólogos", "niños", "cba", etc.)   */
/* -------------------------------------------------------------------------- */

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const ESPECIALIDAD_ALIASES: Array<[string, string]> = [
  ["huesos", "Traumatología"],
  ["fractura", "Traumatología"],
  ["rodilla", "Traumatología"],
  ["columna", "Traumatología"],
  ["ortoped", "Traumatología"],
  ["esguince", "Traumatología"],
  ["corazon", "Cardiología"],
  ["cardiac", "Cardiología"],
  ["presion", "Cardiología"],
  ["nino", "Pediatría"],
  ["chico", "Pediatría"],
  ["bebe", "Pediatría"],
  ["hijo", "Pediatría"]
];

const LOCALIDAD_ALIASES: Array<[string, string]> = [
  ["cba", "Córdoba"],
  ["sfe", "Santa Fe"],
  ["rosarino", "Rosario"]
];

function words(value: string): string[] {
  return normalize(value)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function resolveFrom(
  catalog: string[],
  aliases: Array<[string, string]>,
  query?: string | null
): string | null {
  if (!query) return null;
  const flat = normalize(query);
  if (!flat) return null;

  for (const option of catalog) {
    if (flat.includes(normalize(option))) return option;
  }

  // Prefijo de 6 letras sobre palabras de 6 o más: alcanza para "traumatólogos"
  // o "cardiologos" sin que "Santa Rosa" o "Rosa" caigan en Santa Fe / Rosario.
  for (const word of words(query)) {
    if (word.length < 6) continue;
    const root = word.slice(0, 6);
    for (const option of catalog) {
      if (normalize(option).startsWith(root)) return option;
    }
  }

  for (const [alias, option] of aliases) {
    if (flat.includes(alias)) return option;
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/* Schemas                                                                     */
/* -------------------------------------------------------------------------- */

const ReintegroOutputSchema = z.object({
  titulo: z.string(),
  subtitulo: z.string(),
  afiliado: z.object({
    nombre: z.string(),
    credencial: z.string(),
    plan: z.string()
  }),
  concepto: z.string(),
  tipoSugerido: z.string(),
  monto: z.number().nullable(),
  tiposComprobante: z.array(z.string()),
  requisitos: z.array(z.string()),
  formatosAceptados: z.array(z.string()),
  tamanoMaximoMb: z.number(),
  plazoHabiles: z.number(),
  demoMode: z.boolean()
});

const ArchivoSchema = z.object({
  nombre: z.string().min(1).max(180),
  tamanoKb: z.number().min(0),
  tipo: z.string().max(120)
});

const TramiteOutputSchema = z.object({
  tramiteId: z.string(),
  estado: z.literal("recibida"),
  titulo: z.string(),
  mensaje: z.string(),
  concepto: z.string(),
  tipo: z.string(),
  monto: z.number().nullable(),
  archivos: z.array(ArchivoSchema),
  recibidoEl: z.string(),
  plazoHabiles: z.number()
});

const PrestadorSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  especialidad: z.string(),
  subespecialidad: z.string(),
  institucion: z.string(),
  direccion: z.string(),
  localidad: z.string(),
  telefono: z.string(),
  planes: z.array(z.string()),
  atencion: z.string(),
  proximoTurno: z.string(),
  copago: z.string(),
  telemedicina: z.boolean()
});

const PrestadoresOutputSchema = z.object({
  titulo: z.string(),
  cartilla: z.string(),
  especialidadConsultada: z.string().nullable(),
  localidadConsultada: z.string().nullable(),
  /** Texto pedido que no existe en la cartilla, para avisarlo en pantalla. */
  especialidadNoDisponible: z.string().nullable(),
  localidadNoDisponible: z.string().nullable(),
  sinCoincidencias: z.boolean(),
  totalEncontrados: z.number(),
  especialidadesDisponibles: z.array(z.string()),
  localidadesDisponibles: z.array(z.string()),
  prestadores: z
    .array(PrestadorSchema)
    .describe(
      "Coincidencias de la consulta. Es la única lista que debés resumirle a la persona."
    ),
  catalogo: z
    .array(PrestadorSchema)
    .describe(
      "Cartilla completa. La usa sólo la interfaz para reajustar filtros; no la enumeres."
    )
});

/* -------------------------------------------------------------------------- */
/* Servidor                                                                    */
/* -------------------------------------------------------------------------- */

export function createServer(): McpServer {
  const server = new McpServer({
    name: "Avalian MCP Apps",
    version: "2.0.0"
  });

  /* --- Tool 1: solicitud de reintegro ------------------------------------ */

  registerAppTool(
    server,
    "solicitar-reintegro",
    {
      title: "Solicitar un reintegro",
      annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        "Abre el formulario de Avalian para pedir un reintegro: permite adjuntar la factura o comprobante y enviar la solicitud. Usá este tool cuando la persona quiera pedir un reintegro o reembolso, presentar una factura, o pregunte cómo enviar un comprobante de un gasto médico.",
      inputSchema: {
        concepto: z
          .string()
          .max(160)
          .optional()
          .describe(
            "Detalle del gasto a reintegrar, por ejemplo 'Consulta con traumatólogo' o 'Kinesiología 10 sesiones'."
          ),
        tipo: z
          .string()
          .max(80)
          .optional()
          .describe(
            `Tipo de comprobante. Opciones: ${TIPOS_COMPROBANTE.join(", ")}.`
          ),
        monto: z
          .number()
          .positive()
          .optional()
          .describe("Monto abonado en pesos, si la persona lo mencionó.")
      },
      outputSchema: ReintegroOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: REINTEGRO_URI
        }
      }
    },
    async ({ concepto, tipo, monto }): Promise<CallToolResult> => {
      const tipoSugerido =
        TIPOS_COMPROBANTE.find(
          (option) => tipo && normalize(option) === normalize(tipo)
        ) ??
        resolveFrom(TIPOS_COMPROBANTE, [], tipo?.trim() || concepto) ??
        TIPOS_COMPROBANTE[0];

      const structuredContent = {
        titulo: "Solicitud de reintegro",
        subtitulo:
          "Adjuntá la factura y el comprobante de pago. Lo revisamos y te avisamos por la app.",
        afiliado: AFILIADO,
        concepto: concepto?.trim() ?? "",
        tipoSugerido,
        monto: monto ?? null,
        tiposComprobante: TIPOS_COMPROBANTE,
        requisitos: REQUISITOS,
        formatosAceptados: FORMATOS,
        tamanoMaximoMb: TAMANO_MAXIMO_MB,
        plazoHabiles: PLAZO_HABILES,
        demoMode: true
      };

      return {
        content: [
          {
            type: "text",
            text: [
              "Abrí el formulario de reintegro de Avalian. La persona puede adjuntar los comprobantes y enviarlos desde ahí.",
              `${REINTEGRO_MARKER}${JSON.stringify(structuredContent)}`
            ].join("\n")
          }
        ],
        structuredContent
      };
    }
  );

  /* --- Tool privada: registra el envío del formulario -------------------- */

  registerAppTool(
    server,
    "registrar-reintegro",
    {
      title: "Registrar la solicitud de reintegro",
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false
      },
      description:
        "Valida los adjuntos de una solicitud de reintegro y genera el número de trámite. La usa la interfaz de Avalian al presionar Enviar.",
      inputSchema: {
        concepto: z.string().max(160).optional(),
        tipo: z.string().max(80).optional(),
        monto: z.number().positive().optional(),
        archivos: z.array(ArchivoSchema).min(1).max(5)
      },
      outputSchema: TramiteOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: REINTEGRO_URI,
          visibility: ["app"]
        }
      }
    },
    async ({ concepto, tipo, monto, archivos }): Promise<CallToolResult> => {
      const excedido = archivos.find(
        (archivo) => archivo.tamanoKb > TAMANO_MAXIMO_MB * 1024
      );

      if (excedido) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `El archivo ${excedido.nombre} supera el máximo de ${TAMANO_MAXIMO_MB} MB.`
            }
          ]
        };
      }

      const tramiteId = `RI-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
      const structuredContent = {
        tramiteId,
        estado: "recibida" as const,
        titulo: "¡Enviado correctamente!",
        mensaje: `Recibimos tu solicitud. La respuesta llega en hasta ${PLAZO_HABILES} días hábiles y te avisamos por la app de Avalian.`,
        concepto: concepto?.trim() || "Reintegro de gasto médico",
        tipo: tipo?.trim() || TIPOS_COMPROBANTE[0],
        monto: monto ?? null,
        archivos,
        recibidoEl: new Date().toISOString(),
        plazoHabiles: PLAZO_HABILES
      };

      return {
        content: [
          {
            type: "text",
            text: [
              `Solicitud de reintegro enviada correctamente. Trámite ${tramiteId} con ${archivos.length} adjunto(s). Plazo estimado: ${PLAZO_HABILES} días hábiles.`,
              `${TRAMITE_MARKER}${JSON.stringify(structuredContent)}`
            ].join("\n")
          }
        ],
        structuredContent
      };
    }
  );

  /* --- Tool 2: prestadores de la cartilla -------------------------------- */

  registerAppTool(
    server,
    "buscar-prestadores",
    {
      title: "Ver prestadores de la cartilla",
      annotations: { readOnlyHint: true, openWorldHint: false },
      description:
        `Muestra el listado visual de prestadores de la cartilla Avalian filtrado por especialidad y localidad. Usá este tool cuando la persona pida ver médicos, profesionales o prestadores de su cartilla, por ejemplo "mostrame los traumatólogos en Rosario". Especialidades disponibles: ${ESPECIALIDADES.join(", ")}. Localidades: ${LOCALIDADES.join(", ")}.`,
      inputSchema: {
        especialidad: z
          .string()
          .max(80)
          .optional()
          .describe(
            `Especialidad buscada. Disponibles: ${ESPECIALIDADES.join(", ")}.`
          ),
        localidad: z
          .string()
          .max(80)
          .optional()
          .describe(`Localidad buscada. Disponibles: ${LOCALIDADES.join(", ")}.`)
      },
      outputSchema: PrestadoresOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: PRESTADORES_URI
        }
      }
    },
    async ({ especialidad, localidad }): Promise<CallToolResult> => {
      const especialidadConsultada = resolveFrom(
        ESPECIALIDADES,
        ESPECIALIDAD_ALIASES,
        especialidad
      );
      const localidadConsultada = resolveFrom(
        LOCALIDADES,
        LOCALIDAD_ALIASES,
        localidad
      );

      let prestadores = PRESTADORES;
      if (especialidadConsultada) {
        prestadores = prestadores.filter(
          (item) => item.especialidad === especialidadConsultada
        );
      }
      if (localidadConsultada) {
        prestadores = prestadores.filter(
          (item) => item.localidad === localidadConsultada
        );
      }

      const sinCoincidencias = prestadores.length === 0;
      if (sinCoincidencias) {
        prestadores = especialidadConsultada
          ? PRESTADORES.filter(
              (item) => item.especialidad === especialidadConsultada
            )
          : PRESTADORES;
      }

      const filtro = [especialidadConsultada, localidadConsultada]
        .filter(Boolean)
        .join(" en ");

      const especialidadNoDisponible =
        especialidad?.trim() && !especialidadConsultada
          ? especialidad.trim()
          : null;
      const localidadNoDisponible =
        localidad?.trim() && !localidadConsultada ? localidad.trim() : null;

      const structuredContent = {
        titulo: especialidadConsultada
          ? `${especialidadConsultada} en tu cartilla`
          : "Prestadores en tu cartilla",
        cartilla: `Cartilla ${AFILIADO.plan}`,
        especialidadConsultada,
        localidadConsultada,
        especialidadNoDisponible,
        localidadNoDisponible,
        sinCoincidencias,
        totalEncontrados: prestadores.length,
        especialidadesDisponibles: ESPECIALIDADES,
        localidadesDisponibles: LOCALIDADES,
        prestadores,
        catalogo: PRESTADORES
      };

      const avisos = [
        especialidadNoDisponible
          ? `La especialidad "${especialidadNoDisponible}" no está en esta cartilla de demostración; las disponibles son ${ESPECIALIDADES.join(", ")}.`
          : "",
        localidadNoDisponible
          ? `La localidad "${localidadNoDisponible}" no está en esta cartilla de demostración; las disponibles son ${LOCALIDADES.join(", ")}.`
          : ""
      ].filter(Boolean);

      const resumen = sinCoincidencias
        ? `No hay prestadores de ${filtro || "esa búsqueda"} en la cartilla. Mostré ${prestadores.length} alternativas cercanas.`
        : `Encontré ${prestadores.length} prestadores${filtro ? ` de ${filtro}` : ""} en la cartilla ${AFILIADO.plan}.`;

      return {
        content: [
          {
            type: "text",
            text: [
              [...avisos, resumen].join(" "),
              // El respaldo de texto omite `catalogo`: duplicar los 18 registros
              // cuadruplicaría la respuesta que lee el modelo. Sin él la interfaz
              // filtra sobre las coincidencias, que es la degradación esperada.
              `${PRESTADORES_MARKER}${JSON.stringify({
                ...structuredContent,
                catalogo: []
              })}`
            ].join("\n")
          }
        ],
        structuredContent
      };
    }
  );

  /* --- Recursos de UI ---------------------------------------------------- */

  const uiResource = (uri: string, file: string, description: string) =>
    registerAppResource(
      server,
      uri,
      uri,
      { mimeType: RESOURCE_MIME_TYPE, description },
      async (): Promise<ReadResourceResult> => ({
        contents: [
          {
            uri,
            mimeType: RESOURCE_MIME_TYPE,
            text: await fs.readFile(path.join(DIST_DIR, file), "utf-8")
          }
        ]
      })
    );

  uiResource(
    REINTEGRO_URI,
    "reintegro.html",
    "Formulario de solicitud de reintegro de Avalian"
  );
  uiResource(
    PRESTADORES_URI,
    "prestadores.html",
    "Listado de prestadores de la cartilla Avalian"
  );

  return server;
}
