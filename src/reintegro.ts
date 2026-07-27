import { App } from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  applyHostInsets,
  avalianLogo,
  blockWindowDrops,
  errorMessage,
  escapeHtml,
  money,
  readResultData,
  renderFatal,
  requireRoot,
  showToast,
  STANDALONE
} from "./brand";
import "./reintegro.css";

/* --- Tipos del payload --------------------------------------------------- */

type ReintegroConfig = {
  titulo: string;
  subtitulo: string;
  afiliado: { nombre: string; credencial: string; plan: string };
  concepto: string;
  tipoSugerido: string;
  monto: number | null;
  tiposComprobante: string[];
  requisitos: string[];
  formatosAceptados: string[];
  tamanoMaximoMb: number;
  plazoHabiles: number;
  demoMode: boolean;
};

type Tramite = {
  tramiteId: string;
  estado: "recibida";
  titulo: string;
  mensaje: string;
  concepto: string;
  tipo: string;
  monto: number | null;
  archivos: Array<{ nombre: string; tamanoKb: number; tipo: string }>;
  recibidoEl: string;
  plazoHabiles: number;
};

type ArchivoAdjunto = { nombre: string; tamanoKb: number; tipo: string };

type ReintegroPayload = {
  concepto?: string;
  tipo?: string;
  monto?: number;
  archivos: ArchivoAdjunto[];
};

const REINTEGRO_MARKER = "AVALIAN_REINTEGRO_DATA:";
const TRAMITE_MARKER = "AVALIAN_TRAMITE_DATA:";
const MAX_ARCHIVOS = 5;
const EXTENSIONES = ["pdf", "jpg", "jpeg", "png", "heic", "heif", "webp"];

const MOCK_CONFIG: ReintegroConfig = {
  titulo: "Solicitud de reintegro",
  subtitulo:
    "Adjuntá la factura y el comprobante de pago. Lo revisamos y te avisamos por la app.",
  afiliado: {
    nombre: "Juan Bossetti",
    credencial: "AV 4410 2287 03",
    plan: "Avalian Integral"
  },
  concepto: "",
  tipoSugerido: "Consulta médica",
  monto: null,
  tiposComprobante: [
    "Consulta médica",
    "Estudios y prácticas",
    "Farmacia",
    "Odontología",
    "Óptica",
    "Kinesiología",
    "Salud mental"
  ],
  requisitos: [
    "Factura o ticket a nombre del afiliado titular.",
    "Orden médica o prescripción cuando la práctica lo requiera.",
    "Comprobante de pago (recibo, ticket o transferencia)."
  ],
  formatosAceptados: ["PDF", "JPG", "PNG", "HEIC", "WEBP"],
  tamanoMaximoMb: 10,
  plazoHabiles: 15,
  demoMode: true
};

/* --- Estado -------------------------------------------------------------- */

const root = requireRoot();

let config: ReintegroConfig | null = null;
let archivos: File[] = [];
let tipo = "";
let concepto = "";
let monto = "";
let enviando = false;
/** Claves de los adjuntos ya renderizados, para animar sólo los nuevos. */
const archivosVistos = new Set<string>();

function claveArchivo(file: File): string {
  return `${file.name}|${file.size}|${file.lastModified}`;
}

/* --- Íconos -------------------------------------------------------------- */

