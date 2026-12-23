/* =========================================================================
   SICAL v2 - MÓDULO FORMATOS Y MACHOTES OFICIALES (js/admin-formatos.js)
   Generador prellenado para impresión / PDF: Carta Presencial y Modalidad Dual
   (Dual: P1/P2 100% tareas • P3 70% tareas / 30% Proyecto Final)
   ========================================================================= */

window.fmtAlumnosCache = [];

window.cargarModuloFormatos = async function () {
  const selGrupo = document.getElementById("fmt-grupo");
  if (!selGrupo) return;

  // Fecha actual por defecto
  const inputFecha = document.getElementById("fmt-fecha");
  if (inputFecha && !inputFecha.value) {
    const hoy = new Date();
    inputFecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  }

  try {
    if (window.fmtAlumnosCache.length === 0) {
      const data = await SicalAPI.post("obtener_grupos_y_alumnos", {});
      window.fmtAlumnosCache = data.alumnos || [];

      const periodoInput = document.getElementById("fmt-periodo");
      if (periodoInput && data.periodo && !periodoInput.value) {
        periodoInput.value = data.periodo;
      }
    }

    const gruposUnicos = [...new Set(window.fmtAlumnosCache.map(a => a.grupo))].sort();
    if (selGrupo.options.length <= 1) {
      selGrupo.innerHTML = `<option value="">-- Selecciona Grupo --</option>` +
        gruposUnicos.map(g => `<option value="${g}">Grupo ${g}</option>`).join("");
    }
  } catch (err) {
    console.error("Error cargando alumnos para formatos:", err);
  }
};

window.filtrarAlumnosFormato = function () {
  const grp = document.getElementById("fmt-grupo")?.value || "";
  const selAl = document.getElementById("fmt-alumno");
  if (!selAl) return;

  if (!grp) {
    selAl.innerHTML = `<option value="">-- Primero elige grupo --</option>`;
    return;
  }

  const filtrados = window.fmtAlumnosCache.filter(a => a.grupo === grp);
  selAl.innerHTML = `<option value="">-- Selecciona Alumno --</option>` +
    filtrados.map(a =>
      `<option value="${a.matricula}" data-nombre="${a.nombre}" data-modalidad="${a.modalidad}">
        ${a.nombre} (${a.matricula} • ${a.modalidad})
      </option>`
    ).join("");
};

window.autoseleccionarTipoFormato = function () {
  const selAl = document.getElementById("fmt-alumno");
  const mod = selAl?.selectedOptions?.[0]?.dataset?.modalidad || "Presencial";
  const selTipo = document.getElementById("fmt-tipo");
  if (selTipo) {
    selTipo.value = mod.toLowerCase().includes("dual") ? "Dual" : "Presencial";
  }
  window.generarVistaPreviaFormato();
};

window.formatearFechaLargaES = function (fechaISO) {
  if (!fechaISO) return "______ de ______________________ de 2026";
  const meses = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];
  const partes = fechaISO.split("-");
  if (partes.length !== 3) return fechaISO;
  const anio = partes[0];
  const mes = meses[parseInt(partes[1], 10) - 1] || partes[1];
  const dia = parseInt(partes[2], 10);
  return `${dia} de ${mes} de ${anio}`;
};

