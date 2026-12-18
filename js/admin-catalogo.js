/* =========================================================================
   SICAL v2 - MÓDULO CATÁLOGO DE TAREAS (js/admin-catalogo.js)
   ========================================================================= */

window.catalogoTareasCache = [];

window.cargarCatalogoTareas = async function (forzar = false) {
  const tbody = document.getElementById("tabla-catalogo-general");
  if (!tbody) return;

  if (!forzar && window.catalogoTareasCache.length > 0) {
    window.renderizarCatalogoTareas();
    return;
  }

  tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:1.5rem;">⏳ Cargando catálogo de tareas...</td></tr>`;

  try {
    const data = await SicalAPI.post("obtener_catalogo_tareas");
    window.catalogoTareasCache = data.tareas || [];
    window.poblarFiltroGruposCatalogo();
    window.renderizarCatalogoTareas();
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:1.5rem; color:#f87171;">❌ Error: ${err.message}</td></tr>`;
  }
};

window.poblarFiltroGruposCatalogo = function () {
  const select = document.getElementById("filtro-grupo-catalogo");
  if (!select) return;

  const grupos = [...new Set(window.catalogoTareasCache.map(t => t.grupo).filter(Boolean))].sort();
  const valorPrevio = select.value || "TODOS";

  select.innerHTML = `<option value="TODOS">Todos los grupos</option>` +
    grupos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
  select.value = grupos.includes(valorPrevio) ? valorPrevio : "TODOS";
};

window.renderizarCatalogoTareas = function () {
  const tbody = document.getElementById("tabla-catalogo-general");
  if (!tbody) return;

  const filtroGrupo = document.getElementById("filtro-grupo-catalogo")?.value || "TODOS";
  const filtroEstatus = document.getElementById("filtro-estatus-catalogo")?.value || "TODOS";

  const filtradas = window.catalogoTareasCache.filter(t => {
    const okGrupo = (filtroGrupo === "TODOS" || t.grupo === filtroGrupo || t.grupo.toLowerCase() === "todos");
    const okEstatus = (filtroEstatus === "TODOS" || t.estatus.toLowerCase() === filtroEstatus.toLowerCase());
    return okGrupo && okEstatus;
  });

  if (filtradas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:1.5rem; opacity:0.75;">No hay tareas con esos filtros.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtradas.map(t => {
    const selActiva = t.estatus === "Activa" ? "selected" : "";
    const selConcluida = t.estatus === "Concluida" ? "selected" : "";
    const selReabierta = t.estatus === "Reabierta" ? "selected" : "";

    const badgeColor =
      t.estatus === "Activa" ? "#16a34a" :
      t.estatus === "Reabierta" ? "#d97706" : "#64748b";

    const origen = t.classroomId
      ? `<span style="font-size:0.72rem; opacity:0.75;"> · Classroom</span>`
      : "";

    return `
      <tr>
        <td style="padding:10px;">
          <strong>${t.id}</strong> — ${t.titulo}${origen}<br>
          <small style="opacity:0.75;">Unidad: ${t.subUnidad || "General"} | Límite: ${t.fechaLimite || "Sin fecha"} | ${t.puntos} pts</small>
        </td>
        <td style="padding:10px; text-align:center;">${t.grupo}</td>
        <td style="padding:10px; text-align:center;">
          <span id="badge-estatus-${t.filaFisica}" style="background:${badgeColor}; color:#fff; padding:4px 10px; border-radius:12px; font-size:0.8rem; font-weight:600;">
            ${t.estatus}
          </span>
        </td>
        <td style="padding:10px; text-align:center;">
          <select id="sel-estatus-${t.filaFisica}" style="padding:5px 8px; border-radius:6px; border:1px solid #cbd5e1;">
            <option value="Activa" ${selActiva}>Activa</option>
            <option value="Concluida" ${selConcluida}>Concluida</option>
            <option value="Reabierta" ${selReabierta}>Reabierta</option>
          </select>
        </td>
        <td style="padding:10px; text-align:center;">
          <button id="btn-guardar-tarea-${t.filaFisica}" class="btn-cyber-ghost" onclick="guardarEstatusTarea(${t.filaFisica})">
            💾 Guardar
          </button>
        </td>
      </tr>
    `;
  }).join("");
};

window.guardarEstatusTarea = async function (filaFisica) {
  const select = document.getElementById(`sel-estatus-${filaFisica}`);
  const btn = document.getElementById(`btn-guardar-tarea-${filaFisica}`);
  if (!select || !btn) return;

  const nuevoEstatus = select.value;
  btn.disabled = true;
  btn.innerText = "⏳...";

  try {
    await SicalAPI.post("actualizar_estatus_tarea", {
      filaFisica: filaFisica,
      estatus: nuevoEstatus
    });

    const item = window.catalogoTareasCache.find(t => t.filaFisica === filaFisica);
    if (item) item.estatus = nuevoEstatus;

    window.renderizarCatalogoTareas();
  } catch (err) {
    alert("❌ Error al guardar estatus: " + err.message);
    btn.disabled = false;
    btn.innerText = "💾 Guardar";
  }
};

window.sincronizarClassroomDesdePanel = async function (btn) {
  if (btn) {
    btn.disabled = true;
    btn.innerText = "⏳ Sincronizando...";
  }

  try {
    const data = await SicalAPI.post("sincronizar_classroom");
    alert("✅ " + data.mensaje);
    await window.cargarCatalogoTareas(true);
  } catch (err) {
    alert("❌ Error al sincronizar Classroom: " + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = "🔄 Sincronizar con Classroom";
    }
  }
};