const ICON_UPLOAD = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5"/>
    <path d="M4 15v2.5A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V15"/>
  </svg>`;

const ICON_CHECK = `
  <svg viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-width="4.5"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14 27.5 22.5 36 38 17"/>
  </svg>`;

/* --- Helpers ------------------------------------------------------------- */

function extensionOf(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? (parts.pop() ?? "").toLowerCase() : "";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/**
 * Interpreta el importe con reglas es-AR (punto de miles, coma decimal) pero sin
 * romper un valor tipeado o precargado en formato inglés: si no hay coma y el
 * único punto va seguido de una o dos cifras, ese punto es el decimal.
 */
function parsedMonto(): number | undefined {
  const limpio = monto.replace(/\s/g, "");
  const decimalIngles = !limpio.includes(",") && /^\d+\.\d{1,2}$/.test(limpio);
  const normalizado = decimalIngles
    ? limpio
    : limpio.replace(/\./g, "").replace(",", ".");
  const value = Number.parseFloat(normalizado);
  return Number.isFinite(value) && value > 0
    ? Math.round(value * 100) / 100
    : undefined;
}

/** Formatea el importe que llega del servidor al formato que espera el input. */
function montoParaInput(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return "";
  }
  return value.toLocaleString("es-AR", { maximumFractionDigits: 2 });
}

function fechaLarga(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

/* --- Pantallas ----------------------------------------------------------- */

function renderLoading(): void {
  root.innerHTML = `
    <div class="av-loading">
      <div class="av-loading__spinner" aria-hidden="true"></div>
      <p>Abriendo tu solicitud de reintegro…</p>
    </div>`;
}

function renderForm(): void {
  if (!config) return renderLoading();
  const data = config;
  const maxMb = data.tamanoMaximoMb;

  root.innerHTML = `
    <section class="av-card av-rise">
      <header class="av-header">
        ${avalianLogo()}
        <span class="av-pill"><span class="av-dot"></span>Trámite online</span>
      </header>

      <div class="ri-hero">
        <p class="av-eyebrow">Reintegros · Autogestión</p>
        <h1 class="av-title">${escapeHtml(data.titulo)}</h1>
        <p class="av-subtitle">${escapeHtml(data.subtitulo)}</p>
        <div class="ri-steps" aria-hidden="true">
          <span class="ri-step is-active"><span class="ri-step__num">1</span>Adjuntar comprobantes</span>
          <span class="ri-step__line"></span>
          <span class="ri-step"><span class="ri-step__num">2</span>Confirmación</span>
        </div>
      </div>

      <div class="ri-member">
        <span class="ri-member__item">
          <span class="ri-member__label">Afiliado</span>
          <span class="ri-member__value">${escapeHtml(data.afiliado.nombre)}</span>
        </span>
        <span class="ri-member__item">
          <span class="ri-member__label">Credencial</span>
          <span class="ri-member__value">${escapeHtml(data.afiliado.credencial)}</span>
        </span>
        <span class="ri-member__item">
          <span class="ri-member__label">Plan</span>
          <span class="ri-member__value">${escapeHtml(data.afiliado.plan)}</span>
        </span>
      </div>

      <form class="ri-form" novalidate>
        <div class="ri-grid">
          <label class="ri-field">
            <span class="ri-field__label">Tipo de comprobante</span>
            <select class="ri-select" name="tipo">
              ${data.tiposComprobante
                .map(
                  (option) =>
                    `<option value="${escapeHtml(option)}" ${
                      option === tipo ? "selected" : ""
                    }>${escapeHtml(option)}</option>`
                )
                .join("")}
            </select>
          </label>

          <label class="ri-field">
            <span class="ri-field__label">Monto abonado <span style="text-transform:none;font-weight:500">(opcional)</span></span>
            <span class="ri-money">
              <span class="ri-money__symbol">$</span>
              <input class="ri-input" name="monto" inputmode="decimal"
                     placeholder="0" value="${escapeHtml(monto)}" />
            </span>
          </label>
        </div>

        <label class="ri-field">
          <span class="ri-field__label">Detalle del gasto</span>
          <input class="ri-input" name="concepto" maxlength="160"
                 placeholder="Ej.: consulta con traumatólogo por lesión de rodilla"
                 value="${escapeHtml(concepto)}" />
        </label>

        <div class="ri-field">
          <span class="ri-field__label">Comprobantes</span>
          <div class="ri-drop" role="button" tabindex="0"
               aria-label="Agregar comprobantes">
            <span class="ri-drop__icon">${ICON_UPLOAD}</span>
            <span class="ri-drop__title">Arrastrá tus archivos o <u>buscalos en tu equipo</u></span>
            <span class="ri-drop__hint">${escapeHtml(
              data.formatosAceptados.join(" · ")
            )} — hasta ${escapeHtml(maxMb)} MB por archivo, máximo ${MAX_ARCHIVOS}</span>
            <input type="file" multiple
                   accept="${EXTENSIONES.map((ext) => `.${ext}`).join(",")}" />
          </div>
          <ul class="ri-files" data-files></ul>
        </div>

        <aside class="ri-notes">
          <p class="ri-notes__title">Para que aprobemos tu reintegro</p>
          <ul>
            ${data.requisitos
              .map((item) => `<li>${escapeHtml(item)}</li>`)
              .join("")}
          </ul>
        </aside>
      </form>

      <footer class="ri-footer">
        <div class="ri-footer__row">
          <p class="ri-footer__count" data-count role="status" aria-live="polite"></p>
          <button class="av-btn av-btn--primary" type="button" data-submit>
            Enviar solicitud
          </button>
        </div>
        <p class="ri-fine">
          Respuesta en hasta ${escapeHtml(data.plazoHabiles)} días hábiles. Podés seguir el
          estado del trámite desde la app de Avalian.${
            data.demoMode
              ? " Esta es una demostración: los archivos no se almacenan."
              : ""
          }
        </p>
      </footer>
    </section>`;

  bindForm();
  syncFiles();
}

function renderSuccess(tramite: Tramite): void {
  const detalles: Array<[string, string]> = [
    ["Trámite", tramite.tramiteId],
    ["Tipo", tramite.tipo],
    ["Detalle", tramite.concepto],
    ...(tramite.monto !== null
      ? ([["Monto declarado", money.format(tramite.monto)]] as Array<
          [string, string]
        >)
      : []),
    [
      "Adjuntos",
      `${tramite.archivos.length} archivo${tramite.archivos.length === 1 ? "" : "s"}`
    ],
    ["Recibido", fechaLarga(tramite.recibidoEl)]
  ];

  root.innerHTML = `
    <section class="av-card av-rise">
      <header class="av-header">
        ${avalianLogo()}
        <span class="av-pill av-pill--lime"><span class="av-dot"></span>Solicitud recibida</span>
      </header>

      <div class="ri-hero" style="padding-bottom:0">
        <div class="ri-steps" aria-hidden="true">
          <span class="ri-step is-active"><span class="ri-step__num">1</span>Adjuntar comprobantes</span>
          <span class="ri-step__line"></span>
          <span class="ri-step is-active"><span class="ri-step__num">2</span>Confirmación</span>
        </div>
      </div>

      <div class="ri-success">
        <div class="ri-success__seal">${ICON_CHECK}</div>
        <h2>${escapeHtml(tramite.titulo)}</h2>
        <p class="ri-success__lead">${escapeHtml(tramite.mensaje)}</p>
        <p class="ri-ticket"><span class="av-dot"></span>N° ${escapeHtml(
          tramite.tramiteId
        )}</p>

        <dl class="ri-summary">
          ${detalles
            .map(
              ([label, value], index) => `
                <div class="av-rise" style="--i:${index + 1}">
                  <dt>${escapeHtml(label)}</dt>
                  <dd>${escapeHtml(value)}</dd>
                </div>`
            )
            .join("")}
        </dl>

        <div class="ri-success__actions">
          <button class="av-btn av-btn--ghost" type="button" data-restart>
            Cargar otro reintegro
          </button>
        </div>
      </div>
    </section>`;

  root
    .querySelector<HTMLButtonElement>("[data-restart]")
    ?.addEventListener("click", () => {
      archivos = [];
      concepto = config?.concepto ?? "";
      monto = montoParaInput(config?.monto);
      tipo = config?.tipoSugerido ?? tipo;
      renderForm();
    });
}

/* --- Archivos ------------------------------------------------------------ */

function addFiles(list: FileList | null): void {
  if (!list || list.length === 0) return;
  const maxBytes = (config?.tamanoMaximoMb ?? 10) * 1024 * 1024;
  let rechazados = 0;

  for (const file of Array.from(list)) {
    if (archivos.length >= MAX_ARCHIVOS) {
      showToast(`Podés adjuntar hasta ${MAX_ARCHIVOS} archivos.`);
      break;
    }
    if (!EXTENSIONES.includes(extensionOf(file.name))) {
      rechazados += 1;
      continue;
    }
    if (file.size > maxBytes) {
      showToast(
        `${file.name} supera los ${config?.tamanoMaximoMb ?? 10} MB permitidos.`
      );
      continue;
    }
    const duplicado = archivos.some(
      (item) => item.name === file.name && item.size === file.size
    );
    if (duplicado) continue;
    archivos.push(file);
  }

  if (rechazados > 0) {
    showToast(
      `Formato no admitido. Aceptamos ${config?.formatosAceptados.join(", ") ?? "PDF e imágenes"}.`
    );
  }

  syncFiles();
}

function syncFiles(): void {
  const list = root.querySelector<HTMLUListElement>("[data-files]");
  const count = root.querySelector<HTMLParagraphElement>("[data-count]");
  const submit = root.querySelector<HTMLButtonElement>("[data-submit]");
  if (!list || !count || !submit) return;

  list.innerHTML = archivos
    .map(
      (file, index) => `
        <li class="ri-file ${
          archivosVistos.has(claveArchivo(file)) ? "" : "ri-file--nuevo"
        }">
          <span class="ri-file__badge">${
            escapeHtml(extensionOf(file.name).slice(0, 4).toUpperCase()) || "DOC"
          }</span>
          <span class="ri-file__info">
            <span class="ri-file__name" title="${escapeHtml(file.name)}">${escapeHtml(
              file.name
            )}</span>
            <span class="ri-file__meta">${formatSize(file.size)}</span>
          </span>
          <button class="ri-file__remove" type="button" data-remove="${index}"
                  aria-label="Quitar ${escapeHtml(file.name)}">×</button>
        </li>`
    )
    .join("");

  // Sólo los adjuntos nuevos entran animados: si no, agregar o quitar uno
  // re-dispararía el fade de toda la lista.
  archivos.forEach((file) => archivosVistos.add(claveArchivo(file)));

  list.querySelectorAll<HTMLButtonElement>("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.remove);
      if (!Number.isInteger(index) || index < 0) return;
      archivos.splice(index, 1);
      syncFiles();
    });
  });

  count.innerHTML = archivos.length
    ? `<strong>${archivos.length}</strong> archivo${archivos.length === 1 ? "" : "s"} listo${archivos.length === 1 ? "" : "s"} para enviar`
    : "Adjuntá al menos un comprobante para continuar";

  submit.disabled = enviando || archivos.length === 0;
  submit.innerHTML = enviando
    ? `<span class="av-btn__spinner" aria-hidden="true"></span>Enviando…`
    : "Enviar solicitud";
}

/* --- Eventos ------------------------------------------------------------- */

function bindForm(): void {
  const form = root.querySelector<HTMLFormElement>(".ri-form");
  const drop = root.querySelector<HTMLDivElement>(".ri-drop");
  const input = drop?.querySelector<HTMLInputElement>('input[type="file"]');

  form?.addEventListener("submit", (event) => event.preventDefault());

  form
    ?.querySelector<HTMLSelectElement>('select[name="tipo"]')
    ?.addEventListener("change", (event) => {
      tipo = (event.target as HTMLSelectElement).value;
    });

  form
    ?.querySelector<HTMLInputElement>('input[name="concepto"]')
    ?.addEventListener("input", (event) => {
      concepto = (event.target as HTMLInputElement).value;
    });

  form
    ?.querySelector<HTMLInputElement>('input[name="monto"]')
    ?.addEventListener("input", (event) => {
      monto = (event.target as HTMLInputElement).value;
    });

  if (drop && input) {
    drop.addEventListener("click", (event) => {
      if (event.target !== input) input.click();
    });
    drop.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        input.click();
      }
    });
    input.addEventListener("change", () => {
      addFiles(input.files);
      input.value = "";
    });

    ["dragenter", "dragover"].forEach((name) =>
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.classList.add("is-dragging");
      })
    );
    ["dragleave", "drop"].forEach((name) =>
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.classList.remove("is-dragging");
      })
    );
    drop.addEventListener("drop", (event) => {
      addFiles((event as DragEvent).dataTransfer?.files ?? null);
    });
  }

  root
    .querySelector<HTMLButtonElement>("[data-submit]")
    ?.addEventListener("click", handleSubmit);
}

async function handleSubmit(): Promise<void> {
  if (enviando) return;
  if (archivos.length === 0) {
    showToast("Adjuntá al menos un comprobante para enviar la solicitud.");
    return;
  }

  enviando = true;
  syncFiles();

  const payload: ReintegroPayload = {
    archivos: archivos.map((file) => ({
      // El servidor limita el nombre a 180 caracteres: lo recortamos acá para
      // que un nombre largo no tire abajo toda la llamada con un error de zod.
      nombre: file.name.slice(0, 180),
      tamanoKb: Math.max(1, Math.round(file.size / 1024)),
      tipo: (file.type || extensionOf(file.name)).slice(0, 120)
    }))
  };
  if (concepto.trim()) payload.concepto = concepto.trim();
  if (tipo) payload.tipo = tipo;
  const montoValor = parsedMonto();
  if (montoValor !== undefined) payload.monto = montoValor;

  try {
    if (STANDALONE) {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      renderSuccess({
        tramiteId: `RI-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        estado: "recibida",
        titulo: "¡Enviado correctamente!",
        mensaje: `Recibimos tu solicitud. La respuesta llega en hasta ${
          config?.plazoHabiles ?? 15
        } días hábiles y te avisamos por la app de Avalian.`,
        concepto: payload.concepto ?? "Reintegro de gasto médico",
        tipo: payload.tipo ?? "Consulta médica",
        monto: payload.monto ?? null,
        archivos: payload.archivos,
        recibidoEl: new Date().toISOString(),
        plazoHabiles: config?.plazoHabiles ?? 15
      });
      return;
    }

    const result = await app.callServerTool({
      name: "registrar-reintegro",
      arguments: payload
    });

    if (result.isError) {
      throw new Error(errorMessage(result, "No pudimos enviar la solicitud."));
    }

    const tramite = readResultData<Tramite>(result, TRAMITE_MARKER);
    if (!tramite) throw new Error("El servidor no devolvió el número de trámite.");

    renderSuccess(tramite);
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : "No pudimos enviar la solicitud."
    );
  } finally {
    enviando = false;
    syncFiles();
  }
}

