/* =========================================================================
   SICAL v2 - MÓDULO CALIFICACIONES & ACTAS (js/admin-calificaciones.js)
   Ficha individual 72/28 en memoria local con candado de guardado manual
   ========================================================================= */

window.CalifState = {
  alumnos: [],
  indiceActual: 0,
  modoGrafica: "semestre", // "parcial" | "semestre"
  parcialActivo: "Parcial 1",
  grupoActivo: "TODOS"
};

function normalizarTxt(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function obtenerPesosCalif() {
  const num = (id) => Math.max(0, Number(document.getElementById(id)?.value) || 0);
  const pesos = {
    examen: num("calif-peso-exam"),
    tareas: num("calif-peso-tareas"),
    part: num("calif-peso-part"),
    asist: num("calif-peso-asist"),
    expo: num("calif-peso-expo"),
    metaPts: Math.max(1, num("calif-meta-pts") || 8),
    pctExento: num("calif-pct-exento")
  };
  const suma = pesos.examen + pesos.tareas + pesos.part + pesos.asist + pesos.expo;
  return { ...pesos, suma };
}

function calcularNotaAlumno(al, pesos) {
  // Promedio de tareas desde evidencias en memoria si existen
  let pctTareas = Number(al.tareasPct) || 0;
  if (Array.isArray(al.evidencias) && al.evidencias.length > 0) {
    const sum = al.evidencias.reduce((acc, ev) => acc + (Number(ev.nota) || 0), 0);
    pctTareas = sum / al.evidencias.length;
  }

  const pctAsist = Number(al.asistenciaPct) || 0;
  const ptsPart = Math.max(0, Number(al.participacionPts) || 0);
  const pctPart = Math.min(100, (ptsPart / pesos.metaPts) * 100);
  const esExento = ptsPart >= pesos.metaPts;

  const pctExam = Number(al.examen) || 0;
  const pctExpo = Number(al.exposicion) || 0;

  const ptsTareas = (pctTareas / 100) * pesos.tareas;
  const ptsAsist = (pctAsist / 100) * pesos.asist;
  const ptsParticipacion = (pctPart / 100) * pesos.part;
  const ptsExam = (pctExam / 100) * pesos.examen;
  const ptsExpo = (pctExpo / 100) * pesos.expo;

  const total100 = Math.min(100, ptsTareas + ptsAsist + ptsParticipacion + ptsExam + ptsExpo);
  // Regla: no redondeo debajo de 60
  const final100 = total100 < 60 ? Math.floor(total100) : Math.round(total100);
  const final10 = (final100 / 10).toFixed(1);

  return {
    pctTareas, pctAsist, ptsPart, esExento, pctExam, pctExpo,
    ptsTareas, ptsAsist, ptsParticipacion, ptsExam, ptsExpo,
    final100, final10
  };
}

window.cargarModuloCalificaciones = async function () {
  const selGrupo = document.getElementById("calif-filtro-grupo");
  const selParcial = document.getElementById("calif-filtro-parcial");
  const grupo = selGrupo?.value || "TODOS";
  const parcial = selParcial?.value || "Parcial 1";

  window.CalifState.grupoActivo = grupo;
  window.CalifState.parcialActivo = parcial;

  try {
    // 1. Cargar grupos únicos desde el padrón de alumnos (solo la primera vez)
    if (selGrupo && selGrupo.options.length <= 1) {
      const gData = await SicalAPI.post("obtener_grupos_y_alumnos", {});
      const listaAl = gData.alumnos || [];
      const grupos = [...new Set(listaAl.map(a => String(a.grupo || "").trim()))]
        .filter(g => g && g.toLowerCase() !== "grupo")
        .sort();

      grupos.forEach(g => {
        const opt = document.createElement("option");
        opt.value = g;
        opt.textContent = "Grupo " + g;
        selGrupo.appendChild(opt);
      });
    }

    // 2. Cargar matriz de calificaciones del parcial
    const res = await SicalAPI.post("obtener_calificaciones_parcial", { grupo, parcial });
    const lista = res.alumnos || res.datos || [];

    window.CalifState.alumnos = lista.map(a => ({
      matricula: String(a.matricula || ""),
      nombre: a.nombre || "Alumno",
      grupo: a.grupo || grupo,
      modalidad: a.modalidad || "Presencial",
      fotoUrl: a.fotoPerfilUrl || a.fotoUrl || "",
      tareasPct: Number(a.tareasPct ?? a.tareas ?? 0),
      asistenciaPct: Number(a.asistenciaPct ?? a.asistencia ?? 0),
      participacionPts: Number(a.participacionPts ?? a.participacion ?? 0),
      examen: Number(a.examen ?? 0),
      exposicion: Number(a.exposicion ?? 0),
      historialParciales: a.historialParciales || {}, // { "Parcial 1": 86, ... }
      evidencias: Array.isArray(a.evidencias) ? a.evidencias : []
    }));

    window.CalifState.indiceActual = 0;
    window.recalcularTodoCalif();
  } catch (err) {
    console.error("Error cargando calificaciones:", err);
  }
};

window.recalcularTodoCalif = function () {
  const pesos = obtenerPesosCalif();

  // Actualizar indicador de suma y barra apilada
  const elSuma = document.getElementById("calif-suma-ponderacion");
  if (elSuma) {
    elSuma.textContent = `${pesos.suma}%`;
    elSuma.style.color = pesos.suma === 100 ? "#34d399" : "#f87171";
  }

  const base = pesos.suma > 0 ? pesos.suma : 100;
  const setSeg = (id, val) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.width = `${(val / base) * 100}%`;
    el.textContent = val >= 8 ? `${val}%` : "";
  };
  setSeg("seg-exam", pesos.examen);
  setSeg("seg-tareas", pesos.tareas);
  setSeg("seg-part", pesos.part);
  setSeg("seg-asist", pesos.asist);
  setSeg("seg-expo", pesos.expo);

  // Estadísticas del grupo
  const alumnos = window.CalifState.alumnos;
  let sumFinal = 0;
  let aprobados = 0;
  let exentos = 0;

  alumnos.forEach(a => {
    const c = calcularNotaAlumno(a, pesos);
    sumFinal += c.final100;
    if (c.final100 >= 60) aprobados++;
    if (c.esExento) exentos++;
  });

  const n = alumnos.length;
  const elProm = document.getElementById("calif-stat-prom");
  const elApr = document.getElementById("calif-stat-aprob");
  const elExe = document.getElementById("calif-stat-exentos");

  if (elProm) elProm.textContent = n ? (sumFinal / n / 10).toFixed(1) : "--";
  if (elApr) elApr.textContent = n ? `${Math.round((aprobados / n) * 100)}%` : "--%";
  if (elExe) elExe.textContent = String(exentos);

  renderizarFichaAlumnoCalif(pesos);
};

