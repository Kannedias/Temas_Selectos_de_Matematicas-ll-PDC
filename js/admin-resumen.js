// =========================================================================
// SICAL v2 - MÓDULO "RESUMEN GENERAL" & BUSCADOR GLOBAL
// =========================================================================

document.addEventListener("DOMContentLoaded", () => {
  // Cargar Resumen General real al iniciar el panel
  cargarResumenGeneral();

  // Recargar cada vez que se haga clic en la pestaña Resumen General
  const btnResumen = document.querySelector('[data-vista="resumen"]');
  if (btnResumen) {
    btnResumen.addEventListener("click", cargarResumenGeneral);
  }

  // Conectar Buscador Global de la Topbar (salta directo a la ficha del alumno)
  const buscadorGlobal = document.getElementById("buscador-global");
  if (buscadorGlobal) {
    buscadorGlobal.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;
      const q = buscadorGlobal.value.toLowerCase().trim();
      if (!q) return;

      if (!Array.isArray(padronAlumnos) || padronAlumnos.length === 0) {
        const res = await SicalAPI.post("obtener_grupos_y_alumnos");
        padronAlumnos = res.alumnos || [];
      }

      const encontrado = padronAlumnos.find(
        (a) => a.matricula.toLowerCase().includes(q) || a.nombre.toLowerCase().includes(q)
      );

      if (!encontrado) {
        alert(`🔍 No se encontró ningún alumno con "${buscadorGlobal.value}".`);
        return;
      }

      // Navegar a Mis Grupos y abrir directamente su Ficha Individual
      const navGrupos = document.querySelector('[data-vista="grupos"]');
      navegarSeccion("grupos", navGrupos);
      grupoSeleccionado = encontrado.grupo;
      abrirFichaAlumno(encontrado.matricula);
    });
  }
});

async function cargarResumenGeneral() {
  try {
    const res = await SicalAPI.post("obtener_resumen_general");
    const k = res.kpis || {};

    // KPI 1: Entregas Totales
    document.getElementById("kpi-entregas").textContent = `${k.pctEntregas ?? 0}%`;
    document.getElementById("ring-entregas")?.setAttribute("stroke-dasharray", `${k.pctEntregas ?? 0}, 100`);
    document.getElementById("kpi-entregas-delta").textContent = `${k.totalEntregas ?? 0} evidencias recibidas`;

    // KPI 2: Asistencia General
    document.getElementById("kpi-asistencia").textContent = `${k.pctAsistGeneral ?? 0}%`;
    document.getElementById("kpi-asistencia-detalle").textContent =
      `Regular ${k.pctAsistReg ?? 0}% • Dual ${k.pctAsistDual ?? 0}%`;

    // KPI 3: Cumplimiento
    document.getElementById("kpi-cumplimiento").textContent = `${k.pctCumplimiento ?? 0}%`;

    // KPI 4: Acreditación
    document.getElementById("kpi-aprobados").textContent = `${k.pctAprobados ?? 0}%`;
    document.getElementById("kpi-reprobados").textContent = `${k.pctReprobados ?? 0}%`;
    document.getElementById("kpi-acreditacion-conteo").textContent =
      `${k.aprobados ?? 0} Aprobados • ${k.reprobados ?? 0} Reprobados`;
    const arcLen = Math.round(((k.pctAprobados ?? 0) / 100) * 126);
    document.getElementById("arc-aprobados")?.setAttribute("stroke-dasharray", `${arcLen} 126`);

    // KPI 5: Incidencias & Alertas
    document.getElementById("kpi-incidencias-total").textContent = `${k.incActivas ?? 0} Activas`;
    document.getElementById("badge-incidencias").textContent = k.incActivas ?? 0;
    document.getElementById("kpi-alertas-riesgo").textContent =
      `${k.conveniosActivos ?? 0} Convenios / ${k.reprobados ?? 0} en Riesgo`;

    // Columna 1: Rendimiento Real por Grupo
    const contGrupos = document.getElementById("contenedor-rendimiento-grupos");
    const grupos = res.rendimientoGrupos || [];
    if (contGrupos) {
      contGrupos.innerHTML = grupos.length === 0
        ? `<p style="color:var(--text-secondary); font-size:0.82rem;">Sin grupos registrados en Alumnos.</p>`
        : grupos.map((g) => `
            <div class="group-progress-item" style="cursor:pointer;"
                 onclick="navegarSeccion('grupos', document.querySelector('[data-vista=grupos]')); abrirDetalleGrupo('${g.grupo}');">
              <div class="group-progress-meta">
                <div>
                  <span class="group-name">Grupo ${g.grupo}</span>
                  <span class="group-topic"> • ${g.totalAlumnos} alumnos (${g.duales} Dual)</span>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <strong style="color: var(--cyan-glow);">${g.pct}%</strong>
                  <span class="group-tag">Cumplimiento</span>
                </div>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width: ${g.pct}%;"></div>
              </div>
            </div>
          `).join("");
    }

    // Columna 2: Bitácora de Incidencias Recientes
    const contInc = document.getElementById("lista-incidencias-recientes");
    const incs = res.incidenciasRecientes || [];
    if (contInc) {
      contInc.innerHTML = incs.length === 0
        ? `<p style="color:#34d399; font-size:0.82rem;">✅ Sin incidencias registradas en bitácora.</p>`
        : incs.map((inc) => {
            const tLow = inc.tipo.toLowerCase();
            const clase = tLow.includes("médic") || tLow.includes("salud") ? "tipo-salud"
              : tLow.includes("convenio") ? "tipo-convenio"
              : tLow.includes("disciplina") ? "tipo-disciplina"
              : "tipo-falta";
            return `
              <div class="incident-item ${clase}">
                <div class="incident-top">${inc.nombre} (${inc.matricula})</div>
                <div class="incident-cat">${inc.tipo} • ${inc.estatus}</div>
                <div class="incident-desc">${inc.descripcion || "Sin observaciones."}</div>
              </div>
            `;
          }).join("");
    }

    // Columna 3: Top 5 Alumnos Mejor Aprovechamiento
    const contTop = document.getElementById("lista-top-alumnos");
    const top = res.topAlumnos || [];
    if (contTop) {
      contTop.innerHTML = top.length === 0
        ? `<p style="color:var(--text-secondary); font-size:0.82rem;">Aún no hay evaluaciones registradas.</p>`
        : top.map((al, i) => `
            <div class="top-student-card">
              <div class="rank-medal ${i < 3 ? "rank-" + (i + 1) : ""}">${i + 1}</div>
              <div class="student-meta">
                <div class="student-name">${al.nombre}</div>
                <div class="student-sub">Grupo ${al.grupo} • ${al.asistenciaPct}% Asist.</div>
              </div>
              <div class="student-score">${al.promedio}</div>
            </div>
          `).join("");
    }
  } catch (err) {
    console.error("Error cargando Resumen General:", err);
  }
}
<script src="js/admin-catalogo.js"></script>
