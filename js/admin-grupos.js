// =========================================================================
// SICAL v2 - MÓDULO "MIS GRUPOS" (3 NIVELES: TARJETAS -> LISTA -> FICHA)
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
  document.getElementById("grupos-vista-alumno")?.classList.toggle("hidden", vista !== "alumno");
}

async function cargarMisGrupos(forzar = false) {
  const contenedor = document.getElementById("contenedor-tarjetas-grupos");
  if (!contenedor) return;

  if (padronAlumnos.length > 0 && !forzar) {
    pintarTarjetasGrupos();
    return;
  }

  contenedor.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:2rem; color:var(--cyan-soft);">⏳ Sincronizando grupos, estatus e incidencias desde Google Sheets...</div>`;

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
    const conDisciplina = lista.filter(a => (a.disciplinariasCount || 0) > 0).length;
    const expedientesCompletos = conCarpeta === total && total > 0;

    return `
      <div class="kpi-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:0.75rem;">
        <div style="cursor:pointer;" onclick="abrirDetalleGrupo('${grp}')">
          <div class="kpi-header">
            <span style="color:var(--cyan-glow); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em;">Grupo Oficial</span>
            <span>➔</span>
          </div>
          <div class="kpi-value" style="margin:0.35rem 0;">Grupo ${grp}</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin:0.5rem 0;">
            <span style="font-size:0.72rem; padding:3px 8px; border-radius:12px; background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.35); font-weight:600;">
              🏫 ${presenciales} Presenciales
            </span>
            <span style="font-size:0.72rem; padding:3px 8px; border-radius:12px; background:rgba(245,158,11,0.15); color:#fbbf24; border:1px solid rgba(245,158,11,0.35); font-weight:600;">
              💼 ${duales} Duales
            </span>
            ${conDisciplina > 0 ? `
              <span style="font-size:0.72rem; padding:3px 8px; border-radius:12px; background:rgba(239,68,68,0.16); color:#f87171; border:1px solid rgba(239,68,68,0.38); font-weight:700;">
                🚨 ${conDisciplina} c/ Incidencia
              </span>
            ` : ""}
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
  const filtroEstatus = document.getElementById("filtro-grupo-estatus");
  if (filtroEstatus) filtroEstatus.value = "TODOS";

  const lista = padronAlumnos.filter(a => a.grupo === grupo);
  const duales = lista.filter(a => a.modalidad.toLowerCase().includes("dual")).length;
  const presenciales = lista.length - duales;

  document.getElementById("titulo-grupo-activo").textContent = `📘 Grupo ${grupo} • Padrón Oficial`;
  document.getElementById("subtitulo-grupo-activo").textContent = `${lista.length} alumnos activos (${presenciales} Presenciales • ${duales} Duales) — Haz clic en un alumno para ver su seguimiento`;

  cambiarSubvistaGrupos("lista");
  filtrarAlumnosGrupo();
}

function filtrarAlumnosGrupo() {
  const tbody = document.getElementById("tbody-alumnos-grupo");
  if (!tbody) return;

  const q = document.getElementById("filtro-grupo-texto").value.toLowerCase().trim();
  const mod = document.getElementById("filtro-grupo-modalidad").value;
  const est = document.getElementById("filtro-grupo-estatus")?.value || "TODOS";

  let filtrados = padronAlumnos.filter(a => a.grupo === grupoSeleccionado);

  if (mod !== "TODOS") {
    filtrados = filtrados.filter(a => a.modalidad.toLowerCase().includes(mod.toLowerCase()));
  }
  if (est === "PENDIENTES") {
    filtrados = filtrados.filter(a => (a.pendientesCount || 0) > 0);
  } else if (est === "INCIDENCIAS") {
    filtrados = filtrados.filter(a => (a.disciplinariasCount || 0) > 0 || (a.incidenciasTotal || 0) > 0);
  } else if (est === "SIN_CARPETA") {
    filtrados = filtrados.filter(a => !a.carpetaDriveUrl);
  }
  if (q) {
    filtrados = filtrados.filter(a =>
      a.nombre.toLowerCase().includes(q) || a.matricula.toLowerCase().includes(q)
    );
  }

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:var(--text-secondary);">Sin coincidencias con el filtro actual.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map((al, idx) => {
    const esDual = al.modalidad.toLowerCase().includes("dual");
    const tieneCarpeta = Boolean(al.carpetaDriveUrl);
    const pendientes = al.pendientesCount || 0;
    const discCount = al.disciplinariasCount || 0;
    const incTotal = al.incidenciasTotal || 0;

    // Semáforo rápido de estatus académico/expediente
    let badgeEstatus = "";
    if (!tieneCarpeta) {
      badgeEstatus = `<span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border-radius:6px; background:rgba(148,163,184,0.14); color:#94a3b8; border:1px solid rgba(148,163,184,0.3);">⚪ Sin expediente</span>`;
    } else if (pendientes > 0) {
      badgeEstatus = `<span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border-radius:6px; background:rgba(245,158,11,0.16); color:#fbbf24; border:1px solid rgba(245,158,11,0.38);">🟡 ${pendientes} pendiente(s)</span>`;
    } else {
      badgeEstatus = `<span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border-radius:6px; background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.35);">🟢 Al corriente</span>`;
    }

    // Insignia de incidencias disciplinarias / bitácora
    let badgeIncidencia = "";
    if (discCount > 0) {
      badgeIncidencia = `<span title="Alumno con reporte disciplinario en bitácora" style="margin-left:8px; font-size:0.7rem; font-weight:700; padding:2px 7px; border-radius:6px; background:rgba(239,68,68,0.18); color:#f87171; border:1px solid rgba(239,68,68,0.42);">🚨 ${discCount} Disciplinaria(s)</span>`;
    } else if (incTotal > 0) {
      badgeIncidencia = `<span title="Alumno con registro activo en bitácora" style="margin-left:8px; font-size:0.7rem; font-weight:700; padding:2px 7px; border-radius:6px; background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.35);">📋 ${incTotal} Registro(s)</span>`;
    }

    const celdaCarpeta = tieneCarpeta
      ? `<a href="${al.carpetaDriveUrl}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();"
            title="Abrir carpeta personal en Google Drive"
            style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:6px; background:rgba(0,240,255,0.14); color:var(--cyan-glow); border:1px solid rgba(0,240,255,0.4); text-decoration:none; font-size:0.78rem; font-weight:700;">
           📂 Drive
         </a>`
      : `<span style="font-size:0.74rem; color:var(--text-muted);">📁 --</span>`;

    return `
      <tr onclick="abrirFichaAlumno('${al.matricula}')"
          style="cursor:pointer; border-bottom:1px solid var(--border-glass); background:${idx % 2 === 0 ? "transparent" : "rgba(16,33,56,0.22)"}; transition:background 0.15s;"
          onmouseover="this.style.background='rgba(0,240,255,0.08)'"
          onmouseout="this.style.background='${idx % 2 === 0 ? "transparent" : "rgba(16,33,56,0.22)"}'">
        <td style="padding:10px 14px; color:var(--text-muted);">${idx + 1}</td>
        <td style="padding:10px; font-family:monospace; color:var(--cyan-soft);">${al.matricula}</td>
        <td style="padding:10px; font-weight:700; color:#ffffff;">
          ${al.nombre} ${badgeIncidencia}
        </td>
        <td style="padding:10px; text-align:center;">
          <span style="font-size:0.72rem; font-weight:700; padding:2px 8px; border-radius:6px;
                       background:${esDual ? "rgba(245,158,11,0.16)" : "rgba(16,185,129,0.16)"};
                       color:${esDual ? "#fbbf24" : "#34d399"};
                       border:1px solid ${esDual ? "rgba(245,158,11,0.35)" : "rgba(16,185,129,0.35)"};">
            ${al.modalidad}
          </span>
        </td>
        <td style="padding:10px; text-align:center;">${badgeEstatus}</td>
        <td style="padding:10px; text-align:center;">${celdaCarpeta}</td>
      </tr>
    `;
  }).join("");
}

