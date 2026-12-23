/* =========================================================================
   SICAL v2 - MÓDULO CALIFICACIONES & ACTAS (js/admin-calificaciones.js)
   Ponderación configurable + Regla de 8 pts (1 intento) + Alertas Convenio/Disciplina
   ========================================================================= */

window.califAlumnosCache = [];
window.califPaginaActual = 1;
window.califTamanoPagina = 10;
window.califConveniosMap = {};
window.califDisciplinaMap = {};

window.cargarModuloCalificaciones = async function () {
  const tbody = document.getElementById("tbody-calificaciones");
  const selGrupo = document.getElementById("calif-filtro-grupo");
  const selParcial = document.getElementById("calif-filtro-parcial");
  if (!tbody) return;

  const grupo = selGrupo?.value || "TODOS";
  const parcial = selParcial?.value || "Parcial 1";

  tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:1.5rem; color:var(--text-muted);">⏳ Cruzando tareas, asistencias y calificaciones previas...</td></tr>`;

  try {
    const data = await SicalAPI.post("obtener_calificaciones_grupo", { grupo, parcial });
    window.califConveniosMap = data.conveniosMap || {};
    window.califDisciplinaMap = data.disciplinaMap || {};

    if (selGrupo && data.grupos && selGrupo.options.length <= 1) {
      selGrupo.innerHTML = `<option value="TODOS">Todos los grupos</option>` +
        data.grupos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
      if (grupo !== "TODOS" && data.grupos.includes(grupo)) selGrupo.value = grupo;
    }

    window.califAlumnosCache = data.alumnos || [];
    window.califPaginaActual = 1;
    window.recalcularTablaCalificaciones(false);
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:1.5rem; color:#f87171;">❌ Error: ${err.message}</td></tr>`;
  }
};

window.cambiarTamanoPaginaCalif = function (nuevoTamano) {
  window.califTamanoPagina = parseInt(nuevoTamano, 10) || 10;
  window.califPaginaActual = 1;
  window.recalcularTablaCalificaciones(false);
};

window.cambiarPaginaCalif = function (delta) {
  window.califPaginaActual += delta;
  window.recalcularTablaCalificaciones(false);
};

window.obtenerConfigCalificaciones = function () {
  const pTareas = parseFloat(document.getElementById("calif-peso-tareas")?.value) || 0;
  const pAsist  = parseFloat(document.getElementById("calif-peso-asist")?.value) || 0;
  const pPart   = parseFloat(document.getElementById("calif-peso-part")?.value) || 0;
  const pExam   = parseFloat(document.getElementById("calif-peso-exam")?.value) || 0;
  const pExpo   = parseFloat(document.getElementById("calif-peso-expo")?.value) || 0;
  const metaPts = Math.max(1, parseFloat(document.getElementById("calif-meta-pts")?.value) || 8);
  const pctEx   = parseFloat(document.getElementById("calif-pct-exento")?.value) || 80;

  const suma = Math.round((pTareas + pAsist + pPart + pExam + pExpo) * 10) / 10;
  const badgeSuma = document.getElementById("calif-suma-ponderacion");
  if (badgeSuma) {
    badgeSuma.textContent = `Suma: ${suma}%`;
    const ok = Math.abs(suma - 100) < 0.01;
    badgeSuma.style.color = ok ? "#34d399" : "#f87171";
    badgeSuma.style.background = ok ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.15)";
  }

  return { pTareas, pAsist, pPart, pExam, pExpo, metaPts, pctEx, suma };
};

