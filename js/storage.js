/* SeraNot — LocalStorage Kalıcı Depolama, Yedekleme (JSON) ve Örnek Veri Modülü */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'seranot_data_v1';
  const SCHEMA_VERSION = 1;

  function createEmptyState() {
    return {
      version: SCHEMA_VERSION,
      vpdPrefs: {
        airTemp: '24',
        rh: '55',
        leafOffset: '-2',
        stage: 'vejetatif'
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

    if (raw.vpdPrefs && typeof raw.vpdPrefs === 'object') {
      base.vpdPrefs = {
        airTemp: String(raw.vpdPrefs.airTemp ?? base.vpdPrefs.airTemp),
        rh: String(raw.vpdPrefs.rh ?? base.vpdPrefs.rh),
        leafOffset: String(raw.vpdPrefs.leafOffset ?? base.vpdPrefs.leafOffset),
        stage: ['fide', 'vejetatif', 'meyve'].includes(raw.vpdPrefs.stage) ? raw.vpdPrefs.stage : 'vejetatif'
      };
    }

    if (Array.isArray(raw.ecRecords)) {
      base.ecRecords = raw.ecRecords
        .filter((r) => r && typeof r === 'object' && r.timestamp && Number.isFinite(Number(r.waterInL)) && Number.isFinite(Number(r.drainEc)))
        .map((r) => ({
          id: String(r.id || generateId('ec')),
          timestamp: String(r.timestamp),
          location: String(r.location || 'Genel').trim().slice(0, 80),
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
      const validCats = ['Hastalık/Zararlı', 'İklim', 'Sulama', 'Bakım'];
      base.notes = raw.notes
        .filter((n) => n && typeof n === 'object' && n.timestamp && n.description)
        .map((n) => ({
          id: String(n.id || generateId('nt')),
          timestamp: String(n.timestamp),
          category: validCats.includes(n.category) ? n.category : 'Bakım',
          location: String(n.location || 'Genel').trim().slice(0, 80),
          description: String(n.description).trim().slice(0, 800),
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
    const payload = {
      app: 'SeraNot',
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      vpdPrefs: state.vpdPrefs,
      settings: state.settings,
      ecRecords: state.ecRecords,
      notes: state.notes
    };
    return JSON.stringify(payload, null, 2);
  }

  function parseImportedJson(jsonText, currentState) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Geçersiz JSON dosyası.');
    }
    if (!Array.isArray(parsed.ecRecords) && !Array.isArray(parsed.notes)) {
      throw new Error('Dosyada EC/pH veya gözlem kaydı bulunamadı.');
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
          location: 'Tünel 1 - Sıra 3',
          waterInL: 4.0,
          ecIn: 2.60,
          phIn: 5.75,
          drainL: 0.95,
          drainEc: 3.45,
          drainPh: 6.10,
          note: 'Sabah ilk drenaj kontrolü'
        },
        {
          id: 'demo_ec_2',
          timestamp: fmt(now - 20 * h),
          location: 'Tünel 1 - Sıra 3',
          waterInL: 4.5,
          ecIn: 2.65,
          phIn: 5.80,
          drainL: 1.20,
          drainEc: 3.80,
          drainPh: 6.05,
          note: 'Öğle güneşlenmesi sonrası'
        },
        {
          id: 'demo_ec_3',
          timestamp: fmt(now - 4 * h),
          location: 'Tünel 2 - Sıra 1',
          waterInL: 4.2,
          ecIn: 2.70,
          phIn: 5.70,
          drainL: 0.55,
          drainEc: 4.65,
          drainPh: 6.25,
          note: 'Drenaj düşük kaldı, sıra sonu kontrol edilecek'
        },
        {
          id: 'demo_ec_4',
          timestamp: fmt(now - 1 * h),
          location: 'Tünel 2 - Sıra 1',
          waterInL: 4.8,
          ecIn: 2.55,
          phIn: 5.72,
          drainL: 1.35,
          drainEc: 4.25,
          drainPh: 6.15,
          note: 'Ek yıkama sulaması sonrası iyileşme'
        }
      ],
      notes: [
        {
          id: 'demo_nt_1',
          timestamp: fmt(now - 24 * h),
          category: 'Bakım',
          location: 'Tünel 1 - Sıra 1–4',
          description: 'Koltuk alma ve ipe sarma işlemleri tamamlandı. Tepe sürgünleri sağlıklı.',
          urgent: false
        },
        {
          id: 'demo_nt_2',
          timestamp: fmt(now - 18 * h),
          category: 'Hastalık/Zararlı',
          location: 'Tünel 1 - Sıra 7',
          description: 'Sarı yapışkan tuzakta 6 adet beyazsinek görüldü. Alt yaprak kontrolü yapıldı.',
          urgent: true
        },
        {
          id: 'demo_nt_3',
          timestamp: fmt(now - 3.5 * h),
          category: 'Sulama',
          location: 'Tünel 2 - Sıra 1',
          description: 'Sıra sonundaki 3 adet damlatıcıda kireçlenme/tıkanıklık tespit edildi, temizlendi.',
          urgent: true
        },
        {
          id: 'demo_nt_4',
          timestamp: fmt(now - 0.5 * h),
          category: 'İklim',
          location: 'Tünel 1 - Orta',
          description: 'Öğleden sonra nem %50 altına indi, çatı havalandırması %40 seviyesine çekildi.',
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
