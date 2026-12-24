/* =========================================================================
   SICAL v2 - MÓDULO AUTOMATIZACIÓN & CICLO ESCOLAR (js/admin-automatizacion.js)
   Gestiona PropertiesService, respaldos rápidos y transición de semestres
   ========================================================================= */

window.cargarModuloAutomatizacion = async function () {
  try {
    const data = await SicalAPI.post("obtener_estado_automatizacion", {});
    const c = data.cicloActivo || {};
    const r = data.reglas || {};

    const elPeriodo = document.getElementById("auto-periodo-activo");
    const elIdHoja  = document.getElementById("auto-id-hoja");
    const elLinkHoja = document.getElementById("auto-link-hoja");
    const elCarpeta = document.getElementById("auto-carpeta-raiz");
    const elLinkCarpeta = document.getElementById("auto-link-carpeta");
    const elUltima  = document.getElementById("auto-ultima-sync");

    if (elPeriodo) elPeriodo.textContent = c.periodo || "2026-2";
    if (elIdHoja) elIdHoja.textContent = c.idHoja || "--";
    if (elLinkHoja && c.hojaUrl) elLinkHoja.href = c.hojaUrl;
    if (elCarpeta) elCarpeta.textContent = `Drive / ${c.carpetaRaiz || "CONALEP"} / ${c.periodo || "2026-2"} /`;
    if (elLinkCarpeta && c.carpetaUrl) elLinkCarpeta.href = c.carpetaUrl;
    if (elUltima) elUltima.textContent = c.ultimaActualizacion || "Sin cambios recientes";

    // Interruptores
    const chkCierre = document.getElementById("auto-regla-cierre");
    const chk3Rep   = document.getElementById("auto-regla-3rep");
    const chkLunes  = document.getElementById("auto-regla-lunes");
    const chkSync   = document.getElementById("auto-regla-sync");

    if (chkCierre) chkCierre.checked = !!r.cierreAutomatico;
    if (chk3Rep) chk3Rep.checked = !!r.alerta3Reportes;
    if (chkLunes) chkLunes.checked = !!r.graciaLunesDual;
    if (chkSync) chkSync.checked = !!r.syncClassroom;

    // Historial de ciclos
    const contHist = document.getElementById("auto-lista-historial");
    const hist = data.historial || [];
    if (contHist) {
      if (hist.length === 0) {
        contHist.innerHTML = `<div style="color:var(--text-muted); font-size:0.8rem; padding:0.75rem 0;">Aún no hay ciclos archivados en el historial.</div>`;
      } else {
        contHist.innerHTML = hist.map(h => {
          const colorBadge = h.estado === "Activo"
            ? "background:rgba(16,185,129,0.2); color:#34d399;"
            : (h.estado === "Preparado"
              ? "background:rgba(6,182,212,0.2); color:#67e8f9;"
              : "background:rgba(245,158,11,0.2); color:#fcd34d;");
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:0.65rem 0.75rem; border-bottom:1px solid var(--border-glass); font-size:0.82rem;">
              <div>
                <strong style="color:#fff;">${h.periodo}</strong>
                <span style="${colorBadge} padding:2px 7px; border-radius:999px; font-size:0.68rem; font-weight:700; margin-left:6px;">${h.estado}</span>
                <div style="color:var(--text-muted); font-size:0.7rem; font-family:monospace; margin-top:2px;">${String(h.idHoja || "").slice(0, 14)}… • ${h.fecha || ""}</div>
              </div>
              <a href="${h.hojaUrl}" target="_blank" class="btn-cyber-ghost" style="padding:4px 9px; font-size:0.72rem; text-decoration:none;">Ver Archivo</a>
            </div>
          `;
        }).join("");
      }
    }
  } catch (err) {
    console.error("Error cargando automatización:", err);
  }
};

window.copiarIdHojaActiva = function () {
  const id = document.getElementById("auto-id-hoja")?.textContent || "";
  if (!id || id === "--") return;
  navigator.clipboard?.writeText(id);
  alert("📋 ID de Hoja copiado al portapapeles.");
};

window.guardarReglasAutomatizacion = async function () {
  try {
    await SicalAPI.post("guardar_reglas_automatizacion", {
      cierreAutomatico: document.getElementById("auto-regla-cierre")?.checked,
      alerta3Reportes: document.getElementById("auto-regla-3rep")?.checked,
      graciaLunesDual: document.getElementById("auto-regla-lunes")?.checked,
      syncClassroom: document.getElementById("auto-regla-sync")?.checked
    });
  } catch (err) {
    alert("❌ Error guardando reglas: " + err.message);
  }
};

window.crearRespaldoAhora = async function (btn) {
  const orig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Respaldando..."; }
  try {
    const res = await SicalAPI.post("crear_respaldo_ahora", {});
    alert("✅ " + res.mensaje);
    window.cargarModuloAutomatizacion();
  } catch (err) {
    alert("❌ Error creando respaldo: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = orig; }
  }
};

window.ejecutarNuevoCicloEscolar = async function (btn) {
  const nuevoPeriodo = (document.getElementById("auto-nuevo-periodo")?.value || "").trim();
  const conservarCatalogo = !!document.getElementById("auto-opt-catalogo")?.checked;
  const activarAhora = document.getElementById("auto-opt-accion")?.value === "activar";

  if (!nuevoPeriodo) {
    alert("⚠️ Escribe el nombre del nuevo periodo (ej. 2027-1).");
    return;
  }

  const msg = activarAhora
    ? `⚠️ Vas a crear y ACTIVAR el nuevo ciclo "${nuevoPeriodo}".\n\nEsto archivará el ciclo actual en el historial y apuntará SICAL (incluyendo el portal de alumnos) al nuevo libro limpio.\n\n¿Deseas continuar?`
    : `Vas a crear el nuevo ciclo "${nuevoPeriodo}" en modo PREPARACIÓN (sin cambiar todavía el ciclo activo).\n\n¿Deseas continuar?`;

  if (!confirm(msg)) return;

  const orig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Procesando nuevo ciclo..."; }

  try {
    const res = await SicalAPI.post("iniciar_nuevo_ciclo", {
      nuevoPeriodo,
      conservarCatalogo,
      activarAhora
    });
    alert("🎉 " + res.mensaje);
    document.getElementById("auto-nuevo-periodo").value = "";
    window.cargarModuloAutomatizacion();
  } catch (err) {
    alert("❌ Error iniciando nuevo ciclo: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = orig; }
  }
};
