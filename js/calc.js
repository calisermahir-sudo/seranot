/* SeraNot — Tarımsal Hesaplama, Doğrulama, CSV ve Staj Özeti Modülü */
(function (global) {
  'use strict';

  const VPD_STAGES = {
    fide: {
      id: 'fide',
      label: 'Fide',
      rangeLabel: '0,40 – 0,80 kPa',
      idealMin: 0.40,
      idealMax: 0.80,
      warnLow: 0.25,
      warnHigh: 1.10,
      maxScale: 1.80,
      lowWarnTip: 'Hava biraz nemli. Havalandırmayı hafif artırarak terlemeyi destekleyin.',
      lowDangerTip: 'Yoğuşma ve gövde çürüklüğü riski! Isıtma + havalandırma ile nemi düşürün.',
      highWarnTip: 'Fide için hava hafif kuru. Sislemeyi veya gölgelemeyi kontrol edin.',
      highDangerTip: 'Genç kökler hızla su kaybedebilir! Sisleme/nemlendirme yapın, gölge çekin.',
      idealTip: 'Fide kök gelişimi ve dengeli yaprak büyümesi için ideal aralık.'
    },
    vejetatif: {
      id: 'vejetatif',
      label: 'Vejetatif',
      rangeLabel: '0,80 – 1,10 kPa',
      idealMin: 0.80,
      idealMax: 1.10,
      warnLow: 0.50,
      warnHigh: 1.40,
      maxScale: 2.20,
      lowWarnTip: 'Terleme yavaşlıyor. Yapraklar yumuşayabilir; havalandırmayı kademeli açın.',
      lowDangerTip: 'Botrytis (kurşuni küf) ve mantar riski yüksek! Nemi düşürün ve hava sirkülasyonunu artırın.',
      highWarnTip: 'Hava kuru tarafa kayıyor. Kalsiyum alımı ve stoma dengesini takip edin.',
      highDangerTip: 'Stoma kapanması ve su stresi riski! Gölgeleme/sisleme yapıp sulama sıklığını kontrol edin.',
      idealTip: 'Kuvvetli gövde, yaprak gelişimi ve düzenli besin alımı için ideal aralık.'
    },
    meyve: {
      id: 'meyve',
      label: 'Çiçek / Meyve',
      rangeLabel: '1,00 – 1,35 kPa',
      idealMin: 1.00,
      idealMax: 1.35,
      warnLow: 0.70,
      warnHigh: 1.65,
      maxScale: 2.40,
      lowWarnTip: 'Polen yapışması ve döllenme düşüşü riski. Havalandırmayı artırın.',
      lowDangerTip: 'Yüksek nem! Kurşuni küf (Botrytis) ve meyve hastalık riski kritik.',
      highWarnTip: 'Hava kuru tarafa kayıyor. Öğle saatlerinde çiçek burnu çürüklüğünü (Ca) izleyin.',
      highDangerTip: 'Aşırı kuruluk! Stoma kapanması, çiçek burnu çürüklüğü ve çatlama riski.',
      idealTip: 'Sağlıklı döllenme, meyveye kalsiyum taşınımı ve kalite için ideal aralık.'
    }
  };

  const NOTE_CATEGORIES = [
    {
      id: 'Hastalık/Zararlı',
      short: 'Hastalık / Zararlı',
      cssClass: 'cat-pest',
      tags: ['Beyazsinek', 'Tuta absoluta', 'Yaprak biti', 'Kırmızı örümcek', 'Kurşuni küf', 'Külleme', 'Çiçek burnu çürüklüğü']
    },
    {
      id: 'İklim',
      short: 'İklim',
      cssClass: 'cat-climate',
      tags: ['Yüksek nem', 'Düşük nem', 'Sıcaklık pik', 'Çatı havalandırma', 'Isıtma arızası', 'Gölge perdesi', 'Yoğuşma']
    },
    {
      id: 'Sulama',
      short: 'Sulama',
      cssClass: 'cat-irrigation',
      tags: ['Tıkanık damlatıcı', 'Düşük drenaj', 'Yüksek EC', 'pH sapması', 'Basınç düşüşü', 'Pompa arızası', 'Yıkama sulaması']
    },
    {
      id: 'Bakım',
      short: 'Bakım',
      cssClass: 'cat-maintenance',
      tags: ['Koltuk alma', 'İpe sarma', 'Alt yaprak alma', 'Meyve seyreltme', 'Bombus kontrolü', 'Kokopit kontrolü', 'Kalibrasyon']
    }
  ];

  /**
   * Türkçe veya İngilizce ondalık ayracı (, veya .) kabul eden sayı çözümleyici.
   */
  function parseLocaleNumber(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : NaN;
    }
    if (value === null || value === undefined) return NaN;
    const cleaned = String(value).trim().replace(/\s+/g, '').replace(',', '.');
    if (cleaned === '' || cleaned === '-' || cleaned === '+' || cleaned === '.') return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function formatTr(value, decimals) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '—';
    const factor = Math.pow(10, decimals);
    const rounded = Math.round((value + (value >= 0 ? 1e-9 : -1e-9)) * factor) / factor;
    return rounded.toFixed(decimals).replace('.', ',');
  }

  function formatSignedTr(value, decimals) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '—';
    const fixed = Math.abs(value).toFixed(decimals).replace('.', ',');
    if (Math.abs(value) < Math.pow(10, -decimals) / 2) {
      return '0,' + '0'.repeat(decimals);
    }
    return (value > 0 ? '+' : '−') + fixed;
  }

  function formatCsvNum(value, decimals, delimiter) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    const s = value.toFixed(decimals);
    return delimiter === ';' ? s.replace('.', ',') : s;
  }

  /** Tetens doygun buhar basıncı (kPa) */
  function saturationVaporPressure(tempC) {
    return 0.61078 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  }

  /** Magnus çiğ noktası (°C) */
  function dewPointC(tempC, rhPct) {
    const safeRh = Math.max(1, Math.min(100, rhPct));
    const gamma = Math.log(safeRh / 100) + (17.27 * tempC) / (237.3 + tempC);
    return (237.3 * gamma) / (17.27 - gamma);
  }

  /**
   * Yaprak-hava VPD hesabı ve domates için durum sınıflandırması.
   */
  function calculateVpd(airTempC, rhPct, leafOffsetC, stageId) {
    const stage = VPD_STAGES[stageId] || VPD_STAGES.vejetatif;
    if (!Number.isFinite(airTempC) || !Number.isFinite(rhPct) || !Number.isFinite(leafOffsetC)) {
      return null;
    }
    if (airTempC < -10 || airTempC > 60 || rhPct <= 0 || rhPct > 100 || leafOffsetC < -15 || leafOffsetC > 15) {
      return { error: 'Lütfen geçerli aralıkta değerler girin (Sıcaklık: −10..60 °C, Nem: %1..100, Ofset: −15..+15 °C).' };
    }

    const leafTempC = airTempC + leafOffsetC;
    const svpAir = saturationVaporPressure(airTempC);
    const avpAir = svpAir * (rhPct / 100);
    const svpLeaf = saturationVaporPressure(leafTempC);
    const rawLeafVpd = svpLeaf - avpAir;
    const vpd = Math.max(0, rawLeafVpd);
    const airVpd = Math.max(0, svpAir - avpAir);
    const dewPoint = dewPointC(airTempC, rhPct);
    const condensation = rawLeafVpd <= 0 || leafTempC <= dewPoint;

    let status = 'ideal';
    let badge = 'İDEAL';
    let headline = 'İdeal Aralıkta';
    let tip = stage.idealTip;

    if (condensation || vpd < stage.warnLow) {
      status = 'danger';
      badge = 'TEHLİKE';
      headline = condensation ? 'Çiğlenme / Yoğuşma Riski!' : 'Çok Düşük VPD';
      tip = condensation
        ? `Yaprak sıcaklığı (${formatTr(leafTempC, 1)} °C) çiğ noktasına (${formatTr(dewPoint, 1)} °C) ulaştı veya altına indi. Kurşuni küf riskine karşı ısıtma ve havalandırmayı hemen kontrol edin.`
        : stage.lowDangerTip;
    } else if (vpd > stage.warnHigh) {
      status = 'danger';
      badge = 'TEHLİKE';
      headline = 'Çok Yüksek VPD';
      tip = stage.highDangerTip;
    } else if (vpd < stage.idealMin) {
      status = 'warning';
      badge = 'UYARI';
      headline = 'Düşük VPD';
      tip = stage.lowWarnTip;
    } else if (vpd > stage.idealMax) {
      status = 'warning';
      badge = 'UYARI';
      headline = 'Yüksek VPD';
      tip = stage.highWarnTip;
    }

    const markerPct = Math.max(0, Math.min(100, (vpd / stage.maxScale) * 100));

    return {
      airTempC,
      rhPct,
      leafOffsetC,
      leafTempC,
      svpAir,
      avpAir,
      svpLeaf,
      airVpd,
      vpd,
      rawLeafVpd,
      dewPoint,
      condensation,
      stage,
      status,
      badge,
      headline,
      tip,
      markerPct
    };
  }

  /**
   * EC/pH & drenaj kayıtlarını kronolojik sıraya göre zenginleştirir:
   * - drenaj yüzdesi (%)
   * - ΔEC (drenaj EC - verilen EC)
   * - Bir önceki kayıtla EC farkı (drenaj EC farkı ve verilen EC farkı)
   */
  function enrichEcRecords(records) {
    const sortedAsc = [...records].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    let prev = null;

    return sortedAsc.map((rec) => {
      const drainPct = rec.waterInL > 0 ? (rec.drainL / rec.waterInL) * 100 : null;
      const ecDeltaInOut = Number.isFinite(rec.drainEc) && Number.isFinite(rec.ecIn)
        ? rec.drainEc - rec.ecIn
        : null;
      const prevDrainEcDiff = prev && Number.isFinite(rec.drainEc) && Number.isFinite(prev.drainEc)
        ? rec.drainEc - prev.drainEc
        : null;
      const prevInEcDiff = prev && Number.isFinite(rec.ecIn) && Number.isFinite(prev.ecIn)
        ? rec.ecIn - prev.ecIn
        : null;

      let drainStatus = 'unknown';
      if (drainPct !== null) {
        if (drainPct >= 20 && drainPct <= 30) drainStatus = 'ideal';
        else if (drainPct >= 15 && drainPct <= 35) drainStatus = 'warning';
        else drainStatus = 'danger';
      }

      let ecStatus = 'ideal';
      if (rec.drainEc > 5.0 || (ecDeltaInOut !== null && ecDeltaInOut > 1.8)) ecStatus = 'danger';
      else if (rec.drainEc > 4.5 || (ecDeltaInOut !== null && (ecDeltaInOut > 1.5 || ecDeltaInOut < 0.2))) ecStatus = 'warning';

      let phWarn = false;
      if (rec.phIn < 5.5 || rec.phIn > 6.0 || rec.drainPh < 5.5 || rec.drainPh > 6.5) {
        phWarn = true;
      }

      const enriched = {
        ...rec,
        drainPct,
        ecDeltaInOut,
        prevDrainEcDiff,
        prevInEcDiff,
        prevRecordLocation: prev ? prev.location : null,
        prevRecordTime: prev ? prev.timestamp : null,
        drainStatus,
        ecStatus,
        phWarn
      };
      prev = rec;
      return enriched;
    });
  }

  function toLocalInputValue(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatDateTimeTr(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function formatTimeTr(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateShortTr(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function filterByPeriod(items, period) {
    if (period === 'all') return items;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (period === 'today') {
      return items.filter((item) => new Date(item.timestamp).getTime() >= startOfToday);
    }
    if (period === 'week') {
      const start = startOfToday - 6 * 24 * 60 * 60 * 1000;
      return items.filter((item) => new Date(item.timestamp).getTime() >= start);
    }
    return items;
  }

  function csvCell(val, delimiter) {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  /**
   * Birleşik kronolojik CSV (UTF-8 BOM ile Excel TR uyumlu)
   */
  function buildCombinedCsv(enrichedEc, notes, delimiter) {
    const d = delimiter === ';' ? ';' : ',';
    const headers = [
      'Tür',
      'Tarih / Saat',
      'Konum / Sıra',
      'Verilen Su (L)',
      'Verilen EC (mS/cm)',
      'Verilen pH',
      'Drenaj (L)',
      'Drenaj (%)',
      'Drenaj EC (mS/cm)',
      'Drenaj pH',
      'Giriş-Drenaj ΔEC',
      'Öncekiyle Drenaj ΔEC',
      'Kategori',
      'Acil',
      'Açıklama'
    ];

    const merged = [
      ...enrichedEc.map((r) => ({ kind: 'EC/pH', timestamp: r.timestamp, data: r })),
      ...notes.map((n) => ({ kind: 'Gözlem', timestamp: n.timestamp, data: n }))
    ].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const lines = [headers.map((h) => csvCell(h, d)).join(d)];

    for (const item of merged) {
      if (item.kind === 'EC/pH') {
        const r = item.data;
        lines.push([
          'EC/pH & Drenaj',
          formatDateTimeTr(r.timestamp),
          r.location,
          formatCsvNum(r.waterInL, 2, d),
          formatCsvNum(r.ecIn, 2, d),
          formatCsvNum(r.phIn, 2, d),
          formatCsvNum(r.drainL, 2, d),
          r.drainPct !== null ? formatCsvNum(r.drainPct, 1, d) : '',
          formatCsvNum(r.drainEc, 2, d),
          formatCsvNum(r.drainPh, 2, d),
          r.ecDeltaInOut !== null ? formatCsvNum(r.ecDeltaInOut, 2, d) : '',
          r.prevDrainEcDiff !== null ? formatCsvNum(r.prevDrainEcDiff, 2, d) : '',
          '',
          '',
          r.note || ''
        ].map((v) => csvCell(v, d)).join(d));
      } else {
        const n = item.data;
        lines.push([
          'Gözlem Notu',
          formatDateTimeTr(n.timestamp),
          n.location,
          '', '', '', '', '', '', '', '', '',
          n.category,
          n.urgent ? 'Evet' : 'Hayır',
          n.description
        ].map((v) => csvCell(v, d)).join(d));
      }
    }

    return '\uFEFF' + lines.join('\r\n');
  }

  /**
   * Staj defterine kopyalanmaya uygun sade, düzenli Türkçe metin özeti.
   */
  function buildInternshipSummary(enrichedEc, notes, periodLabel) {
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const lines = [];

    lines.push(`AKILLI SERA (TOPRAKSIZ DOMATES) STAJ GÜNLÜĞÜ ÖZETİ`);
    lines.push(`Dönem: ${periodLabel} | Oluşturulma: ${formatDateTimeTr(new Date().toISOString())}`);
    lines.push(`--------------------------------`);

    if (enrichedEc.length === 0 && notes.length === 0) {
      lines.push(`Bu dönem için kayıtlı ölçüm veya gözlem bulunmamaktadır.`);
      return lines.join('\n');
    }

    lines.push(`1. GENEL ÖZET`);
    lines.push(`• EC/pH & Drenaj ölçüm sayısı: ${enrichedEc.length}`);
    lines.push(`• Gözlem notu sayısı: ${notes.length}`);

    if (enrichedEc.length > 0) {
      const drainPcts = enrichedEc.map((r) => r.drainPct).filter((v) => Number.isFinite(v));
      const avgInEc = avg(enrichedEc.map((r) => r.ecIn));
      const avgDrainEc = avg(enrichedEc.map((r) => r.drainEc));
      const avgInPh = avg(enrichedEc.map((r) => r.phIn));
      const avgDrainPh = avg(enrichedEc.map((r) => r.drainPh));
      const avgDrainPct = avg(drainPcts);
      const totalInL = enrichedEc.reduce((s, r) => s + r.waterInL, 0);
      const totalDrainL = enrichedEc.reduce((s, r) => s + r.drainL, 0);
      const minDrain = Math.min(...drainPcts);
      const maxDrain = Math.max(...drainPcts);

      lines.push('');
      lines.push(`2. SULAMA, EC/pH VE DRENAJ BULGULARI`);
      lines.push(`• Toplam verilen / drenaj suyu: ${formatTr(totalInL, 2)} L / ${formatTr(totalDrainL, 2)} L`);
      lines.push(`• Ortalama drenaj oranı: %${formatTr(avgDrainPct, 1)} (Min: %${formatTr(minDrain, 1)} – Maks: %${formatTr(maxDrain, 1)})`);
      lines.push(`• Ortalama verilen EC / pH: ${formatTr(avgInEc, 2)} mS/cm / pH ${formatTr(avgInPh, 2)}`);
      lines.push(`• Ortalama drenaj EC / pH: ${formatTr(avgDrainEc, 2)} mS/cm / pH ${formatTr(avgDrainPh, 2)}`);
      lines.push(`• Ortalama EC farkı (Drenaj − Giriş): ${formatSignedTr(avgDrainEc - avgInEc, 2)} mS/cm`);

      if (enrichedEc.length >= 2) {
        const first = enrichedEc[0];
        const last = enrichedEc[enrichedEc.length - 1];
        lines.push(`• Dönem içi drenaj EC değişimi: ${formatTr(first.drainEc, 2)} → ${formatTr(last.drainEc, 2)} mS/cm (${formatSignedTr(last.drainEc - first.drainEc, 2)})`);
      }

      lines.push('');
      lines.push(`Ölçüm Detayları:`);
      for (const r of enrichedEc) {
        const diffPart = r.prevDrainEcDiff !== null ? ` | Önceki ΔEC: ${formatSignedTr(r.prevDrainEcDiff, 2)}` : '';
        lines.push(
          `- ${formatDateTimeTr(r.timestamp)} | ${r.location}: Verilen ${formatTr(r.waterInL, 2)} L (EC ${formatTr(r.ecIn, 2)}, pH ${formatTr(r.phIn, 2)}) → Drenaj ${formatTr(r.drainL, 2)} L (%${formatTr(r.drainPct, 1)}, EC ${formatTr(r.drainEc, 2)}, pH ${formatTr(r.drainPh, 2)})${diffPart}`
        );
      }
    }

    if (notes.length > 0) {
      const sortedNotes = [...notes].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const counts = {};
      for (const n of sortedNotes) {
        counts[n.category] = (counts[n.category] || 0) + 1;
      }
      const urgentCount = sortedNotes.filter((n) => n.urgent).length;
      const distText = Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(', ');

      lines.push('');
      lines.push(`3. SERA GÖZLEMLERİ VE YAPILAN İŞLEMLER`);
      lines.push(`• Kategori dağılımı: ${distText}${urgentCount > 0 ? ` (Acil/Takip gerekli: ${urgentCount})` : ''}`);
      for (const n of sortedNotes) {
        const urgentTag = n.urgent ? ' [ACİL]' : '';
        lines.push(`- ${formatDateTimeTr(n.timestamp)} | ${n.category}${urgentTag} (${n.location}): ${n.description}`);
      }
    }

    return lines.join('\n');
  }

  global.SeraCalc = {
    VPD_STAGES,
    NOTE_CATEGORIES,
    parseLocaleNumber,
    formatTr,
    formatSignedTr,
    saturationVaporPressure,
    dewPointC,
    calculateVpd,
    enrichEcRecords,
    toLocalInputValue,
    formatDateTimeTr,
    formatTimeTr,
    formatDateShortTr,
    filterByPeriod,
    buildCombinedCsv,
    buildInternshipSummary
  };
})(window);
