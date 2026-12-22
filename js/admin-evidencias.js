/* =========================================================================
   SICAL v2 - MÓDULO REPOSITORIO DE EVIDENCIAS (js/admin-evidencias.js)
   Con paginación de 10 / 20 / 50 registros
   ========================================================================= */

window.evidenciasCache = [];
window.eviPaginaActual = 1;
window.eviTamanoPagina = 10;

window.cargarRepositorioEvidencias = async function (forzar = false) {
  const tbody = document.getElementById("tbody-repositorio-evidencias");
  if (!tbody) return;

  if (!forzar && window.evidenciasCache.length > 0) {
    window.renderizarRepositorioEvidencias();
    return;
  }

  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">⏳ Cargando evidencias...</td></tr>`;

  try {
    const data = await SicalAPI.post("obtener_repositorio_evidencias");
    window.evidenciasCache = data.evidencias || [];
    window.eviPaginaActual = 1;
    window.poblarFiltrosEvidencias();
    window.renderizarRepositorioEvidencias();
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:#f87171;">❌ Error: ${err.message}</td></tr>`;
  }
};

window.poblarFiltrosEvidencias = function () {
  const selGrupo = document.getElementById("evi-filtro-grupo");
  const selActividad = document.getElementById("evi-filtro-actividad");

  if (selGrupo) {
    const grupos = [...new Set(window.evidenciasCache.map(e => e.grupo).filter(Boolean))].sort();
    const prev = selGrupo.value || "TODOS";
    selGrupo.innerHTML = `<option value="TODOS">Todos los grupos</option>` +
      grupos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
    selGrupo.value = grupos.includes(prev) ? prev : "TODOS";
  }

  if (selActividad) {
    const actividades = [...new Set(window.evidenciasCache.map(e => e.actividad).filter(Boolean))].sort();
    const prev = selActividad.value || "TODAS";
    selActividad.innerHTML = `<option value="TODAS">Todas las actividades</option>` +
      actividades.map(a => `<option value="${a}">${a}</option>`).join("");
    selActividad.value = actividades.includes(prev) ? prev : "TODAS";
  }
};

window.cambiarTamanoPaginaEvidencias = function (nuevoTamano) {
  window.eviTamanoPagina = parseInt(nuevoTamano, 10) || 10;
  window.eviPaginaActual = 1;
  window.renderizarRepositorioEvidencias();
};

window.cambiarPaginaEvidencias = function (delta) {
  window.eviPaginaActual += delta;
  window.renderizarRepositorioEvidencias();
};

