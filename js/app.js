/* SeraNot v2 — Sultan Sera & Değiştirilebilir Topraksız Tarım Ortamlı Denetleyici */
(function () {
  'use strict';

  const C = window.SeraCalc;
  const S = window.SeraStorage;

  const TAB_TITLES = {
    vpd: 'VPD Hesapla',
    ec: 'EC/pH & Drenaj',
    calc: 'Mühendis Hesap',
    notes: 'Gözlem Notları',
    report: 'Rapor & Aktar'
  };

  const PERIOD_LABELS = {
    today: 'Bugün',
    week: 'Son 7 Gün',
    all: 'Tüm Kayıtlar'
  };

  let state = S.loadState();
  let activeTab = 'vpd';
  let activeCalcTab = 'stock';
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

  // Modal içi geçici seçim
  let draftSubId = state.facility.substrate;
  let draftSeasonId = state.facility.season;
  let draftWaterSysId = state.facility.waterSystem;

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
    if (!res.ok) showToast('Depolama hatası oluştu.');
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
    const dot = $('connDot');
    const label = $('connLabel');
    if (navigator.onLine) {
      dot.classList.remove('is-offline');
      label.textContent = 'Çevrimdışı';
    } else {
      dot.classList.add('is-offline');
      label.textContent = 'İnternet Yok';
    }
  }

  /* ===================== ORTAM & TESİS PROFİLİ ===================== */
  function syncFacilityDisplays() {
    const subCfg = C.getActiveSubstrateConfig(state.facility);
    const sys = C.WATER_SYSTEMS[state.facility.waterSystem] || C.WATER_SYSTEMS.kapali;
    const areaDa = C.formatTr(state.facility.areaM2 / 1000, 1);

    $('headerFacility').textContent = state.facility.name || 'SeraNot';
    $('headerSubName').textContent = subCfg.name;

    $('ecCtxTitle').textContent = `${subCfg.name} · ${subCfg.seasonLabel}`;
    if (subCfg.isNoMedium) {
      $('ecCtxSub').textContent = `Sirkülasyon hedefi: %${subCfg.targetDrainMin}–${subCfg.targetDrainMax} · ${sys.short}`;
      $('ecDrainLegend').textContent = 'Dönüş / Sirkülasyon (D)';
    } else {
      $('ecCtxSub').textContent = `Hedef Drenaj: %${subCfg.targetDrainMin}–${subCfg.targetDrainMax} · ${sys.short}`;
      $('ecDrainLegend').textContent = 'Drenaj (D — Çıkış)';
    }

    $('radSubBadge').textContent = `${subCfg.name} · ${subCfg.seasonLabel}`;
    $('reportFacPill').textContent = `${areaDa} da · ${subCfg.name}`;

    // Radyasyon hedef drenajını orta değerle güncelle
    if (!subCfg.isNoMedium) {
      $('radDrainPct').value = String(Math.round((subCfg.targetDrainMin + subCfg.targetDrainMax) / 2));
    }

    // Su kalitesi sistem seçicisini senkronla
    document.querySelectorAll('[data-wsys]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.wsys === state.facility.waterSystem);
    });

    // Alan alanını senkronla
    $('ecArea').value = String(state.facility.areaM2);
  }

  function renderSubGridInModal() {
    const box = $('subGrid');
    const items = Object.values(C.SUBSTRATES);
    box.innerHTML = items.map((s) => {
      const active = s.id === draftSubId ? ' is-active' : '';
      return `<button type="button" class="sub-choice${active}" data-draft-sub="${escapeHtml(s.id)}">${escapeHtml(s.name)}<small>${escapeHtml(s.waterCap)}</small></button>`;
    }).join('');

    const cfg = C.SUBSTRATES[draftSubId] || C.SUBSTRATES.kokopit;
    let rangeMin = (cfg.seasons[draftSeasonId] || cfg.seasons.bahar).min;
    let rangeMax = (cfg.seasons[draftSeasonId] || cfg.seasons.bahar).max;
    let phInRange = `${C.formatTr(cfg.phInMin, 1)}–${C.formatTr(cfg.phInMax, 1)}`;
    let displayTitle = cfg.fullName;
    if (draftSubId === 'ozel') {
      const dm = C.parseLocaleNumber($('csDrainMin').value);
      const dx = C.parseLocaleNumber($('csDrainMax').value);
      if (Number.isFinite(dm)) rangeMin = dm;
      if (Number.isFinite(dx)) rangeMax = Math.max(rangeMin, dx);
      if ($('csPhIn').value.trim()) phInRange = $('csPhIn').value.trim();
      if ($('csName').value.trim()) displayTitle = $('csName').value.trim();
    }
    const seasonLabel = (C.SEASONS[draftSeasonId] || C.SEASONS.bahar).label;
    $('subInfoBox').innerHTML =
      `<strong>${escapeHtml(displayTitle)}</strong><br>` +
      `${escapeHtml(cfg.cec)} · ${escapeHtml(seasonLabel)}: <strong>%${rangeMin}–${rangeMax}</strong> · Giriş pH: ${escapeHtml(phInRange)}<br>` +
      `${escapeHtml(cfg.note)}`;

    $('customSubFields').hidden = draftSubId !== 'ozel';

    document.querySelectorAll('[data-season]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.season === draftSeasonId);
    });
    document.querySelectorAll('[data-fac-sys]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.facSys === draftWaterSysId);
    });
  }

  function openFacilityModal() {
    const f = state.facility;
    draftSubId = f.substrate;
    draftSeasonId = f.season;
    draftWaterSysId = f.waterSystem;

    $('facName').value = f.name;
    $('facArea').value = String(f.areaM2);

    const cs = f.customSubstrate;
    $('csName').value = cs.name || '';
    $('csDrainMin').value = String(cs.drainMin);
    $('csDrainMax').value = String(cs.drainMax);
    $('csEcDelta').value = C.formatTr(cs.ecDeltaWarn, 1);
    $('csPhIn').value = `${C.formatTr(cs.phInMin, 1)}-${C.formatTr(cs.phInMax, 1)}`;
    $('csPhDrain').value = `${C.formatTr(cs.phDrainMin, 1)}-${C.formatTr(cs.phDrainMax, 1)}`;

    const u = f.unverifiedNotes || {};
    $('unGeo').value = u.geoTempFlowMwt || '';
    $('unAuto').value = u.automationBrand || '';
    $('unRo').value = u.roUvRecycle || '';
    $('unCo2').value = u.co2System || '';

    renderSubGridInModal();
    $('facilityModal').hidden = false;
  }

  function closeFacilityModal() {
    $('facilityModal').hidden = true;
  }

  function parseRangePair(text, fallbackMin, fallbackMax) {
    const parts = String(text || '').split(/[-–]/).map((s) => C.parseLocaleNumber(s));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return [Math.min(parts[0], parts[1]), Math.max(parts[0], parts[1])];
    }
    return [fallbackMin, fallbackMax];
  }

  function saveFacilityModal() {
    const areaVal = C.parseLocaleNumber($('facArea').value);
    const [phInMin, phInMax] = parseRangePair($('csPhIn').value, 5.5, 6.0);
    const [phDrainMin, phDrainMax] = parseRangePair($('csPhDrain').value, 5.5, 6.5);
    const dMin = C.parseLocaleNumber($('csDrainMin').value);
    const dMax = C.parseLocaleNumber($('csDrainMax').value);
    const ecD = C.parseLocaleNumber($('csEcDelta').value);

    state.facility = {
      name: $('facName').value.trim() || 'Sultan Sera',
      areaM2: Number.isFinite(areaVal) && areaVal > 0 ? areaVal : 79400,
      substrate: draftSubId,
      season: draftSeasonId,
      waterSystem: draftWaterSysId,
      customSubstrate: {
        name: $('csName').value.trim() || 'Özel Ortam',
        drainMin: Number.isFinite(dMin) ? dMin : 20,
        drainMax: Number.isFinite(dMax) ? Math.max(dMin || 20, dMax) : 30,
        phInMin, phInMax, phDrainMin, phDrainMax,
        ecDeltaWarn: Number.isFinite(ecD) && ecD > 0 ? ecD : 1.5
      },
      unverifiedNotes: {
        geoTempFlowMwt: $('unGeo').value.trim(),
        automationBrand: $('unAuto').value.trim(),
        roUvRecycle: $('unRo').value.trim(),
        co2System: $('unCo2').value.trim()
      }
    };

    save();
    syncFacilityDisplays();
    updateEcPreview();
    renderEcList();
    updateWaterQualityView();
    updateRadiationView();
    updateEconView();
    renderReport();
    closeFacilityModal();

    const subCfg = C.getActiveSubstrateConfig(state.facility);
    showToast(`Ortam güncellendi: ${subCfg.name} (${subCfg.seasonLabel})`);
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
    } else if (tabId === 'calc') {
      switchCalcTab(activeCalcTab);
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

  function switchCalcTab(subId) {
    if (!['stock', 'water', 'cu', 'econ'].includes(subId)) subId = 'stock';
    activeCalcTab = subId;

    document.querySelectorAll('.subtab-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.calcTab === subId);
    });
    document.querySelectorAll('.calc-panel').forEach((p) => {
      p.hidden = p.id !== `calc-${subId}`;
    });

    if (subId === 'stock') {
      updateStockView();
      updateInjectorView();
    } else if (subId === 'water') {
      updateWaterQualityView();
      updateAcidView();
    } else if (subId === 'cu') {
      updateRadiationView();
      updateCuView();
    } else if (subId === 'econ') {
      updateEconView();
    }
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
    const stageId = state.vpdPrefs.stage || 'meyve';
    const stage = C.VPD_STAGES[stageId] || C.VPD_STAGES.meyve;

    $('vpdTargetLabel').textContent = `Hedef: ${stage.rangeLabel}`;
    $('vpdTickMid').textContent = C.formatTr(stage.maxScale / 2, 1);
    $('vpdTickMax').textContent = `${C.formatTr(stage.maxScale, 1)} kPa`;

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
      $('vpdAirVpd').textContent = '—';
      $('vpdDewPoint').textContent = '—';
      $('vpdPressures').textContent = '—';
      $('vpdOptDelta').textContent = '26 °C opt.: —';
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
      $('vpdAirVpd').textContent = '—';
      $('vpdDewPoint').textContent = '—';
      $('vpdPressures').textContent = '—';
      return null;
    }

    card.classList.add(`status-${res.status}`);
    $('vpdValue').textContent = C.formatTr(res.vpd, 2);
    $('vpdBadge').textContent = res.badge;
    $('vpdHeadline').textContent = res.headline;
    $('vpdTip').textContent = res.tip;
    $('vpdLeafTemp').textContent = `${C.formatTr(res.leafTempC, 1)} °C`;
    $('vpdAirVpd').textContent = `${C.formatTr(res.airVpd, 2)} kPa`;
    $('vpdDewPoint').textContent = `${C.formatTr(res.dewPoint, 1)} °C`;
    $('vpdPressures').textContent = `${C.formatTr(res.svpAir, 2)}/${C.formatTr(res.avpAir, 2)}`;
    $('vpdOptDelta').textContent = `26 °C opt.: ${C.formatSignedTr(res.tempDeltaFromOpt, 1)} °C`;
    $('vpdGaugeMarker').style.left = `${res.markerPct.toFixed(1)}%`;

    return res;
  }

  function stepInput(inputId, delta) {
    const input = $(inputId);
    let current = C.parseLocaleNumber(input.value);
    if (!Number.isFinite(current)) {
      current = inputId === 'vpdAirTemp' ? 25 : inputId === 'vpdRh' ? 65 : -2;
    }
    let next = Math.round((current + delta) * 10) / 10;
    if (inputId === 'vpdAirTemp') next = Math.max(-10, Math.min(60, next));
    if (inputId === 'vpdRh') next = Math.max(1, Math.min(100, next));
    if (inputId === 'vpdLeafOffset') next = Math.max(-15, Math.min(15, next));

    input.value = Number.isInteger(next) ? String(next) : String(next).replace('.', ',');
    updateVpdView(true);
  }

  /* ===================== SON KONUMLAR ===================== */
  function renderRecentLocations() {
    const locs = S.getRecentLocations(state, 5);
    const fill = (containerId, inputId) => {
      $(containerId).innerHTML = locs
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
      if (new Date(r.timestamp).getTime() <= targetMs) prev = r;
      else break;
    }
    return prev;
  }

  function updateEcPreview() {
    const subCfg = C.getActiveSubstrateConfig(state.facility);
    const waterIn = C.parseLocaleNumber($('ecWaterIn').value);
    const ecIn = C.parseLocaleNumber($('ecIn').value);
    const drainL = C.parseLocaleNumber($('ecDrainL').value);
    const drainEc = C.parseLocaleNumber($('ecDrain').value);
    const ts = $('ecTimestamp').value || C.toLocalInputValue(new Date());

    const elDrain = $('prevDrainPct');
    const elEt = $('prevEtL');
    const elDelta = $('prevEcDelta');
    const elPrev = $('prevEcVsLast');

    elDrain.className = 'preview-val';
    elEt.className = 'preview-val';
    elDelta.className = 'preview-val';
    elPrev.className = 'preview-val';

    if (Number.isFinite(waterIn) && waterIn > 0 && Number.isFinite(drainL) && drainL >= 0) {
      const pct = (drainL / waterIn) * 100;
      const et = waterIn - drainL;
      elDrain.textContent = `%${C.formatTr(pct, 1)}`;
      elEt.textContent = `${C.formatTr(et, 2)} L`;

      if (subCfg.isNoMedium) {
        if (pct >= subCfg.targetDrainMin) elDrain.classList.add('is-ideal');
        else if (pct >= subCfg.targetDrainMin - 15) elDrain.classList.add('is-warning');
        else elDrain.classList.add('is-danger');
      } else {
        if (pct >= subCfg.targetDrainMin && pct <= subCfg.targetDrainMax) elDrain.classList.add('is-ideal');
        else if (pct >= subCfg.targetDrainMin - 5 && pct <= subCfg.targetDrainMax + 5) elDrain.classList.add('is-warning');
        else elDrain.classList.add('is-danger');
      }
    } else {
      elDrain.textContent = '—';
      elEt.textContent = '—';
    }

    if (Number.isFinite(ecIn) && Number.isFinite(drainEc)) {
      const delta = drainEc - ecIn;
      elDelta.textContent = C.formatSignedTr(delta, 2);
      if (delta >= 0.2 && delta <= subCfg.ecDeltaWarn) elDelta.classList.add('is-ideal');
      else if (delta <= subCfg.ecDeltaDanger && delta >= 0) elDelta.classList.add('is-warning');
      else elDelta.classList.add('is-danger');
    } else {
      elDelta.textContent = '—';
    }

    const prevRec = findPrevEcBefore(ts, editingEcId);
    if (prevRec && Number.isFinite(drainEc)) {
      const diff = drainEc - prevRec.drainEc;
      elPrev.textContent = C.formatSignedTr(diff, 2);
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
    $('ecRadiation').value = '';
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
    $('ecRadiation').value = Number.isFinite(rec.radiationJcm2) ? String(rec.radiationJcm2) : '';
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
    const subCfg = C.getActiveSubstrateConfig(state.facility);
    const timestamp = $('ecTimestamp').value || C.toLocalInputValue(new Date());
    const location = $('ecLocation').value.trim();
    const radRaw = $('ecRadiation').value.trim();
    const radiationJcm2 = radRaw ? C.parseLocaleNumber(radRaw) : null;
    const waterInL = C.parseLocaleNumber($('ecWaterIn').value);
    const ecIn = C.parseLocaleNumber($('ecIn').value);
    const phIn = C.parseLocaleNumber($('phIn').value);
    const drainL = C.parseLocaleNumber($('ecDrainL').value);
    const drainEc = C.parseLocaleNumber($('ecDrain').value);
    const drainPh = C.parseLocaleNumber($('phDrain').value);
    const note = $('ecNote').value.trim();

    if (!location) {
      showToast('Lütfen bölüm veya sıra bilgisini girin.');
      $('ecLocation').focus();
      return;
    }
    if (!Number.isFinite(waterInL) || waterInL <= 0) {
      showToast('Verilen su miktarı 0’dan büyük olmalıdır.');
      $('ecWaterIn').focus();
      return;
    }
    if (!Number.isFinite(ecIn) || ecIn < 0 || ecIn > 20 || !Number.isFinite(drainEc) || drainEc < 0 || drainEc > 20) {
      showToast('Geçerli EC değeri girin (0 – 20 mS/cm).');
      return;
    }
    if (!Number.isFinite(phIn) || phIn < 0 || phIn > 14 || !Number.isFinite(drainPh) || drainPh < 0 || drainPh > 14) {
      showToast('Geçerli pH değeri girin (0 – 14).');
      return;
    }
    if (!Number.isFinite(drainL) || drainL < 0) {
      showToast('Drenaj miktarı 0 veya büyük olmalıdır.');
      $('ecDrainL').focus();
      return;
    }

    const existing = editingEcId ? state.ecRecords.find((r) => r.id === editingEcId) : null;
    const record = {
      id: editingEcId || S.generateId('ec'),
      timestamp,
      location,
      substrateId: existing ? existing.substrateId : subCfg.id,
      substrateLabel: existing ? existing.substrateLabel : subCfg.name,
      seasonId: existing ? existing.seasonId : subCfg.seasonId,
      radiationJcm2: Number.isFinite(radiationJcm2) ? radiationJcm2 : null,
      waterInL, ecIn, phIn, drainL, drainEc, drainPh, note
    };

    if (editingEcId) {
      const idx = state.ecRecords.findIndex((r) => r.id === editingEcId);
      if (idx >= 0) state.ecRecords[idx] = record;
      showToast('EC/pH kaydı güncellendi.');
    } else {
      state.ecRecords.push(record);
      showToast(`Kaydedildi (${subCfg.name}) · Drenaj %${C.formatTr((drainL / waterInL) * 100, 1)}`);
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
    const subTag = `<span class="tag tag-neutral">${escapeHtml(r.substrateLabel)}</span>`;
    const radTag = Number.isFinite(r.radiationJcm2) ? `<span class="tag tag-neutral">${C.formatTr(r.radiationJcm2, 0)} J/cm²</span>` : '';
    const phTag = r.phWarn ? '<span class="tag tag-warning">pH Kontrol</span>' : '';
    const lowEcTag = r.lowDrainEcWarn ? '<span class="tag tag-warning">Drenaj EC ≤ Giriş</span>' : '';
    const noteLine = r.note ? `<p class="record-note-line">Not: ${escapeHtml(r.note)}</p>` : '';
    const outLabel = r.isNoMedium ? 'Dönüş / Sirkülasyon' : 'Drenaj (Çıkış)';

    return `
      <article class="record-card">
        <div class="record-top">
          <div class="record-loc">${escapeHtml(r.location)}</div>
          <div class="record-time">${escapeHtml(C.formatDateTimeTr(r.timestamp))}</div>
        </div>
        <div class="badge-row">
          ${typeTag}
          ${subTag}
          <span class="tag ${drainClass}">${r.isNoMedium ? 'Dönüş' : 'Drenaj'} %${C.formatTr(r.drainPct, 1)}</span>
          ${prevDiffTag}
          <span class="tag ${ecBadgeClass}">ΔEC: ${C.formatSignedTr(r.ecDeltaInOut, 2)}</span>
          <span class="tag tag-neutral">ET: ${C.formatTr(r.etL, 2)} L</span>
          ${radTag}
          ${phTag}
          ${lowEcTag}
        </div>
        <div class="metrics-grid">
          <div class="metric-box">
            <span class="metric-box-label">Verilen (Giriş)</span>
            <span class="metric-box-val">${C.formatTr(r.waterInL, 2)} L · EC ${C.formatTr(r.ecIn, 2)} · pH ${C.formatTr(r.phIn, 2)}</span>
          </div>
          <div class="metric-box">
            <span class="metric-box-label">${outLabel}</span>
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
    const enrichedDesc = C.enrichEcRecords(state.ecRecords, state.facility).reverse();
    $('ecCountBadge').textContent = `${enrichedDesc.length} kayıt`;
    const list = $('ecList');

    if (enrichedDesc.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <strong>Henüz EC/pH ölçümü yok</strong>
          <p class="hint-text">Üstteki şeritten topraksız tarım ortamınızı (Kokopit, Taşyünü, Perlit, Pomza, LECA, NFT veya Özel) seçip ilk ölçümünüzü kaydedin.</p>
          <button type="button" class="btn btn-sm btn-primary-outline" style="margin-top:10px" data-load-demo="1">Örnek Çoklu-Ortam Verisi Yükle</button>
        </div>`;
      return;
    }
    list.innerHTML = enrichedDesc.map((r) => buildEcCardHtml(r, false)).join('');
  }

  /* ===================== 3. SEKME: MÜHENDİS HESAPLARI ===================== */
  function initStockPresets() {
    const sel = $('stockPreset');
    sel.innerHTML = C.NUTRIENT_PRESETS
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)} (FA: ${C.formatTr(p.fa, 2)})</option>`)
      .join('');
    sel.value = 'N';
  }

  function updateStockView() {
    const presetId = $('stockPreset').value;
    const preset = C.NUTRIENT_PRESETS.find((p) => p.id === presetId) || C.NUTRIENT_PRESETS[0];
    const mode = $('stockUnit').value;
    const targetVal = C.parseLocaleNumber($('stockTarget').value);
    const customFa = C.parseLocaleNumber($('stockFa').value);
    const factorK = C.parseLocaleNumber($('stockK').value);
    const tankL = C.parseLocaleNumber($('stockTankL').value);

    const badge = $('stockTankBadge');
    badge.textContent = preset.tank;
    badge.className = 'tag ' + (preset.tank === 'A Tankı' ? 'tag-danger' : preset.tank === 'B Tankı' ? 'tag-cat-climate' : 'tag-neutral');

    const res = C.calculateStock(presetId, mode, targetVal, customFa, factorK, tankL);
    const box = $('stockResult');
    if (!res) {
      box.innerHTML = '<div class="result-box span-2"><span class="result-val">Geçerli değerler girin</span></div>';
      $('stockHint').textContent = preset.hint;
      return;
    }

    const totalLabel = res.totalTankKg >= 1
      ? `${C.formatTr(res.totalTankKg, 3)} kg`
      : `${C.formatTr(res.totalTankG, 1)} g`;

    const isMicroSpecial = preset.mode === 'fe_dtpa' || preset.mode === 'borax';
    const showUmol = isMicroSpecial || mode === 'umol';
    box.innerHTML = `
      <div class="result-box">
        <span class="result-label">${isMicroSpecial ? 'Hedef Element (ppm)' : 'Hedef (ppm = mg/L)'}</span>
        <strong class="result-val">${C.formatTr(res.targetPpm, showUmol ? 3 : 2)} ppm</strong>
      </div>
      <div class="result-box">
        <span class="result-label">${showUmol ? 'Hedef (µmol/L)' : 'Hedef (mmol/L)'}</span>
        <strong class="result-val">${C.formatTr(showUmol ? res.targetMmol * 1000 : res.targetMmol, 2)} ${showUmol ? 'µmol/L' : 'mmol/L'}</strong>
      </div>
      <div class="result-box is-ideal">
        <span class="result-label">Stok Derişimi (${C.formatTr(res.factorK, 0)}×)</span>
        <strong class="result-val">${C.formatTr(res.stockGl, 3)} g/L</strong>
      </div>
      <div class="result-box is-ideal">
        <span class="result-label">${C.formatTr(res.tankL, 0)} L Tank Tartımı</span>
        <strong class="result-val">${totalLabel}</strong>
      </div>
      ${isMicroSpecial ? `<div class="result-box span-2"><span class="result-label">Gerekli Ticari Ürün / Şelat (1× Çözelti)</span><strong class="result-val">${C.formatTr(res.productMgL, 3)} mg/L (${C.formatTr(res.stockGm3, 1)} g/m³ stok)</strong></div>` : ''}
    `;
    $('stockHint').textContent = res.specialNote;
  }

  function updateInjectorView() {
    const Q = C.parseLocaleNumber($('injQ').value);
    const Cval = C.parseLocaleNumber($('injC').value);
    const ratio = C.parseLocaleNumber($('injRatio').value);
    const R = C.parseLocaleNumber($('injR').value);
    const t = C.parseLocaleNumber($('injTime').value);

    const res = C.calculateInjector(Q, Cval, ratio, R, t);
    const box = $('injResult');
    if (!res) {
      box.innerHTML = '<div class="result-box span-2"><span class="result-val">Geçerli enjektör değerleri girin</span></div>';
      return;
    }

    box.innerHTML = `
      <div class="result-box"><span class="result-label">Gübre Akışı (ṁ)</span><strong class="result-val">${C.formatTr(res.mDot_gH / 1000, 2)} kg/sa</strong></div>
      <div class="result-box"><span class="result-label">Enjektör Debisi (q)</span><strong class="result-val">${C.formatTr(res.q_Lh, 1)} L/sa</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Stok Derişimi (cₛₜₒₖ)</span><strong class="result-val">${C.formatTr(res.cStock_gL, 1)} g/L</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Toplam Stok (V) / Gübre</span><strong class="result-val">${C.formatTr(res.V_L, 0)} L (${C.formatTr(res.totalProductKg, 2)} kg)</strong></div>
    `;
  }

  function updateWaterQualityView() {
    const sysId = state.facility.waterSystem;
    const sys = C.WATER_SYSTEMS[sysId] || C.WATER_SYSTEMS.kapali;
    $('wsysNote').textContent = sys.note;

    const rawEc = C.parseLocaleNumber($('wqRawEc').value);
    const rawNa = C.parseLocaleNumber($('wqRawNa').value);
    const rawCl = C.parseLocaleNumber($('wqRawCl').value);
    const rootNa = C.parseLocaleNumber($('wqRootNa').value);
    const rootCl = C.parseLocaleNumber($('wqRootCl').value);

    const res = C.evaluateWaterQuality(sysId, rawEc, rawNa, rawCl, rootNa, rootCl);
    const itemsHtml = res.checks.map((c) => `
      <div class="check-item is-${c.status}">
        <div>
          <strong>${escapeHtml(c.label)} (Sınır: ${escapeHtml(c.limitText)})</strong>
          <small>${escapeHtml(c.msg)}</small>
        </div>
        <span class="check-val">${escapeHtml(c.valText)}</span>
      </div>
    `).join('');

    const bleedHtml = res.rootBleedPct !== null
      ? `<div class="check-item is-${res.rootBleedPct > 25 ? 'warning' : 'ideal'}">
          <div>
            <strong>Tahmini Drenaj Deşarj Oranı (Na⁺ dengesi)</strong>
            <small>Kütlesel Na⁺ tahmini; bitki alımı ve drenaj hacmine göre ayarlayın.</small>
          </div>
          <span class="check-val">≈ %${C.formatTr(res.rootBleedPct, 1)}</span>
        </div>`
      : '';

    $('wqChecks').innerHTML = itemsHtml + bleedHtml;
  }

  function updateAcidView() {
    const acidId = $('acidType').value;
    $('customAcidRow').hidden = acidId !== 'custom';

    const Q = C.parseLocaleNumber($('acidQ').value);
    const rawHco3 = C.parseLocaleNumber($('acidHco3Raw').value);
    const tgtHco3 = C.parseLocaleNumber($('acidHco3Target').value);
    const margin = C.parseLocaleNumber($('acidMargin').value);

    const customAcid = {
      ew: C.parseLocaleNumber($('acidEw').value),
      purity: C.parseLocaleNumber($('acidPurity').value),
      density: C.parseLocaleNumber($('acidDensity').value)
    };

    const res = C.calculateAcidNeutralization(Q, rawHco3, tgtHco3, acidId, customAcid, margin);
    const box = $('acidResult');
    if (!res) {
      box.innerHTML = '<div class="result-box span-2"><span class="result-val">Geçerli debi ve HCO₃⁻ değerleri girin</span></div>';
      return;
    }

    const nutHtml = res.acid.nutrient && res.addedNutrientPpm > 0
      ? `<div class="result-box span-2 is-warning">
          <span class="result-label">Reçeteden Düşülecek Besin (${escapeHtml(res.acid.nutrient)})</span>
          <strong class="result-val">+${C.formatTr(res.addedNutrientPpm, 1)} ppm ${escapeHtml(res.acid.nutrient)} eklendi</strong>
        </div>`
      : '';

    box.innerHTML = `
      <div class="result-box"><span class="result-label">Giderilecek HCO₃⁻</span><strong class="result-val">${C.formatTr(res.deltaMmol, 2)} mmol/L (${C.formatTr(res.c_mgL, 0)} mg/L)</strong></div>
      <div class="result-box"><span class="result-label">Eşdeğer Yük</span><strong class="result-val">${C.formatTr(res.eqPerHour, 2)} eq/saat</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Saf / Ticari Asit</span><strong class="result-val">${C.formatTr(res.mPure_gH, 1)} / ${C.formatTr(res.mComm_gH, 1)} g/sa</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Dozaj Hacmi (Vₜᵢ꜀ₐᵣᵢ)</span><strong class="result-val">${C.formatTr(res.vComm_mLH, 1)} mL/sa (${C.formatTr(res.vComm_LH, 3)} L/sa)</strong></div>
      ${nutHtml}
    `;
  }

  function updateRadiationView() {
    const rad = C.parseLocaleNumber($('radTotal').value);
    const mlPerJ = C.parseLocaleNumber($('radMlPerJ').value);
    const pulse = C.parseLocaleNumber($('radPulseMl').value);
    const drain = C.parseLocaleNumber($('radDrainPct').value);

    const res = C.calculateRadiationIrrigation(rad, mlPerJ, pulse, drain);
    const box = $('radResult');
    if (!res) {
      box.innerHTML = '<div class="result-box span-2"><span class="result-val">Geçerli radyasyon değerleri girin</span></div>';
      return;
    }

    box.innerHTML = `
      <div class="result-box"><span class="result-label">Tahmini ET (Bitki)</span><strong class="result-val">${C.formatTr(res.etTargetMl, 0)} mL</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Toplam Verilen (I)</span><strong class="result-val">${C.formatTr(res.totalInMl, 0)} mL</strong></div>
      <div class="result-box"><span class="result-label">Beklenen Drenaj (D)</span><strong class="result-val">${C.formatTr(res.drainMl, 0)} mL (%${C.formatTr(res.actualDrainPct, 1)})</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Önerilen Darbe (Pulse)</span><strong class="result-val">${res.pulses} sulama</strong></div>
    `;
  }

  function updateCuView() {
    const res = C.calculateCu($('cuInputs').value);
    const box = $('cuResult');
    if (!res) {
      box.innerHTML = '<div class="result-box span-2"><span class="result-val">En az 2 ölçüm hacmi girin (ör. 120; 118; 122)</span></div>';
      return null;
    }
    box.innerHTML = `
      <div class="result-box is-${res.status} span-2">
        <span class="result-label">Eş Dağılım Katsayısı (CU — ${res.count} damlatıcı)</span>
        <strong class="result-val">%${C.formatTr(res.cu, 2)} · ${escapeHtml(res.label)}</strong>
      </div>
      <div class="result-box"><span class="result-label">Ortalama Hacim</span><strong class="result-val">${C.formatTr(res.mean, 1)} mL</strong></div>
      <div class="result-box"><span class="result-label">Min – Maks</span><strong class="result-val">${C.formatTr(res.minVal, 1)} – ${C.formatTr(res.maxVal, 1)} mL</strong></div>
    `;
    return res;
  }

  function updateEconView() {
    const area = C.parseLocaleNumber($('ecArea').value);
    const y = C.parseLocaleNumber($('ecYield').value);
    const p = C.parseLocaleNumber($('ecPrice').value);
    const co2 = C.parseLocaleNumber($('ecCo2').value);
    const labor = C.parseLocaleNumber($('ecLabor').value);

    const res = C.calculateEconomics(area, y, p, labor, co2, 25);
    const revFormatted = res.revenue.toLocaleString('tr-TR', { maximumFractionDigits: 0 });
    $('econResult').innerHTML = `
      <div class="result-box is-ideal"><span class="result-label">Tahmini Yıllık Verim</span><strong class="result-val">${C.formatTr(res.totalTon, 1)} ton</strong></div>
      <div class="result-box"><span class="result-label">Sektör Kıyas (30–34 kg/m²)</span><strong class="result-val">${C.formatTr(res.sectorMinTon, 0)}–${C.formatTr(res.sectorMaxTon, 0)} ton</strong></div>
      <div class="result-box"><span class="result-label">Referans Brüt Gelir</span><strong class="result-val">$${revFormatted}</strong></div>
      <div class="result-box is-ideal"><span class="result-label">Bombus Tavanı (2/da)</span><strong class="result-val">${res.bombusMax} kovan</strong></div>
      <div class="result-box"><span class="result-label">CO₂ Ref. (20–25 kg/m²/y)</span><strong class="result-val">${C.formatTr(res.co2TonYr, 0)} ton/yıl</strong></div>
      <div class="result-box"><span class="result-label">İşçilik / Ara Bakım</span><strong class="result-val">−%${C.formatTr(res.laborSavingPct, 0)} · ${res.downtimeDays} gün</strong></div>
    `;
  }

  /* ===================== 4. SEKME: GÖZLEM NOTLARI ===================== */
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
    const subCfg = C.getActiveSubstrateConfig(state.facility);
    const timestamp = $('noteTimestamp').value || C.toLocalInputValue(new Date());
    const location = $('noteLocation').value.trim();
    const description = $('noteDesc').value.trim();
    const urgent = $('noteUrgent').checked;

    if (!location) {
      showToast('Lütfen konum (blok/sıra/tünel) bilgisini girin.');
      $('noteLocation').focus();
      return;
    }
    if (!description) {
      showToast('Lütfen kısa bir açıklama yazın.');
      $('noteDesc').focus();
      return;
    }

    const existing = editingNoteId ? state.notes.find((n) => n.id === editingNoteId) : null;
    const item = {
      id: editingNoteId || S.generateId('nt'),
      timestamp,
      category: selectedCategory,
      location,
      substrateLabel: existing ? existing.substrateLabel : subCfg.name,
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
    const subTag = n.substrateLabel ? `<span class="tag tag-neutral">${escapeHtml(n.substrateLabel)}</span>` : '';
    return `
      <article class="record-card${urgentClass}">
        <div class="record-top">
          <div class="record-loc">${escapeHtml(n.location)}</div>
          <div class="record-time">${escapeHtml(C.formatDateTimeTr(n.timestamp))}</div>
        </div>
        <div class="badge-row">
          <span class="tag ${categoryTagClass(n.category)}">${escapeHtml(n.category)}</span>
          ${subTag}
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
      list.innerHTML = `
        <div class="empty-state">
          <strong>${state.notes.length === 0 ? 'Henüz gözlem notu yok' : 'Eşleşen not bulunamadı'}</strong>
          <p class="hint-text">${state.notes.length === 0 ? 'Hastalık/zararlı, iklim, sulama, bakım, kalite/Bombus veya tesis/enerji notu ekleyebilirsiniz.' : 'Bu kategori filtresinde henüz kayıt yok.'}</p>
        </div>`;
      return;
    }
    list.innerHTML = filtered.map(buildNoteCardHtml).join('');
  }

  /* ===================== 5. SEKME: RAPOR / DIŞA AKTAR ===================== */
  function getFilteredData() {
    const allEnrichedEc = C.enrichEcRecords(state.ecRecords, state.facility);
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

    document.querySelectorAll('[data-delim]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.delim === state.settings.csvDelimiter);
    });

    $('summaryBox').textContent = C.buildInternshipSummary(ecInPeriod, notesInPeriod, PERIOD_LABELS[reportPeriod], state.facility);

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
          <p class="hint-text">Seçili dönem veya filtrede kayıt bulunmuyor.</p>
          ${state.ecRecords.length === 0 && state.notes.length === 0 ? '<button type="button" class="btn btn-sm btn-primary-outline" style="margin-top:10px" data-load-demo="1">Örnek Çoklu-Ortam Verisi Yükle</button>' : ''}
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
    triggerDownload(S.exportJsonText(state), `seranot-yedek-${dateStampForFile()}.json`, 'application/json;charset=utf-8');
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
        syncFacilityDisplays();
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
      navigator.clipboard.writeText(text).then(() => showToast('Staj defteri özeti kopyalandı.'), fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  function loadDemoData() {
    const demo = S.buildDemoRecords();
    const ecIds = new Set(state.ecRecords.map((r) => r.id));
    const ntIds = new Set(state.notes.map((n) => n.id));
    for (const r of demo.ecRecords) if (!ecIds.has(r.id)) state.ecRecords.push(r);
    for (const n of demo.notes) if (!ntIds.has(n.id)) state.notes.push(n);
    save();
    renderRecentLocations();
    renderEcList();
    renderNoteList();
    renderReport();
    showToast('Örnek çoklu-ortam verileri yüklendi (Kokopit, Taşyünü, Perlit).');
  }

  /* ===================== OLAYLAR ===================== */
  function bindEvents() {
    // Alt menü
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Ortam / Tesis Modalı
    $('openFacilityBtn').addEventListener('click', openFacilityModal);
    $('ecContextBar').addEventListener('click', openFacilityModal);
    $('openFacilityFromEcon').addEventListener('click', openFacilityModal);
    $('closeFacilityBtn').addEventListener('click', closeFacilityModal);
    $('saveFacilityBtn').addEventListener('click', saveFacilityModal);
    $('facilityModal').addEventListener('click', (e) => {
      if (e.target === $('facilityModal')) closeFacilityModal();
    });
    $('facilityModal').addEventListener('click', (e) => {
      const subBtn = e.target.closest('[data-draft-sub]');
      if (subBtn) {
        draftSubId = subBtn.dataset.draftSub;
        renderSubGridInModal();
        return;
      }
      const sBtn = e.target.closest('[data-season]');
      if (sBtn) {
        draftSeasonId = sBtn.dataset.season;
        renderSubGridInModal();
        return;
      }
      const wBtn = e.target.closest('[data-fac-sys]');
      if (wBtn) {
        draftWaterSysId = wBtn.dataset.facSys;
        renderSubGridInModal();
      }
    });
    ['csName', 'csDrainMin', 'csDrainMax', 'csPhIn'].forEach((id) => {
      $(id).addEventListener('input', () => {
        if (draftSubId === 'ozel') renderSubGridInModal();
      });
    });

    // VPD
    document.querySelectorAll('[data-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.vpdPrefs.stage = btn.dataset.stage;
        document.querySelectorAll('[data-stage]').forEach((b) => b.classList.toggle('is-active', b === btn));
        updateVpdView(true);
      });
    });
    ['vpdAirTemp', 'vpdRh', 'vpdLeafOffset'].forEach((id) => {
      $(id).addEventListener('input', () => updateVpdView(true));
    });
    document.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => stepInput(btn.dataset.target, Number(btn.dataset.step)));
    });
    $('vpdResetOffset').addEventListener('click', () => {
      $('vpdLeafOffset').value = '-2';
      updateVpdView(true);
    });
    $('vpdSaveAsNoteBtn').addEventListener('click', () => {
      const res = updateVpdView(true);
      if (!res) { showToast('Önce geçerli VPD değerleri girin.'); return; }
      resetNoteForm();
      setCategory('İklim');
      $('noteTimestamp').value = C.toLocalInputValue(new Date());
      $('noteDesc').value = `VPD: ${C.formatTr(res.vpd, 2)} kPa (${res.badge} — ${res.stage.label}). Hava: ${C.formatTr(res.airTempC, 1)} °C, Nem: %${C.formatTr(res.rhPct, 0)}, Yaprak: ${C.formatTr(res.leafTempC, 1)} °C, Hava VPD: ${C.formatTr(res.airVpd, 2)} kPa, Çiğ nokt.: ${C.formatTr(res.dewPoint, 1)} °C.`;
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

    // Mühendis Hesap alt sekmeleri
    document.querySelectorAll('.subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchCalcTab(btn.dataset.calcTab));
    });

    // 3A. Stok & Enjektör
    $('stockPreset').addEventListener('change', () => {
      const p = C.NUTRIENT_PRESETS.find((x) => x.id === $('stockPreset').value);
      if (p) {
        $('stockFa').value = C.formatTr(p.fa, 2);
        if (p.mode === 'fe_dtpa') {
          $('stockUnit').value = 'umol';
          $('stockTarget').value = '10';
        } else if (p.mode === 'borax') {
          $('stockUnit').value = 'umol';
          $('stockTarget').value = '20';
        } else if ($('stockUnit').value === 'umol') {
          $('stockUnit').value = 'ppm';
          $('stockTarget').value = '150';
        }
      }
      updateStockView();
    });
    ['stockUnit', 'stockTarget', 'stockFa', 'stockK', 'stockTankL'].forEach((id) => {
      $(id).addEventListener('input', updateStockView);
      $(id).addEventListener('change', updateStockView);
    });
    ['injQ', 'injC', 'injRatio', 'injR', 'injTime'].forEach((id) => {
      $(id).addEventListener('input', updateInjectorView);
    });

    // 3B. Su Kalitesi & Asit
    document.querySelectorAll('[data-wsys]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.facility.waterSystem = btn.dataset.wsys;
        save();
        syncFacilityDisplays();
        updateWaterQualityView();
      });
    });
    ['wqRawEc', 'wqRawNa', 'wqRawCl', 'wqRootNa', 'wqRootCl'].forEach((id) => {
      $(id).addEventListener('input', updateWaterQualityView);
    });
    ['acidType', 'acidEw', 'acidPurity', 'acidDensity', 'acidQ', 'acidMargin', 'acidHco3Raw', 'acidHco3Target'].forEach((id) => {
      $(id).addEventListener('input', updateAcidView);
      $(id).addEventListener('change', updateAcidView);
    });

    // 3C. Radyasyon & CU
    ['radTotal', 'radMlPerJ', 'radPulseMl', 'radDrainPct'].forEach((id) => {
      $(id).addEventListener('input', updateRadiationView);
    });
    $('cuInputs').addEventListener('input', updateCuView);
    $('cuSaveNoteBtn').addEventListener('click', () => {
      const res = updateCuView();
      if (!res) { showToast('Önce geçerli damlatıcı hacimleri girin.'); return; }
      resetNoteForm();
      setCategory('Sulama');
      $('noteDesc').value = `Damlatıcı CU testi (${res.count} adet): CU %${C.formatTr(res.cu, 2)} (${res.label}). Ort: ${C.formatTr(res.mean, 1)} mL (Min ${C.formatTr(res.minVal, 1)} – Maks ${C.formatTr(res.maxVal, 1)} mL).`;
      $('noteUrgent').checked = res.status === 'danger';
      switchTab('notes');
      $('noteLocation').focus();
      showToast('CU testi sulama notuna aktarıldı.');
    });

    // 3D. Verim & Kalite
    ['ecArea', 'ecYield', 'ecPrice', 'ecCo2', 'ecLabor'].forEach((id) => {
      $(id).addEventListener('input', updateEconView);
    });
    $('saveQualityNoteBtn').addEventListener('click', () => {
      const brix = $('qBrix').value.trim();
      const acid = $('qAcid').value.trim();
      const shelf = $('qShelf').value.trim();
      if (!brix && !acid && !shelf) {
        showToast('En az bir kalite ölçümü (Brix, asitlik veya raf ömrü) girin.');
        return;
      }
      const parts = [];
      if (brix) parts.push(`Brix: ${brix} °Bx`);
      if (acid) parts.push(`Asitlik: %${acid}`);
      if (shelf) parts.push(`Raf ömrü: ${shelf} gün`);
      resetNoteForm();
      setCategory('Kalite/Hasat');
      $('noteDesc').value = `Meyve kalite ölçümü — ${parts.join(', ')}.`;
      switchTab('notes');
      $('noteLocation').focus();
      showToast('Kalite ölçümü nota aktarıldı.');
    });

    // Notlar
    $('noteForm').addEventListener('submit', handleNoteSubmit);
    $('noteNowBtn').addEventListener('click', () => { $('noteTimestamp').value = C.toLocalInputValue(new Date()); });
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

    // Rapor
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
        'Cihazınızdaki tüm EC/pH ölçümleri ve gözlem notları kalıcı olarak silinecek.',
        'Evet, Hepsini Sil',
        () => {
          state.ecRecords = [];
          state.notes = [];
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

    // Onay Modalı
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
      if (e.key === 'Escape') {
        if (!$('confirmModal').hidden) closeConfirm();
        else if (!$('facilityModal').hidden) closeFacilityModal();
      }
    });

    // Olay delegasyonu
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

    window.addEventListener('online', updateConnectionBadge);
    window.addEventListener('offline', updateConnectionBadge);
    window.addEventListener('hashchange', () => {
      const h = window.location.hash.replace('#', '');
      if (TAB_TITLES[h] && h !== activeTab) switchTab(h, false);
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker kaydı başarısız:', err);
      });
    });
  }

  function init() {
    initStockPresets();
    updateConnectionBadge();
    syncFacilityDisplays();
    syncVpdInputsFromPrefs();
    updateVpdView(false);

    $('ecTimestamp').value = C.toLocalInputValue(new Date());
    $('noteTimestamp').value = C.toLocalInputValue(new Date());

    setCategory(selectedCategory);
    renderRecentLocations();
    updateEcPreview();
    renderEcList();
    renderNoteList();
    updateStockView();
    updateInjectorView();
    updateWaterQualityView();
    updateAcidView();
    updateRadiationView();
    updateCuView();
    updateEconView();
    renderReport();

    bindEvents();

    const initialHash = window.location.hash.replace('#', '');
    if (TAB_TITLES[initialHash]) switchTab(initialHash, false);

    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