window.generarVistaPreviaFormato = function () {
  const cont = document.getElementById("fmt-vista-previa");
  if (!cont) return;

  const selAl = document.getElementById("fmt-alumno");
  const opt = selAl?.selectedOptions?.[0];
  const matricula = selAl?.value || "____________________";
  const nombre = opt?.dataset?.nombre || "_________________________________________________";
  const grupo = document.getElementById("fmt-grupo")?.value || "________";
  const tipo = document.getElementById("fmt-tipo")?.value || "Presencial";
  const periodo = document.getElementById("fmt-periodo")?.value || "2026-2";
  const modulo = document.getElementById("fmt-modulo")?.value || "_________________________________________________";
  const docente = document.getElementById("fmt-docente")?.value || "Prof. Juan Luis";
  const fechaLarga = window.formatearFechaLargaES(document.getElementById("fmt-fecha")?.value);

  const esDual = tipo === "Dual";

  const tablaRubros = esDual
    ? `
      <table style="width:100%; border-collapse:collapse; margin:10px 0; font-size:12px;">
        <thead>
          <tr style="background:#e2e8f0; color:#0f172a;">
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:left;">Rubro de Evaluación</th>
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:center; width:110px;">Parciales 1 y 2</th>
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:center; width:100px;">Parcial 3</th>
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:left;">Criterios de Cumplimiento</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>Tareas, Evidencias y Retos Semanales</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>100%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>70%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Entrega puntual de las <strong>2 actividades semanales</strong> asignadas en SICAL y Google Classroom.</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>Proyecto Final Integrador</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;">—</td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>30%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Entrega de cierre del semestre que integra los aprendizajes de la modalidad Dual.</td>
          </tr>
          <tr style="background:#f1f5f9;">
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>TOTAL DEL PARCIAL</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>100%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>100%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Evaluación continua integral del periodo.</td>
          </tr>
        </tbody>
      </table>
      <p style="font-size:11.5px; line-height:1.45; margin:6px 0 0 0; text-align:justify;">
        <strong>Regla de Entregas Extemporáneas (Lunes) y Canales Oficiales:</strong> Si el estudiante no entrega la primera actividad de la semana en su fecha límite, podrá entregarla el <strong>día lunes</strong> siguiente <strong>con menor validez (penalización en su puntaje)</strong>, siempre y cuando haya notificado previamente a través de los canales oficiales (<strong>Google Classroom y correo electrónico</strong>). Toda entrega tardía sin notificación previa en ambos medios oficiales, o posterior al lunes inmediato, no será considerada.
      </p>
    `
    : `
      <table style="width:100%; border-collapse:collapse; margin:10px 0; font-size:12px;">
        <thead>
          <tr style="background:#e2e8f0; color:#0f172a;">
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:left;">Rubro de Evaluación</th>
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:center; width:110px;">Porcentaje</th>
            <th style="border:1px solid #94a3b8; padding:6px 8px; text-align:left;">Descripción General</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>Examen Parcial</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>45%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Evaluación escrita / práctica individual del periodo. <em>En el Parcial 3 podrá sustituirse por un Proyecto Final integrador.</em></td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>Tareas y Evidencias</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>30%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Actividades, ejercicios y prácticas entregadas en tiempo y forma.</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>Participación</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>15%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Desempeño activo, resolución en aula y trabajo colaborativo.</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>Asistencia</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>10%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Puntualidad y permanencia regular conforme a la modalidad asignada.</td>
          </tr>
          <tr style="background:#f1f5f9;">
            <td style="border:1px solid #94a3b8; padding:6px 8px;"><strong>TOTAL DEL PARCIAL</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px; text-align:center;"><strong>100%</strong></td>
            <td style="border:1px solid #94a3b8; padding:6px 8px;">Escala oficial de acreditación institucional.</td>
          </tr>
        </tbody>
      </table>
      <p style="font-size:11.5px; line-height:1.45; margin:6px 0 0 0; text-align:justify;">
        <strong>Canales Oficiales:</strong> Para que una entrega extemporánea o justificación sea considerada, el estudiante deberá notificar previamente por los canales oficiales establecidos: <strong>Google Classroom y correo electrónico institucional/docente</strong>.
      </p>
    `;

  cont.innerHTML = `
    <div id="fmt-hoja-imprimible" style="
      background:#ffffff; color:#0f172a; padding:28px 34px; border-radius:8px;
      font-family: 'Segoe UI', Arial, sans-serif; min-height:920px;
      display:flex; flex-direction:column; box-shadow: 0 8px 28px rgba(0,0,0,0.35);
    ">
      <!-- ENCABEZADO -->
      <div style="text-align:center; border-bottom:2px solid #004d40; padding-bottom:10px; margin-bottom:14px;">
        <div style="font-size:13px; font-weight:800; color:#004d40; letter-spacing:0.3px;">
          COLEGIO NACIONAL DE EDUCACIÓN PROFESIONAL TÉCNICA (CONALEP)
        </div>
        <div style="font-size:11.5px; color:#334155; margin-top:2px;">
          Plantel Playa del Carmen • Sistema Integral de Control Académico (SICAL)
        </div>
        <div style="font-size:12.5px; font-weight:800; color:#0f172a; margin-top:8px; text-transform:uppercase;">
          ${esDual
            ? "ACUERDO DE COLABORACIÓN ACADÉMICA Y CRITERIOS DE EVALUACIÓN — MODALIDAD DUAL"
            : "CARTA DE ENTERADO DE CRITERIOS DE EVALUACIÓN Y COMPROMISO DE INTEGRIDAD ACADÉMICA"}
        </div>
      </div>

      <div style="font-size:11.5px; line-height:1.5; margin-bottom:12px;">
        <div><strong>Lugar y Fecha:</strong> Playa del Carmen, Quintana Roo, a ${fechaLarga}.</div>
        <div><strong>Periodo Escolar:</strong> ${periodo} &nbsp;|&nbsp; <strong>Módulo / Asignatura:</strong> ${modulo} &nbsp;|&nbsp; <strong>Docente Titular:</strong> ${docente}</div>
      </div>

      <!-- I. DATOS -->
      <h4 style="font-size:12px; color:#004d40; margin:10px 0 6px 0; border-bottom:1px solid #cbd5e1; padding-bottom:2px;">
        I. DATOS DE IDENTIFICACIÓN DEL ESTUDIANTE
      </h4>
      <div style="font-size:12px; line-height:1.65; margin-bottom:10px;">
        <div><strong>Nombre Completo del Alumno(a):</strong> ${nombre}</div>
        <div><strong>Número de Matrícula:</strong> ${matricula} &nbsp;|&nbsp; <strong>Grupo:</strong> ${grupo} &nbsp;|&nbsp; <strong>Modalidad:</strong> ${esDual ? "[ &nbsp; ] Presencial &nbsp; [ X ] Dual" : "[ X ] Presencial &nbsp; [ &nbsp; ] Dual"}</div>
      </div>

      <!-- II. CRITERIOS -->
      <h4 style="font-size:12px; color:#004d40; margin:12px 0 4px 0; border-bottom:1px solid #cbd5e1; padding-bottom:2px;">
        II. ${esDual ? "DISTRIBUCIÓN DE LA EVALUACIÓN DEL PARCIAL (MODALIDAD DUAL)" : "CRITERIOS DE PONDERACIÓN DEL PARCIAL"}
      </h4>
      ${tablaRubros}

      <!-- III. CLÁUSULAS -->
      <h4 style="font-size:12px; color:#004d40; margin:16px 0 6px 0; border-bottom:1px solid #cbd5e1; padding-bottom:2px;">
        III. COMPROMISOS DE CONVIVENCIA E INTEGRIDAD ACADÉMICA
      </h4>
      <ol style="font-size:11.5px; line-height:1.55; padding-left:18px; text-align:justify; margin:0;">
        <li style="margin-bottom:8px;">
          <strong>Seguimiento Disciplinario:</strong> La acumulación de <strong>3 (tres) reportes o acciones disciplinarias</strong> registradas en la bitácora docente durante el mismo parcial implicará la <strong>suspensión automática del derecho a presentar el examen parcial / evaluación ordinaria</strong> correspondiente.
          <div style="margin-top:4px; padding-left:8px;">
            <strong>1.1 Convenio Académico:</strong> Únicamente a petición expresa y presencial del padre, madre o tutor, se podrá solicitar un <strong>Convenio Académico</strong> (máximo uno por semestre), mediante el cual el estudiante recuperará derecho a evaluación extraordinaria del parcial evaluándose <strong>únicamente por el 50% de su ponderación</strong> y bajo compromiso de cero reincidencias.
          </div>
        </li>
        <li style="margin-bottom:8px;">
          <strong>Uso Responsable de Inteligencia Artificial (IA):</strong> El uso de herramientas de Inteligencia Artificial es <strong>válido exclusivamente como apoyo para investigar, resolver dudas y orientar el aprendizaje</strong>; sin embargo, toda investigación, ejercicio o evidencia entregada debe ser <strong>desarrollada y redactada íntegramente por el propio estudiante</strong>.
        </li>
        <li>
          <strong>Cero Plagio y Autenticidad de Documentos:</strong> Cualquier acto comprobado de plagio —entregar respuestas generadas directamente por IA sin autoría propia, copiar trabajos de compañeros, intercambiar evidencias digitales o presentar <strong>firmas no autorizadas por el padre, madre o tutor</strong>— derivará en la <strong>anulación directa de la evaluación del parcial</strong> y su registro en el expediente disciplinario del alumno.
        </li>
      </ol>

      <!-- IV. FIRMAS ANCLADAS AL PIE DE PÁGINA -->
      <div style="margin-top:auto; padding-top:48px;">
        <h4 style="font-size:11.5px; color:#004d40; margin-bottom:36px; border-bottom:1px solid #cbd5e1; padding-bottom:2px;">
          IV. ENTERADOS Y DE CONFORMIDAD
        </h4>

        <div style="display:flex; justify-content:space-between; gap:40px; text-align:center; font-size:11.5px; margin-bottom:44px;">
          <div style="flex:1;">
            <div style="border-top:1px solid #0f172a; padding-top:5px;">
              <strong>Nombre y Firma del Estudiante</strong><br>
              <span style="color:#475569; font-size:10.5px;">Matrícula: ${matricula}</span>
            </div>
          </div>
          <div style="flex:1;">
            <div style="border-top:1px solid #0f172a; padding-top:5px;">
              <strong>Nombre y Firma del Padre, Madre o Tutor</strong><br>
              <span style="color:#475569; font-size:10.5px;">Parentesco: _____________ &nbsp;•&nbsp; Tel: _______________</span>
            </div>
          </div>
        </div>

        <div style="max-width:300px; margin:0 auto; text-align:center; font-size:11.5px;">
          <div style="border-top:1px solid #0f172a; padding-top:5px;">
            <strong>Vo. Bo. Docente Titular</strong><br>
            <span style="color:#475569; font-size:10.5px;">${docente}</span>
          </div>
        </div>
      </div>
    </div>
  `;
};

window.imprimirFormatoOficial = function () {
  const hoja = document.getElementById("fmt-hoja-imprimible");
  if (!hoja) {
    alert("⚠️ Primero selecciona un alumno y genera la vista previa.");
    return;
  }

  const ventana = window.open("", "_blank", "width=900,height=1050");
  ventana.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Formato Oficial - SICAL</title>
      <style>
        @page { size: letter; margin: 12mm; }
        body { margin: 0; padding: 0; background: #fff; }
        #fmt-hoja-imprimible { box-shadow: none !important; padding: 0 !important; min-height: 252mm !important; }
      </style>
    </head>
    <body>${hoja.outerHTML}</body>
    </html>
  `);
  ventana.document.close();
  ventana.focus();
  setTimeout(() => ventana.print(), 250);
};