window.calcularFilaAlumno = function (al, cfg) {
  const pts = Math.max(0, parseFloat(al.partPts) || 0);
  const exento = pts >= cfg.metaPts;

  const topeConvenio = (window.califConveniosMap[al.matricula] !== undefined)
    ? window.califConveniosMap[al.matricula]
    : null;
  const factorConvenio = topeConvenio !== null ? (topeConvenio / 100) : 1;

  const tareasAporte = (al.tareasProm100 / 100) * cfg.pTareas;
  const asistAporte  = (al.asistPct / 100) * cfg.pAsist;

  const factorPart = exento ? 1 : Math.min(1, pts / cfg.metaPts);
  const partAporte = factorPart * cfg.pPart;

  const notaExamNum = parseFloat(al.examenNota);
  const examNotaBase = exento
    ? (isNaN(notaExamNum) ? cfg.pctEx : Math.max(cfg.pctEx, notaExamNum))
    : (isNaN(notaExamNum) ? 0 : notaExamNum);
  const examAporte = ((examNotaBase * factorConvenio) / 100) * cfg.pExam;

  const notaExpoNum = parseFloat(al.expoNota);
  const expoAporte = cfg.pExpo > 0 && !isNaN(notaExpoNum)
    ? (notaExpoNum / 100) * cfg.pExpo
    : 0;

  const total100 = Math.round((tareasAporte + asistAporte + partAporte + examAporte + expoAporte) * 10) / 10;
  const total10 = (total100 / 10).toFixed(1);

  return {
    tareasAporte: Math.round(tareasAporte * 10) / 10,
    asistAporte: Math.round(asistAporte * 10) / 10,
    partAporte: Math.round(partAporte * 10) / 10,
    examAporte: Math.round((examAporte + expoAporte) * 10) / 10,
    total100,
    total10,
    exento,
    topeConvenio
  };
};

window.recalcularTablaCalificaciones = function (resetearPagina = false) {
  const tbody = document.getElementById("tbody-calificaciones");
  if (!tbody) return;

  if (resetearPagina) window.califPaginaActual = 1;

  const cfg = window.obtenerConfigCalificaciones();
  const filtroTxt = (document.getElementById("calif-filtro-texto")?.value || "").trim().toLowerCase();

  const lista = window.califAlumnosCache.filter(al =>
    !filtroTxt ||
    al.nombre.toLowerCase().includes(filtroTxt) ||
    al.matricula.toLowerCase().includes(filtroTxt)
  );

  const total = lista.length;
  const totalPaginas = Math.max(1, Math.ceil(total / window.califTamanoPagina));
  if (window.califPaginaActual < 1) window.califPaginaActual = 1;
  if (window.califPaginaActual > totalPaginas) window.califPaginaActual = totalPaginas;

  const inicio = (window.califPaginaActual - 1) * window.califTamanoPagina;
  const fin = Math.min(inicio + window.califTamanoPagina, total);
  const paginaItems = lista.slice(inicio, fin);

  const infoEl = document.getElementById("calif-info-paginacion");
  const pagEl  = document.getElementById("calif-pagina-actual");
  const btnPrev = document.getElementById("calif-btn-prev");
  const btnNext = document.getElementById("calif-btn-next");

  if (infoEl) infoEl.textContent = total === 0 ? "0 registros" : `Mostrando ${inicio + 1}–${fin} de ${total}`;
  if (pagEl) pagEl.textContent = `Página ${window.califPaginaActual} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = window.califPaginaActual <= 1;
  if (btnNext) btnNext.disabled = window.califPaginaActual >= totalPaginas;

  if (paginaItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:1.5rem; color:var(--text-muted);">No hay alumnos para mostrar.</td></tr>`;
    return;
  }

  tbody.innerHTML = paginaItems.map(al => {
    const r = window.calcularFilaAlumno(al, cfg);
    const repDisciplina = window.califDisciplinaMap[al.matricula] || 0;

    let etiquetaAlerta = "";
    if (r.topeConvenio !== null) {
      etiquetaAlerta = `<div style="margin-top:3px;"><span style="background:rgba(245,158,11,0.2); color:#fcd34d; padding:1px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">🤝 Convenio (máx ${r.topeConvenio}%)</span></div>`;
    } else if (repDisciplina >= 3) {
      etiquetaAlerta = `<div style="margin-top:3px;"><span style="background:rgba(239,68,68,0.22); color:#fca5a5; padding:1px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">🚫 ${repDisciplina} reportes (Sin derecho)</span></div>`;
    }

    const badgeEx = r.exento
      ? `<span style="background:rgba(16,185,129,0.2); color:#34d399; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">🏆 Exento (${cfg.pctEx}%)</span>`
      : `<span style="color:var(--text-muted); font-size:0.7rem;">${al.partPts || 0}/${cfg.metaPts} pts</span>`;

    const colorFinal = r.total100 >= 60 ? "#34d399" : "#f87171";

    return `
      <tr style="border-bottom:1px solid var(--border-glass);">
        <td style="padding:9px 10px;">
          <strong style="color:#fff;">${al.nombre}</strong><br>
          <small style="color:var(--cyan-soft); font-family:monospace;">${al.matricula} • G-${al.grupo}</small>
          ${etiquetaAlerta}
        </td>
        <td style="padding:9px; text-align:center;">
          <strong>${(al.tareasProm100 / 10).toFixed(1)}</strong><br>
          <small style="color:var(--text-muted);">${al.tareasProm100}% (${r.tareasAporte} pts)</small>
        </td>
        <td style="padding:9px; text-align:center;">
          <strong>${al.asistPct}%</strong><br>
          <small style="color:var(--text-muted);">${r.asistAporte} pts</small>
        </td>
        <td style="padding:9px; text-align:center;">
          <input type="number" min="0" max="20" step="1" value="${al.partPts || 0}"
                 oninput="actualizarValorCalif('${al.matricula}', 'partPts', this.value)"
                 style="width:58px; background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:4px; border-radius:6px; text-align:center;">
          <div style="margin-top:3px;">${badgeEx}</div>
        </td>
        <td style="padding:9px; text-align:center;">
          <input type="number" min="0" max="100" value="${al.examenNota === '' ? '' : al.examenNota}"
                 placeholder="${r.exento ? cfg.pctEx : '0-100'}"
                 oninput="actualizarValorCalif('${al.matricula}', 'examenNota', this.value)"
                 style="width:66px; background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:4px; border-radius:6px; text-align:center;">
        </td>
        <td style="padding:9px; text-align:center;">
          <input type="number" min="0" max="100" value="${al.expoNota === '' ? '' : al.expoNota}"
                 placeholder="${cfg.pExpo > 0 ? '0-100' : 'Opcional'}"
                 ${cfg.pExpo <= 0 ? 'disabled' : ''}
                 oninput="actualizarValorCalif('${al.matricula}', 'expoNota', this.value)"
                 style="width:66px; background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:4px; border-radius:6px; text-align:center; opacity:${cfg.pExpo > 0 ? '1' : '0.45'};">
        </td>
        <td style="padding:9px; text-align:center; font-weight:800; color:${colorFinal}; font-size:0.95rem;">
          ${r.total10}
        </td>
        <td style="padding:9px; text-align:center; font-weight:700; color:${colorFinal};">
          ${r.total100}
        </td>
      </tr>
    `;
  }).join("");
};

