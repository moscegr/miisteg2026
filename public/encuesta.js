// ============================================================================
// FORMULARIO FINAL DE EVALUACIÓN Y DIAGNÓSTICO MIISTEG 2026 (/encuesta)
// ============================================================================

let encuestaConfig = null;
let currentSecIdx = 0;
let answers = {}; // { [questionId]: string | string[] }

document.addEventListener('DOMContentLoaded', async () => {
  await loadSurveyConfig();
});

async function loadSurveyConfig() {
  const statusBox = document.getElementById('encStatusBox');
  const form = document.getElementById('encForm');

  try {
    const res = await fetch('/api/encuesta/config');
    const data = await res.json();
    if (!res.ok || !data.ok || !data.encuestaConfig) {
      throw new Error(data.error || 'No se pudo cargar la encuesta.');
    }
    encuestaConfig = data.encuestaConfig;
  } catch (err) {
    statusBox.style.display = 'block';
    statusBox.innerHTML = `<p style="color:#fecaca;">Error cargando el instrumento de evaluación: ${escapeHtml(err.message)}</p>`;
    return;
  }

  document.getElementById('encTitulo').textContent = encuestaConfig.titulo || 'Encuesta Final MIISTEG 2026';
  document.getElementById('encDescripcion').textContent = encuestaConfig.descripcion || '';

  if (encuestaConfig.activa === false) {
    statusBox.style.display = 'block';
    statusBox.innerHTML = `
      <div style="text-align:center; padding:1.5rem;">
        <span class="enc-badge" style="margin-bottom:0.75rem;">Encuesta Cerrada</span>
        <h2 style="margin-bottom:0.5rem;">La encuesta de evaluación final no está disponible en este momento</h2>
        <p style="color:var(--text-muted); margin-bottom:1.25rem;">Agradecemos mucho tu interés y participación en el 1.er Foro Estatal MIISTEG 2026.</p>
        <a href="/" class="btn btn-primary">Volver al Portal Principal</a>
      </div>
    `;
    document.getElementById('encProgressWrap').style.display = 'none';
    return;
  }

  if (!encuestaConfig.secciones || encuestaConfig.secciones.length === 0) {
    statusBox.style.display = 'block';
    statusBox.innerHTML = `<p style="color:var(--text-muted);">Aún no hay preguntas configuradas en esta encuesta.</p>`;
    return;
  }

  form.style.display = 'block';
  currentSecIdx = 0;
  renderSection();
}

function shouldTerminateAfterCurrentSection() {
  const sec = encuestaConfig.secciones[currentSecIdx];
  if (!sec) return true;
  if (currentSecIdx >= encuestaConfig.secciones.length - 1) return true;

  for (const item of sec.items || []) {
    const val = answers[item.id];
    if (item.logic === 'branch_consent' && val) {
      // Si eligió "No acepto participar" (o cualquier opción que empiece con "No")
      if (String(val).toLowerCase().startsWith('no')) return true;
    }
    if (item.logic === 'branch_contact' && val) {
      // Si eligió "No por el momento" en seguimiento, salta la sección de contacto y envía
      if (String(val).toLowerCase().startsWith('no')) return true;
    }
  }
  return false;
}

function renderSection() {
  const secciones = encuestaConfig.secciones || [];
  const sec = secciones[currentSecIdx];
  if (!sec) return;

  const total = secciones.length;
  const pct = Math.round(((currentSecIdx + 1) / total) * 100);

  document.getElementById('encStepLabel').textContent = `Paso ${currentSecIdx + 1} de ${total} — ${sec.title}`;
  document.getElementById('encPercentLabel').textContent = `${pct}%`;
  document.getElementById('encProgressFill').style.width = `${pct}%`;
  document.getElementById('secCounterChip').textContent = `Sección ${currentSecIdx + 1} de ${total}`;
  document.getElementById('secTitleHeading').textContent = sec.title;

  const container = document.getElementById('secQuestionsContainer');
  container.innerHTML = (sec.items || []).map(item => renderQuestionBlock(item)).join('');

  document.getElementById('secErrorBanner').style.display = 'none';
  updateNavigationButtons();
}

