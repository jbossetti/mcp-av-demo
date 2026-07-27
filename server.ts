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

const RESOURCE_URI = "ui://sneaker-drop/carousel.html";
const STORE_DATA_MARKER = "SNEAKER_STORE_DATA:";
const CHECKOUT_DATA_MARKER = "SNEAKER_CHECKOUT_DATA:";

type Sneaker = {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  price: number;
  sizes: string[];
  badge: string;
  palette: [string, string, string];
};

const PRODUCTS: Sneaker[] = [
  {
    id: "nova-run-black",
    name: "Nova Run Black",
    subtitle: "Running urbano",
    description: "Liviana, respirable y con amortiguación para usar todo el día.",
    price: 189900,
    sizes: ["9", "10", "11", "12"],
    badge: "Más elegida",
    palette: ["#101218", "#606775", "#e7e9ee"]
  },
  {
    id: "cloud-rift-sand",
    name: "Cloud Rift Sand",
    subtitle: "Lifestyle premium",
    description: "Perfil minimalista, suela blanda y tonos neutros para cualquier look.",
    price: 219500,
    sizes: ["8", "9", "10", "11"],
    badge: "Nueva",
    palette: ["#d8c7aa", "#8d7353", "#fff8eb"]
  },
  {
    id: "pulse-red",
    name: "Pulse Red",
    subtitle: "Entrenamiento",
    description: "Base estable y respuesta rápida para gimnasio y sesiones intensas.",
    price: 174900,
    sizes: ["9", "10", "11"],
    badge: "Performance",
    palette: ["#d82836", "#631018", "#ffd9dc"]
  },
  {
    id: "aero-ice",
    name: "Aero Ice",
    subtitle: "Edición limitada",
    description: "Capellada técnica, detalles reflectivos y una estética futurista.",
    price: 249900,
    sizes: ["10", "11", "12"],
    badge: "Limitada",
    palette: ["#bdeaf4", "#26667a", "#f2fdff"]
  }
];

const StoreOutputSchema = z.object({
  storeName: z.string(),
  currency: z.literal("ARS"),
  demoMode: z.boolean(),
  products: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      subtitle: z.string(),
      description: z.string(),
      price: z.number(),
      sizes: z.array(z.string()),
      badge: z.string(),
      palette: z.tuple([z.string(), z.string(), z.string()])
    })
  )
});

const CheckoutOutputSchema = z.object({
  orderId: z.string(),
  productId: z.string(),
  productName: z.string(),
  size: z.string(),
  quantity: z.number(),
  currency: z.literal("ARS"),
  total: z.number(),
  status: z.enum(["approved_demo", "pending_external"]),
  message: z.string(),
  checkoutUrl: z.string().url().optional()
});

function storeResult(): CallToolResult {
  const structuredContent = {
    storeName: "Sneaker Drop",
    currency: "ARS" as const,
    demoMode: true,
    products: PRODUCTS
  };

  return {
    content: [
      {
        type: "text",
        text: [
          "Abrí un carrusel interactivo con 4 zapatillas. El checkout está en modo demostración y no procesa dinero real.",
          `${STORE_DATA_MARKER}${JSON.stringify(structuredContent)}`
        ].join("\n")
      }
    ],
    structuredContent
  };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "Sneaker Carousel MCP App",
    version: "1.0.1"
  });

  registerAppTool(
    server,
    "show-sneaker-carousel",
    {
      title: "Mostrar carrusel de zapatillas",
      description:
        "Abre una tienda interactiva con un carrusel de zapatillas, selección de talle y botón de pago de demostración. Usá este tool cuando el usuario quiera ver o comprar zapatillas.",
      inputSchema: {},
      outputSchema: StoreOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: RESOURCE_URI
        }
      }
    },
    async (): Promise<CallToolResult> => storeResult()
  );

  registerAppTool(
    server,
    "prepare-demo-checkout",
    {
      title: "Preparar checkout de demostración",
      description:
        "Valida un producto, talle y cantidad; calcula el total en el servidor y genera una orden de prueba.",
      inputSchema: {
        productId: z.string().min(1),
        size: z.string().min(1),
        quantity: z.number().int().min(1).max(3)
      },
      outputSchema: CheckoutOutputSchema.shape,
      _meta: {
        ui: {
          resourceUri: RESOURCE_URI,
          visibility: ["app"]
        }
      }
    },
    async ({ productId, size, quantity }): Promise<CallToolResult> => {
      const product = PRODUCTS.find((item) => item.id === productId);
      if (!product) {
        return {
          isError: true,
          content: [{ type: "text", text: "El producto seleccionado no existe." }]
        };
      }

      if (!product.sizes.includes(size)) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `El talle ${size} no está disponible para ${product.name}.`
            }
          ]
        };
      }

      const total = product.price * quantity;
      const orderId = `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const configuredCheckoutUrl = process.env.DEMO_CHECKOUT_URL?.trim();
      const status = configuredCheckoutUrl
        ? ("pending_external" as const)
        : ("approved_demo" as const);

      const structuredContent = {
        orderId,
        productId: product.id,
        productName: product.name,
        size,
        quantity,
        currency: "ARS" as const,
        total,
        status,
        message: configuredCheckoutUrl
          ? "La orden fue preparada. Abrí el checkout externo para continuar."
          : "Pago de demostración aprobado. No se procesó dinero real.",
        ...(configuredCheckoutUrl
          ? { checkoutUrl: configuredCheckoutUrl }
          : {})
      };

      return {
        content: [
          {
            type: "text",
            text: [
              `${structuredContent.message} Orden ${orderId}, ${product.name}, talle US ${size}, total ARS ${total}.`,
              `${CHECKOUT_DATA_MARKER}${JSON.stringify(structuredContent)}`
            ].join("\n")
          }
        ],
        structuredContent
      };
    }
  );

  registerAppResource(
    server,
    RESOURCE_URI,
    RESOURCE_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: "Interfaz interactiva del carrusel Sneaker Drop"
    },
    async (): Promise<ReadResourceResult> => {
      const html = await fs.readFile(
        path.join(DIST_DIR, "mcp-app.html"),
        "utf-8"
      );

      return {
        contents: [
          {
            uri: RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html
          }
        ]
      };
    }
  );

  return server;
}
