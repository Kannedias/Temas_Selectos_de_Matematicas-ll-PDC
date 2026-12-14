// =========================================================================
// SICAL v2 - MÓDULO "ASISTENCIA DIARIA (100% DOCENTE - PRESENCIAL / DUAL)"
// =========================================================================

let asistenciaEstadoDia = {}; // { matricula: { estatus, hora } }
let asistenciaStatsRango = {}; // { matricula: { sesiones, validas } }
let justificanteAlumnoActivo = null;

document.addEventListener("DOMContentLoaded", () => {
  const btnAsis = document.querySelector('[data-vista="asistencia"]');
  if (btnAsis) {
    btnAsis.addEventListener("click", () => {
      inicializarPanelAsistencia();
    });
  }
});

function obtenerFechaHoyISO() {
  const hoy = new Date();
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, "0");
  const dd = String(hoy.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function esFinDeSemana(fechaISO) {
  if (!fechaISO) return false;
  const [y, m, d] = fechaISO.split("-").map(Number);
  const diaSemana = new Date(y, m - 1, d).getDay(); // 0 = Dom, 6 = Sab
  return diaSemana === 0 || diaSemana === 6;
}

async function inicializarPanelAsistencia() {
  const hoyISO = obtenerFechaHoyISO();
  const inputFecha = document.getElementById("asis-fecha-dia");
  const inputInicio = document.getElementById("asis-rango-inicio");
  const inputFin = document.getElementById("asis-rango-fin");

  if (inputFecha && !inputFecha.value) inputFecha.value = hoyISO;
  if (inputInicio && !inputInicio.value) {
    // Primer día del mes actual por defecto para el cálculo acumulado
    inputInicio.value = hoyISO.substring(0, 8) + "01";
  }
  if (inputFin && !inputFin.value) inputFin.value = hoyISO;

  // Asegurar que tenemos el padrón de alumnos cargado (reutiliza el de Mis Grupos)
  if (!Array.isArray(padronAlumnos) || padronAlumnos.length === 0) {
    const tbody = document.getElementById("tbody-asistencia-diaria");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--cyan-soft);">⏳ Cargando padrón oficial de alumnos...</td></tr>`;
    }
    try {
      const res = await SicalAPI.post("obtener_grupos_y_alumnos");
      padronAlumnos = res.alumnos || [];
    } catch (err) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:#f87171;">⚠️ ${err.message}</td></tr>`;
      }
      return;
    }
  }

  poblarSelectorGruposAsistencia();
  await consultarAsistenciaGrupo();
}

function poblarSelectorGruposAsistencia() {
  const select = document.getElementById("asis-filtro-grupo");
  if (!select) return;

  const valorPrevio = select.value;
  const gruposUnicos = [...new Set(padronAlumnos.map(a => a.grupo))].sort();

  select.innerHTML = gruposUnicos
    .map(g => `<option value="${g}">Grupo ${g}</option>`)
    .join("");

  if (valorPrevio && gruposUnicos.includes(valorPrevio)) {
    select.value = valorPrevio;
  }
}

async function consultarAsistenciaGrupo() {
  const grupo = document.getElementById("asis-filtro-grupo")?.value || "";
  const fecha = document.getElementById("asis-fecha-dia")?.value || obtenerFechaHoyISO();
  const fechaInicio = document.getElementById("asis-rango-inicio")?.value || fecha;
  const fechaFin = document.getElementById("asis-rango-fin")?.value || fecha;

  // Candado visual de fin de semana
  const alertaFinde = document.getElementById("asis-alerta-finde");
  if (alertaFinde) {
    alertaFinde.classList.toggle("hidden", !esFinDeSemana(fecha));
  }

  const tbody = document.getElementById("tbody-asistencia-diaria");
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--cyan-soft);">⏳ Consultando pase de lista del ${fecha}...</td></tr>`;

  try {
    const res = await SicalAPI.post("consultar_asistencia_grupo", {
      grupo,
      fecha,
      fechaInicio,
      fechaFin
    });

    asistenciaEstadoDia = res.registrosDia || {};
    asistenciaStatsRango = res.statsRango || {};
    renderizarTablaAsistencia();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:#f87171;">⚠️ ${err.message}</td></tr>`;
  }
}

