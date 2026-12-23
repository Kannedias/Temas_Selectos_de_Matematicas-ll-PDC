/* =========================================================================
   SICAL v2 - MÓDULO BITÁCORA DE INCIDENCIAS (js/admin-incidencias.js)
   Registro, seguimiento, alerta de 3 reportes disciplinarios y paginación
   ========================================================================= */

window.incCache = [];
window.incAlumnosCache = [];
window.incDisciplinaMap = {};
window.incPaginaActual = 1;
window.incTamanoPagina = 10;

window.cargarModuloIncidencias = async function () {
  const tbody = document.getElementById("tbody-incidencias");
  if (!tbody) return;

  // Fecha de hoy por defecto en el formulario
  const inputFecha = document.getElementById("inc-fecha");
  if (inputFecha && !inputFecha.value) {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    inputFecha.value = `${yyyy}-${mm}-${dd}`;
  }

  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">⏳ Cargando bitácora de incidencias...</td></tr>`;

  try {
    const data = await SicalAPI.post("obtener_incidencias", {});
    window.incCache = data.incidencias || [];
    window.incAlumnosCache = data.alumnos || [];
    window.incDisciplinaMap = data.conteoDisciplina || {};

    // Poblar selector de grupos en el formulario y en el filtro
    const gruposUnicos = [...new Set(window.incAlumnosCache.map(a => a.grupo))].sort();
    const selGrpForm = document.getElementById("inc-grupo");
    const selGrpFiltro = document.getElementById("inc-filtro-grupo");

    if (selGrpForm && selGrpForm.options.length <= 1) {
      selGrpForm.innerHTML = `<option value="">-- Selecciona Grupo --</option>` +
        gruposUnicos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
    }
    if (selGrpFiltro && selGrpFiltro.options.length <= 1) {
      selGrpFiltro.innerHTML = `<option value="TODOS">Todos los grupos</option>` +
        gruposUnicos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
    }

    // Actualizar contador del menú lateral
    const activas = window.incCache.filter(x => {
      const e = (x.estatus || "").toLowerCase();
      return e !== "cerrada" && e !== "resuelta";
    }).length;
    const badgeSidebar = document.getElementById("badge-incidencias");
    if (badgeSidebar) badgeSidebar.textContent = activas;

    window.incPaginaActual = 1;
    window.renderizarTablaIncidencias(false);
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:#f87171;">❌ Error: ${err.message}</td></tr>`;
  }
};

window.filtrarAlumnosIncidencia = function () {
  const grp = document.getElementById("inc-grupo")?.value || "";
  const selAl = document.getElementById("inc-alumno");
  if (!selAl) return;

  if (!grp) {
    selAl.innerHTML = `<option value="">-- Primero elige grupo --</option>`;
    return;
  }

  const filtrados = window.incAlumnosCache.filter(a => a.grupo === grp);
  selAl.innerHTML = `<option value="">-- Selecciona Alumno --</option>` +
    filtrados.map(a => `<option value="${a.matricula}" data-nombre="${a.nombre}">${a.nombre} (${a.matricula})</option>`).join("");
};