function renderizarFichaAlumnoCalif(pesos) {
  const alumnos = window.CalifState.alumnos;
  const idx = window.CalifState.indiceActual;
  if (!alumnos.length || !alumnos[idx]) {
    document.getElementById("calif-al-nombre").textContent = "Sin alumnos en este grupo";
    document.getElementById("calif-lista-evidencias").innerHTML = `<div style="color:#94a3b8; font-size:0.8rem;">No hay registros para mostrar.</div>`;
    return;
  }

  const al = alumnos[idx];
  const calc = calcularNotaAlumno(al, pesos);

  // Perfil
  document.getElementById("calif-al-nombre").textContent = al.nombre;
  document.getElementById("calif-al-meta").textContent = `${al.matricula} • ${al.grupo}`;
  document.getElementById("calif-al-modalidad").textContent = al.modalidad;
  document.getElementById("calif-al-nota-10").textContent = `${calc.final10} / 10`;
  document.getElementById("calif-al-nota-100").textContent = `${calc.final100} pts`;

  const pillNota = document.getElementById("calif-al-nota-pill");
  if (pillNota) pillNota.classList.toggle("is-risk", calc.final100 < 60);

  // Foto real o iniciales
  const img = document.getElementById("calif-al-foto");
  const fb = document.getElementById("calif-al-avatar");
  if (al.fotoUrl) {
    img.src = al.fotoUrl;
    img.classList.remove("hidden");
    fb.classList.add("hidden");
  } else {
    img.classList.add("hidden");
    fb.classList.remove("hidden");
    const partes = al.nombre.trim().split(/\s+/);
    fb.textContent = ((partes[0]?.[0] || "") + (partes[1]?.[0] || "")).toUpperCase() || "AL";
  }

  // Barra de 5 rubros
  document.getElementById("calif-pill-tareas").textContent =
    `Tareas: ${Math.round(calc.pctTareas)}% (${calc.ptsTareas.toFixed(1)} pts)`;
  document.getElementById("calif-pill-asist").textContent =
    `Asistencia: ${Math.round(calc.pctAsist)}% (${calc.ptsAsist.toFixed(1)} pts)`;
  document.getElementById("calif-val-part").textContent = `${calc.ptsPart} / ${pesos.metaPts}`;
  document.getElementById("calif-badge-exento").classList.toggle("hidden", !calc.esExento);

  const inExam = document.getElementById("calif-input-exam");
  const inExpo = document.getElementById("calif-input-expo");
  if (inExam && document.activeElement !== inExam) inExam.value = al.examen;
  if (inExpo && document.activeElement !== inExpo) inExpo.value = al.exposicion;

  // Lista de evidencias editables
  const contEv = document.getElementById("calif-lista-evidencias");
  const countEv = document.getElementById("calif-tasks-count");
  if (countEv) countEv.textContent = `${al.evidencias.length} evidencias`;

  if (!al.evidencias.length) {
    contEv.innerHTML = `<div style="color:#94a3b8; font-size:0.78rem; padding:0.5rem 0;">Sin evidencias individuales desglosadas. Se usa el promedio general de Tareas (${Math.round(calc.pctTareas)}%).</div>`;
  } else {
    contEv.innerHTML = al.evidencias.map((ev, i) => {
      const ok = Number(ev.nota) >= 60 || ev.estatus === "Cumplida";
      return `
        <div class="calif-task-row">
          <span>${ev.titulo || ev.actividad || ("Evidencia " + (i + 1))}</span>
          <span class="calif-status-pill ${ok ? "ok" : "warn"}">${ev.estatus || (ok ? "Cumplida" : "Pendiente")}</span>
          <input type="number" class="calif-mini-input" min="0" max="100" value="${ev.nota ?? 0}"
                 oninput="editarNotaEvidenciaCalif(${i}, this.value)">
        </div>
      `;
    }).join("");
  }

  renderizarGraficaCalif(al, calc, pesos);
}

