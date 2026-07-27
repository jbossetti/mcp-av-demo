import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext
} from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import "./styles.css";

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

type StoreData = {
  storeName: string;
  currency: "ARS";
  demoMode: boolean;
  products: Sneaker[];
};

type CheckoutData = {
  orderId: string;
  productId: string;
  productName: string;
  size: string;
  quantity: number;
  currency: "ARS";
  total: number;
  status: "approved_demo" | "pending_external";
  message: string;
  checkoutUrl?: string;
};


const STANDALONE_MODE = window.parent === window;
const STORE_DATA_MARKER = "SNEAKER_STORE_DATA:";
const CHECKOUT_DATA_MARKER = "SNEAKER_CHECKOUT_DATA:";

const MOCK_STORE: StoreData = {
  storeName: "Sneaker Drop",
  currency: "ARS",
  demoMode: true,
  products: [
    { id: "nova-run-black", name: "Nova Run Black", subtitle: "Running urbano", description: "Liviana, respirable y con amortiguación para usar todo el día.", price: 189900, sizes: ["9", "10", "11", "12"], badge: "Más elegida", palette: ["#101218", "#606775", "#e7e9ee"] },
    { id: "cloud-rift-sand", name: "Cloud Rift Sand", subtitle: "Lifestyle premium", description: "Perfil minimalista, suela blanda y tonos neutros para cualquier look.", price: 219500, sizes: ["8", "9", "10", "11"], badge: "Nueva", palette: ["#d8c7aa", "#8d7353", "#fff8eb"] },
    { id: "pulse-red", name: "Pulse Red", subtitle: "Entrenamiento", description: "Base estable y respuesta rápida para gimnasio y sesiones intensas.", price: 174900, sizes: ["9", "10", "11"], badge: "Performance", palette: ["#d82836", "#631018", "#ffd9dc"] },
    { id: "aero-ice", name: "Aero Ice", subtitle: "Edición limitada", description: "Capellada técnica, detalles reflectivos y una estética futurista.", price: 249900, sizes: ["10", "11", "12"], badge: "Limitada", palette: ["#bdeaf4", "#26667a", "#f2fdff"] }
  ]
};

const rootElement = document.getElementById("app");
if (!(rootElement instanceof HTMLElement)) {
  throw new Error("Missing #app root element");
}
const root: HTMLElement = rootElement;

const formatMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
});

let store: StoreData | null = null;
let selectedIndex = 0;
let selectedSize = "";
let quantity = 1;
let isPaying = false;

function readResultData<T>(result: CallToolResult, marker: string): T | null {
  const structured = result.structuredContent as T | undefined;
  if (structured) return structured;

  // Compatibility fallback for hosts that currently omit structuredContent
  // when forwarding ui/notifications/tool-result to an MCP App.
  for (const item of result.content ?? []) {
    if (item.type !== "text") continue;
    const markerIndex = item.text.indexOf(marker);
    if (markerIndex < 0) continue;

    const json = item.text.slice(markerIndex + marker.length).trim();
    try {
      return JSON.parse(json) as T;
    } catch (error) {
      console.warn(`Could not parse fallback payload for ${marker}`, error);
    }
  }

  return null;
}

function handleHostContextChanged(ctx: McpUiHostContext) {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);

  if (ctx.safeAreaInsets) {
    root.style.paddingTop = `${ctx.safeAreaInsets.top}px`;
    root.style.paddingRight = `${ctx.safeAreaInsets.right}px`;
    root.style.paddingBottom = `${ctx.safeAreaInsets.bottom}px`;
    root.style.paddingLeft = `${ctx.safeAreaInsets.left}px`;
  }
}