window.guardarIncidenciaDocente = async function (btn) {
  const grupo = document.getElementById("inc-grupo")?.value || "";
  const selAl = document.getElementById("inc-alumno");
  const matricula = selAl?.value || "";
  const nombre = selAl?.selectedOptions?.[0]?.dataset?.nombre || "";
  const fecha = document.getElementById("inc-fecha")?.value || "";
  const tipo = document.getElementById("inc-categoria")?.value || "Otro";
  const impacto = document.getElementById("inc-impacto")?.value || "Sin Impacto";
  const descripcion = (document.getElementById("inc-detalle")?.value || "").trim();

  if (!grupo || !matricula || !fecha || !descripcion) {
    alert("⚠️ Completa grupo, alumno, fecha y descripción antes de guardar.");
    return;
  }

  const txtOrig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

  try {
    const res = await SicalAPI.post("registrar_incidencia", {
      fecha, matricula, nombre, grupo, tipo, impacto, descripcion
    });
    alert("✅ " + res.mensaje);
    document.getElementById("inc-detalle").value = "";
    document.getElementById("form-nueva-incidencia")?.classList.add("hidden");
    await window.cargarModuloIncidencias();
  } catch (err) {
    alert("❌ Error al guardar: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = txtOrig; }
  }
};

window.cambiarEstatusIncidencia = async function (filaFisica, selectId, btn) {
  const nuevoEstatus = document.getElementById(selectId)?.value || "Activa";
  const txtOrig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳"; }

  try {
    const res = await SicalAPI.post("actualizar_estatus_incidencia", {
      filaFisica, estatus: nuevoEstatus
    });
    alert("✅ " + res.mensaje);
    await window.cargarModuloIncidencias();
  } catch (err) {
    alert("❌ Error: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = txtOrig; }
  }
};

window.cambiarTamanoPaginaInc = function (nuevoTamano) {
  window.incTamanoPagina = parseInt(nuevoTamano, 10) || 10;
  window.incPaginaActual = 1;
  window.renderizarTablaIncidencias(false);
};

window.cambiarPaginaInc = function (delta) {
  window.incPaginaActual += delta;
  window.renderizarTablaIncidencias(false);
};

window.renderizarTablaIncidencias = function (resetearPagina = false) {
  const tbody = document.getElementById("tbody-incidencias");
  if (!tbody) return;

  if (resetearPagina) window.incPaginaActual = 1;

  const fGrp = document.getElementById("inc-filtro-grupo")?.value || "TODOS";
  const fEst = document.getElementById("inc-filtro-estatus")?.value || "TODOS";
  const fTxt = (document.getElementById("inc-filtro-texto")?.value || "").trim().toLowerCase();

  const lista = window.incCache.filter(item => {
    if (fGrp !== "TODOS" && item.grupo !== fGrp) return false;
    if (fEst !== "TODOS" && item.estatus !== fEst) return false;
    if (fTxt) {
      const texto = `${item.nombre} ${item.matricula} ${item.tipo} ${item.descripcion}`.toLowerCase();
      if (!texto.includes(fTxt)) return false;
    }
    return true;
  });

  const total = lista.length;
  const totalPaginas = Math.max(1, Math.ceil(total / window.incTamanoPagina));
  if (window.incPaginaActual < 1) window.incPaginaActual = 1;
  if (window.incPaginaActual > totalPaginas) window.incPaginaActual = totalPaginas;

  const inicio = (window.incPaginaActual - 1) * window.incTamanoPagina;
  const fin = Math.min(inicio + window.incTamanoPagina, total);
  const paginaItems = lista.slice(inicio, fin);

  const infoEl = document.getElementById("inc-info-paginacion");
  const pagEl  = document.getElementById("inc-pagina-actual");
  const btnPrev = document.getElementById("inc-btn-prev");
  const btnNext = document.getElementById("inc-btn-next");

  if (infoEl) infoEl.textContent = total === 0 ? "0 registros" : `Mostrando ${inicio + 1}–${fin} de ${total}`;
  if (pagEl) pagEl.textContent = `Página ${window.incPaginaActual} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = window.incPaginaActual <= 1;
  if (btnNext) btnNext.disabled = window.incPaginaActual >= totalPaginas;

  if (paginaItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">No hay incidencias que coincidan con el filtro.</td></tr>`;
    return;
  }

  tbody.innerHTML = paginaItems.map(item => {
    const repDisc = window.incDisciplinaMap[item.matricula] || 0;
    const alerta3 = repDisc >= 3
      ? `<div style="margin-top:3px;"><span style="background:rgba(239,68,68,0.2); color:#fca5a5; padding:1px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">🚨 ${repDisc} reportes disciplina</span></div>`
      : "";

    const selectId = `inc-est-${item.filaFisica}`;
    const colorEst = item.estatus === "Activa"
      ? "#fbbf24"
      : item.estatus === "Resuelta" ? "#34d399" : "#94a3b8";

    return `
      <tr style="border-bottom:1px solid var(--border-glass);">
        <td style="padding:9px 10px; font-family:monospace; color:var(--text-secondary);">${item.fecha}</td>
        <td style="padding:9px 10px;">
          <strong style="color:#fff;">${item.nombre}</strong><br>
          <small style="color:var(--cyan-soft); font-family:monospace;">${item.matricula} • G-${item.grupo}</small>
          ${alerta3}
        </td>
        <td style="padding:9px; font-weight:600; color:#e2e8f0;">${item.tipo}</td>
        <td style="padding:9px; color:var(--text-secondary); max-width:290px;">${item.descripcion}</td>
        <td style="padding:9px; text-align:center; font-weight:700; color:${colorEst};">${item.estatus}</td>
        <td style="padding:9px; text-align:center; white-space:nowrap;">
          <select id="${selectId}" style="background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:4px 6px; border-radius:6px; font-size:0.76rem; margin-right:4px;">
            <option value="Activa" ${item.estatus === "Activa" ? "selected" : ""}>Activa</option>
            <option value="Resuelta" ${item.estatus === "Resuelta" ? "selected" : ""}>Resuelta</option>
            <option value="Cerrada" ${item.estatus === "Cerrada" ? "selected" : ""}>Cerrada</option>
          </select>
          <button class="btn-cyber-ghost" style="padding:4px 8px; font-size:0.74rem; margin-right:4px;"
                  onclick="cambiarEstatusIncidencia(${item.filaFisica}, '${selectId}', this)">
            Guardar
          </button>
          <button class="btn-cyber-ghost" style="padding:4px 8px; font-size:0.74rem; color:var(--cyan-soft);"
                  onclick="abrirModalEditarIncidencia(${item.filaFisica})">
            ✏️ Editar
          </button>
        </td>
      </tr>
    `;
  }).join("");
};

window.abrirModalEditarIncidencia = function (filaFisica) {
  const item = window.incCache.find(x => x.filaFisica === filaFisica);
  if (!item) return;

  // Detecta si la descripción ya trae un prefijo como [Justifica Falta]
  let impactoActual = "Sin Impacto";
  let descLimpia = item.descripcion || "";
  const match = descLimpia.match(/^\[(Sin Impacto|Justifica Falta|Cuenta como Falta)\]\s*/i);
  if (match) {
    impactoActual = match[1];
    descLimpia = descLimpia.slice(match[0].length);
  }

  document.getElementById("edit-inc-fila").value = item.filaFisica;
  document.getElementById("edit-inc-alumno-info").textContent = `${item.nombre} (${item.matricula} • G-${item.grupo})`;
  document.getElementById("edit-inc-fecha").value = item.fecha;
  document.getElementById("edit-inc-tipo").value = item.tipo;
  document.getElementById("edit-inc-estatus").value = item.estatus;

  const selImpacto = document.getElementById("edit-inc-impacto");
  if (selImpacto) selImpacto.value = impactoActual;

  document.getElementById("edit-inc-descripcion").value = descLimpia;
  document.getElementById("modal-editar-incidencia")?.classList.remove("hidden");
};

window.cerrarModalEditarIncidencia = function () {
  document.getElementById("modal-editar-incidencia")?.classList.add("hidden");
};

window.guardarEdicionIncidencia = async function (btn) {
  const filaFisica  = parseInt(document.getElementById("edit-inc-fila").value, 10);
  const fecha       = document.getElementById("edit-inc-fecha").value;
  const tipo        = document.getElementById("edit-inc-tipo").value;
  const estatus     = document.getElementById("edit-inc-estatus").value;
  const impacto     = document.getElementById("edit-inc-impacto")?.value || "Sin Impacto";
  const descBase    = (document.getElementById("edit-inc-descripcion").value || "").trim();

  if (!filaFisica || !fecha || !descBase) {
    alert("⚠️ Completa la fecha y la descripción antes de guardar.");
    return;
  }

  const descripcion = `[${impacto}] ${descBase}`;

  const txtOrig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

  try {
    const res = await SicalAPI.post("editar_incidencia", {
      filaFisica, fecha, tipo, descripcion, estatus
    });
    alert("✅ " + res.mensaje);
    window.cerrarModalEditarIncidencia();
    await window.cargarModuloIncidencias();
  } catch (err) {
    alert("❌ Error al actualizar: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = txtOrig; }
  }
};
