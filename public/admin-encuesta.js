// ============================================================================
// MÓDULO ADMIN: ENCUESTA FINAL DEL FORO, GRÁFICAS, EXCEL (.XLSX) Y EDITOR
// ============================================================================

let encuestaAdminSubTab = 'graficas'; // 'graficas' | 'respuestas' | 'editor'
let encuestaSectionFilter = 'ALL';
let encuestaRespSearch = '';
let activeChartInstances = [];

const CHART_PALETTE = [
  '#db2777', '#7c3aed', '#06b6d4', '#14b8a6', '#f59e0b',
  '#3b82f6', '#ec4899', '#10b981', '#8b5cf6', '#f97316',
  '#22d3ee', '#eab308', '#a855f7'
];

function destroyActiveCharts() {
  activeChartInstances.forEach(c => {
    try { c.destroy(); } catch {}
  });
  activeChartInstances = [];
}

function getAllSurveyQuestions(encCfg) {
  const list = [];
  (encCfg?.secciones || []).forEach((sec, sIdx) => {
    (sec.items || []).forEach((item, qIdx) => {
      list.push({ ...item, sectionId: sec.id, sectionTitle: sec.title, sIdx, qIdx });
    });
  });
  return list;
}

function renderEncuestaSection(container) {
  destroyActiveCharts();

  const encCfg = appData.encuestaConfig || { activa: true, titulo: 'Encuesta Final MIISTEG', secciones: [] };
  const respuestas = appData.encuestaRespuestas || [];
  const allQuestions = getAllSurveyQuestions(encCfg);
  const publicUrl = `${window.location.origin}/encuesta`;

  container.innerHTML = `
    <!-- Barra Superior de Acciones del Módulo Encuesta -->
    <div class="panel-card" style="margin-bottom:1.25rem;">
      <div class="panel-header" style="margin-bottom:1rem;">
        <div>
          <h3>📝 Instrumento de Evaluación y Diagnóstico Final (${respuestas.length} respuestas)</h3>
          <p>URL pública del formulario: <a href="/encuesta" target="_blank" style="color:var(--cyan-400); font-weight:700;">${escapeHtml(publicUrl)}</a></p>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <a href="/api/encuesta/export-xlsx" class="btn btn-teal btn-sm" download>
            📊 Descargar Excel (.xlsx)
          </a>
          <button type="button" class="btn btn-gold btn-sm" onclick="copiarLinkEncuesta()">
            🔗 Copiar Enlace
          </button>
          <a href="/encuesta" target="_blank" class="btn btn-primary btn-sm">
            🌐 Abrir Formulario
          </a>
          <button type="button" class="btn btn-sm ${encCfg.activa !== false ? 'btn-danger' : 'btn-teal'}" onclick="toggleEncuestaActiva()">
            ${encCfg.activa !== false ? '⏻ Apagar Asistencia y Encuesta' : '▶ Encender Asistencia y Encuesta'}
          </button>
        </div>
      </div>

      <!-- Sub-pestañas -->
      <div class="enc-subtabs">
        <button type="button" class="enc-subtab ${encuestaAdminSubTab === 'graficas' ? 'active' : ''}" onclick="setEncuestaSubTab('graficas')">
          📈 Gráficas y Estadísticas
        </button>
        <button type="button" class="enc-subtab ${encuestaAdminSubTab === 'respuestas' ? 'active' : ''}" onclick="setEncuestaSubTab('respuestas')">
          📋 Respuestas Recibidas (${respuestas.length})
        </button>
        <button type="button" class="enc-subtab ${encuestaAdminSubTab === 'editor' ? 'active' : ''}" onclick="setEncuestaSubTab('editor')">
          ✏️ Editor de Preguntas (${allQuestions.length})
        </button>
      </div>
    </div>

    <div id="encuestaSubTabContent"></div>
  `;

  const subContainer = document.getElementById('encuestaSubTabContent');
  if (encuestaAdminSubTab === 'graficas') {
    renderEncuestaGraficasTab(subContainer, encCfg, respuestas);
  } else if (encuestaAdminSubTab === 'respuestas') {
    renderEncuestaRespuestasTab(subContainer, encCfg, respuestas);
  } else {
    renderEncuestaEditorTab(subContainer, encCfg);
  }
}

function setEncuestaSubTab(tab) {
  encuestaAdminSubTab = tab;
  renderCurrentSection();
}