function sneakerSvg(product: Sneaker): string {
  const [primary, secondary, light] = product.palette;
  return `
    <svg viewBox="0 0 560 310" role="img" aria-label="Ilustración de ${product.name}">
      <defs>
        <linearGradient id="bg-${product.id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${light}"/>
          <stop offset="100%" stop-color="${primary}" stop-opacity="0.18"/>
        </linearGradient>
        <filter id="shadow-${product.id}" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#000" flood-opacity="0.2"/>
        </filter>
      </defs>
      <rect width="560" height="310" rx="38" fill="url(#bg-${product.id})"/>
      <circle cx="455" cy="62" r="74" fill="${primary}" opacity="0.10"/>
      <circle cx="90" cy="252" r="92" fill="${secondary}" opacity="0.08"/>
      <g filter="url(#shadow-${product.id})" transform="translate(38 40) rotate(-4 250 120)">
        <path d="M81 128c51-8 86-37 119-79 17-22 43-29 69-16l62 30c27 13 48 35 62 62l16 31 81 28c26 9 36 39 19 60-9 12-23 18-38 18H86c-34 0-58-33-47-65l12-35c5-17 16-30 30-34Z" fill="${primary}"/>
        <path d="M113 126c42-15 70-42 95-78 12-17 33-22 52-13l49 24-61 88-135-21Z" fill="${light}" opacity="0.96"/>
        <path d="m252 145 61-85 36 22-42 73-55-10Z" fill="${secondary}" opacity="0.95"/>
        <path d="M49 192c87 15 164 14 240 5 52-6 102-3 151 10l52 14c14 4 21 20 14 33-5 9-14 14-25 14H79c-27 0-46-25-39-51l9-25Z" fill="#f7f7f5"/>
        <path d="M72 247h403" stroke="#b6b8bc" stroke-width="8" stroke-linecap="round" opacity="0.9"/>
        <path d="m210 75 76 39M197 93l74 39M183 111l71 37" stroke="${secondary}" stroke-width="8" stroke-linecap="round"/>
        <path d="M97 142c14 5 29 8 45 9" stroke="${light}" stroke-width="10" stroke-linecap="round" opacity="0.65"/>
      </g>
    </svg>`;
}

function render() {
  if (!store || store.products.length === 0) {
    root.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Cargando catálogo…</p></div>`;
    return;
  }

  const product = store.products[selectedIndex];
  if (!selectedSize || !product.sizes.includes(selectedSize)) {
    selectedSize = product.sizes[0] ?? "";
  }

  root.innerHTML = `
    <section class="store-card">
      <header class="store-header">
        <div>
          <p class="eyebrow">MCP APP · DEMO COMMERCE</p>
          <h1>${store.storeName}</h1>
        </div>
        <span class="demo-pill">Pago simulado</span>
      </header>

      <div class="carousel" aria-roledescription="carrusel">
        <button class="nav-button prev" type="button" aria-label="Zapatilla anterior">‹</button>
        <div class="product-stage">
          <div class="art-wrap">${sneakerSvg(product)}</div>
          <div class="product-copy">
            <div class="product-topline">
              <span class="badge">${product.badge}</span>
              <span class="counter">${selectedIndex + 1} / ${store.products.length}</span>
            </div>
            <p class="subtitle">${product.subtitle}</p>
            <h2>${product.name}</h2>
            <p class="description">${product.description}</p>
            <p class="price">${formatMoney.format(product.price)}</p>
          </div>
        </div>
        <button class="nav-button next" type="button" aria-label="Zapatilla siguiente">›</button>
      </div>

      <div class="dots" role="tablist" aria-label="Elegir zapatilla">
        ${store.products
          .map(
            (item, index) => `
              <button
                type="button"
                class="dot ${index === selectedIndex ? "active" : ""}"
                data-index="${index}"
                aria-label="Ver ${item.name}"
                aria-selected="${index === selectedIndex}"
              ></button>`
          )
          .join("")}
      </div>

      <div class="purchase-panel">
        <div class="field-group">
          <span class="field-label">Talle US</span>
          <div class="sizes">
            ${product.sizes
              .map(
                (size) => `
                  <button
                    type="button"
                    class="size-button ${size === selectedSize ? "active" : ""}"
                    data-size="${size}"
                    aria-pressed="${size === selectedSize}"
                  >${size}</button>`
              )
              .join("")}
          </div>
        </div>

        <div class="field-group quantity-group">
          <span class="field-label">Cantidad</span>
          <div class="quantity-control">
            <button type="button" data-quantity-action="minus" aria-label="Restar cantidad">−</button>
            <strong>${quantity}</strong>
            <button type="button" data-quantity-action="plus" aria-label="Sumar cantidad">+</button>
          </div>
        </div>
      </div>

      <button class="pay-button" type="button" ${isPaying ? "disabled" : ""}>
        <span>${isPaying ? "Preparando pago…" : "Pagar ahora"}</span>
        <strong>${formatMoney.format(product.price * quantity)}</strong>
      </button>
      <p class="fine-print">La demo valida producto, talle y monto en el servidor MCP. No solicita datos de tarjeta ni mueve dinero real.</p>
    </section>
  `;

  bindEvents();
}

function moveCarousel(direction: number) {
  if (!store) return;
  selectedIndex =
    (selectedIndex + direction + store.products.length) % store.products.length;
  selectedSize = store.products[selectedIndex]?.sizes[0] ?? "";
  quantity = 1;
  render();
}

function bindEvents() {
  root.querySelector<HTMLButtonElement>(".prev")?.addEventListener("click", () => moveCarousel(-1));
  root.querySelector<HTMLButtonElement>(".next")?.addEventListener("click", () => moveCarousel(1));

  root.querySelectorAll<HTMLButtonElement>(".dot").forEach((button) => {
    button.addEventListener("click", () => {
      selectedIndex = Number(button.dataset.index ?? "0");
      selectedSize = store?.products[selectedIndex]?.sizes[0] ?? "";
      quantity = 1;
      render();
    });
  });

  root.querySelectorAll<HTMLButtonElement>(".size-button").forEach((button) => {
    button.addEventListener("click", () => {
      selectedSize = button.dataset.size ?? selectedSize;
      render();
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-quantity-action]").forEach((button) => {
    button.addEventListener("click", () => {
      quantity = button.dataset.quantityAction === "plus"
        ? Math.min(3, quantity + 1)
        : Math.max(1, quantity - 1);
      render();
    });
  });

  root.querySelector<HTMLButtonElement>(".pay-button")?.addEventListener("click", handlePay);
}

async function handlePay() {
  if (!store || isPaying) return;
  const product = store.products[selectedIndex];
  isPaying = true;
  render();

  try {
    if (STANDALONE_MODE) {
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      showCheckoutResult({
        orderId: `PREVIEW-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
        productId: product.id,
        productName: product.name,
        size: selectedSize,
        quantity,
        currency: "ARS",
        total: product.price * quantity,
        status: "approved_demo",
        message: "Pago de vista previa aprobado. No se procesó dinero real."
      });
      return;
    }

    const result = await app.callServerTool({
      name: "prepare-demo-checkout",
      arguments: {
        productId: product.id,
        size: selectedSize,
        quantity
      }
    });

    if (result.isError) {
      throw new Error(
        result.content?.find((item) => item.type === "text")?.text ??
          "No se pudo preparar el pago."
      );
    }

    const checkout = readResultData<CheckoutData>(result, CHECKOUT_DATA_MARKER);
    if (!checkout) throw new Error("El servidor no devolvió la orden.");

    showCheckoutResult(checkout);

    if (checkout.checkoutUrl) {
      await app.openLink({ url: checkout.checkoutUrl });
    }
  } catch (error) {
    showError(error instanceof Error ? error.message : "Error inesperado");
  } finally {
    isPaying = false;
  }
}