function renderQuestionBlock(item) {
  const reqMark = item.required ? '<span class="q-req" title="Obligatoria">*</span>' : '';
  const currentVal = answers[item.id];

  if (item.type === 'SHORT') {
    const inputType = /edad/i.test(item.label || '') ? 'number' : /correo/i.test(item.label || '') ? 'email' : 'text';
    const placeholder = /nombre/i.test(item.label || '')
      ? 'Ej. María Guadalupe Hernández López'
      : 'Escribe tu respuesta...';
    return `
      <div class="q-block" id="qblock-${escapeHtml(item.id)}">
        <label class="q-title" for="input-${escapeHtml(item.id)}">${escapeHtml(item.question)}${reqMark}</label>
        <input
          type="${inputType}"
          id="input-${escapeHtml(item.id)}"
          class="form-control"
          placeholder="${placeholder}"
          value="${escapeHtml(typeof currentVal === 'string' ? currentVal : '')}"
          oninput="setTextAnswer('${escapeHtml(item.id)}', this.value)"
        />
      </div>
    `;
  }

  if (item.type === 'PARAGRAPH') {
    return `
      <div class="q-block" id="qblock-${escapeHtml(item.id)}">
        <label class="q-title" for="input-${escapeHtml(item.id)}">${escapeHtml(item.question)}${reqMark}</label>
        <textarea
          id="input-${escapeHtml(item.id)}"
          class="form-control"
          rows="4"
          placeholder="Comparte tus comentarios, sugerencias o experiencia..."
          oninput="setTextAnswer('${escapeHtml(item.id)}', this.value)"
        >${escapeHtml(typeof currentVal === 'string' ? currentVal : '')}</textarea>
      </div>
    `;
  }

  if (item.type === 'CHECKBOX') {
    const selectedArr = Array.isArray(currentVal) ? currentVal : [];
    const options = item.options || [];
    return `
      <div class="q-block" id="qblock-${escapeHtml(item.id)}">
        <span class="q-title">${escapeHtml(item.question)}${reqMark}</span>
        <span class="q-helper">Puedes seleccionar una o varias opciones.</span>
        <div class="options-grid">
          ${options.map((opt, idx) => {
            const isChecked = selectedArr.includes(opt);
            return `
              <label class="opt-label ${isChecked ? 'selected' : ''}">
                <input
                  type="checkbox"
                  name="${escapeHtml(item.id)}"
                  value="${escapeHtml(opt)}"
                  ${isChecked ? 'checked' : ''}
                  onchange="toggleCheckboxAnswer('${escapeHtml(item.id)}', ${idx}, this)"
                />
                <span>${escapeHtml(opt)}</span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Default: MULTIPLE (radio)
  const options = item.options || [];
  const useSingleCol = options.length <= 3;
  return `
    <div class="q-block" id="qblock-${escapeHtml(item.id)}">
      <span class="q-title">${escapeHtml(item.question)}${reqMark}</span>
      <span class="q-helper">Selecciona una sola opción.</span>
      <div class="options-grid ${useSingleCol ? 'single-col' : ''}">
        ${options.map((opt, idx) => {
          const isChecked = currentVal === opt;
          return `
            <label class="opt-label ${isChecked ? 'selected' : ''}">
              <input
                type="radio"
                name="${escapeHtml(item.id)}"
                value="${escapeHtml(opt)}"
                ${isChecked ? 'checked' : ''}
                onchange="setRadioAnswer('${escapeHtml(item.id)}', ${idx})"
              />
              <span>${escapeHtml(opt)}</span>
            </label>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function getQuestionById(qId) {
  for (const sec of encuestaConfig.secciones || []) {
    const found = (sec.items || []).find(i => i.id === qId);
    if (found) return found;
  }
  return null;
}

function setTextAnswer(qId, value) {
  answers[qId] = value;
  const block = document.getElementById(`qblock-${qId}`);
  if (block) block.classList.remove('has-error');
}

function setRadioAnswer(qId, optIdx) {
  const item = getQuestionById(qId);
  if (!item) return;
  answers[qId] = item.options[optIdx];

  const block = document.getElementById(`qblock-${qId}`);
  if (block) {
    block.classList.remove('has-error');
    block.querySelectorAll('.opt-label').forEach((lbl, i) => {
      lbl.classList.toggle('selected', i === optIdx);
    });
  }
  updateNavigationButtons();
}

function toggleCheckboxAnswer(qId, optIdx, checkboxEl) {
  const item = getQuestionById(qId);
  if (!item) return;
  const optVal = item.options[optIdx];
  const prev = Array.isArray(answers[qId]) ? [...answers[qId]] : [];

  if (checkboxEl.checked) {
    if (!prev.includes(optVal)) prev.push(optVal);
  } else {
    const pos = prev.indexOf(optVal);
    if (pos !== -1) prev.splice(pos, 1);
  }
  answers[qId] = prev;

  const lbl = checkboxEl.closest('.opt-label');
  if (lbl) lbl.classList.toggle('selected', checkboxEl.checked);
  const block = document.getElementById(`qblock-${qId}`);
  if (block && prev.length > 0) block.classList.remove('has-error');
}

function updateNavigationButtons() {
  const btnPrev = document.getElementById('btnPrevSec');
  const btnNext = document.getElementById('btnNextSec');
  const btnSubmit = document.getElementById('btnSubmitEnc');

  btnPrev.style.visibility = currentSecIdx === 0 ? 'hidden' : 'visible';

  const isTerminal = shouldTerminateAfterCurrentSection();
  btnNext.style.display = isTerminal ? 'none' : 'inline-flex';
  btnSubmit.style.display = isTerminal ? 'inline-flex' : 'none';
}

function validateCurrentSection() {
  const sec = encuestaConfig.secciones[currentSecIdx];
  if (!sec) return true;

  let firstErrorEl = null;
  let missingCount = 0;

  for (const item of sec.items || []) {
    const block = document.getElementById(`qblock-${item.id}`);
    if (!item.required) {
      if (block) block.classList.remove('has-error');
      continue;
    }

    const val = answers[item.id];
    const isEmpty =
      item.type === 'CHECKBOX'
        ? !Array.isArray(val) || val.length === 0
        : !val || !String(val).trim();

    if (isEmpty) {
      missingCount++;
      if (block) {
        block.classList.add('has-error');
        if (!firstErrorEl) firstErrorEl = block;
      }
    } else if (block) {
      block.classList.remove('has-error');
    }
  }

  const errBanner = document.getElementById('secErrorBanner');
  if (missingCount > 0) {
    errBanner.style.display = 'block';
    errBanner.textContent = `Por favor responde ${missingCount === 1 ? 'la pregunta obligatoria marcada' : `las ${missingCount} preguntas obligatorias marcadas`} con asterisco (*) antes de continuar.`;
    if (firstErrorEl) firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  }

  errBanner.style.display = 'none';
  return true;
}

function nextSection() {
  if (!validateCurrentSection()) return;
  if (currentSecIdx < encuestaConfig.secciones.length - 1) {
    currentSecIdx++;
    renderSection();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function prevSection() {
  if (currentSecIdx > 0) {
    currentSecIdx--;
    renderSection();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

async function handleSurveySubmit(e) {
  e.preventDefault();
  if (!validateCurrentSection()) return;

  const btnSubmit = document.getElementById('btnSubmitEnc');
  btnSubmit.disabled = true;
  btnSubmit.textContent = 'Enviando respuestas...';

  try {
    const res = await fetch('/api/encuesta/responder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ respuestas: answers })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'No se pudo guardar la encuesta.');
    }

    document.getElementById('encForm').style.display = 'none';
    document.getElementById('encProgressWrap').style.display = 'none';
    document.getElementById('encConfirmMsg').textContent =
      encuestaConfig.mensajeConfirmacion ||
      '¡Gracias por participar! Tus respuestas contribuirán a orientar las futuras acciones de MIISTEG.';
    document.getElementById('encConfirmFolio').textContent = data.respuesta?.folio || 'ENC-2026';
    document.getElementById('encSuccessScreen').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('¡Encuesta enviada y registrada correctamente!');
  } catch (err) {
    showToast(err.message || 'Error al enviar la encuesta.');
    btnSubmit.disabled = false;
    btnSubmit.textContent = 'Enviar Encuesta Final';
  }
}

function resetSurvey() {
  answers = {};
  currentSecIdx = 0;
  document.getElementById('encSuccessScreen').style.display = 'none';
  document.getElementById('encProgressWrap').style.display = 'block';
  document.getElementById('encForm').style.display = 'block';
  const btnSubmit = document.getElementById('btnSubmitEnc');
  btnSubmit.disabled = false;
  btnSubmit.innerHTML = 'Enviar Encuesta Final';
  renderSection();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
