import type { McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** El host embebe la app en un iframe; sin iframe estamos en /preview. */
export const STANDALONE = window.parent === window;

/* --- Isotipo + logotipo -------------------------------------------------- */

let logoSeq = 0;

/**
 * Isotipo de Avalian: la montaña de vértice redondeado en verde lima con la
 * onda verde institucional en la base. El clip lleva un id incremental para
 * poder renderizar el logo más de una vez en el mismo documento.
 */
export function avalianLogo(): string {
  const clipId = `av-peak-${++logoSeq}`;
  return `
    <div class="av-logo">
      <svg class="av-logo__mark" viewBox="0 0 160 148" role="img" aria-label="Avalian, cobertura médica">
        <defs>
          <clipPath id="${clipId}">
            <path d="M86.4 20.4 L141.6 127.6 Q148 140 134 140 L26 140 Q12 140 18.4 127.6 L73.6 20.4 Q80 8 86.4 20.4 Z"/>
          </clipPath>
        </defs>
        <path
          d="M86.4 20.4 L141.6 127.6 Q148 140 134 140 L26 140 Q12 140 18.4 127.6 L73.6 20.4 Q80 8 86.4 20.4 Z"
          fill="#8ADC64"
        />
        <path
          d="M-5 156 L-5 58 L40 86 Q92 128 175 131 L175 156 Z"
          fill="#00976B"
          clip-path="url(#${clipId})"
        />
      </svg>
      <span class="av-logo__type">
        <span class="av-logo__word">avalian</span>
        <span class="av-logo__tag">Cobertura Médica</span>
      </span>
    </div>`;
}

/* --- Utilidades ---------------------------------------------------------- */

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

/** Todo lo que venga del servidor o del disco del usuario pasa por acá. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

export const money = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
});

export function requireRoot(): HTMLElement {
  const element = document.getElementById("app");
  if (!(element instanceof HTMLElement)) {
    throw new Error("Falta el elemento raíz #app");
  }
  return element;
}

/**
 * Lee el payload del tool. Prioriza `structuredContent` y cae a un JSON
 * marcado dentro de `content` para hosts que todavía no lo reenvían al iframe.
 */
export function readResultData<T>(
  result: CallToolResult,
  marker: string
): T | null {
  const structured = result.structuredContent as T | undefined;
  if (structured) return structured;

  for (const item of result.content ?? []) {
    if (item.type !== "text") continue;
    const markerIndex = item.text.indexOf(marker);
    if (markerIndex < 0) continue;

    try {
      return JSON.parse(item.text.slice(markerIndex + marker.length).trim()) as T;
    } catch (error) {
      console.warn(`No se pudo parsear el payload de ${marker}`, error);
    }
  }

  return null;
}

/**
 * La identidad visual es fija (fondo blanco y verdes de marca), así que del
 * host sólo tomamos los márgenes seguros.
 */
export function applyHostInsets(root: HTMLElement, ctx: McpUiHostContext): void {
  const insets = ctx.safeAreaInsets;
  if (!insets) return;
  root.style.paddingTop = `${insets.top}px`;
  root.style.paddingRight = `${insets.right}px`;
  root.style.paddingBottom = `${insets.bottom}px`;
  root.style.paddingLeft = `${insets.left}px`;
}

let toastActual: HTMLElement | null = null;
let toastTimer = 0;

/** Un solo aviso a la vez: dos toasts fijos se superpondrían en la misma coordenada. */
export function showToast(message: string): void {
  window.clearTimeout(toastTimer);
  toastActual?.remove();

  const toast = document.createElement("div");
  toast.className = "av-toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.appendChild(toast);

  toastActual = toast;
  toastTimer = window.setTimeout(() => {
    toast.remove();
    if (toastActual === toast) toastActual = null;
  }, 4500);
}

/**
 * Evita que soltar un archivo fuera de la zona de carga haga que el navegador
 * lo abra y descarte la interfaz junto con lo que la persona haya cargado.
 */
export function blockWindowDrops(): void {
  for (const type of ["dragover", "drop"]) {
    window.addEventListener(type, (event) => event.preventDefault(), false);
  }
}

/** Pantalla de corte cuando la app no puede siquiera conectarse al host. */
export function renderFatal(
  root: HTMLElement,
  titulo: string,
  detalle: string
): void {
  root.innerHTML = `
    <section class="av-card">
      <header class="av-header">${avalianLogo()}</header>
      <div class="av-fatal">
        <h2>${escapeHtml(titulo)}</h2>
        <p>${escapeHtml(detalle)}</p>
      </div>
    </section>`;
}

export function errorMessage(result: CallToolResult, fallback: string): string {
  const text = result.content?.find((item) => item.type === "text")?.text;
  return text?.split("\n")[0] ?? fallback;
}
