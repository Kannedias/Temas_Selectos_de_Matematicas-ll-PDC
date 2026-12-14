// =========================================================================
// SICAL v2 - MÓDULO "MIS GRUPOS"
// =========================================================================

let padronAlumnos = [];
let grupoSeleccionado = "";

document.addEventListener("DOMContentLoaded", () => {
  const btnGrupos = document.querySelector('[data-vista="grupos"]');
  if (btnGrupos) {
    btnGrupos.addEventListener("click", () => {
      cambiarSubvistaGrupos("tarjetas");
      cargarMisGrupos(false);
    });
  }
});

function cambiarSubvistaGrupos(vista) {
  document.getElementById("grupos-vista-tarjetas")?.classList.toggle("hidden", vista !== "tarjetas");
  document.getElementById("grupos-vista-lista")?.classList.toggle("hidden", vista !== "lista");
}

async function cargarMisGrupos(forzar = false) {
  const contenedor = document.getElementById("contenedor-tarjetas-grupos");
  if (!contenedor) return;

  if (padronAlumnos.length > 0 && !forzar) {
    pintarTarjetasGrupos();
    return;
  }

  contenedor.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:2rem; color:var(--cyan-soft);">⏳ Sincronizando grupos y alumnos desde la pestaña Alumnos...</div>`;

  try {
    const res = await SicalAPI.post("obtener_grupos_y_alumnos");
    padronAlumnos = res.alumnos || [];
    pintarTarjetasGrupos();
  } catch (err) {
    contenedor.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:2rem; color:#f87171;">⚠️ ${err.message}</div>`;
  }
}

function pintarTarjetasGrupos() {
  const contenedor = document.getElementById("contenedor-tarjetas-grupos");
  const gruposUnicos = [...new Set(padronAlumnos.map(a => a.grupo))].sort();

  if (gruposUnicos.length === 0) {
    contenedor.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:2rem; color:var(--text-secondary);">No se encontraron grupos registrados en la hoja Alumnos.</div>`;
    return;
  }

  contenedor.innerHTML = gruposUnicos.map(grp => {
    const lista = padronAlumnos.filter(a => a.grupo === grp);
    const total = lista.length;
    const duales = lista.filter(a => a.modalidad.toLowerCase().includes("dual")).length;
    const presenciales = total - duales;
    const conCarpeta = lista.filter(a => a.carpetaDriveUrl !== "").length;
    const expedientesCompletos = conCarpeta === total && total > 0;

    return `
      <div class="kpi-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:0.75rem;">
        <div style="cursor:pointer;" onclick="abrirDetalleGrupo('${grp}')">
          <div class="kpi-header">
            <span style="color:var(--cyan-glow); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em;">Grupo Oficial</span>
            <span>➔</span>
          </div>
          <div class="kpi-value" style="margin:0.35rem 0;">Grupo ${grp}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin:0.5rem 0;">
            <span style="font-size:0.74rem; padding:3px 9px; border-radius:12px; background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.35); font-weight:600;">
              🏫 ${presenciales} Presenciales
            </span>
            <span style="font-size:0.74rem; padding:3px 9px; border-radius:12px; background:rgba(245,158,11,0.15); color:#fbbf24; border:1px solid rgba(245,158,11,0.35); font-weight:600;">
              💼 ${duales} Duales
            </span>
          </div>
          <div class="kpi-footer">
            Matrícula: <strong>${total} Alumnos</strong> • Expedientes: <strong>${conCarpeta}/${total}</strong>
          </div>
        </div>

        <button class="btn-cyber-ghost"
                style="width:100%; justify-content:center; font-size:0.78rem; padding:7px 10px; border-color:${expedientesCompletos ? "rgba(16,185,129,0.45)" : "rgba(0,240,255,0.4)"}; color:${expedientesCompletos ? "#34d399" : "var(--cyan-glow)"};"
                onclick="event.stopPropagation(); generarExpedientesGrupo('${grp}', this)">
          ${expedientesCompletos ? "✅ Verificar / Actualizar Expedientes" : "📁 Generar Expedientes en Drive"}
        </button>
      </div>
    `;
  }).join("");
}