function obtenerAlumnosFiltradosAsistencia() {
  const grupo = document.getElementById("asis-filtro-grupo")?.value || "";
  const mod = document.getElementById("asis-filtro-modalidad")?.value || "TODOS";
  const texto = (document.getElementById("asis-filtro-texto")?.value || "").toLowerCase().trim();

  return padronAlumnos.filter(al => {
    if (grupo && al.grupo !== grupo) return false;
    if (mod !== "TODOS" && !al.modalidad.toLowerCase().includes(mod.toLowerCase())) return false;
    if (texto && !al.nombre.toLowerCase().includes(texto) && !al.matricula.toLowerCase().includes(texto)) {
      return false;
    }
    return true;
  });
}

function renderizarTablaAsistencia() {
  const tbody = document.getElementById("tbody-asistencia-diaria");
  if (!tbody) return;

  const lista = obtenerAlumnosFiltradosAsistencia();

  // Actualizar los 4 KPIs superiores según los alumnos visibles
  let presentes = 0;
  let faltas = 0;
  let justificadas = 0;

  lista.forEach(al => {
    const est = asistenciaEstadoDia[al.matricula]?.estatus || "";
    if (est.includes("Presente")) presentes++;
    else if (est === "Falta") faltas++;
    else if (est.includes("Justificada")) justificadas++;
  });

  const conRegistro = presentes + faltas + justificadas;
  const pctGeneral = conRegistro > 0 ? Math.round(((presentes + justificadas) / conRegistro) * 100) : 0;

  document.getElementById("asis-kpi-pct").textContent = `${pctGeneral}%`;
  document.getElementById("asis-kpi-presentes").textContent = `${presentes} / ${lista.length}`;
  document.getElementById("asis-kpi-justificadas").textContent = `${justificadas}`;
  document.getElementById("asis-kpi-faltas").textContent = `${faltas}`;

  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--text-secondary);">No hay alumnos para el grupo o modalidad seleccionada.</td></tr>`;
    return;
  }

  tbody.innerHTML = lista.map((al, idx) => {
    const esDual = al.modalidad.toLowerCase().includes("dual");
    const regDia = asistenciaEstadoDia[al.matricula] || { estatus: "", hora: "--" };
    const estatus = regDia.estatus;
    const hora = regDia.hora || "--";

    // Cálculo de % de asistencia acumulada en el rango
    const stat = asistenciaStatsRango[al.matricula];
    const pctAcum = stat && stat.sesiones > 0 ? Math.round((stat.validas / stat.sesiones) * 100) : 100;
    const colorBarra = pctAcum >= 80 ? "#10b981" : "#ef4444";

    // Foto de perfil o iniciales
    const avatarHtml = al.fotoUrl
      ? `<img src="${al.fotoUrl}" alt="Foto" style="width:34px; height:34px; border-radius:50%; object-fit:cover; border:1px solid var(--cyan-glow); flex-shrink:0;">`
      : `<div style="width:34px; height:34px; border-radius:50%; background:rgba(0,240,255,0.14); border:1px solid rgba(0,240,255,0.4); color:var(--cyan-glow); font-weight:800; font-size:0.75rem; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
           ${al.nombre.split(" ").slice(0, 2).map(p => p[0] || "").join("").toUpperCase()}
         </div>`;

    const esJustificada = estatus.includes("Justificada");
    const colorBordeSelect = estatus.includes("Presente")
      ? "rgba(16,185,129,0.55)"
      : estatus === "Falta"
      ? "rgba(239,68,68,0.6)"
      : esJustificada
      ? "rgba(168,85,247,0.6)"
      : "var(--border-glass)";

    return `
      <tr style="border-bottom:1px solid var(--border-glass); background:${idx % 2 === 0 ? "transparent" : "rgba(16,33,56,0.22)"};">
        <td style="padding:10px 12px; color:var(--text-muted);">${idx + 1}</td>
        <td style="padding:10px; font-family:monospace; color:var(--cyan-soft);">${al.matricula}</td>
        <td style="padding:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            ${avatarHtml}
            <span style="font-weight:700; color:#ffffff;">${al.nombre}</span>
          </div>
        </td>
        <td style="padding:10px; text-align:center;">
          <span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border-radius:6px;
                       background:${esDual ? "rgba(245,158,11,0.16)" : "rgba(16,185,129,0.16)"};
                       color:${esDual ? "#fbbf24" : "#34d399"};
                       border:1px solid ${esDual ? "rgba(245,158,11,0.35)" : "rgba(16,185,129,0.35)"};">
            ${esDual ? "💼 Dual" : "🏫 Presencial"}
          </span>
        </td>
        <td style="padding:10px; text-align:center; font-family:monospace; color:var(--text-secondary);">${hora}</td>
        <td style="padding:10px; text-align:center;">
          <div style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:center;">
            <select onchange="cambiarEstatusAlumnoAsistencia('${al.matricula}', this.value)"
                    style="background:#0f1d30; color:#ffffff; border:1px solid ${colorBordeSelect}; border-radius:6px; padding:5px 8px; font-size:0.78rem; font-weight:600; outline:none; cursor:pointer;">
              <option value="" ${estatus === "" ? "selected" : ""}>-- Sin pase --</option>
              <option value="Presente" ${estatus === "Presente" ? "selected" : ""}>✅ Presente</option>
              <option value="Falta" ${estatus === "Falta" ? "selected" : ""}>❌ Falta</option>
              <option value="Justificada (Médico)" ${estatus === "Justificada (Médico)" ? "selected" : ""}>🏥 Justificada (Médico)</option>
              <option value="Justificada (Plantel)" ${estatus === "Justificada (Plantel)" ? "selected" : ""}>🏫 Justificada (Plantel)</option>
            </select>
            ${esJustificada ? `
              <button type="button" onclick="abrirModalJustificante('${al.matricula}')" title="Subir comprobante médico o autorización del plantel a Drive"
                      style="background:rgba(168,85,247,0.18); color:#d8b4fe; border:1px solid rgba(168,85,247,0.45); border-radius:6px; padding:4px 8px; font-size:0.72rem; font-weight:700; cursor:pointer;">
                📎 Comprobante
              </button>
            ` : ""}
          </div>
        </td>
        <td style="padding:10px; text-align:center; min-width:110px;">
          <div style="display:flex; align-items:center; justify-content:center; gap:8px;">
            <div style="width:58px; height:7px; background:rgba(148,163,184,0.2); border-radius:4px; overflow:hidden;">
              <div style="width:${pctAcum}%; height:100%; background:${colorBarra};"></div>
            </div>
            <span style="font-size:0.76rem; font-weight:700; color:${pctAcum >= 80 ? "#34d399" : "#f87171"};">${pctAcum}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function obtenerHoraLocalActual() {
  return new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function cambiarEstatusAlumnoAsistencia(matricula, nuevoEstatus) {
  if (!nuevoEstatus) {
    delete asistenciaEstadoDia[matricula];
  } else {
    asistenciaEstadoDia[matricula] = {
      estatus: nuevoEstatus,
      hora: obtenerHoraLocalActual()
    };
  }
  renderizarTablaAsistencia();
}

function marcarVisiblesPresentes() {
  const fecha = document.getElementById("asis-fecha-dia")?.value || "";
  if (esFinDeSemana(fecha)) {
    alert("⚠️ La fecha seleccionada es fin de semana (sábado o domingo). Elige un día hábil de lunes a viernes.");
    return;
  }

  const visibles = obtenerAlumnosFiltradosAsistencia();
  const horaNow = obtenerHoraLocalActual();

  visibles.forEach(al => {
    const actual = asistenciaEstadoDia[al.matricula]?.estatus || "";
    // Solo marca Presente a los que aún no tienen estatus asignado
    if (!actual) {
      asistenciaEstadoDia[al.matricula] = {
        estatus: "Presente",
        hora: horaNow
      };
    }
  });

  renderizarTablaAsistencia();
}

async function guardarPaseListaAsistencia(btn) {
  const fecha = document.getElementById("asis-fecha-dia")?.value || "";
  if (!fecha) {
    alert("⚠️ Selecciona una fecha válida para guardar el pase de lista.");
    return;
  }
  if (esFinDeSemana(fecha)) {
    alert("⚠️ No se puede guardar pase de lista en sábado o domingo.");
    return;
  }

  // Solo guardamos los alumnos visibles en el filtro actual que tengan un estatus marcado
  const visibles = obtenerAlumnosFiltradosAsistencia();
  const registrosEnviar = visibles
    .filter(al => asistenciaEstadoDia[al.matricula]?.estatus)
    .map(al => ({
      matricula: al.matricula,
      nombre: al.nombre,
      grupo: al.grupo,
      modalidad: al.modalidad,
      hora: asistenciaEstadoDia[al.matricula].hora,
      estatus: asistenciaEstadoDia[al.matricula].estatus
    }));

  if (registrosEnviar.length === 0) {
    alert("⚠️ Marca al menos un alumno (Presente, Falta o Justificada) antes de guardar.");
    return;
  }

  const textoOrig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = "⏳ Guardando pase de lista...";

  try {
    const res = await SicalAPI.post("guardar_pase_lista", {
      fecha,
      registros: registrosEnviar
    });
    alert(`✅ ${res.mensaje}`);
    await consultarAsistenciaGrupo();
  } catch (err) {
    alert(`⚠️ Error al guardar:\n${err.message}`);
  } finally {
    btn.disabled = false;
    btn.innerHTML = textoOrig;
  }
}

// =========================================================================
// SUBIDA OPCIONAL DE COMPROBANTE DE JUSTIFICANTE (MÉDICO / PLANTEL)
// =========================================================================
function abrirModalJustificante(matricula) {
  const al = padronAlumnos.find(a => a.matricula === matricula);
  if (!al) return;

  justificanteAlumnoActivo = al;
  const tipoActual = asistenciaEstadoDia[matricula]?.estatus || "Justificada (Médico)";

  document.getElementById("just-alumno-info").textContent = `${al.nombre} (${al.matricula}) • Grupo ${al.grupo}`;
  document.getElementById("just-tipo").value = tipoActual.includes("Plantel") ? "Justificada (Plantel)" : "Justificada (Médico)";
  document.getElementById("just-motivo").value = "";
  document.getElementById("just-archivo").value = "";
  document.getElementById("modal-justificante-asistencia").classList.remove("hidden");
}

function cerrarModalJustificante() {
  document.getElementById("modal-justificante-asistencia")?.classList.add("hidden");
  justificanteAlumnoActivo = null;
}

async function enviarJustificanteDrive(btn) {
  if (!justificanteAlumnoActivo) return;

  const fecha = document.getElementById("asis-fecha-dia")?.value || obtenerFechaHoyISO();
  const tipoJustificante = document.getElementById("just-tipo").value;
  const motivo = document.getElementById("just-motivo").value.trim();
  const inputFile = document.getElementById("just-archivo");
  const archivo = inputFile?.files?.[0] || null;

  const textoOrig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = "⏳ Guardando en Drive...";

  try {
    let archivoBase64 = "";
    let nombreArchivo = "";
    let mimeType = "";

    if (archivo) {
      nombreArchivo = archivo.name;
      mimeType = archivo.type || "application/pdf";
      archivoBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(archivo);
      });
    }

    const res = await SicalAPI.post("subir_justificante_asistencia", {
      matricula: justificanteAlumnoActivo.matricula,
      nombre: justificanteAlumnoActivo.nombre,
      grupo: justificanteAlumnoActivo.grupo,
      fecha,
      tipoJustificante,
      motivo,
      archivoBase64,
      nombreArchivo,
      mimeType
    });

    // Asegurar que el estatus quede reflejado en la tabla del día
    asistenciaEstadoDia[justificanteAlumnoActivo.matricula] = {
      estatus: tipoJustificante,
      hora: asistenciaEstadoDia[justificanteAlumnoActivo.matricula]?.hora || obtenerHoraLocalActual()
    };

    alert(`✅ ${res.mensaje}`);
    cerrarModalJustificante();
    renderizarTablaAsistencia();
  } catch (err) {
    alert(`⚠️ Error al subir justificante:\n${err.message}`);
  } finally {
    btn.disabled = false;
    btn.innerHTML = textoOrig;
  }
}