function renderizarGraficaCalif(al, calc, pesos) {
  const cont = document.getElementById("calif-grafica-barras");
  const resumen = document.getElementById("calif-grafica-resumen");
  const modo = window.CalifState.modoGrafica;

  document.getElementById("calif-tab-parcial")?.classList.toggle("active", modo === "parcial");
  document.getElementById("calif-tab-semestre")?.classList.toggle("active", modo === "semestre");

  if (modo === "parcial") {
    const items = [
      { label: "Examen", val: calc.ptsExam, max: pesos.examen, color: "#a78bfa" },
      { label: "Tareas", val: calc.ptsTareas, max: pesos.tareas, color: "#22d3ee" },
      { label: "Participación", val: calc.ptsParticipacion, max: pesos.part, color: "#fbbf24" },
      { label: "Asistencia", val: calc.ptsAsist, max: pesos.asist, color: "#34d399" }
    ];
    if (pesos.expo > 0) {
      items.push({ label: "Exposición", val: calc.ptsExpo, max: pesos.expo, color: "#818cf8" });
    }
    cont.innerHTML = items.map(it => {
      const pct = it.max > 0 ? Math.min(100, (it.val / it.max) * 100) : 0;
      return `
        <div class="calif-bar-row">
          <div class="calif-bar-label">
            <span>${it.label}</span>
            <strong>${it.val.toFixed(1)} / ${it.max} pts</strong>
          </div>
          <div class="calif-bar-track">
            <div class="calif-bar-fill" style="width:${pct}%; background:${it.color};"></div>
          </div>
        </div>
      `;
    }).join("");
    resumen.textContent = `Total ${window.CalifState.parcialActivo}: ${calc.final10} (${calc.final100} pts)`;
  } else {
    const h = al.historialParciales || {};
    const activo = window.CalifState.parcialActivo;
    const parciales = ["Parcial 1", "Parcial 2", "Parcial 3"];
    const colores = ["#34d399", "#22d3ee", "#a78bfa"];
    let sum = 0;
    let count = 0;

    cont.innerHTML = parciales.map((p, i) => {
      const esActual = p === activo;
      const val = esActual ? calc.final100 : (h[p] !== undefined && h[p] !== "" ? Number(h[p]) : null);
      if (val !== null) { sum += val; count++; }
      const txtVal = val === null ? "Sin registrar" : `${(val / 10).toFixed(1)} (${val} pts)${esActual ? " • En curso" : ""}`;
      return `
        <div class="calif-bar-row">
          <div class="calif-bar-label">
            <span>${p}</span>
            <strong>${txtVal}</strong>
          </div>
          <div class="calif-bar-track">
            <div class="calif-bar-fill" style="width:${val !== null ? Math.min(100, val) : 0}%; background:${colores[i]};"></div>
          </div>
        </div>
      `;
    }).join("");

    const promRaw = count ? sum / count : 0;
    const promFinal = promRaw < 60 ? Math.floor(promRaw) : Math.round(promRaw);
    resumen.textContent = count ? `Promedio Semestral: ${(promFinal / 10).toFixed(1)}` : "Promedio Semestral: --";
  }
}