async function generarExpedientesGrupo(grupo, btn) {
  const textoOriginal = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = "⏳ Creando carpetas en Drive...";

  try {
    const res = await SicalAPI.post("generar_expedientes_grupo", { grupo });
    alert(`✅ Grupo ${grupo}\n${res.mensaje}`);
    await cargarMisGrupos(true);
  } catch (err) {
    alert(`⚠️ Error al generar expedientes:\n${err.message}`);
    btn.innerHTML = textoOriginal;
    btn.disabled = false;
  }
}

function abrirDetalleGrupo(grupo) {
  grupoSeleccionado = grupo;
  document.getElementById("filtro-grupo-texto").value = "";
  document.getElementById("filtro-grupo-modalidad").value = "TODOS";

  const total = padronAlumnos.filter(a => a.grupo === grupo).length;
  document.getElementById("titulo-grupo-activo").textContent = `📘 Grupo ${grupo} • Padrón Oficial`;
  document.getElementById("subtitulo-grupo-activo").textContent = `${total} alumnos activos`;

  cambiarSubvistaGrupos("lista");
  filtrarAlumnosGrupo();
}

function filtrarAlumnosGrupo() {
  const tbody = document.getElementById("tbody-alumnos-grupo");
  if (!tbody) return;

  const q = document.getElementById("filtro-grupo-texto").value.toLowerCase().trim();
  const mod = document.getElementById("filtro-grupo-modalidad").value;

  let filtrados = padronAlumnos.filter(a => a.grupo === grupoSeleccionado);
  if (mod !== "TODOS") {
    filtrados = filtrados.filter(a => a.modalidad.toLowerCase().includes(mod.toLowerCase()));
  }
  if (q) {
    filtrados = filtrados.filter(a =>
      a.nombre.toLowerCase().includes(q) || a.matricula.toLowerCase().includes(q)
    );
  }

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem; color:var(--text-secondary);">Sin coincidencias con el filtro actual.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map((al, idx) => {
    const esDual = al.modalidad.toLowerCase().includes("dual");
    const tieneCarpeta = Boolean(al.carpetaDriveUrl);

    const celdaCarpeta = tieneCarpeta
      ? `<a href="${al.carpetaDriveUrl}" target="_blank" rel="noopener noreferrer" title="Abrir carpeta personal en Google Drive"
            style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:6px; background:rgba(0,240,255,0.14); color:var(--cyan-glow); border:1px solid rgba(0,240,255,0.4); text-decoration:none; font-size:0.78rem; font-weight:700;">
           📂 Drive
         </a>`
      : `<span title="Genera expedientes en la tarjeta del grupo para crear su carpeta"
               style="display:inline-flex; align-items:center; gap:4px; padding:4px 10px; border-radius:6px; background:rgba(148,163,184,0.1); color:var(--text-muted); border:1px solid rgba(148,163,184,0.2); font-size:0.75rem;">
           📁 Sin carpeta
         </span>`;

    return `
      <tr style="border-bottom:1px solid var(--border-glass); background:${idx % 2 === 0 ? "transparent" : "rgba(16,33,56,0.22)"};">
        <td style="padding:10px 14px; color:var(--text-muted);">${idx + 1}</td>
        <td style="padding:10px; font-family:monospace; color:var(--cyan-soft);">${al.matricula}</td>
        <td style="padding:10px; font-weight:700; color:#ffffff;">${al.nombre}</td>
        <td style="padding:10px; text-align:center;">
          <span style="font-size:0.72rem; font-weight:700; padding:2px 8px; border-radius:6px;
                       background:${esDual ? "rgba(245,158,11,0.16)" : "rgba(16,185,129,0.16)"};
                       color:${esDual ? "#fbbf24" : "#34d399"};
                       border:1px solid ${esDual ? "rgba(245,158,11,0.35)" : "rgba(16,185,129,0.35)"};">
            ${al.modalidad}
          </span>
        </td>
        <td style="padding:10px; text-align:center;">${celdaCarpeta}</td>
      </tr>
    `;
  }).join("");
}
