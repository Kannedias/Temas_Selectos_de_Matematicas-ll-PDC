/* =========================================================================
   SICAL v2 - MÓDULO AUTOMATIZACIÓN & CICLO ESCOLAR (js/admin-automatizacion.js)
   Conecta PropertiesService, Drive, Sheets, Classroom y transición de ciclo
   ========================================================================= */

window.cargarModuloAutomatizacion = async function () {
  try {
    const data = await SicalAPI.post("obtener_estado_automatizacion", {});
    const c = data.cicloActivo || {};
    const r = data.reglas || {};
    const stats = c.stats || {};

    const periodo = c.periodo || "2026-2";

    // Nodo central y cabecera de transición
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt("auto-periodo-activo", periodo);
    setTxt("auto-periodo-actual-pill", periodo);
    setTxt("auto-id-hoja", c.idHoja || "--");
    setTxt("auto-carpeta-raiz", `Drive / ${c.carpetaRaiz || "CONALEP"} / ${periodo} /`);
    setTxt("auto-ultimo-respaldo", c.ultimoRespaldoNombre || "Sin respaldo manual aún");
    setTxt("auto-ultima-sync", c.ultimaActualizacion || "Sin cambios recientes");
    setTxt(
      "auto-sheets-stats",
      `${stats.alumnos ?? 0} Alumnos • ${stats.actividades ?? 0} Actividades • ${stats.grupos ?? 0} Grupos`
    );

    const elLinkHoja = document.getElementById("auto-link-hoja");
    const elLinkCarpeta = document.getElementById("auto-link-carpeta");
    if (elLinkHoja && c.hojaUrl) elLinkHoja.href = c.hojaUrl;
    if (elLinkCarpeta && c.carpetaUrl) elLinkCarpeta.href = c.carpetaUrl;

    // 4 interruptores inferiores
    const setChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = !!val;
    };
    setChk("auto-regla-cierre", r.cierreAutomatico);
    setChk("auto-regla-3rep", r.alerta3Reportes);
    setChk("auto-regla-lunes", r.graciaLunesDual);
    setChk("auto-regla-sync", r.syncClassroom);

    // Fila de ciclos archivados
    const contHist = document.getElementById("auto-lista-historial");
    const hist = data.historial || [];
    if (contHist) {
      if (hist.length === 0) {
        contHist.innerHTML = `<div style="color:#94a3b8; font-size:0.78rem; padding:0.4rem 0;">Aún no hay ciclos archivados en el historial.</div>`;
      } else {
        contHist.innerHTML = hist.map(h => {
          const badgeColor = h.estado === "Activo"
            ? "#34d399"
            : (h.estado === "Preparado" ? "#38bdf8" : "#fbbf24");
          return `
            <div class="auto-archived-card">
              <div class="folder-ico">📁</div>
              <div style="min-width:0;">
                <div class="arc-title">${h.periodo} <span style="color:${badgeColor}; font-weight:600;">| ${h.estado}</span></div>
                <div class="arc-sub">
                  <span style="font-family:monospace;">${String(h.idHoja || "").slice(0, 10)}…</span> •
                  <a href="${h.hojaUrl}" target="_blank">Ver Respaldo</a>
                </div>
              </div>
            </div>
          `;
        }).join("");
      }
    }
  } catch (err) {
    console.error("Error cargando módulo de automatización:", err);
  }
};

window.actualizarEtiquetaCiclo = function (valor) {
  const limpio = (valor || "").trim() || "2027-1";
  const pill = document.getElementById("auto-periodo-nuevo-pill");
  const btn = document.getElementById("auto-btn-nuevo-ciclo");
  if (pill) pill.textContent = limpio;
  if (btn) btn.textContent = `🚀 Crear y Activar Ciclo ${limpio}`;
};

window.copiarIdHojaActiva = function () {
  const id = document.getElementById("auto-id-hoja")?.textContent || "";
  if (!id || id === "--") return;
  navigator.clipboard?.writeText(id);
  alert("📋 ID de Hoja Maestra copiado al portapapeles.");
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

window.sincronizarClassroomDesdeAuto = async function (btn) {
  const orig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Sincronizando..."; }
  try {
    const res = await SicalAPI.post("sincronizar_classroom", {});
    alert("✅ " + (res.mensaje || "Sincronización con Classroom completada."));
    window.cargarModuloAutomatizacion();
  } catch (err) {
    alert("❌ Error sincronizando Classroom: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = orig; }
  }
};

window.ejecutarNuevoCicloEscolar = async function (btn) {
  const nuevoPeriodo = (document.getElementById("auto-nuevo-periodo")?.value || "").trim();
  const conservarCatalogo = !!document.getElementById("auto-opt-catalogo")?.checked;
  const activarAhora = document.getElementById("auto-opt-accion")?.value === "activar";

  if (!nuevoPeriodo) {
    alert("⚠️ Escribe el nombre del nuevo periodo escolar (ej. 2027-1).");
    return;
  }

  const msg = activarAhora
    ? `⚠️ Vas a crear y ACTIVAR el ciclo "${nuevoPeriodo}".\n\nSe archivará el ciclo vigente y SICAL apuntará al nuevo libro limpio.\n\n¿Deseas continuar?`
    : `Vas a crear el ciclo "${nuevoPeriodo}" en modo PREPARACIÓN sin modificar el ciclo vigente.\n\n¿Deseas continuar?`;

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
    window.actualizarEtiquetaCiclo("");
    window.cargarModuloAutomatizacion();
  } catch (err) {
    alert("❌ Error iniciando nuevo ciclo: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = orig; }
  }
};
