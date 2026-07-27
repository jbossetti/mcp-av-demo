import { App } from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  applyHostInsets,
  avalianLogo,
  escapeHtml,
  readResultData,
  renderFatal,
  requireRoot,
  showToast,
  STANDALONE
} from "./brand";
import "./prestadores.css";

/* --- Tipos del payload --------------------------------------------------- */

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

type CartillaData = {
  titulo: string;
  cartilla: string;
  especialidadConsultada: string | null;
  localidadConsultada: string | null;
  especialidadNoDisponible: string | null;
  localidadNoDisponible: string | null;
  sinCoincidencias: boolean;
  totalEncontrados: number;
  especialidadesDisponibles: string[];
  localidadesDisponibles: string[];
  prestadores: Prestador[];
  catalogo: Prestador[];
};

const PRESTADORES_MARKER = "AVALIAN_PRESTADORES_DATA:";

/* --- Íconos -------------------------------------------------------------- */

const ICON_PIN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>`;
const ICON_CLOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.2V12l3.2 2"/></svg>`;
const ICON_PHONE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 3.5h3l1.5 4-2 1.4a12 12 0 0 0 6.4 6.4l1.4-2 4 1.5v3a2 2 0 0 1-2.2 2A16.8 16.8 0 0 1 4.2 5.7a2 2 0 0 1 2-2.2Z"/></svg>`;
const ICON_SEARCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>`;
const ICON_ALERT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.6v5.2M12 16.4h.01"/></svg>`;

/* --- Datos de vista previa (sólo fuera del host MCP) --------------------- */

const MOCK: CartillaData = (() => {
  const catalogo: Prestador[] = [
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
      id: "trau-cba-1",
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
    }
  ];

  const prestadores = catalogo.filter(
    (item) => item.especialidad === "Traumatología"
  );

  return {
    titulo: "Traumatología en tu cartilla",
    cartilla: "Cartilla Avalian Integral",
    especialidadConsultada: "Traumatología",
    localidadConsultada: null,
    especialidadNoDisponible: null,
    localidadNoDisponible: null,
    sinCoincidencias: false,
    totalEncontrados: prestadores.length,
    especialidadesDisponibles: ["Traumatología", "Cardiología", "Pediatría"],
    localidadesDisponibles: ["Rosario", "Santa Fe", "Córdoba"],
    prestadores,
    catalogo
  };
})();

/* --- Estado -------------------------------------------------------------- */

const root = requireRoot();

let data: CartillaData | null = null;
let filtroEspecialidad: string | null = null;
let filtroLocalidad: string | null = null;
let busqueda = "";
/** La entrada escalonada corre una sola vez: re-animar en cada tecla parpadea. */
let listaYaAnimada = false;

/* --- Helpers ------------------------------------------------------------- */

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function iniciales(nombre: string): string {
  const partes = nombre
    .split(/\s+/)
    .filter((parte) => !/^(dr|dra|lic|prof)\.?$/i.test(parte));
  const letras = partes.slice(0, 2).map((parte) => parte.charAt(0));
  return letras.join("").toUpperCase() || "AV";
}

function coincideBusqueda(item: Prestador): boolean {
  const term = normalize(busqueda.trim());
  if (!term) return true;
  const haystack = normalize(
    [
      item.nombre,
      item.especialidad,
      item.subespecialidad,
      item.institucion,
      item.direccion,
      item.localidad,
      item.planes.join(" ")
    ].join(" ")
  );
  return term.split(/\s+/).every((word) => haystack.includes(word));
}

function filtrar(
  fuente: Prestador[],
  especialidad: string | null,
  localidad: string | null
): Prestador[] {
  return fuente.filter(
    (item) =>
      (!especialidad || item.especialidad === especialidad) &&
      (!localidad || item.localidad === localidad) &&
      coincideBusqueda(item)
  );
}

function resultados(): Prestador[] {
  if (!data) return [];
  return filtrar(data.catalogo, filtroEspecialidad, filtroLocalidad);
}

/* --- Render -------------------------------------------------------------- */

function chipsHtml(
  opciones: string[],
  activo: string | null,
  dimension: "especialidad" | "localidad"
): string {
  const conteo = (valor: string | null) =>
    data
      ? filtrar(
          data.catalogo,
          dimension === "especialidad" ? valor : filtroEspecialidad,
          dimension === "localidad" ? valor : filtroLocalidad
        ).length
      : 0;

  const chip = (etiqueta: string, valor: string | null) => `
    <button type="button" class="pr-chip ${valor === activo ? "is-active" : ""}"
            data-dimension="${dimension}" data-valor="${escapeHtml(valor ?? "")}"
            aria-pressed="${valor === activo}">
      ${escapeHtml(etiqueta)}
      <span class="pr-chip__count">${conteo(valor)}</span>
    </button>`;

  return [chip("Todas", null), ...opciones.map((opcion) => chip(opcion, opcion))].join(
    ""
  );
}