function showCheckoutResult(checkout: CheckoutData) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <section class="result-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title">
      <div class="success-icon">✓</div>
      <p class="eyebrow">ORDEN ${checkout.orderId}</p>
      <h2 id="payment-title">${checkout.status === "approved_demo" ? "Pago demo aprobado" : "Checkout preparado"}</h2>
      <p>${checkout.message}</p>
      <dl>
        <div><dt>Producto</dt><dd>${checkout.productName}</dd></div>
        <div><dt>Talle</dt><dd>US ${checkout.size}</dd></div>
        <div><dt>Total</dt><dd>${formatMoney.format(checkout.total)}</dd></div>
      </dl>
      <button type="button" class="close-modal">Seguir mirando</button>
    </section>`;
  document.body.appendChild(overlay);
  overlay.querySelector<HTMLButtonElement>(".close-modal")?.focus();
  overlay.querySelector(".close-modal")?.addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.remove();
  });
}

function showError(message: string) {
  const toast = document.createElement("div");
  toast.className = "error-toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 4500);
}

const app = new App({
  name: "Sneaker Drop",
  version: "1.0.1"
});

app.ontoolinput = (input) => {
  console.info("Tool input received", input);
};

app.ontoolresult = (result) => {
  const data = readResultData<StoreData>(result, STORE_DATA_MARKER);
  if (data?.products?.length) {
    store = data;
    selectedIndex = 0;
    selectedSize = data.products[0]?.sizes[0] ?? "";
    render();
  }
};

app.ontoolcancelled = (params) => {
  showError(params.reason ?? "La llamada al tool fue cancelada.");
};

app.onerror = (error) => {
  console.error(error);
  showError("Se produjo un error de comunicación con el host MCP.");
};

app.onhostcontextchanged = handleHostContextChanged;

if (STANDALONE_MODE) {
  store = MOCK_STORE;
  selectedSize = MOCK_STORE.products[0]?.sizes[0] ?? "";
  render();
} else {
  app.connect().then(() => {
    const context = app.getHostContext();
    if (context) handleHostContextChanged(context);
  });
}