// =========================================================================
// NIVEL 3: FICHA INDIVIDUAL DEL ALUMNO (SEGUIMIENTO SIN CALIFICAR)
// =========================================================================
async function abrirFichaAlumno(matricula) {
  const al = padronAlumnos.find(a => a.matricula === matricula);
  if (!al) return;

  cambiarSubvistaGrupos("alumno");

  const avatarEl = document.getElementById("ficha-alumno-avatar");
  if (al.fotoUrl) {
    avatarEl.innerHTML = `<img src="${al.fotoUrl}" alt="Foto" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
  } else {
    const iniciales = al.nombre.split(" ").slice(0, 2).map(p => p[0] || "").join("").toUpperCase();
    avatarEl.textContent = iniciales || "AL";
  }

  document.getElementById("ficha-alumno-nombre").textContent = al.nombre;
  document.getElementById("ficha-alumno-meta").textContent = `Matrícula: ${al.matricula} • Grupo ${al.grupo} • Modalidad ${al.modalidad}`;

  const btnDrive = document.getElementById("ficha-btn-drive");
  if (al.carpetaDriveUrl) {
    btnDrive.href = al.carpetaDriveUrl;
    btnDrive.classList.remove("hidden");
  } else {
    btnDrive.classList.add("hidden");
  }

  const contEvidencias = document.getElementById("ficha-lista-evidencias");
  const contIncidencias = document.getElementById("ficha-lista-incidencias");
  contEvidencias.innerHTML = `<div style="padding:1.2rem; text-align:center; color:var(--cyan-soft);">⏳ Consultando entregas...</div>`;
  contIncidencias.innerHTML = `<div style="padding:1.2rem; text-align:center; color:var(--cyan-soft);">⏳ Consultando bitácora...</div>`;

  try {
    const res = await SicalAPI.post("obtener_ficha_alumno", { matricula: al.matricula });

    // 1. Pintar historial de evidencias (solo seguimiento de estado y enlace)
    const evidencias = res.evidencias || [];
    if (evidencias.length === 0) {
      contEvidencias.innerHTML = `<div style="padding:1.2rem; text-align:center; color:var(--text-secondary); font-size:0.82rem;">Sin entregas registradas en Entregas_Evidencias aún.</div>`;
    } else {
      contEvidencias.innerHTML = evidencias.map(ev => {
        const links = ev.archivoUrl.split(/\s+/).filter(u => u.startsWith("http"));
        const enlacesHtml = links.map((url, idx) =>
          `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:var(--cyan-glow); font-weight:700; text-decoration:underline; margin-right:8px;">📄 Archivo ${idx + 1}</a>`
        ).join("") || `<span style="color:var(--text-muted);">Sin archivo</span>`;

        return `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 12px; border-bottom:1px solid var(--border-glass); font-size:0.82rem;">
            <div>
              <div style="font-weight:700; color:#ffffff;">${ev.actividad}</div>
              <div style="font-size:0.74rem; color:var(--text-muted);">${ev.fecha} • ${enlacesHtml}</div>
            </div>
            <span style="font-size:0.72rem; font-weight:700; padding:3px 9px; border-radius:6px; background:rgba(0,240,255,0.12); color:var(--cyan-soft); border:1px solid rgba(0,240,255,0.3);">
              ${ev.estado}
            </span>
          </div>
        `;
      }).join("");
    }

    // 2. Pintar bitácora de incidencias disciplinarias / acuerdos del alumno
    const incidencias = res.incidencias || [];
    if (incidencias.length === 0) {
      contIncidencias.innerHTML = `<div style="padding:1.2rem; text-align:center; color:#34d399; font-size:0.82rem;">✅ Sin reportes disciplinarios ni incidencias registradas.</div>`;
    } else {
      contIncidencias.innerHTML = incidencias.map(inc => {
        const esDisc = inc.tipo.toLowerCase().includes("disciplina") || inc.tipo.toLowerCase().includes("conducta");
        return `
          <div style="padding:10px 12px; margin-bottom:8px; border-radius:8px; background:rgba(15,29,48,0.85); border-left:3px solid ${esDisc ? "#ef4444" : "#f59e0b"}; font-size:0.82rem;">
            <div style="display:flex; justify-content:space-between; font-weight:700; color:${esDisc ? "#f87171" : "#fbbf24"};">
              <span>${esDisc ? "🚨" : "📋"} ${inc.tipo}</span>
              <span style="font-size:0.72rem; color:var(--text-muted);">${inc.fecha} • ${inc.estatus}</span>
            </div>
            <div style="color:var(--text-secondary); margin-top:4px;">${inc.descripcion || "Sin descripción detallada."}</div>
          </div>
        `;
      }).join("");
    }
  } catch (err) {
    contEvidencias.innerHTML = `<div style="padding:1rem; color:#f87171;">⚠️ ${err.message}</div>`;
    contIncidencias.innerHTML = "";
  }
}
