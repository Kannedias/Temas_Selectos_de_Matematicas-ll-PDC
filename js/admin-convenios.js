/* =========================================================================
   SICAL v2 - MÓDULO CONVENIOS & ACUERDOS (js/admin-convenios.js)
   Convenio único por semestre (tope 50%) y prórrogas Dual / Presencial
   ========================================================================= */

window.convCache = [];
window.convAlumnosCache = [];
window.convConteoAlumno = {};
window.convPaginaActual = 1;
window.convTamanoPagina = 10;

window.cargarModuloConvenios = async function () {
  const tbody = document.getElementById("tbody-convenios");
  if (!tbody) return;

  const inputFecha = document.getElementById("conv-fecha");
  if (inputFecha && !inputFecha.value) {
    const hoy = new Date();
    inputFecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  }

  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">⏳ Cargando convenios y acuerdos...</td></tr>`;

  try {
    const data = await SicalAPI.post("obtener_convenios", {});
    window.convCache = data.convenios || [];
    window.convAlumnosCache = data.alumnos || [];
    window.convConteoAlumno = data.conteoPorAlumno || {};

    const gruposUnicos = [...new Set(window.convAlumnosCache.map(a => a.grupo))].sort();
    const selGrpForm = document.getElementById("conv-grupo");
    const selGrpFiltro = document.getElementById("conv-filtro-grupo");

    if (selGrpForm && selGrpForm.options.length <= 1) {
      selGrpForm.innerHTML = `<option value="">-- Selecciona Grupo --</option>` +
        gruposUnicos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
    }
    if (selGrpFiltro && selGrpFiltro.options.length <= 1) {
      selGrpFiltro.innerHTML = `<option value="TODOS">Todos los grupos</option>` +
        gruposUnicos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
    }

    window.convPaginaActual = 1;
    window.renderizarTablaConvenios(false);
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:#f87171;">❌ Error: ${err.message}</td></tr>`;
  }
};

window.filtrarAlumnosConvenio = function () {
  const grp = document.getElementById("conv-grupo")?.value || "";
  const selAl = document.getElementById("conv-alumno");
  const alerta = document.getElementById("conv-alerta-previo");
  if (alerta) alerta.classList.add("hidden");
  if (!selAl) return;

  if (!grp) {
    selAl.innerHTML = `<option value="">-- Primero elige grupo --</option>`;
    return;
  }

  const filtrados = window.convAlumnosCache.filter(a => a.grupo === grp);
  selAl.innerHTML = `<option value="">-- Selecciona Alumno --</option>` +
    filtrados.map(a => `<option value="${a.matricula}" data-nombre="${a.nombre}" data-modalidad="${a.modalidad}">${a.nombre} (${a.matricula} • ${a.modalidad})</option>`).join("");
};

window.verificarConvenioPrevioAlumno = function () {
  const mat = document.getElementById("conv-alumno")?.value || "";
  const alerta = document.getElementById("conv-alerta-previo");
  if (!alerta) return;

  const previos = window.convConteoAlumno[mat] || 0;
  if (mat && previos > 0) {
    alerta.textContent = `⚠️ Atención: Este alumno ya tiene ${previos} convenio(s) registrado(s) en el semestre.`;
    alerta.classList.remove("hidden");
  } else {
    alerta.classList.add("hidden");
  }
};