function itemHtml(item: Prestador, index: number, animar: boolean): string {
  const copagoLibre = normalize(item.copago).startsWith("sin");
  return `
    <li class="pr-item ${animar ? "av-rise" : ""}" style="--i:${index}">
      <span class="pr-avatar" aria-hidden="true">${escapeHtml(
        iniciales(item.nombre)
      )}</span>
      <div class="pr-body">
        <div class="pr-top">
          <div>
            <p class="pr-name">${escapeHtml(item.nombre)}</p>
            <p class="pr-spec"><b>${escapeHtml(
              item.especialidad
            )}</b> · ${escapeHtml(item.subespecialidad)}</p>
          </div>
          <span class="pr-turno">
            <span>Próximo turno</span>
            <strong>${escapeHtml(item.proximoTurno)}</strong>
          </span>
        </div>

        <div class="pr-meta">
          <p class="pr-meta__row">${ICON_PIN}<span><b>${escapeHtml(
            item.institucion
          )}</b> — ${escapeHtml(item.direccion)}, ${escapeHtml(
            item.localidad
          )}</span></p>
          <p class="pr-meta__row">${ICON_CLOCK}<span>${escapeHtml(
            item.atencion
          )}</span></p>
          <p class="pr-meta__row">${ICON_PHONE}<span>${escapeHtml(
            item.telefono
          )}</span></p>
        </div>

        <div class="pr-tags">
          <span class="pr-tag ${copagoLibre ? "pr-tag--free" : "pr-tag--copago"}">${escapeHtml(
            item.copago
          )}</span>
          ${
            item.telemedicina
              ? `<span class="pr-tag pr-tag--tele">Telemedicina</span>`
              : ""
          }
          ${item.planes
            .map((plan) => `<span class="pr-tag">Plan ${escapeHtml(plan)}</span>`)
            .join("")}
        </div>
      </div>
    </li>`;
}

/** Aviso ámbar cuando la consulta pidió algo que la cartilla no cubre. */
function avisoTexto(info: CartillaData): string | null {
  const partes: string[] = [];

  if (info.especialidadNoDisponible) {
    partes.push(
      `No tenemos «${info.especialidadNoDisponible}» en esta cartilla. Especialidades disponibles: ${info.especialidadesDisponibles.join(
        ", "
      )}.`
    );
  }
  if (info.localidadNoDisponible) {
    partes.push(
      `${partes.length ? "Tampoco figura" : "No figura"} la localidad «${
        info.localidadNoDisponible
      }». Localidades disponibles: ${info.localidadesDisponibles.join(", ")}.`
    );
  }
  if (info.sinCoincidencias) {
    partes.push(
      "No encontramos prestadores para esa combinación exacta; te mostramos las alternativas más cercanas de tu cartilla."
    );
  }

  return partes.length ? partes.join(" ") : null;
}

function renderShell(): void {
  if (!data) return;
  const info = data;
  const aviso = avisoTexto(info);

  root.innerHTML = `
    <section class="av-card av-rise">
      <header class="av-header">
        ${avalianLogo()}
        <span class="av-pill"><span class="av-dot"></span>${escapeHtml(
          info.cartilla
        )}</span>
      </header>

      <div class="pr-hero">
        <p class="av-eyebrow">Cartilla médica · Autogestión</p>
        <h1 class="av-title">${escapeHtml(info.titulo)}</h1>
        <p class="pr-count" data-count role="status" aria-live="polite"></p>
      </div>

      ${
        aviso
          ? `<div class="pr-notice" role="status">${ICON_ALERT}<span>${escapeHtml(
              aviso
            )}</span></div>`
          : ""
      }

      <div class="pr-filters">
        <div>
          <span class="pr-filter__label">Especialidad</span>
          <div class="pr-chiprow" data-chips="especialidad"></div>
        </div>
        <div>
          <span class="pr-filter__label">Localidad</span>
          <div class="pr-chiprow" data-chips="localidad"></div>
        </div>
        <div class="pr-search">
          ${ICON_SEARCH}
          <input type="search" placeholder="Buscar por profesional, institución o dirección"
                 aria-label="Buscar prestadores" value="${escapeHtml(busqueda)}" />
        </div>
      </div>

      <ul class="pr-list" data-list></ul>

      <p class="pr-foot">
        Datos de demostración de la ${escapeHtml(info.cartilla)}. Confirmá
        disponibilidad y cobertura al sacar el turno; los aranceles y copagos
        pueden actualizarse.
      </p>
    </section>`;

  root
    .querySelector<HTMLInputElement>(".pr-search input")
    ?.addEventListener("input", (event) => {
      busqueda = (event.target as HTMLInputElement).value;
      syncChips();
      syncList();
    });

  syncChips();
  syncList();
}

