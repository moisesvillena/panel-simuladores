/**
 * Panel Docente · Mis Simuladores (PWA)
 * Gestiona enlaces de estudiantes, verificación en vivo de servidores Google Apps Script,
 * checklist interactivo de creación y respaldo local en localStorage.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'panel_docente_simuladores_v1';
  const CHECKLIST_KEY = 'panel_docente_checklist_v1';

  const DEFAULT_SIMULATORS = [
    {
      id: 'derivadas',
      title: 'Simulador de Derivadas',
      category: 'Cálculo',
      institution: 'UDR',
      stripe: 'stripe-calculo',
      desc: 'Cálculo Diferencial · 25 plantillas paramétricas (potencias, cociente, producto, logaritmo, exponencial, cadena y combinadas).',
      email: 'mvillenam@udr.edu.ec',
      url: 'https://moisesvillena.github.io/simulador-derivadas/',
      repo: 'https://github.com/moisesvillena/simulador-derivadas',
      scriptUrl: 'https://script.google.com/macros/s/AKfycbw3LMrPZzCX6NHLlAcvOkEhllkxO1E8W5xswY6qB8SE9GxifMMrQo3y7-Vus8eaiN_p7w/exec',
      duration: '25 min'
    },
    {
      id: 'intervalos',
      title: 'Simulador de Intervalos de Confianza',
      category: 'Estadística',
      institution: 'ECOTEC',
      stripe: 'stripe-estadistica',
      desc: 'Estadística Inferencial · 16 plantillas (media Z y t, datos crudos, FPC, proporciones, totales de auditoría y decisiones) con Tabla Z/t.',
      email: 'mvillena@ecotec.edu.ec',
      url: 'https://moisesvillena.github.io/simulador-intervalos-confianza/',
      repo: 'https://github.com/moisesvillena/simulador-intervalos-confianza',
      scriptUrl: 'https://script.google.com/macros/s/AKfycbzwUEA9q1H3LKmt3zT-YKQIHCvgTlfTpqAPgRssdMqNR_bGRdCyStZlbQG70X0heP2Rjg/exec',
      duration: '30 min'
    },
    {
      id: 'hipotesis',
      title: 'Simulador de Pruebas de Hipótesis y ANOVA',
      category: 'Estadística',
      institution: 'ECOTEC',
      stripe: 'stripe-hipotesis',
      desc: 'Estadística Inferencial · 16 plantillas (pruebas Z y t, proporciones, ANOVA con tablas balanceadas/desbalanceadas) con Tablas Z, t y F.',
      email: 'mvillena@ecotec.edu.ec',
      url: 'https://moisesvillena.github.io/simulador-prueba-hipotesis/',
      repo: 'https://github.com/moisesvillena/simulador-prueba-hipotesis',
      scriptUrl: 'https://script.google.com/macros/s/AKfycbwFyOFBIc3yqAO8Ufk2vkEgDziB6tZSQ86MNGmG_YNQyCAKvAR-UuLXtQ4yJ7iFQVCa/exec',
      duration: '35 min'
    },
    {
      id: 'exponentes',
      title: 'Simulador de Ley de los Exponentes',
      category: 'Matemática / Álgebra',
      institution: 'UDR',
      stripe: 'stripe-exponentes',
      desc: 'Matemática Básica · 20 plantillas paramétricas (potencias, cocientes algebraicos, exponente cero/negativo, fracciones, notación científica y radicales).',
      email: 'mvillenam@udr.edu.ec',
      url: 'https://moisesvillena.github.io/simulador-ley-exponentes/',
      repo: 'https://github.com/moisesvillena/simulador-ley-exponentes',
      scriptUrl: 'https://script.google.com/macros/s/AKfycbwCOncd6MKrhwFO5ioN84V7IKhOQhYay5J9F8FgbVMzSCvE_LbIFVQMpekuieWHW3v1/exec',
      duration: '25 min'
    },
    {
      id: 'factorizacion',
      title: 'Simulador de Factorización',
      category: 'Matemática / Álgebra',
      institution: 'UDR',
      stripe: 'stripe-factorizacion',
      desc: 'Matemática Básica · 18 plantillas paramétricas (productos notables, factor común, agrupación, diferencia de cuadrados, TCP, trinomios, cubos e identidades).',
      email: 'mvillenam@udr.edu.ec',
      url: 'https://moisesvillena.github.io/simulador-factorizacion/',
      repo: 'https://github.com/moisesvillena/simulador-factorizacion',
      scriptUrl: 'https://script.google.com/macros/s/AKfycbxkjP0agqIIqPadbJ1FVstUd1gJ923QZoZvq_K5Gsy_pwNI3n3Tqrcy3wByxC-rW8cF/exec',
      duration: '25 min'
    }
  ];

  let simulators = loadSimulators();
  let activeFilter = 'ALL';
  let serverStatus = {}; // id -> { state: 'ok'|'err'|'warn'|'checking', label: string }
  let deferredInstallPrompt = null;

  function loadSimulators() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Mezcla automática: agrega nuevos simuladores oficiales sin borrar ediciones del docente
          let changed = false;
          DEFAULT_SIMULATORS.forEach((def) => {
            const existing = parsed.find((x) => x.id === def.id);
            if (!existing) {
              parsed.push(JSON.parse(JSON.stringify(def)));
              changed = true;
            } else if (!existing.scriptUrl && def.scriptUrl) {
              existing.scriptUrl = def.scriptUrl;
              changed = true;
            }
          });
          if (changed) {
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (_) {}
          }
          return parsed;
        }
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_SIMULATORS));
  }

  function saveSimulators() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(simulators));
    } catch (_) {}
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(okMsg || '¡Copiado al portapapeles!');
        return;
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg || '¡Copiado!'); } catch (_) {}
    document.body.removeChild(ta);
  }

  // ============ RENDERIZADO DE TARJETAS ============
  function renderSimulators() {
    const grid = document.getElementById('simGrid');
    const filtered = simulators.filter((s) =>
      activeFilter === 'ALL' || s.institution === activeFilter || s.category === activeFilter
    );

    if (filtered.length === 0) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--ink-muted);">No hay simuladores en esta categoría. Usa "+ Agregar simulador" para añadir uno.</div>';
      return;
    }

    grid.innerHTML = filtered.map((s) => {
      const st = serverStatus[s.id] || { state: '', label: s.scriptUrl ? 'Sin comprobar aún' : 'Sin servidor vinculado' };
      const cleanRepo = (s.repo || '').replace(/\/$/, '');
      const editConfigUrl = cleanRepo ? `${cleanRepo}/edit/main/config.js` : '';
      const codeGsUrl = cleanRepo ? `${cleanRepo}/blob/main/backend/google-apps-script/Code.gs` : '';
      const stripe = s.stripe || (s.category === 'Cálculo' ? 'stripe-calculo' : s.category === 'Estadística' ? 'stripe-estadistica' : 'stripe-custom');

      return `
        <article class="sim-card">
          <div class="sim-card-stripe ${stripe}"></div>
          <div class="sim-card-body">
            <div class="sim-card-top">
              <div>
                <span class="subject-tag">${esc(s.category)}${s.institution ? ' · ' + esc(s.institution) : ''}</span>
                <h2>${esc(s.title)}</h2>
              </div>
              <span class="status-badge ${st.state}" id="status-${esc(s.id)}">
                <span class="status-dot"></span>
                <span>${esc(st.label)}</span>
              </span>
            </div>

            <p class="sim-desc">${esc(s.desc || 'Simulador interactivo con ejercicios aleatorios y examen seguro anti-F12.')}</p>

            <div class="meta-box">
              <div class="meta-row">
                <span class="meta-label">Correo PDF:</span>
                <span class="meta-val">${esc(s.email)}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">Enlace alumnos:</span>
                <span class="meta-val">${esc(s.url)}</span>
              </div>
            </div>

            <div class="card-primary-actions">
              <a class="btn btn-primary btn-sm" href="${esc(s.url)}" target="_blank" rel="noopener">Abrir simulador ↗</a>
              <button type="button" class="btn btn-outline btn-sm" data-copy-url="${esc(s.id)}">Copiar enlace</button>
              <button type="button" class="btn btn-success btn-sm card-share-btn" data-copy-msg="${esc(s.id)}">Copiar mensaje listo para estudiantes (WhatsApp / Moodle)</button>
            </div>

            <div class="card-admin-links">
              ${editConfigUrl ? `<a class="mini-link" href="${esc(editConfigUrl)}" target="_blank" rel="noopener">Editar config.js ↗</a>` : ''}
              ${codeGsUrl ? `<a class="mini-link" href="${esc(codeGsUrl)}" target="_blank" rel="noopener">Ver Code.gs ↗</a>` : ''}
              ${cleanRepo ? `<a class="mini-link" href="${esc(cleanRepo)}" target="_blank" rel="noopener">Repo GitHub ↗</a>` : ''}
              <button type="button" class="mini-link" data-edit-sim="${esc(s.id)}">Editar tarjeta</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-copy-url]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sim = simulators.find((x) => x.id === btn.dataset.copyUrl);
        if (sim) copyText(sim.url, `✓ Enlace de "${sim.title}" copiado`);
      });
    });

    grid.querySelectorAll('[data-copy-msg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sim = simulators.find((x) => x.id === btn.dataset.copyMsg);
        if (!sim) return;
        const msg = `Estimados estudiantes, les comparto el enlace del ${sim.title} para que repasen la teoría, practiquen con ejercicios aleatorios y rindan el Examen Final:\n\n${sim.url}\n\nRecuerden ingresar correctamente su nombre, apellido y paralelo antes de iniciar el examen.`;
        copyText(msg, '✓ Mensaje para estudiantes copiado');
      });
    });

    grid.querySelectorAll('[data-edit-sim]').forEach((btn) => {
      btn.addEventListener('click', () => openSimModal(btn.dataset.editSim));
    });
  }

  // ============ VERIFICACIÓN EN VIVO DE SERVIDORES APPS SCRIPT ============
  async function checkAllServers() {
    const btn = document.getElementById('btnCheckServers');
    btn.disabled = true;
    btn.textContent = 'Comprobando...';

    await Promise.all(simulators.map(async (sim) => {
      if (!sim.scriptUrl || !sim.scriptUrl.trim()) {
        serverStatus[sim.id] = { state: 'warn', label: 'Sin servidor' };
        renderSimulators();
        return;
      }
      serverStatus[sim.id] = { state: '', label: 'Verificando...' };
      renderSimulators();
      try {
        const res = await fetch(sim.scriptUrl.trim(), { method: 'GET', mode: 'cors' });
        const data = await res.json();
        if (res.ok && data && data.status === 'ok') {
          const emailMatch = !sim.email || data.docenteEmail === sim.email;
          serverStatus[sim.id] = emailMatch
            ? { state: 'ok', label: `Activo · ${data.docenteEmail}` }
            : { state: 'warn', label: `Activo (envía a ${data.docenteEmail})` };
        } else {
          serverStatus[sim.id] = { state: 'err', label: 'Respuesta inesperada' };
        }
      } catch (_) {
        serverStatus[sim.id] = { state: 'err', label: 'Revisar acceso "Cualquier persona"' };
      }
      renderSimulators();
    }));

    btn.disabled = false;
    btn.textContent = 'Comprobar servidores';
    showToast('Verificación de servidores completada');
  }

  // ============ MODAL AGREGAR / EDITAR SIMULADOR ============
  function openSimModal(editId) {
    const modal = document.getElementById('simModal');
    const delBtn = document.getElementById('btnDeleteSim');
    const titleEl = document.getElementById('simModalTitle');

    if (editId) {
      const sim = simulators.find((x) => x.id === editId);
      if (!sim) return;
      titleEl.textContent = 'Editar tarjeta de simulador';
      document.getElementById('simId').value = sim.id;
      document.getElementById('simTitle').value = sim.title || '';
      document.getElementById('simCategory').value = sim.category || 'Otra';
      document.getElementById('simEmail').value = sim.email || '';
      document.getElementById('simDesc').value = sim.desc || '';
      document.getElementById('simUrl').value = sim.url || '';
      document.getElementById('simRepo').value = sim.repo || '';
      document.getElementById('simScriptUrl').value = sim.scriptUrl || '';
      delBtn.style.display = 'inline-flex';
    } else {
      titleEl.textContent = 'Agregar nuevo simulador';
      document.getElementById('simForm').reset();
      document.getElementById('simId').value = '';
      delBtn.style.display = 'none';
    }
    modal.classList.add('open');
  }

  function closeSimModal() {
    document.getElementById('simModal').classList.remove('open');
  }

  // ============ CHECKLIST INTERACTIVO ============
  function initChecklist() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CHECKLIST_KEY) || '{}'); } catch (_) {}

    const cbs = document.querySelectorAll('[data-step-cb]');
    function refresh() {
      let done = 0;
      cbs.forEach((cb) => {
        const key = cb.dataset.stepCb;
        const stepEl = cb.closest('.check-step');
        if (cb.checked) {
          done++;
          stepEl.classList.add('done');
        } else {
          stepEl.classList.remove('done');
        }
        saved[key] = cb.checked;
      });
      try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(saved)); } catch (_) {}
      document.getElementById('checklistProgress').style.width = `${(done / cbs.length) * 100}%`;
      document.getElementById('checklistLabel').textContent = `${done} de ${cbs.length} pasos`;
    }

    cbs.forEach((cb) => {
      cb.checked = Boolean(saved[cb.dataset.stepCb]);
      cb.addEventListener('change', refresh);
    });
    refresh();

    document.getElementById('btnResetChecklist').addEventListener('click', () => {
      cbs.forEach((cb) => { cb.checked = false; });
      refresh();
      showToast('Checklist reiniciado para un nuevo simulador');
    });
  }

  // ============ EXPORTAR RESPALDO ============
  function exportBackup() {
    const blob = new Blob([JSON.stringify(simulators, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'respaldo_mis_simuladores.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('✓ Respaldo descargado');
  }

  // ============ INSTALACIÓN PWA EN BARRA DE TAREAS ============
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  async function handleInstallClick() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (choice && choice.outcome === 'accepted') {
        showToast('✓ ¡App instalada! Ahora puedes anclarla en tu barra de tareas');
        return;
      }
    }
    document.getElementById('installModal').classList.add('open');
  }

  // ============ INICIALIZACIÓN ============
  function init() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Tabs
    document.querySelectorAll('.nav-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('panel-' + tab.dataset.panel).classList.add('active');
      });
    });

    // Filtros
    document.querySelectorAll('#subjectFilters .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#subjectFilters .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.filter;
        renderSimulators();
      });
    });

    // Botones principales
    document.getElementById('btnCheckServers').addEventListener('click', checkAllServers);
    document.getElementById('btnInstallPwa').addEventListener('click', handleInstallClick);
    document.getElementById('btnAddSimulator').addEventListener('click', () => openSimModal(null));
    document.getElementById('btnExportBackup').addEventListener('click', exportBackup);

    // Modales
    document.getElementById('btnCloseSimModal').addEventListener('click', closeSimModal);
    document.getElementById('btnCancelSimModal').addEventListener('click', closeSimModal);
    document.getElementById('btnCloseInstallModal').addEventListener('click', () => {
      document.getElementById('installModal').classList.remove('open');
    });

    document.getElementById('simForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('simId').value || ('sim_' + Date.now());
      const catVal = document.getElementById('simCategory').value;
      const entry = {
        id,
        title: document.getElementById('simTitle').value.trim(),
        category: catVal,
        institution: (catVal === 'Cálculo' || catVal === 'Matemática / Álgebra') ? 'UDR' : (catVal === 'Estadística' ? 'ECOTEC' : ''),
        stripe: catVal === 'Cálculo' ? 'stripe-calculo' : (catVal === 'Matemática / Álgebra' ? 'stripe-exponentes' : (catVal === 'Estadística' ? 'stripe-estadistica' : 'stripe-custom')),
        email: document.getElementById('simEmail').value.trim(),
        desc: document.getElementById('simDesc').value.trim(),
        url: document.getElementById('simUrl').value.trim(),
        repo: document.getElementById('simRepo').value.trim(),
        scriptUrl: document.getElementById('simScriptUrl').value.trim()
      };
      const idx = simulators.findIndex((x) => x.id === id);
      if (idx >= 0) simulators[idx] = Object.assign({}, simulators[idx], entry);
      else simulators.push(entry);

      saveSimulators();
      closeSimModal();
      renderSimulators();
      showToast('✓ Simulador guardado en tu Panel');
    });

    document.getElementById('btnDeleteSim').addEventListener('click', () => {
      const id = document.getElementById('simId').value;
      simulators = simulators.filter((x) => x.id !== id);
      saveSimulators();
      closeSimModal();
      renderSimulators();
      showToast('Tarjeta eliminada del Panel');
    });

    renderSimulators();
    initChecklist();
    // Comprobar estado de servidores automáticamente al abrir
    setTimeout(checkAllServers, 400);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