function copiarLinkEncuesta() {
  const link = `${window.location.origin}/encuesta`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    showToast(`Enlace copiado: ${link}`);
  } else {
    showToast(link);
  }
}

async function toggleEncuestaActiva() {
  const encCfg = { ...(appData.encuestaConfig || {}), activa: appData.encuestaConfig?.activa === false };
  await saveEncuestaConfig(
    encCfg,
    encCfg.activa ? '🟢 Asistencia y Encuesta ENCENDIDA (abierta al público)' : '🔴 Asistencia y Encuesta APAGADA (cerrada al público)'
  );
}

async function saveEncuestaConfig(newCfg, msg = 'Cambios de la encuesta guardados en MongoDB') {
  appData.encuestaConfig = newCfg;
  try {
    const res = await fetch('/api/encuesta/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ encuestaConfig: newCfg })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Error guardando encuesta');
    showToast(msg);
  } catch (err) {
    showToast('Error al guardar configuración de encuesta: ' + err.message);
  }
  updateSidebarBadges();
  renderCurrentSection();
}

// ============================================================================
// SUB-TAB 1: GRÁFICAS INTERACTIVAS (CHART.JS) Y ESTADÍSTICAS
// ============================================================================
function renderEncuestaGraficasTab(container, encCfg, respuestas) {
  const total = respuestas.length;
  const secciones = encCfg.secciones || [];

  // KPIs clave automáticos
  const aceptaron = respuestas.filter(r => String(r.respuestas?.['q-consentimiento'] || '').toLowerCase().startsWith('sí')).length;
  const satisfechas = respuestas.filter(r => ['Satisfecha', 'Muy satisfecha'].includes(r.respuestas?.['q-satisfaccion'])).length;
  const recomendarian = respuestas.filter(r => ['Probablemente sí', 'Definitivamente sí'].includes(r.respuestas?.['q-recomendaria'])).length;
  const interesRed = respuestas.filter(r => ['Sí', 'Tal vez'].includes(r.respuestas?.['q-red'])).length;

  const pct = n => (total > 0 ? `${Math.round((n / total) * 100)}%` : '0%');

  const seccionesFiltradas =
    encuestaSectionFilter === 'ALL'
      ? secciones
      : secciones.filter(s => s.id === encuestaSectionFilter);

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-info">
          <small>Total Respuestas</small>
          <strong>${total}</strong>
          <span>${aceptaron} con consentimiento</span>
        </div>
        <div class="kpi-icon">📝</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <small>Satisfacción Positiva</small>
          <strong>${pct(satisfechas)}</strong>
          <span>${satisfechas} Satisfecha / Muy satisfecha</span>
        </div>
        <div class="kpi-icon" style="background:rgba(20,184,166,0.2);">⭐</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <small>Recomendarían MIISTEG</small>
          <strong>${pct(recomendarian)}</strong>
          <span>${recomendarian} Probablemente / Definitivamente sí</span>
        </div>
        <div class="kpi-icon" style="background:rgba(245,158,11,0.2);">🚀</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <small>Interés en Red MIISTEG</small>
          <strong>${pct(interesRed)}</strong>
          <span>${interesRed} Sí / Tal vez integrarse</span>
        </div>
        <div class="kpi-icon" style="background:rgba(124,58,237,0.22);">🤝</div>
      </div>
    </div>

    <div class="panel-card" style="padding:1rem 1.35rem; margin-bottom:1.25rem;">
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.85rem;">
        <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap; flex:1;">
          <label style="font-size:0.84rem; font-weight:800; color:var(--gold-400);">Filtrar Gráficas por Sección:</label>
          <select class="form-control" style="max-width:440px;" onchange="encuestaSectionFilter = this.value; renderCurrentSection();">
            <option value="ALL" ${encuestaSectionFilter === 'ALL' ? 'selected' : ''}>Todas las Secciones (${secciones.length})</option>
            ${secciones.map(s => `<option value="${escapeHtml(s.id)}" ${encuestaSectionFilter === s.id ? 'selected' : ''}>${escapeHtml(s.title)}</option>`).join('')}
          </select>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.print()">🖨️ Imprimir Gráficas / PDF</button>
          <a href="/api/encuesta/export-xlsx" class="btn btn-teal btn-sm" download>📊 Exportar Excel (.xlsx)</a>
        </div>
      </div>
    </div>

    ${total === 0 ? `
      <div class="panel-card" style="text-align:center; padding:2.25rem;">
        <h3 style="margin-bottom:0.5rem;">Aún no hay respuestas registradas en la encuesta final</h3>
        <p style="color:var(--text-muted); margin-bottom:1.25rem;">
          Comparte el enlace <strong>${escapeHtml(window.location.origin)}/encuesta</strong> con las asistentes del foro. En cuanto lleguen las primeras respuestas, las gráficas interactivas se generarán automáticamente aquí.
        </p>
        <a href="/encuesta" target="_blank" class="btn btn-primary btn-sm">🌐 Probar Encuesta Ahora</a>
      </div>
    ` : ''}

    <div id="chartsSectionsWrap">
      ${seccionesFiltradas.map(sec => `
        <div class="panel-card">
          <div class="panel-header">
            <div>
              <h3>${escapeHtml(sec.title)}</h3>
              <p>${(sec.items || []).length} reactivos en esta sección</p>
            </div>
          </div>
          <div class="charts-grid">
            ${(sec.items || []).map(item => {
              if (item.type === 'MULTIPLE' || item.type === 'CHECKBOX') {
                return `
                  <div class="chart-box">
                    <div class="chart-box-head">
                      <span class="chip ${item.type === 'CHECKBOX' ? 'teal' : ''}">${item.type === 'CHECKBOX' ? 'Selección Múltiple' : 'Opción Única'}</span>
                      <h4>${escapeHtml(item.label || 'Pregunta')}</h4>
                      <p>${escapeHtml(item.question)}</p>
                    </div>
                    <div class="chart-canvas-wrap ${item.type === 'CHECKBOX' ? 'tall' : ''}">
                      <canvas id="chart-${escapeHtml(item.id)}"></canvas>
                    </div>
                  </div>
                `;
              } else {
                const textAnswers = respuestas
                  .map(r => ({ folio: r.folio, val: (r.respuestas || {})[item.id] }))
                  .filter(x => x.val && String(x.val).trim());
                return `
                  <div class="chart-box">
                    <div class="chart-box-head">
                      <span class="chip gold">${item.type === 'PARAGRAPH' ? 'Respuesta Abierta' : 'Texto Corto'}</span>
                      <h4>${escapeHtml(item.label || 'Pregunta')} (${textAnswers.length})</h4>
                      <p>${escapeHtml(item.question)}</p>
                    </div>
                    <div class="open-answers-list">
                      ${textAnswers.length === 0
                        ? '<p style="font-size:0.82rem; color:var(--text-muted);">Sin respuestas escritas aún.</p>'
                        : textAnswers.map(a => `
                            <div class="open-answer-item">
                              <small style="color:var(--gold-400); font-weight:700;">${escapeHtml(a.folio)}</small>
                              <p>${escapeHtml(a.val)}</p>
                            </div>
                          `).join('')}
                    </div>
                  </div>
                `;
              }
            }).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  // Renderizar todas las gráficas con Chart.js
  if (typeof Chart === 'undefined') {
    showToast('Cargando librería de gráficas...');
    return;
  }

  seccionesFiltradas.forEach(sec => {
    (sec.items || []).forEach(item => {
      if (item.type !== 'MULTIPLE' && item.type !== 'CHECKBOX') return;
      const canvas = document.getElementById(`chart-${item.id}`);
      if (!canvas) return;

      const countsMap = {};
      (item.options || []).forEach(opt => { countsMap[opt] = 0; });

      respuestas.forEach(r => {
        const val = (r.respuestas || {})[item.id];
        if (Array.isArray(val)) {
          val.forEach(v => { countsMap[v] = (countsMap[v] || 0) + 1; });
        } else if (typeof val === 'string' && val.trim()) {
          countsMap[val] = (countsMap[val] || 0) + 1;
        }
      });

      const labels = Object.keys(countsMap);
      const values = Object.values(countsMap);
      const isHorizontal = item.type === 'CHECKBOX' || labels.length > 5;
      const chartType = item.type === 'MULTIPLE' && labels.length <= 4 ? 'doughnut' : 'bar';

      const instance = new Chart(canvas.getContext('2d'), {
        type: chartType,
        data: {
          labels,
          datasets: [{
            label: 'Respuestas',
            data: values,
            backgroundColor: labels.map((_, idx) => CHART_PALETTE[idx % CHART_PALETTE.length]),
            borderColor: 'rgba(15, 7, 40, 0.85)',
            borderWidth: chartType === 'doughnut' ? 2 : 0,
            borderRadius: chartType === 'bar' ? 6 : 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: chartType === 'bar' && isHorizontal ? 'y' : 'x',
          plugins: {
            legend: {
              display: chartType === 'doughnut',
              position: 'bottom',
              labels: { color: '#e2e8f0', font: { size: 11, weight: '600' }, padding: 12 }
            },
            tooltip: {
              backgroundColor: '#1e1b4b',
              titleColor: '#fbbf24',
              bodyColor: '#ffffff'
            }
          },
          scales: chartType === 'bar' ? {
            x: {
              beginAtZero: true,
              ticks: { color: '#cbd5e1', precision: 0, font: { size: 11 } },
              grid: { color: 'rgba(255,255,255,0.07)' }
            },
            y: {
              beginAtZero: true,
              ticks: { color: '#e2e8f0', precision: 0, font: { size: 11 } },
              grid: { color: 'rgba(255,255,255,0.07)' }
            }
          } : undefined
        }
      });

      activeChartInstances.push(instance);
    });
  });
}

// ============================================================================
// SUB-TAB 2: TABLA DE RESPUESTAS RECIBIDAS Y DESCARGA EXCEL
// ============================================================================
function renderEncuestaRespuestasTab(container, encCfg, respuestas) {
  const q = encuestaRespSearch.trim().toLowerCase();
  const filtered = respuestas.filter(r => {
    if (!q) return true;
    const raw = JSON.stringify(r).toLowerCase();
    return raw.includes(q);
  });

  container.innerHTML = `
    <div class="panel-card">
      <div class="panel-header">
        <div>
          <h3>📋 Respuestas Individuales Recibidas (${filtered.length} de ${respuestas.length})</h3>
          <p>Descarga todas las columnas y estadísticas en formato Excel nativo (.xlsx)</p>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <a href="/api/encuesta/export-xlsx" class="btn btn-teal btn-sm" download>
            📊 Descargar Excel (.xlsx)
          </a>
        </div>
      </div>

      <div style="margin-bottom:1.1rem;">
        <input
          type="text"
          class="form-control"
          placeholder="🔍 Buscar en respuestas por folio, municipio, nivel educativo, comentario o nombre..."
          value="${escapeHtml(encuestaRespSearch)}"
          oninput="encuestaRespSearch = this.value; renderCurrentSection();"
        />
      </div>

      ${filtered.length === 0 ? `
        <p style="color:var(--text-muted); text-align:center; padding:1.5rem;">No hay respuestas registradas que coincidan con la búsqueda.</p>
      ` : `
        <div class="table-responsive">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Nombre y Asistencia</th>
                <th>Fecha Envío</th>
                <th>Consentimiento</th>
                <th>Nivel / Municipio</th>
                <th>Satisfacción / Recomendaría</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(r => {
                const a = r.respuestas || {};
                const fecha = r.fechaEnvio ? new Date(r.fechaEnvio).toLocaleString('es-MX') : '';
                const nombreAsist = a['q-asistencia-nombre'] || a['q-nombre'] || '—';
                const asistConf = a['q-asistencia-confirmacion'] || '';
                const asistShort = /virtual/i.test(asistConf)
                  ? 'Virtual'
                  : /presencial/i.test(asistConf)
                    ? 'Presencial'
                    : (asistConf || 'Sin confirmar');
                return `
                  <tr>
                    <td><strong style="color:var(--gold-400);">${escapeHtml(r.folio || r.id)}</strong></td>
                    <td>
                      <strong>${escapeHtml(nombreAsist)}</strong><br/>
                      <span class="chip ${/virtual/i.test(asistConf) ? '' : 'teal'}" style="margin-top:0.2rem;">✓ ${escapeHtml(asistShort)}</span>
                    </td>
                    <td><small>${escapeHtml(fecha)}</small></td>
                    <td><span class="chip teal">${escapeHtml(a['q-consentimiento'] || '—')}</span></td>
                    <td>
                      <strong>${escapeHtml(a['q-nivel-educativo'] || '—')}</strong><br/>
                      <small style="color:var(--cyan-400);">${escapeHtml(a['q-municipio'] || '')} ${escapeHtml(a['q-localidad'] ? '• ' + a['q-localidad'] : '')}</small>
                    </td>
                    <td>
                      <span class="chip">${escapeHtml(a['q-satisfaccion'] || '—')}</span><br/>
                      <small>${escapeHtml(a['q-recomendaria'] || '')}</small>
                    </td>
                    <td>
                      <div style="display:flex; gap:0.35rem;">
                        <button type="button" class="btn btn-outline btn-sm" onclick="verDetalleRespuestaEncuesta('${escapeHtml(r.id)}')">👁️ Ver</button>
                        <button type="button" class="btn btn-danger btn-sm" onclick="eliminarRespuestaEncuesta('${escapeHtml(r.id)}')">🗑️</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function verDetalleRespuestaEncuesta(id) {
  const resp = (appData.encuestaRespuestas || []).find(r => r.id === id);
  if (!resp) return;
  const encCfg = appData.encuestaConfig || { secciones: [] };
  const a = resp.respuestas || {};

  document.getElementById('editModalBody').innerHTML = `
    <h3 style="margin-bottom:0.35rem;">📋 Respuesta Completa — ${escapeHtml(resp.folio || resp.id)}</h3>
    <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:1.25rem;">
      Enviada el: ${escapeHtml(resp.fechaEnvio ? new Date(resp.fechaEnvio).toLocaleString('es-MX') : '')}
    </p>
    <div style="display:flex; flex-direction:column; gap:1rem;">
      ${(encCfg.secciones || []).map(sec => `
        <div style="background:rgba(255,255,255,0.04); border:1px solid var(--border-glass); border-radius:12px; padding:1rem;">
          <h4 style="font-size:0.9rem; color:var(--gold-400); margin-bottom:0.65rem;">${escapeHtml(sec.title)}</h4>
          ${(sec.items || []).map(item => {
            const val = a[item.id];
            const display = Array.isArray(val) ? val.join(', ') : (val || '—');
            return `
              <div style="margin-bottom:0.55rem; padding-bottom:0.5rem; border-bottom:1px solid rgba(255,255,255,0.06);">
                <small style="display:block; color:var(--text-muted); font-weight:700;">${escapeHtml(item.label)}: ${escapeHtml(item.question)}</small>
                <strong style="color:#ffffff; font-size:0.88rem;">${escapeHtml(display)}</strong>
              </div>
            `;
          }).join('')}
        </div>
      `).join('')}
    </div>
  `;
  document.getElementById('editModal').classList.add('open');
}

async function eliminarRespuestaEncuesta(id) {
  if (!confirm('¿Deseas eliminar esta respuesta de la encuesta?')) return;
  try {
    const res = await fetch(`/api/encuesta/respuestas/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Error eliminando respuesta');
    appData.encuestaRespuestas = (appData.encuestaRespuestas || []).filter(r => r.id !== id);
    updateSidebarBadges();
    renderCurrentSection();
    showToast('Respuesta eliminada de MongoDB');
  } catch (err) {
    showToast(err.message);
  }
}

// ============================================================================
// SUB-TAB 3: EDITOR VISUAL DE SECCIONES Y PREGUNTAS DE LA ENCUESTA
// ============================================================================
function renderEncuestaEditorTab(container, encCfg) {
  const secciones = encCfg.secciones || [];

  container.innerHTML = `
    <!-- Datos Generales del Instrumento -->
    <div class="panel-card">
      <div class="panel-header">
        <div>
          <h3>⚙️ Encabezado y Configuración General de la Encuesta</h3>
          <p>Edita el título, presentación y mensaje final de agradecimiento</p>
        </div>
      </div>

      <form onsubmit="guardarCabeceraEncuesta(event)" class="form-grid">
        <div class="form-group full">
          <label>Título Oficial del Formulario *</label>
          <input type="text" id="encEditTitulo" class="form-control" value="${escapeHtml(encCfg.titulo || '')}" required />
        </div>
        <div class="form-group full">
          <label>Descripción / Instrucciones de Portada</label>
          <textarea id="encEditDesc" class="form-control" rows="3">${escapeHtml(encCfg.descripcion || '')}</textarea>
        </div>
        <div class="form-group full">
          <label>Mensaje de Confirmación al Finalizar</label>
          <textarea id="encEditConfirm" class="form-control" rows="2">${escapeHtml(encCfg.mensajeConfirmacion || '')}</textarea>
        </div>
        <div class="form-group full" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <label style="display:flex; align-items:center; gap:0.6rem; cursor:pointer;">
            <input type="checkbox" id="encEditActiva" ${encCfg.activa !== false ? 'checked' : ''} />
            <span>Encuesta abierta y recibiendo respuestas en <strong>/encuesta</strong></span>
          </label>
          <button type="submit" class="btn btn-primary btn-sm">💾 Guardar Encabezado</button>
        </div>
      </form>
    </div>

    <!-- Lista de Secciones y sus Preguntas -->
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem;">
      <h3 style="font-size:1.1rem; font-weight:900;">Secciones y Preguntas del Instrumento (${secciones.length} secciones)</h3>
      <button type="button" class="btn btn-teal btn-sm" onclick="abrirModalSeccionEncuesta()">
        ➕ Agregar Nueva Sección
      </button>
    </div>

    ${secciones.map((sec, sIdx) => `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h3>${escapeHtml(sec.title)}</h3>
            <p>${(sec.items || []).length} pregunta(s) configurada(s)</p>
          </div>
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" onclick="abrirModalPreguntaEncuesta(${sIdx})">➕ Agregar Pregunta</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="abrirModalSeccionEncuesta(${sIdx})">✏️ Renombrar</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="moverSeccionEncuesta(${sIdx}, -1)" ${sIdx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="moverSeccionEncuesta(${sIdx}, 1)" ${sIdx === secciones.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="eliminarSeccionEncuesta(${sIdx})">🗑️</button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="admin-table">
            <thead>
              <tr>
                <th style="width:80px;">Orden</th>
                <th style="width:160px;">Etiqueta / Tipo</th>
                <th>Pregunta y Opciones</th>
                <th style="width:110px;">Obligatoria</th>
                <th style="width:130px;">Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${(sec.items || []).map((item, qIdx) => `
                <tr>
                  <td>
                    <div style="display:flex; gap:0.2rem;">
                      <button type="button" class="btn btn-outline btn-sm" onclick="moverPreguntaEncuesta(${sIdx}, ${qIdx}, -1)" ${qIdx === 0 ? 'disabled' : ''}>↑</button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="moverPreguntaEncuesta(${sIdx}, ${qIdx}, 1)" ${qIdx === sec.items.length - 1 ? 'disabled' : ''}>↓</button>
                    </div>
                  </td>
                  <td>
                    <strong>${escapeHtml(item.label || '')}</strong><br/>
                    <span class="chip ${item.type === 'CHECKBOX' ? 'teal' : item.type === 'SHORT' || item.type === 'PARAGRAPH' ? 'gold' : ''}">${escapeHtml(item.type)}</span>
                    ${item.logic ? `<br/><small style="color:var(--cyan-400);">⚡ ${escapeHtml(item.logic)}</small>` : ''}
                  </td>
                  <td>
                    <strong>${escapeHtml(item.question)}</strong>
                    ${item.options && item.options.length > 0
                      ? `<div style="margin-top:0.35rem; font-size:0.78rem; color:var(--text-muted);">${item.options.map(o => escapeHtml(o)).join(' • ')}</div>`
                      : ''}
                  </td>
                  <td>${item.required ? '<span class="chip">Sí (*)</span>' : '<small style="color:var(--text-muted);">Opcional</small>'}</td>
                  <td>
                    <div style="display:flex; gap:0.35rem;">
                      <button type="button" class="btn btn-outline btn-sm" onclick="abrirModalPreguntaEncuesta(${sIdx}, ${qIdx})">✏️</button>
                      <button type="button" class="btn btn-danger btn-sm" onclick="eliminarPreguntaEncuesta(${sIdx}, ${qIdx})">🗑️</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `).join('')}
  `;
}

async function guardarCabeceraEncuesta(e) {
  e.preventDefault();
  const updated = {
    ...(appData.encuestaConfig || {}),
    titulo: document.getElementById('encEditTitulo').value.trim(),
    descripcion: document.getElementById('encEditDesc').value.trim(),
    mensajeConfirmacion: document.getElementById('encEditConfirm').value.trim(),
    activa: document.getElementById('encEditActiva').checked
  };
  await saveEncuestaConfig(updated, 'Encabezado de encuesta actualizado');
}

function abrirModalSeccionEncuesta(sIdx = null) {
  const isEdit = sIdx !== null && sIdx >= 0;
  const sec = isEdit ? appData.encuestaConfig.secciones[sIdx] : { title: '' };

  document.getElementById('editModalBody').innerHTML = `
    <h3 style="margin-bottom:1rem;">${isEdit ? '✏️ Renombrar Sección' : '➕ Agregar Nueva Sección'}</h3>
    <form onsubmit="guardarSeccionEncuestaModal(event, ${isEdit ? sIdx : 'null'})" class="form-grid">
      <div class="form-group full">
        <label>Título de la Sección *</label>
        <input type="text" id="modEncSecTitle" class="form-control" value="${escapeHtml(sec.title)}" placeholder="Ej. SECCIÓN 10. Comentarios Adicionales" required />
      </div>
      <div class="form-group full" style="display:flex; justify-content:flex-end; gap:0.6rem;">
        <button type="button" class="btn btn-outline" onclick="closeEditModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary">💾 Guardar Sección</button>
      </div>
    </form>
  `;
  document.getElementById('editModal').classList.add('open');
}

async function guardarSeccionEncuestaModal(e, sIdx) {
  e.preventDefault();
  const cfg = JSON.parse(JSON.stringify(appData.encuestaConfig || { secciones: [] }));
  const title = document.getElementById('modEncSecTitle').value.trim();
  if (sIdx !== null && cfg.secciones[sIdx]) {
    cfg.secciones[sIdx].title = title;
  } else {
    cfg.secciones.push({ id: 'sec-' + Date.now(), title, items: [] });
  }
  closeEditModal();
  await saveEncuestaConfig(cfg, 'Sección guardada en la encuesta');
}

async function moverSeccionEncuesta(sIdx, dir) {
  const cfg = JSON.parse(JSON.stringify(appData.encuestaConfig));
  const target = sIdx + dir;
  if (target < 0 || target >= cfg.secciones.length) return;
  const tmp = cfg.secciones[sIdx];
  cfg.secciones[sIdx] = cfg.secciones[target];
  cfg.secciones[target] = tmp;
  await saveEncuestaConfig(cfg, 'Orden de secciones actualizado');
}

async function eliminarSeccionEncuesta(sIdx) {
  if (!confirm('¿Eliminar esta sección y todas sus preguntas?')) return;
  const cfg = JSON.parse(JSON.stringify(appData.encuestaConfig));
  cfg.secciones.splice(sIdx, 1);
  await saveEncuestaConfig(cfg, 'Sección eliminada');
}

function abrirModalPreguntaEncuesta(sIdx, qIdx = null) {
  const isEdit = qIdx !== null && qIdx >= 0;
  const item = isEdit
    ? appData.encuestaConfig.secciones[sIdx].items[qIdx]
    : { label: '', type: 'MULTIPLE', question: '', options: ['Opción 1', 'Opción 2'], required: false, logic: '' };

  document.getElementById('editModalBody').innerHTML = `
    <h3 style="margin-bottom:1rem;">${isEdit ? '✏️ Editar Pregunta' : '➕ Agregar Nueva Pregunta'}</h3>
    <form onsubmit="guardarPreguntaEncuestaModal(event, ${sIdx}, ${isEdit ? qIdx : 'null'})" class="form-grid">
      <div class="form-group">
        <label>Etiqueta Corta (Nombre de Columna Excel / Gráfica) *</label>
        <input type="text" id="modQLabel" class="form-control" value="${escapeHtml(item.label || '')}" placeholder="Ej. Satisfacción general" required />
      </div>
      <div class="form-group">
        <label>Tipo de Pregunta</label>
        <select id="modQType" class="form-control" onchange="toggleModalQOptions(this.value)">
          <option value="MULTIPLE" ${item.type === 'MULTIPLE' ? 'selected' : ''}>Opción Única (Radio / Gráfica)</option>
          <option value="CHECKBOX" ${item.type === 'CHECKBOX' ? 'selected' : ''}>Casillas Múltiples (Checkbox / Gráfica)</option>
          <option value="SHORT" ${item.type === 'SHORT' ? 'selected' : ''}>Respuesta Corta (Texto / Número)</option>
          <option value="PARAGRAPH" ${item.type === 'PARAGRAPH' ? 'selected' : ''}>Párrafo Abierto (Comentarios)</option>
        </select>
      </div>
      <div class="form-group full">
        <label>Texto Completo de la Pregunta *</label>
        <textarea id="modQText" class="form-control" rows="2" required>${escapeHtml(item.question || '')}</textarea>
      </div>
      <div class="form-group full" id="modQOptionsGroup" style="display:${item.type === 'MULTIPLE' || item.type === 'CHECKBOX' ? 'flex' : 'none'};">
        <label>Opciones de Respuesta (escribe una opción por línea)</label>
        <textarea id="modQOptions" class="form-control" rows="6" placeholder="Opción 1&#10;Opción 2&#10;Opción 3">${escapeHtml((item.options || []).join('\n'))}</textarea>
      </div>
      <div class="form-group">
        <label>Lógica Condicional de Navegación</label>
        <select id="modQLogic" class="form-control">
          <option value="" ${!item.logic ? 'selected' : ''}>Normal (continuar siguiente sección)</option>
          <option value="branch_consent" ${item.logic === 'branch_consent' ? 'selected' : ''}>Consentimiento (Si responde "No..." finaliza)</option>
          <option value="branch_contact" ${item.logic === 'branch_contact' ? 'selected' : ''}>Seguimiento (Si responde "No..." omite Contacto)</option>
        </select>
      </div>
      <div class="form-group" style="justify-content:center;">
        <label style="display:flex; align-items:center; gap:0.6rem; cursor:pointer; margin-top:1.3rem;">
          <input type="checkbox" id="modQRequired" ${item.required ? 'checked' : ''} />
          <span>Pregunta obligatoria (*)</span>
        </label>
      </div>
      <div class="form-group full" style="display:flex; justify-content:flex-end; gap:0.6rem;">
        <button type="button" class="btn btn-outline" onclick="closeEditModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary">💾 Guardar Pregunta</button>
      </div>
    </form>
  `;
  document.getElementById('editModal').classList.add('open');
}

function toggleModalQOptions(type) {
  const grp = document.getElementById('modQOptionsGroup');
  if (grp) grp.style.display = (type === 'MULTIPLE' || type === 'CHECKBOX') ? 'flex' : 'none';
}

async function guardarPreguntaEncuestaModal(e, sIdx, qIdx) {
  e.preventDefault();
  const cfg = JSON.parse(JSON.stringify(appData.encuestaConfig));
  const type = document.getElementById('modQType').value;
  const rawOptions = document.getElementById('modQOptions').value;
  const options =
    type === 'MULTIPLE' || type === 'CHECKBOX'
      ? rawOptions.split('\n').map(o => o.trim()).filter(Boolean)
      : [];

  const updatedItem = {
    id: qIdx !== null && cfg.secciones[sIdx].items[qIdx]
      ? cfg.secciones[sIdx].items[qIdx].id
      : 'q-' + Date.now(),
    label: document.getElementById('modQLabel').value.trim(),
    type,
    question: document.getElementById('modQText').value.trim(),
    options,
    required: document.getElementById('modQRequired').checked,
    logic: document.getElementById('modQLogic').value
  };

  if (qIdx !== null && cfg.secciones[sIdx].items[qIdx]) {
    cfg.secciones[sIdx].items[qIdx] = updatedItem;
  } else {
    cfg.secciones[sIdx].items.push(updatedItem);
  }
  closeEditModal();
  await saveEncuestaConfig(cfg, 'Pregunta guardada en la encuesta');
}

async function moverPreguntaEncuesta(sIdx, qIdx, dir) {
  const cfg = JSON.parse(JSON.stringify(appData.encuestaConfig));
  const items = cfg.secciones[sIdx].items;
  const target = qIdx + dir;
  if (target < 0 || target >= items.length) return;
  const tmp = items[qIdx];
  items[qIdx] = items[target];
  items[target] = tmp;
  await saveEncuestaConfig(cfg, 'Orden de preguntas actualizado');
}

async function eliminarPreguntaEncuesta(sIdx, qIdx) {
  if (!confirm('¿Eliminar esta pregunta de la encuesta?')) return;
  const cfg = JSON.parse(JSON.stringify(appData.encuestaConfig));
  cfg.secciones[sIdx].items.splice(qIdx, 1);
  await saveEncuestaConfig(cfg, 'Pregunta eliminada');
}