/* --- Conexión con el host ------------------------------------------------ */

function applyConfig(data: ReintegroConfig): void {
  config = data;
  tipo = data.tipoSugerido || data.tiposComprobante[0] || "";
  concepto = data.concepto ?? "";
  monto = montoParaInput(data.monto);
  renderForm();
}

const app = new App({
  name: "Avalian · Reintegros",
  version: "2.0.0"
});

app.ontoolresult = (result: CallToolResult) => {
  const data = readResultData<ReintegroConfig>(result, REINTEGRO_MARKER);
  if (data?.tiposComprobante?.length) applyConfig(data);
};

app.ontoolcancelled = (params) => {
  showToast(params.reason ?? "La llamada al tool fue cancelada.");
};

app.onerror = (error) => {
  console.error(error);
  showToast("Se produjo un error de comunicación con el host MCP.");
};

app.onhostcontextchanged = (ctx) => applyHostInsets(root, ctx);

blockWindowDrops();

if (STANDALONE) {
  applyConfig(MOCK_CONFIG);
} else {
  app
    .connect()
    .then(() => {
      const context = app.getHostContext();
      if (context) applyHostInsets(root, context);
    })
    .catch((error: unknown) => {
      console.error(error);
      renderFatal(
        root,
        "No pudimos abrir el formulario",
        "La conexión con la aplicación anfitriona falló. Cerrá y volvé a pedir el reintegro."
      );
    });
}