function syncChips(): void {
  if (!data) return;
  const especialidades = root.querySelector<HTMLDivElement>(
    '[data-chips="especialidad"]'
  );
  const localidades = root.querySelector<HTMLDivElement>(
    '[data-chips="localidad"]'
  );
  if (!especialidades || !localidades) return;

  especialidades.innerHTML = chipsHtml(
    data.especialidadesDisponibles,
    filtroEspecialidad,
    "especialidad"
  );
  localidades.innerHTML = chipsHtml(
    data.localidadesDisponibles,
    filtroLocalidad,
    "localidad"
  );

  root.querySelectorAll<HTMLButtonElement>(".pr-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const dimension = chip.dataset.dimension;
      const valor = chip.dataset.valor || null;
      const teniaFoco = document.activeElement === chip;

      if (dimension === "especialidad") {
        filtroEspecialidad = filtroEspecialidad === valor ? null : valor;
      } else {
        filtroLocalidad = filtroLocalidad === valor ? null : valor;
      }

      syncChips();
      syncList();

      // syncChips rehace los chips: sin esto se pierde el foco de teclado.
      if (teniaFoco) {
        Array.from(root.querySelectorAll<HTMLButtonElement>(".pr-chip"))
          .find(
            (nuevo) =>
              nuevo.dataset.dimension === dimension &&
              (nuevo.dataset.valor || null) === valor
          )
          ?.focus();
      }
    });
  });
}

function syncList(): void {
  const list = root.querySelector<HTMLUListElement>("[data-list]");
  const count = root.querySelector<HTMLParagraphElement>("[data-count]");
  if (!list || !count) return;

  const items = resultados();
  const filtros = [filtroEspecialidad, filtroLocalidad].filter(Boolean);

  count.innerHTML = items.length
    ? `<strong>${items.length}</strong> ${
        items.length === 1 ? "profesional disponible" : "profesionales disponibles"
      }${filtros.length ? ` · ${escapeHtml(filtros.join(" · "))}` : ""}`
    : "Sin resultados para los filtros elegidos";

  if (items.length === 0) {
    list.innerHTML = `
      <li class="pr-empty">
        <span class="pr-empty__icon">${ICON_SEARCH}</span>
        <h3>No hay prestadores con esos filtros</h3>
        <p>Probá con otra especialidad o localidad, o limpiá la búsqueda para ver toda tu cartilla.</p>
      </li>`;
    return;
  }

  const animar = !listaYaAnimada;
  listaYaAnimada = true;
  list.innerHTML = items
    .map((item, index) => itemHtml(item, Math.min(index, 8), animar))
    .join("");
}

/* --- Conexión con el host ------------------------------------------------ */

function applyData(payload: CartillaData): void {
  data = {
    ...payload,
    catalogo: payload.catalogo?.length ? payload.catalogo : payload.prestadores
  };
  filtroEspecialidad = payload.especialidadConsultada;
  filtroLocalidad = payload.sinCoincidencias
    ? null
    : payload.localidadConsultada;
  busqueda = "";
  listaYaAnimada = false;
  renderShell();
}

const app = new App({
  name: "Avalian · Cartilla",
  version: "2.0.0"
});

app.ontoolresult = (result: CallToolResult) => {
  const payload = readResultData<CartillaData>(result, PRESTADORES_MARKER);
  if (payload?.catalogo?.length || payload?.prestadores?.length) {
    applyData(payload);
  }
};

app.ontoolcancelled = (params) => {
  showToast(params.reason ?? "La búsqueda fue cancelada.");
};

app.onerror = (error) => {
  console.error(error);
  showToast("Se produjo un error de comunicación con el host MCP.");
};

app.onhostcontextchanged = (ctx) => applyHostInsets(root, ctx);

if (STANDALONE) {
  applyData(MOCK);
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
        "No pudimos abrir la cartilla",
        "La conexión con la aplicación anfitriona falló. Cerrá y volvé a pedir los prestadores."
      );
    });
}