window.actualizarValorCalif = function (matricula, campo, valor) {
  const al = window.califAlumnosCache.find(x => x.matricula === matricula);
  if (!al) return;
  al[campo] = valor;
  window.recalcularTablaCalificaciones(false);
};

window.guardarCalificacionesParcial = async function (btn) {
  const cfg = window.obtenerConfigCalificaciones();
  const parcial = document.getElementById("calif-filtro-parcial")?.value || "Parcial 1";

  if (Math.abs(cfg.suma - 100) >= 0.01) {
    if (!confirm(`⚠️ Tus ponderaciones suman ${cfg.suma}% (no 100%). ¿Deseas guardar de todos modos?`)) return;
  }

  const registros = window.califAlumnosCache.map(al => {
    const r = window.calcularFilaAlumno(al, cfg);
    return {
      matricula: al.matricula,
      tareasAporte: r.tareasAporte,
      partAporte: r.partAporte,
      asistAporte: r.asistAporte,
      examAporte: r.examAporte,
      total100: r.total100,
      partPts: parseFloat(al.partPts) || 0,
      examenNota: al.examenNota === "" ? "" : al.examenNota,
      expoNota: al.expoNota === "" ? "" : al.expoNota,
      exento: r.exento
    };
  });

  const textoOriginal = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

  try {
    const res = await SicalAPI.post("guardar_calificaciones_parcial", { parcial, registros });
    alert("✅ " + res.mensaje);
  } catch (err) {
    alert("❌ Error al guardar: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = textoOriginal; }
  }
};