window.renderizarRepositorioEvidencias = function (resetearPagina = false) {
  const tbody = document.getElementById("tbody-repositorio-evidencias");
  if (!tbody) return;

  if (resetearPagina) window.eviPaginaActual = 1;

  const fGrupo = document.getElementById("evi-filtro-grupo")?.value || "TODOS";
  const fActividad = document.getElementById("evi-filtro-actividad")?.value || "TODAS";
  const fEstado = document.getElementById("evi-filtro-estado")?.value || "TODOS";
  const fTexto = (document.getElementById("evi-filtro-texto")?.value || "").trim().toLowerCase();

  const filtradas = window.evidenciasCache.filter(e => {
    const okGrupo = fGrupo === "TODOS" || e.grupo === fGrupo;
    const okAct = fActividad === "TODAS" || e.actividad === fActividad;
    const okEst = fEstado === "TODOS" || (e.estado || "").toLowerCase() === fEstado.toLowerCase();
    const okTxt = !fTexto ||
      e.nombre.toLowerCase().includes(fTexto) ||
      e.matricula.toLowerCase().includes(fTexto) ||
      e.actividad.toLowerCase().includes(fTexto);
    return okGrupo && okAct && okEst && okTxt;
  });

  const total = filtradas.length;
  const totalPaginas = Math.max(1, Math.ceil(total / window.eviTamanoPagina));
  if (window.eviPaginaActual < 1) window.eviPaginaActual = 1;
  if (window.eviPaginaActual > totalPaginas) window.eviPaginaActual = totalPaginas;

  const inicio = (window.eviPaginaActual - 1) * window.eviTamanoPagina;
  const fin = Math.min(inicio + window.eviTamanoPagina, total);
  const paginaItems = filtradas.slice(inicio, fin);

  // Actualizar controles de paginación
  const infoEl = document.getElementById("evi-info-paginacion");
  const pagEl = document.getElementById("evi-pagina-actual");
  const btnPrev = document.getElementById("evi-btn-prev");
  const btnNext = document.getElementById("evi-btn-next");

  if (infoEl) infoEl.textContent = total === 0 ? "0 registros" : `Mostrando ${inicio + 1}–${fin} de ${total}`;
  if (pagEl) pagEl.textContent = `Página ${window.eviPaginaActual} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = window.eviPaginaActual <= 1;
  if (btnNext) btnNext.disabled = window.eviPaginaActual >= totalPaginas;

  if (paginaItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">No hay evidencias que coincidan con los filtros.</td></tr>`;
    return;
  }

  const estadosOpciones = [
    "Pendiente de Revisión",
    "Requiere Corrección",
    "Cumplida",
    "No Entregada"
  ];

  tbody.innerHTML = paginaItems.map(e => {
    const opts = estadosOpciones.map(est =>
      `<option value="${est}" ${(e.estado || "").toLowerCase() === est.toLowerCase() ? "selected" : ""}>${est}</option>`
    ).join("");

    const linkBtn = e.archivoUrl
      ? `<a href="${e.archivoUrl}" target="_blank" rel="noopener noreferrer" class="btn-cyber-ghost" style="padding:4px 10px; font-size:0.76rem; text-decoration:none; display:inline-block;">📂 Abrir</a>`
      : `<span style="color:var(--text-muted); font-size:0.75rem;">Sin archivo</span>`;

    const notaSegura = isNaN(parseFloat(e.calificacion)) ? "" : e.calificacion;

    return `
      <tr style="border-bottom:1px solid var(--border-glass);">
        <td style="padding:10px 12px;">
          <strong style="color:#fff;">${e.nombre}</strong><br>
          <small style="color:var(--cyan-soft); font-family:monospace;">${e.matricula} • G-${e.grupo} • ${e.fecha}</small>
        </td>
        <td style="padding:10px;">
          <span>${e.actividad}</span>
        </td>
        <td style="padding:10px; text-align:center;">
          ${linkBtn}
        </td>
        <td style="padding:10px; text-align:center;">
          <select id="evi-est-${e.filaFisica}" style="background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:5px 8px; border-radius:6px; font-size:0.78rem;">
            ${opts}
          </select>
        </td>
        <td style="padding:10px; text-align:center;">
          <input type="number" id="evi-cal-${e.filaFisica}" min="0" max="100" value="${notaSegura}"
                 placeholder="0-100"
                 style="width:72px; background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:5px 6px; border-radius:6px; font-size:0.8rem; text-align:center;">
        </td>
        <td style="padding:10px;">
          <div style="display:flex; gap:6px; align-items:center;">
            <input type="text" id="evi-obs-${e.filaFisica}" value="${(e.observacion || "").replace(/"/g, "&quot;")}"
                   placeholder="Observación / feedback..."
                   style="flex:1; min-width:130px; background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:5px 8px; border-radius:6px; font-size:0.78rem;">
            <button id="evi-btn-${e.filaFisica}" class="btn-cyber" style="padding:5px 10px; font-size:0.76rem;"
                    onclick="guardarDictamenEvidencia(${e.filaFisica})">
              💾
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
};

window.guardarDictamenEvidencia = async function (filaFisica) {
  const estEl = document.getElementById(`evi-est-${filaFisica}`);
  const calEl = document.getElementById(`evi-cal-${filaFisica}`);
  const obsEl = document.getElementById(`evi-obs-${filaFisica}`);
  const btn = document.getElementById(`evi-btn-${filaFisica}`);
  if (!estEl || !btn) return;

  btn.disabled = true;
  btn.innerText = "⏳";

  try {
    await SicalAPI.post("dictaminar_evidencia", {
      filaFisica: filaFisica,
      estado: estEl.value,
      calificacion: calEl?.value || "",
      observacion: obsEl?.value || ""
    });

    const item = window.evidenciasCache.find(x => x.filaFisica === filaFisica);
    if (item) {
      item.estado = estEl.value;
      item.calificacion = calEl?.value || "";
      item.observacion = obsEl?.value || "";
    }

    btn.innerText = "✅";
    setTimeout(() => { btn.innerText = "💾"; btn.disabled = false; }, 1200);
  } catch (err) {
    alert("❌ Error al guardar dictamen: " + err.message);
    btn.innerText = "💾";
    btn.disabled = false;
  }
};