window.guardarConvenioDocente = async function (btn) {
  const grupo = document.getElementById("conv-grupo")?.value || "";
  const selAl = document.getElementById("conv-alumno");
  const matricula = selAl?.value || "";
  const opt = selAl?.selectedOptions?.[0];
  const nombre = opt?.dataset?.nombre || "";
  const modalidad = opt?.dataset?.modalidad || "Presencial";
  const fecha = document.getElementById("conv-fecha")?.value || "";
  const parcial = document.getElementById("conv-parcial")?.value || "Parcial 1";
  const techo = document.getElementById("conv-techo")?.value || "50%";
  const tutor = (document.getElementById("conv-tutor")?.value || "").trim();
  const compromiso = (document.getElementById("conv-compromiso")?.value || "").trim();

  if (!grupo || !matricula || !fecha || !compromiso) {
    alert("⚠️ Completa grupo, alumno, fecha y detalle del acuerdo.");
    return;
  }

  const previos = window.convConteoAlumno[matricula] || 0;
  if (previos > 0) {
    if (!confirm(`⚠️ ${nombre} ya cuenta con ${previos} convenio(s) en el semestre. ¿Deseas registrar otro de todos modos?`)) return;
  }

  const txtOrig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

  try {
    const res = await SicalAPI.post("registrar_convenio", {
      fecha, matricula, nombre, grupo, modalidad, parcial, techo, tutor, compromiso
    });
    alert("✅ " + res.mensaje);
    document.getElementById("conv-tutor").value = "";
    document.getElementById("conv-compromiso").value = "";
    document.getElementById("form-nuevo-convenio")?.classList.add("hidden");
    await window.cargarModuloConvenios();
  } catch (err) {
    alert("❌ Error al guardar: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = txtOrig; }
  }
};

window.cambiarEstatusConvenio = async function (filaFisica, selectId, btn) {
  const nuevoEstatus = document.getElementById(selectId)?.value || "Activa";
  const txtOrig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳"; }

  try {
    const res = await SicalAPI.post("actualizar_estatus_incidencia", {
      filaFisica, estatus: nuevoEstatus
    });
    alert("✅ " + res.mensaje);
    await window.cargarModuloConvenios();
  } catch (err) {
    alert("❌ Error: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = txtOrig; }
  }
};

window.cambiarTamanoPaginaConv = function (nuevoTamano) {
  window.convTamanoPagina = parseInt(nuevoTamano, 10) || 10;
  window.convPaginaActual = 1;
  window.renderizarTablaConvenios(false);
};

window.cambiarPaginaConv = function (delta) {
  window.convPaginaActual += delta;
  window.renderizarTablaConvenios(false);
};

window.renderizarTablaConvenios = function (resetearPagina = false) {
  const tbody = document.getElementById("tbody-convenios");
  if (!tbody) return;

  if (resetearPagina) window.convPaginaActual = 1;

  const fGrp = document.getElementById("conv-filtro-grupo")?.value || "TODOS";
  const fEst = document.getElementById("conv-filtro-estatus")?.value || "TODOS";
  const fTxt = (document.getElementById("conv-filtro-texto")?.value || "").trim().toLowerCase();

  const lista = window.convCache.filter(item => {
    if (fGrp !== "TODOS" && item.grupo !== fGrp) return false;
    if (fEst !== "TODOS" && item.estatus !== fEst) return false;
    if (fTxt) {
      const txt = `${item.nombre} ${item.matricula} ${item.tipo} ${item.descripcion}`.toLowerCase();
      if (!txt.includes(fTxt)) return false;
    }
    return true;
  });

  const total = lista.length;
  const totalPaginas = Math.max(1, Math.ceil(total / window.convTamanoPagina));
  if (window.convPaginaActual < 1) window.convPaginaActual = 1;
  if (window.convPaginaActual > totalPaginas) window.convPaginaActual = totalPaginas;

  const inicio = (window.convPaginaActual - 1) * window.convTamanoPagina;
  const fin = Math.min(inicio + window.convTamanoPagina, total);
  const paginaItems = lista.slice(inicio, fin);

  const infoEl = document.getElementById("conv-info-paginacion");
  const pagEl  = document.getElementById("conv-pagina-actual");
  const btnPrev = document.getElementById("conv-btn-prev");
  const btnNext = document.getElementById("conv-btn-next");

  if (infoEl) infoEl.textContent = total === 0 ? "0 registros" : `Mostrando ${inicio + 1}–${fin} de ${total}`;
  if (pagEl) pagEl.textContent = `Página ${window.convPaginaActual} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = window.convPaginaActual <= 1;
  if (btnNext) btnNext.disabled = window.convPaginaActual >= totalPaginas;

  if (paginaItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">No hay convenios registrados con ese filtro.</td></tr>`;
    return;
  }

  tbody.innerHTML = paginaItems.map(item => {
    const selectId = `conv-est-${item.filaFisica}`;
    const colorEst = item.estatus === "Activa"
      ? "#fbbf24"
      : item.estatus === "Resuelta" ? "#34d399" : "#94a3b8";

    return `
      <tr style="border-bottom:1px solid var(--border-glass);">
        <td style="padding:9px 10px; font-family:monospace; color:var(--text-secondary);">${item.fecha}</td>
        <td style="padding:9px 10px;">
          <strong style="color:#fff;">${item.nombre}</strong><br>
          <small style="color:var(--cyan-soft); font-family:monospace;">${item.matricula} • G-${item.grupo}</small>
        </td>
        <td style="padding:9px; font-weight:600; color:#e2e8f0;">${item.tipo}</td>
        <td style="padding:9px; color:var(--text-secondary); max-width:300px;">${item.descripcion}</td>
        <td style="padding:9px; text-align:center; font-weight:700; color:${colorEst};">${item.estatus}</td>
        <td style="padding:9px; text-align:center; white-space:nowrap;">
          <select id="${selectId}" style="background:#0f1d30; color:#fff; border:1px solid var(--border-glass); padding:4px 6px; border-radius:6px; font-size:0.76rem; margin-right:4px;">
            <option value="Activa" ${item.estatus === "Activa" ? "selected" : ""}>Activa</option>
            <option value="Resuelta" ${item.estatus === "Resuelta" ? "selected" : ""}>Resuelta</option>
            <option value="Cerrada" ${item.estatus === "Cerrada" ? "selected" : ""}>Cerrada</option>
          </select>
          <button class="btn-cyber-ghost" style="padding:4px 8px; font-size:0.74rem;"
                  onclick="cambiarEstatusConvenio(${item.filaFisica}, '${selectId}', this)">
            Guardar
          </button>
        </td>
      </tr>
    `;
  }).join("");
};