window.cambiarModoGraficaCalif = function (modo) {
  window.CalifState.modoGrafica = modo;
  window.recalcularTodoCalif();
};

window.navegarAlumnoCalif = function (delta) {
  const n = window.CalifState.alumnos.length;
  if (!n) return;
  window.CalifState.indiceActual = (window.CalifState.indiceActual + delta + n) % n;
  window.recalcularTodoCalif();
};

window.filtrarPredictivoCalif = function (query) {
  const listaEl = document.getElementById("calif-ac-lista");
  if (!listaEl) return;
  const q = normalizarTxt(query);
  if (!q) {
    listaEl.classList.add("hidden");
    return;
  }

  const hits = window.CalifState.alumnos
    .map((a, idx) => ({ a, idx }))
    .filter(({ a }) => normalizarTxt(a.nombre).includes(q) || normalizarTxt(a.matricula).includes(q))
    .slice(0, 8);

  if (!hits.length) {
    listaEl.innerHTML = `<div class="calif-ac-item" style="color:#94a3b8; cursor:default;">Sin coincidencias</div>`;
  } else {
    listaEl.innerHTML = hits.map(({ a, idx }) => `
      <div class="calif-ac-item" onclick="seleccionarAlumnoCalif(${idx})">
        <span><strong>${a.nombre}</strong> <small style="color:#94a3b8;">(${a.matricula})</small></span>
        <span>${a.modalidad}</span>
      </div>
    `).join("");
  }
  listaEl.classList.remove("hidden");
};

window.seleccionarAlumnoCalif = function (idx) {
  window.CalifState.indiceActual = idx;
  const al = window.CalifState.alumnos[idx];
  const inp = document.getElementById("calif-buscador-alumno");
  if (inp && al) inp.value = al.nombre;
  document.getElementById("calif-ac-lista")?.classList.add("hidden");
  window.recalcularTodoCalif();
};

window.ajustarParticipacionCalif = function (delta) {
  const al = window.CalifState.alumnos[window.CalifState.indiceActual];
  if (!al) return;
  const pesos = obtenerPesosCalif();
  al.participacionPts = Math.max(0, (Number(al.participacionPts) || 0) + delta);
  if (al.participacionPts >= pesos.metaPts && al.examen < pesos.pctExento) {
    al.examen = pesos.pctExento;
  }
  window.recalcularTodoCalif();
};

window.actualizarRubroManualCalif = function (campo, valor) {
  const al = window.CalifState.alumnos[window.CalifState.indiceActual];
  if (!al) return;
  al[campo] = Math.max(0, Math.min(100, Number(valor) || 0));
  window.recalcularTodoCalif();
};

window.editarNotaEvidenciaCalif = function (idxEv, valor) {
  const al = window.CalifState.alumnos[window.CalifState.indiceActual];
  if (!al || !al.evidencias[idxEv]) return;
  al.evidencias[idxEv].nota = Math.max(0, Math.min(100, Number(valor) || 0));
  window.recalcularTodoCalif();
};

window.guardarCalificacionesParcial = async function (btn) {
  const pesos = obtenerPesosCalif();
  if (pesos.suma !== 100) {
    alert(`⚠️ La ponderación debe sumar exactamente 100% (actualmente suma ${pesos.suma}%).`);
    return;
  }

  const orig = btn ? btn.innerText : "";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

  try {
    const registros = window.CalifState.alumnos.map(a => {
      const c = calcularNotaAlumno(a, pesos);
      return {
        matricula: a.matricula,
        nombre: a.nombre,
        grupo: a.grupo,
        tareas: c.ptsTareas.toFixed(1),
        asistencia: c.ptsAsist.toFixed(1),
        participacion: c.ptsParticipacion.toFixed(1),
        participacionPts: a.participacionPts,
        examen: a.examen,
        exposicion: a.exposicion,
        total: c.final100,
        evidencias: a.evidencias
      };
    });

    const res = await SicalAPI.post("guardar_calificaciones_parcial", {
      grupo: window.CalifState.grupoActivo,
      parcial: window.CalifState.parcialActivo,
      pesos,
      registros
    });
    alert("✅ " + (res.mensaje || "Calificaciones del parcial guardadas correctamente."));
  } catch (err) {
    alert("❌ Error guardando parcial: " + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = orig; }
  }
};

window.exportarActaPDF = function () {
  window.print();
};

// Cerrar autocomplete al hacer clic fuera
document.addEventListener("click", (e) => {
  if (!e.target.closest(".calif-search-wrap")) {
    document.getElementById("calif-ac-lista")?.classList.add("hidden");
  }
});
