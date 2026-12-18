/* SeraNot — Ana Uygulama Denetleyicisi */
(function () {
  'use strict';

  const C = window.SeraCalc;
  const S = window.SeraStorage;

  const TAB_TITLES = {
    vpd: 'VPD Hesapla',
    ec: 'EC/pH & Drenaj',
    notes: 'Gözlem Notları',
    report: 'Rapor / Dışa Aktar'
  };

  const PERIOD_LABELS = {
    today: 'Bugün',
    week: 'Son 7 Gün',
    all: 'Tüm Kayıtlar'
  };

  let state = S.loadState();
  let activeTab = 'vpd';
  let editingEcId = null;
  let editingNoteId = null;
  let selectedCategory = 'Hastalık/Zararlı';
  let noteFilter = 'all';
  let reportPeriod = 'all';
  let reportFilter = 'all';
  let reportSortDesc = true;
  let lastDeleted = null;
  let toastTimer = null;
  let confirmCallback = null;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function save() {
    const res = S.saveState(state);
    if (!res.ok) {
      showToast('Kayıt sırasında depolama hatası oluştu.');
    }
  }

  /* ===================== TOAST & MODAL ===================== */
  function showToast(message, actionLabel, onAction) {
    const toast = $('toast');
    const text = $('toastText');
    const actionBtn = $('toastAction');

    clearTimeout(toastTimer);
    text.textContent = message;

    if (actionLabel && typeof onAction === 'function') {
      actionBtn.textContent = actionLabel;
      actionBtn.hidden = false;
      actionBtn.onclick = () => {
        clearTimeout(toastTimer);
        toast.hidden = true;
        onAction();
      };
    } else {
      actionBtn.hidden = true;
      actionBtn.onclick = null;
    }

    toast.hidden = false;
    toastTimer = setTimeout(() => {
      toast.hidden = true;
      lastDeleted = null;
    }, actionLabel ? 5500 : 2800);
  }

  function openConfirm(title, body, okLabel, onOk) {
    $('confirmTitle').textContent = title;
    $('confirmBody').textContent = body;
    $('confirmOk').textContent = okLabel || 'Onayla';
    confirmCallback = onOk;
    $('confirmModal').hidden = false;
    $('confirmCancel').focus();
  }

  function closeConfirm() {
    $('confirmModal').hidden = true;
    confirmCallback = null;
  }

  /* ===================== BAĞLANTI DURUMU ===================== */
  function updateConnectionBadge() {
    const badge = $('connBadge');
    const label = $('connLabel');
    if (navigator.onLine) {
      badge.classList.remove('is-offline');
      label.textContent = 'Çevrimdışı Hazır';
    } else {
      badge.classList.add('is-offline');
      label.textContent = 'İnternet Yok · Yerel';
    }
  }

  /* ===================== SEKME GEÇİŞİ ===================== */
  function switchTab(tabId, updateHash) {
    if (!TAB_TITLES[tabId]) tabId = 'vpd';
    activeTab = tabId;

    $('headerTitle').textContent = TAB_TITLES[tabId];

    document.querySelectorAll('.tab-panel').forEach((panel) => {
      const isTarget = panel.id === `tab-${tabId}`;
      panel.hidden = !isTarget;
      panel.classList.toggle('is-active', isTarget);
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      const isTarget = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', isTarget);
      btn.setAttribute('aria-selected', String(isTarget));
    });

    if (tabId === 'ec') {
      if (!editingEcId && !$('ecTimestamp').value) {
        $('ecTimestamp').value = C.toLocalInputValue(new Date());
      }
      renderRecentLocations();
      updateEcPreview();
      renderEcList();
    } else if (tabId === 'notes') {
      if (!editingNoteId && !$('noteTimestamp').value) {
        $('noteTimestamp').value = C.toLocalInputValue(new Date());
      }
      renderRecentLocations();
      renderQuickTags();
      renderNoteList();
    } else if (tabId === 'report') {
      renderReport();
    }

    if (updateHash !== false && window.location.hash !== `#${tabId}`) {
      history.replaceState(null, '', `#${tabId}`);
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ===================== 1. SEKME: VPD ===================== */
  function syncVpdInputsFromPrefs() {
    $('vpdAirTemp').value = state.vpdPrefs.airTemp;
    $('vpdRh').value = state.vpdPrefs.rh;
    $('vpdLeafOffset').value = state.vpdPrefs.leafOffset;
    document.querySelectorAll('[data-stage]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.stage === state.vpdPrefs.stage);
    });
  }

  function updateVpdView(persistPrefs) {
    const airStr = $('vpdAirTemp').value;
    const rhStr = $('vpdRh').value;
    const offStr = $('vpdLeafOffset').value;
    const stageId = state.vpdPrefs.stage || 'vejetatif';
    const stage = C.VPD_STAGES[stageId] || C.VPD_STAGES.vejetatif;

    $('vpdTargetLabel').textContent = `Hedef: ${stage.rangeLabel}`;
    $('vpdTickMid').textContent = C.formatTr(stage.maxScale / 2, 1);
    $('vpdTickMax').textContent = `${C.formatTr(stage.maxScale, 1)} kPa`;

    // Spektrum çubuğunun renk geçişlerini seçili dönemin eşikleriyle birebir hizala
    const pct = (v) => Math.max(0, Math.min(100, (v / stage.maxScale) * 100)).toFixed(1);
    $('vpdGaugeBar').style.background =
      `linear-gradient(90deg, ` +
      `#DC2626 0%, #DC2626 ${pct(stage.warnLow)}%, ` +
      `#D97706 ${pct(stage.warnLow)}%, #D97706 ${pct(stage.idealMin)}%, ` +
      `#16A34A ${pct(stage.idealMin)}%, #16A34A ${pct(stage.idealMax)}%, ` +
      `#D97706 ${pct(stage.idealMax)}%, #D97706 ${pct(stage.warnHigh)}%, ` +
      `#DC2626 ${pct(stage.warnHigh)}%, #DC2626 100%)`;

    if (persistPrefs) {
      state.vpdPrefs.airTemp = airStr;
      state.vpdPrefs.rh = rhStr;
      state.vpdPrefs.leafOffset = offStr;
      save();
    }

    const airTemp = C.parseLocaleNumber(airStr);
    const rh = C.parseLocaleNumber(rhStr);
    const offset = C.parseLocaleNumber(offStr);
    const res = C.calculateVpd(airTemp, rh, offset, stageId);
    const card = $('vpdStatusCard');

    card.classList.remove('status-ideal', 'status-warning', 'status-danger');

    if (!res) {
      card.classList.add('status-warning');
      $('vpdValue').textContent = '—';
      $('vpdBadge').textContent = 'EKSİK';
      $('vpdHeadline').textContent = 'Değer bekleniyor';
      $('vpdTip').textContent = 'Sıcaklık, bağıl nem ve yaprak ofseti alanlarını doldurun.';
      $('vpdLeafTemp').textContent = '—';
      $('vpdDewPoint').textContent = '—';
      $('vpdAirVpd').textContent = '—';
      $('vpdGaugeMarker').style.left = '0%';
      return null;
    }

    if (res.error) {
      card.classList.add('status-danger');
      $('vpdValue').textContent = '!';
      $('vpdBadge').textContent = 'GEÇERSİZ';
      $('vpdHeadline').textContent = 'Aralık dışı giriş';
      $('vpdTip').textContent = res.error;
      $('vpdLeafTemp').textContent = '—';
      $('vpdDewPoint').textContent = '—';
      $('vpdAirVpd').textContent = '—';
      return null;
    }

    card.classList.add(`status-${res.status}`);
    $('vpdValue').textContent = C.formatTr(res.vpd, 2);
    $('vpdBadge').textContent = res.badge;
    $('vpdHeadline').textContent = res.headline;
    $('vpdTip').textContent = res.tip;
    $('vpdLeafTemp').textContent = `${C.formatTr(res.leafTempC, 1)} °C`;
    $('vpdDewPoint').textContent = `${C.formatTr(res.dewPoint, 1)} °C`;
    $('vpdAirVpd').textContent = `${C.formatTr(res.airVpd, 2)} kPa`;
    $('vpdGaugeMarker').style.left = `${res.markerPct.toFixed(1)}%`;

    return res;
  }

  function stepInput(inputId, delta) {
    const input = $(inputId);
    let current = C.parseLocaleNumber(input.value);
    if (!Number.isFinite(current)) {
      current = inputId === 'vpdAirTemp' ? 24 : inputId === 'vpdRh' ? 55 : -2;
    }
    let next = Math.round((current + delta) * 10) / 10;
    if (inputId === 'vpdAirTemp') next = Math.max(-10, Math.min(60, next));
    if (inputId === 'vpdRh') next = Math.max(1, Math.min(100, next));
    if (inputId === 'vpdLeafOffset') next = Math.max(-15, Math.min(15, next));

    input.value = Number.isInteger(next) ? String(next) : String(next).replace('.', ',');
    updateVpdView(true);
  }

  /* ===================== SON KULLANILAN KONUMLAR ===================== */
  function renderRecentLocations() {
    const locs = S.getRecentLocations(state, 5);
    const fill = (containerId, inputId) => {
      const box = $(containerId);
      box.innerHTML = locs
        .map((loc) => `<button type="button" class="quick-chip" data-fill-target="${inputId}" data-fill-val="${escapeHtml(loc)}">${escapeHtml(loc)}</button>`)
        .join('');
    };
    fill('ecRecentLocs', 'ecLocation');
    fill('noteRecentLocs', 'noteLocation');
  }

  /* ===================== 2. SEKME: EC / pH & DRENAJ ===================== */
  function findPrevEcBefore(timestampStr, excludeId) {
    const targetMs = new Date(timestampStr).getTime();
    if (Number.isNaN(targetMs)) return null;
    const candidates = state.ecRecords
      .filter((r) => r.id !== excludeId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    let prev = null;
    for (const r of candidates) {
      if (new Date(r.timestamp).getTime() <= targetMs) {
        prev = r;
      } else {
        break;
      }
    }
    return prev;
  }

  function updateEcPreview() {
    const waterIn = C.parseLocaleNumber($('ecWaterIn').value);
    const ecIn = C.parseLocaleNumber($('ecIn').value);
    const drainL = C.parseLocaleNumber($('ecDrainL').value);
    const drainEc = C.parseLocaleNumber($('ecDrain').value);
    const ts = $('ecTimestamp').value || C.toLocalInputValue(new Date());

    const elDrain = $('prevDrainPct');
    const elDelta = $('prevEcDelta');
    const elPrev = $('prevEcVsLast');

    elDrain.className = 'preview-val';
    elDelta.className = 'preview-val';
    elPrev.className = 'preview-val';

    if (Number.isFinite(waterIn) && waterIn > 0 && Number.isFinite(drainL) && drainL >= 0) {
      const pct = (drainL / waterIn) * 100;
      elDrain.textContent = `%${C.formatTr(pct, 1)}`;
      if (pct >= 20 && pct <= 30) elDrain.classList.add('is-ideal');
      else if (pct >= 15 && pct <= 35) elDrain.classList.add('is-warning');
      else elDrain.classList.add('is-danger');
    } else {
      elDrain.textContent = '—';
    }

    if (Number.isFinite(ecIn) && Number.isFinite(drainEc)) {
      const delta = drainEc - ecIn;
      elDelta.textContent = `${C.formatSignedTr(delta, 2)}`;
      if (delta >= 0.3 && delta <= 1.5) elDelta.classList.add('is-ideal');
      else if (delta <= 1.8 && delta >= 0) elDelta.classList.add('is-warning');
      else elDelta.classList.add('is-danger');
    } else {
      elDelta.textContent = '—';
    }

    const prevRec = findPrevEcBefore(ts, editingEcId);
    if (prevRec && Number.isFinite(drainEc)) {
      const diff = drainEc - prevRec.drainEc;
      elPrev.textContent = `${C.formatSignedTr(diff, 2)}`;
      const absD = Math.abs(diff);
      if (absD < 0.5) elPrev.classList.add('is-ideal');
      else if (absD < 1.0) elPrev.classList.add('is-warning');
      else elPrev.classList.add('is-danger');
    } else {
      elPrev.textContent = prevRec ? '—' : 'İlk kayıt';
    }
  }

  function resetEcForm() {
    editingEcId = null;
    $('ecEditBanner').hidden = true;
    $('ecSubmitLabel').textContent = 'Ölçümü Kaydet';
    $('ecTimestamp').value = C.toLocalInputValue(new Date());
    $('ecWaterIn').value = '';
    $('ecIn').value = '';
    $('phIn').value = '';
    $('ecDrainL').value = '';
    $('ecDrain').value = '';
    $('phDrain').value = '';
    $('ecNote').value = '';
    updateEcPreview();
  }

  function startEditEc(id) {
    const rec = state.ecRecords.find((r) => r.id === id);
    if (!rec) return;
    editingEcId = id;
    $('ecEditBanner').hidden = false;
    $('ecSubmitLabel').textContent = 'Değişiklikleri Kaydet';
    $('ecTimestamp').value = rec.timestamp;
    $('ecLocation').value = rec.location;
    $('ecWaterIn').value = C.formatTr(rec.waterInL, 2).replace(/,?0+$/, '').replace(/,$/, '');
    $('ecIn').value = C.formatTr(rec.ecIn, 2);
    $('phIn').value = C.formatTr(rec.phIn, 2);
    $('ecDrainL').value = C.formatTr(rec.drainL, 2).replace(/,?0+$/, '').replace(/,$/, '');
    $('ecDrain').value = C.formatTr(rec.drainEc, 2);
    $('phDrain').value = C.formatTr(rec.drainPh, 2);
    $('ecNote').value = rec.note || '';
    updateEcPreview();
    switchTab('ec');
    $('ecLocation').focus();
  }

  function handleEcSubmit(event) {
    event.preventDefault();
    const timestamp = $('ecTimestamp').value || C.toLocalInputValue(new Date());
    const location = $('ecLocation').value.trim();
    const waterInL = C.parseLocaleNumber($('ecWaterIn').value);
    const ecIn = C.parseLocaleNumber($('ecIn').value);
    const phIn = C.parseLocaleNumber($('phIn').value);
    const drainL = C.parseLocaleNumber($('ecDrainL').value);
    const drainEc = C.parseLocaleNumber($('ecDrain').value);
    const drainPh = C.parseLocaleNumber($('phDrain').value);
    const note = $('ecNote').value.trim();

    if (!location) {
      showToast('Lütfen sera bölümü veya sıra bilgisini girin.');
      $('ecLocation').focus();
      return;
    }
    if (!Number.isFinite(waterInL) || waterInL <= 0) {
      showToast('Verilen su miktarı 0’dan büyük olmalıdır.');
      $('ecWaterIn').focus();
      return;
    }
    if (!Number.isFinite(ecIn) || ecIn < 0 || ecIn > 20 || !Number.isFinite(drainEc) || drainEc < 0 || drainEc > 20) {
      showToast('Lütfen geçerli EC değerleri girin (0 – 20 mS/cm).');
      return;
    }
    if (!Number.isFinite(phIn) || phIn < 0 || phIn > 14 || !Number.isFinite(drainPh) || drainPh < 0 || drainPh > 14) {
      showToast('Lütfen geçerli pH değerleri girin (0 – 14).');
      return;
    }
    if (!Number.isFinite(drainL) || drainL < 0) {
      showToast('Drenaj miktarı 0 veya daha büyük olmalıdır.');
      $('ecDrainL').focus();
      return;
    }

    const record = {
      id: editingEcId || S.generateId('ec'),
      timestamp,
      location,
      waterInL,
      ecIn,
      phIn,
      drainL,
      drainEc,
      drainPh,
      note
    };

    if (editingEcId) {
      const idx = state.ecRecords.findIndex((r) => r.id === editingEcId);
      if (idx >= 0) state.ecRecords[idx] = record;
      showToast('EC/pH kaydı güncellendi.');
    } else {
      state.ecRecords.push(record);
      showToast(`Kaydedildi · Drenaj %${C.formatTr((drainL / waterInL) * 100, 1)}`);
    }

    save();
    resetEcForm();
    renderRecentLocations();
    renderEcList();
  }

  function deleteEcRecord(id) {
    const idx = state.ecRecords.findIndex((r) => r.id === id);
    if (idx < 0) return;
    const removed = state.ecRecords[idx];
    state.ecRecords.splice(idx, 1);
    if (editingEcId === id) resetEcForm();
    save();
    renderEcList();
    renderReport();
    lastDeleted = { kind: 'ec', item: removed };
    showToast('EC/pH ölçümü silindi.', 'Geri Al', () => {
      if (lastDeleted && lastDeleted.kind === 'ec') {
        state.ecRecords.push(lastDeleted.item);
        save();
        renderEcList();
        renderReport();
        lastDeleted = null;
      }
    });
  }

  function buildEcCardHtml(r, includeTypeTag) {
    const drainClass = r.drainStatus === 'ideal' ? 'tag-ideal' : r.drainStatus === 'warning' ? 'tag-warning' : 'tag-danger';
    const ecBadgeClass = r.ecStatus === 'ideal' ? 'tag-ideal' : r.ecStatus === 'warning' ? 'tag-warning' : 'tag-danger';

    let prevDiffTag = '<span class="tag tag-neutral">İlk kayıt</span>';
    if (r.prevDrainEcDiff !== null) {
      const absD = Math.abs(r.prevDrainEcDiff);
      const diffCls = absD < 0.5 ? 'tag-ideal' : absD < 1.0 ? 'tag-warning' : 'tag-danger';
      prevDiffTag = `<span class="tag ${diffCls}">Önceki ΔEC: ${C.formatSignedTr(r.prevDrainEcDiff, 2)}</span>`;
    }

    const typeTag = includeTypeTag ? '<span class="tag tag-cat-irrigation">EC/pH</span>' : '';
    const phTag = r.phWarn ? '<span class="tag tag-warning">pH Kontrol</span>' : '';
    const noteLine = r.note ? `<p class="record-note-line">Not: ${escapeHtml(r.note)}</p>` : '';

    return `
      <article class="record-card">
        <div class="record-top">
          <div class="record-loc">${escapeHtml(r.location)}</div>
          <div class="record-time">${escapeHtml(C.formatDateTimeTr(r.timestamp))}</div>
        </div>
        <div class="badge-row">
          ${typeTag}
          <span class="tag ${drainClass}">Drenaj %${C.formatTr(r.drainPct, 1)}</span>
          ${prevDiffTag}
          <span class="tag ${ecBadgeClass}">ΔGiriş-Drenaj: ${C.formatSignedTr(r.ecDeltaInOut, 2)}</span>
          ${phTag}
        </div>
        <div class="metrics-grid">
          <div class="metric-box">
            <span class="metric-box-label">Verilen (Giriş)</span>
            <span class="metric-box-val">${C.formatTr(r.waterInL, 2)} L · EC ${C.formatTr(r.ecIn, 2)} · pH ${C.formatTr(r.phIn, 2)}</span>
          </div>
          <div class="metric-box">
            <span class="metric-box-label">Drenaj (Çıkış)</span>
            <span class="metric-box-val">${C.formatTr(r.drainL, 2)} L · EC ${C.formatTr(r.drainEc, 2)} · pH ${C.formatTr(r.drainPh, 2)}</span>
          </div>
        </div>
        ${noteLine}
        <div class="record-actions">
          <button type="button" class="act-btn" data-edit-ec="${escapeHtml(r.id)}">Düzenle</button>
          <button type="button" class="act-btn act-del" data-del-ec="${escapeHtml(r.id)}">Sil</button>
        </div>
      </article>
    `;
  }

  function renderEcList() {
    const enrichedDesc = C.enrichEcRecords(state.ecRecords).reverse();
    $('ecCountBadge').textContent = `${enrichedDesc.length} kayıt`;
    const list = $('ecList');

    if (enrichedDesc.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <strong>Henüz EC/pH ölçümü yok</strong>
          <p class="hint-text">Yukarıdaki formdan ilk drenaj ölçümünüzü kaydedin; drenaj yüzdesi ve önceki kayıtla EC farkı otomatik hesaplanır.</p>
          <button type="button" class="btn btn-sm btn-primary-outline" style="margin-top:10px" data-load-demo="1">Örnek Veri Yükle</button>
        </div>`;
      return;
    }

    list.innerHTML = enrichedDesc.map((r) => buildEcCardHtml(r, false)).join('');
  }

  /* ===================== 3. SEKME: GÖZLEM NOTLARI ===================== */
  function setCategory(cat) {
    selectedCategory = cat;
    document.querySelectorAll('#noteCatGroup .cat-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.cat === cat);
    });
    renderQuickTags();
  }

  function renderQuickTags() {
    const meta = C.NOTE_CATEGORIES.find((c) => c.id === selectedCategory) || C.NOTE_CATEGORIES[0];
    $('noteQuickTags').innerHTML = meta.tags
      .map((t) => `<button type="button" class="quick-chip" data-add-tag="${escapeHtml(t)}">+ ${escapeHtml(t)}</button>`)
      .join('');
  }

  function resetNoteForm() {
    editingNoteId = null;
    $('noteEditBanner').hidden = true;
    $('noteSubmitLabel').textContent = 'Notu Kaydet';
    $('noteTimestamp').value = C.toLocalInputValue(new Date());
    $('noteDesc').value = '';
    $('noteUrgent').checked = false;
  }

  function startEditNote(id) {
    const note = state.notes.find((n) => n.id === id);
    if (!note) return;
    editingNoteId = id;
    $('noteEditBanner').hidden = false;
    $('noteSubmitLabel').textContent = 'Değişiklikleri Kaydet';
    setCategory(note.category);
    $('noteTimestamp').value = note.timestamp;
    $('noteLocation').value = note.location;
    $('noteDesc').value = note.description;
    $('noteUrgent').checked = Boolean(note.urgent);
    switchTab('notes');
    $('noteDesc').focus();
  }

  function handleNoteSubmit(event) {
    event.preventDefault();
    const timestamp = $('noteTimestamp').value || C.toLocalInputValue(new Date());
    const location = $('noteLocation').value.trim();
    const description = $('noteDesc').value.trim();
    const urgent = $('noteUrgent').checked;

    if (!location) {
      showToast('Lütfen konum (sıra/tünel) bilgisini girin.');
      $('noteLocation').focus();
      return;
    }
    if (!description) {
      showToast('Lütfen kısa bir açıklama yazın.');
      $('noteDesc').focus();
      return;
    }

    const item = {
      id: editingNoteId || S.generateId('nt'),
      timestamp,
      category: selectedCategory,
      location,
      description,
      urgent
    };

    if (editingNoteId) {
      const idx = state.notes.findIndex((n) => n.id === editingNoteId);
      if (idx >= 0) state.notes[idx] = item;
      showToast('Gözlem notu güncellendi.');
    } else {
      state.notes.push(item);
      showToast('Gözlem notu cihazda saklandı.');
    }

    save();
    resetNoteForm();
    renderRecentLocations();
    renderNoteList();
  }

  function deleteNote(id) {
    const idx = state.notes.findIndex((n) => n.id === id);
    if (idx < 0) return;
    const removed = state.notes[idx];
    state.notes.splice(idx, 1);
    if (editingNoteId === id) resetNoteForm();
    save();
    renderNoteList();
    renderReport();
    lastDeleted = { kind: 'note', item: removed };
    showToast('Gözlem notu silindi.', 'Geri Al', () => {
      if (lastDeleted && lastDeleted.kind === 'note') {
        state.notes.push(lastDeleted.item);
        save();
        renderNoteList();
        renderReport();
        lastDeleted = null;
      }
    });
  }

  function categoryTagClass(cat) {
    const meta = C.NOTE_CATEGORIES.find((c) => c.id === cat);
    return meta ? `tag-${meta.cssClass}` : 'tag-neutral';
  }

  function buildNoteCardHtml(n) {
    const urgentClass = n.urgent ? ' is-urgent' : '';
    const urgentTag = n.urgent ? '<span class="tag tag-danger">ACİL / TAKİP</span>' : '';
    return `
      <article class="record-card${urgentClass}">
        <div class="record-top">
          <div class="record-loc">${escapeHtml(n.location)}</div>
          <div class="record-time">${escapeHtml(C.formatDateTimeTr(n.timestamp))}</div>
        </div>
        <div class="badge-row">
          <span class="tag ${categoryTagClass(n.category)}">${escapeHtml(n.category)}</span>
          ${urgentTag}
        </div>
        <p class="record-desc">${escapeHtml(n.description)}</p>
        <div class="record-actions">
          <button type="button" class="act-btn" data-edit-note="${escapeHtml(n.id)}">Düzenle</button>
          <button type="button" class="act-btn act-del" data-del-note="${escapeHtml(n.id)}">Sil</button>
        </div>
      </article>
    `;
  }

  function renderNoteList() {
    const sorted = [...state.notes].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const filtered = noteFilter === 'all' ? sorted : sorted.filter((n) => n.category === noteFilter);
    $('noteCountBadge').textContent = `${filtered.length} not`;

    const list = $('noteList');
    if (filtered.length === 0) {
      const msg = state.notes.length === 0
        ? 'Yukarıdaki formdan hastalık, zararlı, iklim, sulama veya bakım notu ekleyebilirsiniz.'
        : 'Bu kategori filtresinde henüz kayıt bulunmuyor.';
      list.innerHTML = `
        <div class="empty-state">
          <strong>${state.notes.length === 0 ? 'Henüz gözlem notu yok' : 'Eşleşen not bulunamadı'}</strong>
          <p class="hint-text">${msg}</p>
        </div>`;
      return;
    }

    list.innerHTML = filtered.map(buildNoteCardHtml).join('');
  }

  /* ===================== 4. SEKME: RAPOR / DIŞA AKTAR ===================== */
  function getFilteredData() {
    // EC farklarını tüm zamanların kronolojik sırasına göre doğru hesapla, sonra döneme göre süz
    const allEnrichedEc = C.enrichEcRecords(state.ecRecords);
    const ecInPeriod = C.filterByPeriod(allEnrichedEc, reportPeriod);
    const notesInPeriod = C.filterByPeriod(state.notes, reportPeriod);
    return { ecInPeriod, notesInPeriod };
  }

  function renderReport() {
    const { ecInPeriod, notesInPeriod } = getFilteredData();

    $('kpiEcCount').textContent = String(ecInPeriod.length);
    $('kpiNoteCount').textContent = String(notesInPeriod.length);
    if (ecInPeriod.length > 0) {
      const validPcts = ecInPeriod.map((r) => r.drainPct).filter((v) => Number.isFinite(v));
      const avg = validPcts.reduce((a, b) => a + b, 0) / validPcts.length;
      $('kpiAvgDrain').textContent = `%${C.formatTr(avg, 1)}`;
    } else {
      $('kpiAvgDrain').textContent = '—';
    }

    // Ayırıcı seçili durumunu güncelle
    document.querySelectorAll('[data-delim]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.delim === state.settings.csvDelimiter);
    });

    // Staj Defteri Özeti
    $('summaryBox').textContent = C.buildInternshipSummary(ecInPeriod, notesInPeriod, PERIOD_LABELS[reportPeriod]);

    // Birleşik Kronolojik Liste
    let merged = [];
    if (reportFilter === 'all' || reportFilter === 'ec') {
      merged.push(...ecInPeriod.map((r) => ({ kind: 'ec', ts: new Date(r.timestamp).getTime(), data: r })));
    }
    if (reportFilter === 'all' || reportFilter === 'note') {
      merged.push(...notesInPeriod.map((n) => ({ kind: 'note', ts: new Date(n.timestamp).getTime(), data: n })));
    }
    merged.sort((a, b) => (reportSortDesc ? b.ts - a.ts : a.ts - b.ts));

    $('sortToggleBtn').textContent = reportSortDesc ? 'Yeni → Eski' : 'Eski → Yeni';

    const list = $('reportList');
    if (merged.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <strong>Listelenecek kayıt yok</strong>
          <p class="hint-text">Seçili dönem veya filtrede kayıt bulunmuyor. İsterseniz örnek veri yükleyip raporu deneyebilirsiniz.</p>
          ${state.ecRecords.length === 0 && state.notes.length === 0 ? '<button type="button" class="btn btn-sm btn-primary-outline" style="margin-top:10px" data-load-demo="1">Örnek Veri Yükle</button>' : ''}
        </div>`;
      return;
    }

    list.innerHTML = merged
      .map((item) => (item.kind === 'ec' ? buildEcCardHtml(item.data, true) : buildNoteCardHtml(item.data)))
      .join('');
  }

  function triggerDownload(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function dateStampForFile() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function handleDownloadCsv() {
    const { ecInPeriod, notesInPeriod } = getFilteredData();
    if (ecInPeriod.length === 0 && notesInPeriod.length === 0) {
      showToast('İndirilecek kayıt bulunmuyor.');
      return;
    }
    const csv = C.buildCombinedCsv(ecInPeriod, notesInPeriod, state.settings.csvDelimiter);
    triggerDownload(csv, `seranot-rapor-${dateStampForFile()}.csv`, 'text/csv;charset=utf-8');
    showToast(`CSV indirildi (${ecInPeriod.length + notesInPeriod.length} kayıt).`);
  }

  function handleDownloadJson() {
    const json = S.exportJsonText(state);
    triggerDownload(json, `seranot-yedek-${dateStampForFile()}.json`, 'application/json;charset=utf-8');
    showToast('JSON yedeği indirildi.');
  }

  function handleImportJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = S.parseImportedJson(String(reader.result || ''), state);
        state = result.nextState;
        save();
        renderRecentLocations();
        renderEcList();
        renderNoteList();
        renderReport();
        showToast(`İçe aktarıldı: ${result.addedEc} EC/pH, ${result.addedNotes} not eklendi.`);
      } catch (err) {
        showToast(err && err.message ? err.message : 'JSON dosyası okunamadı.');
      } finally {
        $('importJsonInput').value = '';
      }
    };
    reader.onerror = () => {
      showToast('Dosya okunurken hata oluştu.');
      $('importJsonInput').value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleCopySummary() {
    const text = $('summaryBox').textContent || '';
    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast('Staj defteri özeti kopyalandı.');
      } catch {
        showToast('Kopyalanamadı, metni seçerek kopyalayın.');
      }
      ta.remove();
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Staj defteri özeti kopyalandı.'),
        fallbackCopy
      );
    } else {
      fallbackCopy();
    }
  }

  function loadDemoData() {
    const demo = S.buildDemoRecords();
    const ecIds = new Set(state.ecRecords.map((r) => r.id));
    const ntIds = new Set(state.notes.map((n) => n.id));
    for (const r of demo.ecRecords) {
      if (!ecIds.has(r.id)) state.ecRecords.push(r);
    }
    for (const n of demo.notes) {
      if (!ntIds.has(n.id)) state.notes.push(n);
    }
    save();
    renderRecentLocations();
    renderEcList();
    renderNoteList();
    renderReport();
    showToast('Örnek staj verileri yüklendi.');
  }

  /* ===================== OLAY DİNLEYİCİLERİ ===================== */
  function bindEvents() {
    // Alt menü
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // VPD gelişim dönemi
    document.querySelectorAll('[data-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.vpdPrefs.stage = btn.dataset.stage;
        document.querySelectorAll('[data-stage]').forEach((b) => b.classList.toggle('is-active', b === btn));
        updateVpdView(true);
      });
    });

    // VPD girişleri
    ['vpdAirTemp', 'vpdRh', 'vpdLeafOffset'].forEach((id) => {
      $(id).addEventListener('input', () => updateVpdView(true));
    });

    // VPD +/- steppers
    document.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        stepInput(btn.dataset.target, Number(btn.dataset.step));
      });
    });

    $('vpdResetOffset').addEventListener('click', () => {
      $('vpdLeafOffset').value = '-2';
      updateVpdView(true);
    });

    $('vpdSaveAsNoteBtn').addEventListener('click', () => {
      const res = updateVpdView(true);
      if (!res) {
        showToast('Önce geçerli VPD değerleri girin.');
        return;
      }
      resetNoteForm();
      setCategory('İklim');
      $('noteTimestamp').value = C.toLocalInputValue(new Date());
      $('noteDesc').value = `VPD ölçümü: ${C.formatTr(res.vpd, 2)} kPa (${res.badge} — ${res.stage.label}). Hava: ${C.formatTr(res.airTempC, 1)} °C, Nem: %${C.formatTr(res.rhPct, 0)}, Yaprak: ${C.formatTr(res.leafTempC, 1)} °C, Çiğ noktası: ${C.formatTr(res.dewPoint, 1)} °C.`;
      $('noteUrgent').checked = res.status === 'danger';
      switchTab('notes');
      showToast('İklim notu hazırlandı — konum ekleyip kaydedin.');
      $('noteLocation').focus();
    });

    // EC/pH formu
    $('ecForm').addEventListener('submit', handleEcSubmit);
    $('ecNowBtn').addEventListener('click', () => {
      $('ecTimestamp').value = C.toLocalInputValue(new Date());
      updateEcPreview();
    });
    $('ecCancelEdit').addEventListener('click', resetEcForm);
    ['ecTimestamp', 'ecWaterIn', 'ecIn', 'phIn', 'ecDrainL', 'ecDrain', 'phDrain'].forEach((id) => {
      $(id).addEventListener('input', updateEcPreview);
    });

    // Gözlem notu formu
    $('noteForm').addEventListener('submit', handleNoteSubmit);
    $('noteNowBtn').addEventListener('click', () => {
      $('noteTimestamp').value = C.toLocalInputValue(new Date());
    });
    $('noteCancelEdit').addEventListener('click', resetNoteForm);

    document.querySelectorAll('#noteCatGroup .cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => setCategory(btn.dataset.cat));
    });

    document.querySelectorAll('#noteFilterStrip .filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        noteFilter = btn.dataset.noteFilter;
        document.querySelectorAll('#noteFilterStrip .filter-chip').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderNoteList();
      });
    });

    // Rapor sekmesi
    document.querySelectorAll('[data-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        reportPeriod = btn.dataset.period;
        document.querySelectorAll('[data-period]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderReport();
      });
    });

    document.querySelectorAll('[data-delim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.csvDelimiter = btn.dataset.delim === ',' ? ',' : ';';
        save();
        renderReport();
      });
    });

    document.querySelectorAll('#reportFilterStrip .filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        reportFilter = btn.dataset.repFilter;
        document.querySelectorAll('#reportFilterStrip .filter-chip').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderReport();
      });
    });

    $('sortToggleBtn').addEventListener('click', () => {
      reportSortDesc = !reportSortDesc;
      renderReport();
    });

    $('downloadCsvBtn').addEventListener('click', handleDownloadCsv);
    $('downloadJsonBtn').addEventListener('click', handleDownloadJson);
    $('importJsonInput').addEventListener('change', (e) => handleImportJson(e.target.files[0]));
    $('copySummaryBtn').addEventListener('click', handleCopySummary);
    $('loadDemoBtn').addEventListener('click', loadDemoData);

    $('clearAllBtn').addEventListener('click', () => {
      openConfirm(
        'Tüm Kayıtlar Silinsin mi?',
        'Cihazınızdaki tüm EC/pH ölçümleri ve gözlem notları kalıcı olarak silinecek. Öncesinde JSON yedek almanız önerilir.',
        'Evet, Hepsini Sil',
        () => {
          state.ecRecords = [];
          state.notes = [];
          editingEcId = null;
          editingNoteId = null;
          resetEcForm();
          resetNoteForm();
          save();
          renderRecentLocations();
          renderEcList();
          renderNoteList();
          renderReport();
          showToast('Tüm kayıtlar temizlendi.');
        }
      );
    });

    // Modal
    $('confirmCancel').addEventListener('click', closeConfirm);
    $('confirmOk').addEventListener('click', () => {
      const fn = confirmCallback;
      closeConfirm();
      if (typeof fn === 'function') fn();
    });
    $('confirmModal').addEventListener('click', (e) => {
      if (e.target === $('confirmModal')) closeConfirm();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('confirmModal').hidden) closeConfirm();
    });

    // Olay delegasyonu: dinamik liste ve çip butonları
    $('appMain').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;

      if (btn.dataset.fillTarget) {
        const input = $(btn.dataset.fillTarget);
        if (input) {
          input.value = btn.dataset.fillVal;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } else if (btn.dataset.addTag) {
        const ta = $('noteDesc');
        const cur = ta.value.trim();
        const tag = btn.dataset.addTag;
        if (!cur) ta.value = tag;
        else if (!cur.toLocaleLowerCase('tr-TR').includes(tag.toLocaleLowerCase('tr-TR'))) {
          ta.value = `${cur}, ${tag}`;
        }
        ta.focus();
      } else if (btn.dataset.editEc) {
        startEditEc(btn.dataset.editEc);
      } else if (btn.dataset.delEc) {
        deleteEcRecord(btn.dataset.delEc);
      } else if (btn.dataset.editNote) {
        startEditNote(btn.dataset.editNote);
      } else if (btn.dataset.delNote) {
        deleteNote(btn.dataset.delNote);
      } else if (btn.dataset.loadDemo) {
        loadDemoData();
      }
    });

    // Çevrimiçi / çevrimdışı takibi
    window.addEventListener('online', updateConnectionBadge);
    window.addEventListener('offline', updateConnectionBadge);

    // Hash senkronizasyonu
    window.addEventListener('hashchange', () => {
      const h = window.location.hash.replace('#', '');
      if (TAB_TITLES[h] && h !== activeTab) switchTab(h, false);
    });
  }

  /* ===================== SERVICE WORKER ===================== */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker kaydı başarısız:', err);
      });
    });
  }

  /* ===================== BAŞLAT ===================== */
  function init() {
    updateConnectionBadge();
    syncVpdInputsFromPrefs();
    updateVpdView(false);

    $('ecTimestamp').value = C.toLocalInputValue(new Date());
    $('noteTimestamp').value = C.toLocalInputValue(new Date());

    setCategory(selectedCategory);
    renderRecentLocations();
    updateEcPreview();
    renderEcList();
    renderNoteList();
    renderReport();

    bindEvents();

    const initialHash = window.location.hash.replace('#', '');
    if (TAB_TITLES[initialHash]) {
      switchTab(initialHash, false);
    }

    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
