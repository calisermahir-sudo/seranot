/* SeraNot — LocalStorage Kalıcı Depolama, Ortam/Tesis Profili ve JSON Yedekleme */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'seranot_data_v1';
  const SCHEMA_VERSION = 2;

  const VALID_SUBSTRATES = ['kokopit', 'tasyunu', 'perlit', 'pomza', 'leca', 'nft', 'ozel'];
  const VALID_SEASONS = ['kis', 'bahar', 'yaz'];
  const VALID_SYSTEMS = ['acik', 'sinirli', 'kapali'];
  const VALID_CATS = ['Hastalık/Zararlı', 'İklim', 'Sulama', 'Bakım', 'Kalite/Hasat', 'Tesis/Enerji'];

  function createEmptyState() {
    return {
      version: SCHEMA_VERSION,
      facility: {
        name: 'Sultan Sera',
        areaM2: 79400,
        substrate: 'kokopit',
        season: 'bahar',
        waterSystem: 'kapali',
        customSubstrate: {
          name: 'Kokopit + Perlit (70:30)',
          drainMin: 20,
          drainMax: 30,
          phInMin: 5.5,
          phInMax: 6.0,
          phDrainMin: 5.5,
          phDrainMax: 6.5,
          ecDeltaWarn: 1.5
        },
        unverifiedNotes: {
          geoTempFlowMwt: '',
          automationBrand: '',
          roUvRecycle: '',
          co2System: ''
        }
      },
      vpdPrefs: {
        airTemp: '25',
        rh: '65',
        leafOffset: '-2',
        stage: 'meyve'
      },
      ecRecords: [],
      notes: [],
      settings: {
        csvDelimiter: ';'
      }
    };
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function sanitizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;

    if (raw.facility && typeof raw.facility === 'object') {
      const f = raw.facility;
      base.facility.name = String(f.name || base.facility.name).trim().slice(0, 80);
      base.facility.areaM2 = Number.isFinite(Number(f.areaM2)) && Number(f.areaM2) > 0 ? Number(f.areaM2) : 79400;
      base.facility.substrate = VALID_SUBSTRATES.includes(f.substrate) ? f.substrate : 'kokopit';
      base.facility.season = VALID_SEASONS.includes(f.season) ? f.season : 'bahar';
      base.facility.waterSystem = VALID_SYSTEMS.includes(f.waterSystem) ? f.waterSystem : 'kapali';

      if (f.customSubstrate && typeof f.customSubstrate === 'object') {
        const cs = f.customSubstrate;
        base.facility.customSubstrate = {
          name: String(cs.name || base.facility.customSubstrate.name).trim().slice(0, 60),
          drainMin: Number.isFinite(Number(cs.drainMin)) ? Number(cs.drainMin) : 20,
          drainMax: Number.isFinite(Number(cs.drainMax)) ? Number(cs.drainMax) : 30,
          phInMin: Number.isFinite(Number(cs.phInMin)) ? Number(cs.phInMin) : 5.5,
          phInMax: Number.isFinite(Number(cs.phInMax)) ? Number(cs.phInMax) : 6.0,
          phDrainMin: Number.isFinite(Number(cs.phDrainMin)) ? Number(cs.phDrainMin) : 5.5,
          phDrainMax: Number.isFinite(Number(cs.phDrainMax)) ? Number(cs.phDrainMax) : 6.5,
          ecDeltaWarn: Number.isFinite(Number(cs.ecDeltaWarn)) ? Number(cs.ecDeltaWarn) : 1.5
        };
      }

      if (f.unverifiedNotes && typeof f.unverifiedNotes === 'object') {
        const u = f.unverifiedNotes;
        base.facility.unverifiedNotes = {
          geoTempFlowMwt: String(u.geoTempFlowMwt || '').slice(0, 120),
          automationBrand: String(u.automationBrand || '').slice(0, 120),
          roUvRecycle: String(u.roUvRecycle || '').slice(0, 120),
          co2System: String(u.co2System || '').slice(0, 120)
        };
      }
    }

    if (raw.vpdPrefs && typeof raw.vpdPrefs === 'object') {
      base.vpdPrefs = {
        airTemp: String(raw.vpdPrefs.airTemp ?? base.vpdPrefs.airTemp),
        rh: String(raw.vpdPrefs.rh ?? base.vpdPrefs.rh),
        leafOffset: String(raw.vpdPrefs.leafOffset ?? base.vpdPrefs.leafOffset),
        stage: ['fide', 'vejetatif', 'meyve'].includes(raw.vpdPrefs.stage) ? raw.vpdPrefs.stage : 'meyve'
      };
    }

    if (Array.isArray(raw.ecRecords)) {
      base.ecRecords = raw.ecRecords
        .filter((r) => r && typeof r === 'object' && r.timestamp && Number.isFinite(Number(r.waterInL)) && Number.isFinite(Number(r.drainEc)))
        .map((r) => ({
          id: String(r.id || generateId('ec')),
          timestamp: String(r.timestamp),
          location: String(r.location || 'Genel').trim().slice(0, 80),
          substrateId: VALID_SUBSTRATES.includes(r.substrateId) ? r.substrateId : base.facility.substrate,
          substrateLabel: r.substrateLabel ? String(r.substrateLabel).trim().slice(0, 60) : '',
          seasonId: VALID_SEASONS.includes(r.seasonId) ? r.seasonId : base.facility.season,
          radiationJcm2: Number.isFinite(Number(r.radiationJcm2)) && r.radiationJcm2 !== '' && r.radiationJcm2 !== null ? Number(r.radiationJcm2) : null,
          waterInL: Number(r.waterInL),
          ecIn: Number(r.ecIn),
          phIn: Number(r.phIn),
          drainL: Number(r.drainL),
          drainEc: Number(r.drainEc),
          drainPh: Number(r.drainPh),
          note: r.note ? String(r.note).trim().slice(0, 240) : ''
        }));
    }

    if (Array.isArray(raw.notes)) {
      base.notes = raw.notes
        .filter((n) => n && typeof n === 'object' && n.timestamp && n.description)
        .map((n) => ({
          id: String(n.id || generateId('nt')),
          timestamp: String(n.timestamp),
          category: VALID_CATS.includes(n.category) ? n.category : 'Bakım',
          location: String(n.location || 'Genel').trim().slice(0, 80),
          substrateLabel: n.substrateLabel ? String(n.substrateLabel).trim().slice(0, 60) : '',
          description: String(n.description).trim().slice(0, 1000),
          urgent: Boolean(n.urgent)
        }));
    }

    if (raw.settings && typeof raw.settings === 'object') {
      base.settings = {
        csvDelimiter: raw.settings.csvDelimiter === ',' ? ',' : ';'
      };
    }

    return base;
  }

  function loadState() {
    try {
      const text = global.localStorage.getItem(STORAGE_KEY);
      if (!text) return createEmptyState();
      return sanitizeState(JSON.parse(text));
    } catch (err) {
      console.warn('LocalStorage okunamadı:', err);
      return createEmptyState();
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...state,
        version: SCHEMA_VERSION,
        updatedAt: new Date().toISOString()
      }));
      return { ok: true };
    } catch (err) {
      console.error('LocalStorage yazılamadı:', err);
      return { ok: false, error: err && err.message ? err.message : 'Depolama hatası' };
    }
  }

  function getRecentLocations(state, limit) {
    const all = [
      ...state.ecRecords.map((r) => ({ loc: r.location, ts: new Date(r.timestamp).getTime() || 0 })),
      ...state.notes.map((n) => ({ loc: n.location, ts: new Date(n.timestamp).getTime() || 0 }))
    ].sort((a, b) => b.ts - a.ts);

    const seen = new Set();
    const out = [];
    for (const item of all) {
      const clean = (item.loc || '').trim();
      if (!clean || seen.has(clean.toLocaleLowerCase('tr-TR'))) continue;
      seen.add(clean.toLocaleLowerCase('tr-TR'));
      out.push(clean);
      if (out.length >= (limit || 6)) break;
    }
    return out;
  }

  function exportJsonText(state) {
    return JSON.stringify({
      app: 'SeraNot',
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      facility: state.facility,
      vpdPrefs: state.vpdPrefs,
      settings: state.settings,
      ecRecords: state.ecRecords,
      notes: state.notes
    }, null, 2);
  }

  function parseImportedJson(jsonText, currentState) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Geçersiz JSON dosyası.');
    }
    if (!Array.isArray(parsed.ecRecords) && !Array.isArray(parsed.notes) && !parsed.facility) {
      throw new Error('Dosyada SeraNot verisi bulunamadı.');
    }
    const incoming = sanitizeState(parsed);

    const ecById = new Map(currentState.ecRecords.map((r) => [r.id, r]));
    let addedEc = 0;
    for (const r of incoming.ecRecords) {
      if (!ecById.has(r.id)) {
        ecById.set(r.id, r);
        addedEc++;
      }
    }

    const noteById = new Map(currentState.notes.map((n) => [n.id, n]));
    let addedNotes = 0;
    for (const n of incoming.notes) {
      if (!noteById.has(n.id)) {
        noteById.set(n.id, n);
        addedNotes++;
      }
    }

    return {
      nextState: {
        ...currentState,
        facility: parsed.facility ? incoming.facility : currentState.facility,
        ecRecords: Array.from(ecById.values()),
        notes: Array.from(noteById.values())
      },
      addedEc,
      addedNotes
    };
  }

  function buildDemoRecords() {
    const now = Date.now();
    const h = 3600 * 1000;
    const fmt = (ms) => global.SeraCalc.toLocalInputValue(new Date(ms));

    return {
      ecRecords: [
        {
          id: 'demo_ec_1',
          timestamp: fmt(now - 26 * h),
          location: 'Blok A - Sıra 4',
          substrateId: 'kokopit',
          substrateLabel: 'Kokopit',
          seasonId: 'bahar',
          radiationJcm2: 920,
          waterInL: 4.0,
          ecIn: 2.60,
          phIn: 5.75,
          drainL: 0.95,
          drainEc: 3.45,
          drainPh: 6.10,
          note: 'Sabah radyasyon pulse ölçümü'
        },
        {
          id: 'demo_ec_2',
          timestamp: fmt(now - 18 * h),
          location: 'Blok A - Sıra 4',
          substrateId: 'tasyunu',
          substrateLabel: 'Taşyünü',
          seasonId: 'yaz',
          radiationJcm2: 1450,
          waterInL: 4.6,
          ecIn: 2.60,
          phIn: 5.70,
          drainL: 1.45,
          drainEc: 3.70,
          drainPh: 6.05,
          note: 'Deneme parseli — taşyünü hızlı EC tepkisi'
        },
        {
          id: 'demo_ec_3',
          timestamp: fmt(now - 3 * h),
          location: 'Blok B - Sıra 2',
          substrateId: 'perlit',
          substrateLabel: 'Perlit',
          seasonId: 'yaz',
          radiationJcm2: 1620,
          waterInL: 4.2,
          ecIn: 2.65,
          phIn: 5.75,
          drainL: 0.80,
          drainEc: 4.65,
          drainPh: 6.25,
          note: 'Drenaj hedef altında, pulse sıklığı artırılacak'
        }
      ],
      notes: [
        {
          id: 'demo_nt_1',
          timestamp: fmt(now - 22 * h),
          category: 'Kalite/Hasat',
          location: 'Blok A - Tüm hat',
          substrateLabel: 'Kokopit',
          description: 'Bombus kovan kontrolü yapıldı, çiçek tutumu düzenli. Salkım Brix örneklemesi ortalama 5,4.',
          urgent: false
        },
        {
          id: 'demo_nt_2',
          timestamp: fmt(now - 14 * h),
          category: 'Hastalık/Zararlı',
          location: 'Blok B - Sıra 7',
          substrateLabel: 'Perlit',
          description: 'Sarı yapışkan tuzakta beyazsinek gözlemi; biyolojik mücadele faydalı böcek yoğunluğu kontrol edildi (sıfır kalıntı).',
          urgent: true
        },
        {
          id: 'demo_nt_3',
          timestamp: fmt(now - 2 * h),
          category: 'İklim',
          location: 'Blok A - Orta',
          substrateLabel: 'Taşyünü',
          description: '12 periyot stratejisinde gün batımı sıcaklık düşüşü takip edildi; VPD 1,05 kPa dengeli.',
          urgent: false
        }
      ]
    };
  }

  global.SeraStorage = {
    STORAGE_KEY,
    createEmptyState,
    generateId,
    loadState,
    saveState,
    getRecentLocations,
    exportJsonText,
    parseImportedJson,
    buildDemoRecords
  };
})(window);
