/* SeraNot — Sultan Sera Uyumlu Tarımsal & Mühendislik Hesaplama Modülü */
(function (global) {
  'use strict';

  /* ===================== 1. VPD & DÖNEMLER ===================== */
  const VPD_STAGES = {
    fide: {
      id: 'fide',
      label: 'Fide / Kökl.',
      rangeLabel: '0,30 – 0,60 kPa',
      idealMin: 0.30,
      idealMax: 0.60,
      warnLow: 0.20,
      warnHigh: 0.80,
      maxScale: 1.60,
      lowWarnTip: 'Çiy noktasına yaklaşılıyor. Genç bitkilerde gövde çürüklüğüne karşı hava sirkülasyonunu artırın.',
      lowDangerTip: 'Yoğuşma ve Botrytis (kurşuni küf) riski! Isıtma + havalandırma ile nemi düşürün.',
      highWarnTip: 'Fide için hava hafif kuru (üst tolerans 0,80 kPa). Sisleme veya gölge perdesini kontrol edin.',
      highDangerTip: 'Genç kökler hızla su kaybedebilir! Sisleme/nemlendirme yapıp gölge çekin.',
      idealTip: 'Nazik transpirasyon; fide, genç bitki ve köklendirme için ideal aralık.'
    },
    vejetatif: {
      id: 'vejetatif',
      label: 'Vejetatif',
      rangeLabel: '0,80 – 1,00 kPa',
      idealMin: 0.80,
      idealMax: 1.00,
      warnLow: 0.30,
      warnHigh: 1.50,
      maxScale: 2.40,
      lowWarnTip: 'Yaklaşık %75+ nem; transpirasyon yavaşlıyor. Havalandırmayı kademeli açın.',
      lowDangerTip: 'Çok düşük VPD (<0,30 kPa)! Yoğuşma ve Botrytis riski kritik düzeyde.',
      highWarnTip: 'Hava kuru tarafa kayıyor. Yaprak alanı gelişimi ve Ca taşınımını izleyin.',
      highDangerTip: 'Aşırı kuruluk (>1,50 kPa)! Stoma kapanması, fotosentez yavaşlaması ve Ca düşüşü riski.',
      idealTip: 'Yaklaşık %65–75 RH; dengeli yaprak alanı gelişimi için ideal aralık.'
    },
    meyve: {
      id: 'meyve',
      label: 'Çiçek / Meyve',
      rangeLabel: '0,80 – 1,20 kPa',
      idealMin: 0.80,
      idealMax: 1.20,
      warnLow: 0.30,
      warnHigh: 1.50,
      maxScale: 2.60,
      lowWarnTip: 'Polen yapışması ve düşük transpirasyon riski. Havalandırmayı kademeli artırın.',
      lowDangerTip: 'Çok düşük VPD (<0,30 kPa)! Yoğuşma ve kurşuni küf (Botrytis) riski kritik.',
      highWarnTip: 'Üst sınıra (1,50 kPa) yaklaşılıyor. Öğle saatlerinde çiçek burnu çürüklüğünü (Ca) takip edin.',
      highDangerTip: 'Stoma kapanması ve Ca taşınım düşüşü! (>1,50 kPa)',
      idealTip: 'Yaklaşık %50–75 RH; güçlü transpirasyon, CO₂ alımı ve meyve tutumu için ideal.'
    }
  };

  /* ===================== 2. TOPRAKSIZ TARIM ORTAMLARI (SUBSTRAT) ===================== */
  const SUBSTRATES = {
    kokopit: {
      id: 'kokopit',
      name: 'Kokopit',
      fullName: 'Kokopit (Hindistan Cevizi Torfu)',
      cec: 'Yüksek KDK / Tamponlama',
      waterCap: 'Yüksek su tutma',
      isNoMedium: false,
      phInMin: 5.5, phInMax: 6.0,
      phDrainMin: 5.5, phDrainMax: 6.5,
      ecDeltaWarn: 1.5, ecDeltaDanger: 1.8,
      drainEcMax: 4.5, drainEcDanger: 5.0,
      seasons: {
        kis: { min: 10, max: 20, label: 'Kış / Bulutlu' },
        bahar: { min: 20, max: 30, label: 'Bahar / Normal' },
        yaz: { min: 30, max: 40, label: 'Yaz / Yüksek Işınım' }
      },
      note: 'Yüksek su ve katyon tutma kapasitesine sahiptir. Tamponlanmamış kokopit Ca/Mg bağlayıp Na/K salabilir; pH sapmalarına dikkat edin.'
    },
    tasyunu: {
      id: 'tasyunu',
      name: 'Taşyünü',
      fullName: 'Taşyünü (Rockwool)',
      cec: 'İnert (KDK ≈ 0)',
      waterCap: 'Orta (hızlı tepki)',
      isNoMedium: false,
      phInMin: 5.4, phInMax: 5.9,
      phDrainMin: 5.5, phDrainMax: 6.4,
      ecDeltaWarn: 1.3, ecDeltaDanger: 1.7,
      drainEcMax: 4.5, drainEcDanger: 5.0,
      seasons: {
        kis: { min: 12, max: 20, label: 'Kış / Bulutlu' },
        bahar: { min: 20, max: 30, label: 'Bahar / Normal' },
        yaz: { min: 25, max: 38, label: 'Yaz / Yüksek Işınım' }
      },
      note: 'Kimyasal olarak inerttir; verilen EC ve pH değişimlerine çok hızlı tepki verir. Yeni bloklar başlangıçta hafif alkali olabilir.'
    },
    perlit: {
      id: 'perlit',
      name: 'Perlit',
      fullName: 'Perlit (Genleşmiş Volkanik)',
      cec: 'Çok düşük / İnert',
      waterCap: 'Orta-düşük (iyi havalanma)',
      isNoMedium: false,
      phInMin: 5.5, phInMax: 6.0,
      phDrainMin: 5.5, phDrainMax: 6.5,
      ecDeltaWarn: 1.4, ecDeltaDanger: 1.8,
      drainEcMax: 4.5, drainEcDanger: 5.0,
      seasons: {
        kis: { min: 12, max: 20, label: 'Kış / Bulutlu' },
        bahar: { min: 20, max: 30, label: 'Bahar / Normal' },
        yaz: { min: 28, max: 40, label: 'Yaz / Yüksek Işınım' }
      },
      note: 'Yüksek havalanma sağlar, hafiftir ve pH nötre yakındır. Su rezervi sınırlı olduğundan daha sık ve kısa darbeli (pulse) sulama ister.'
    },
    pomza: {
      id: 'pomza',
      name: 'Pomza / Tüf',
      fullName: 'Pomza / Volkanik Tüf',
      cec: 'Düşük-orta KDK',
      waterCap: 'Orta (yüksek drenaj)',
      isNoMedium: false,
      phInMin: 5.5, phInMax: 6.0,
      phDrainMin: 5.5, phDrainMax: 6.6,
      ecDeltaWarn: 1.5, ecDeltaDanger: 1.9,
      drainEcMax: 4.5, drainEcDanger: 5.0,
      seasons: {
        kis: { min: 10, max: 20, label: 'Kış / Bulutlu' },
        bahar: { min: 20, max: 30, label: 'Bahar / Normal' },
        yaz: { min: 30, max: 40, label: 'Yaz / Yüksek Işınım' }
      },
      note: 'Yerli ve uzun ömürlü doğal mineraldir. Tuz yıkaması kolaydır; yüksek sıcaklıklarda kuruma hızına dikkat edilmelidir.'
    },
    leca: {
      id: 'leca',
      name: 'Genleşmiş Kil',
      fullName: 'Genleşmiş Kil (LECA)',
      cec: 'İnert (KDK ≈ 0)',
      waterCap: 'Düşük (maks. oksijen)',
      isNoMedium: false,
      phInMin: 5.5, phInMax: 6.0,
      phDrainMin: 5.5, phDrainMax: 6.5,
      ecDeltaWarn: 1.2, ecDeltaDanger: 1.6,
      drainEcMax: 4.2, drainEcDanger: 4.8,
      seasons: {
        kis: { min: 15, max: 25, label: 'Kış / Bulutlu' },
        bahar: { min: 25, max: 35, label: 'Bahar / Normal' },
        yaz: { min: 30, max: 45, label: 'Yaz / Yüksek Işınım' }
      },
      note: 'Su tutma kapasitesi düşüktür, kök oksijenlenmesi yüksektir. Sık aralıklı sulama ve elektrik/pompa kesinti güvenliği şarttır.'
    },
    nft: {
      id: 'nft',
      name: 'NFT / DWC',
      fullName: 'NFT / DWC (Su Kültürü)',
      cec: 'Ortam yok (su)',
      waterCap: 'Doğrudan çözelti',
      isNoMedium: true,
      phInMin: 5.5, phInMax: 6.0,
      phDrainMin: 5.5, phDrainMax: 6.3,
      ecDeltaWarn: 0.6, ecDeltaDanger: 1.0,
      drainEcMax: 4.0, drainEcDanger: 4.5,
      seasons: {
        kis: { min: 70, max: 100, label: 'Kış (Sirkülasyon %)' },
        bahar: { min: 70, max: 100, label: 'Bahar (Sirkülasyon %)' },
        yaz: { min: 65, max: 100, label: 'Yaz (Sirkülasyon %)' }
      },
      note: 'Substratsız su kültüründe slab drenaj % yerine sirkülasyon dönüşü, çözünmüş O₂, çözelti sıcaklığı ve dar EC/pH aralığı izlenir.'
    },
    ozel: {
      id: 'ozel',
      name: 'Özel Ortam',
      fullName: 'Özel Karışım / Ortam',
      cec: 'Kullanıcı tanımlı',
      waterCap: 'Kullanıcı tanımlı',
      isNoMedium: false,
      phInMin: 5.5, phInMax: 6.0,
      phDrainMin: 5.5, phDrainMax: 6.5,
      ecDeltaWarn: 1.5, ecDeltaDanger: 1.8,
      drainEcMax: 4.5, drainEcDanger: 5.0,
      seasons: {
        kis: { min: 10, max: 20, label: 'Kış / Bulutlu' },
        bahar: { min: 20, max: 30, label: 'Bahar / Normal' },
        yaz: { min: 30, max: 40, label: 'Yaz / Yüksek Işınım' }
      },
      note: 'Kendi substrat karışımınız (ör. %70 kokopit + %30 perlit veya pomza karışımı) için hedef aralıkları aşağıdan özelleştirebilirsiniz.'
    }
  };

  const SEASONS = {
    kis: { id: 'kis', label: 'Kış / Bulutlu' },
    bahar: { id: 'bahar', label: 'Bahar / Normal' },
    yaz: { id: 'yaz', label: 'Yaz / Yüksek Işınım' }
  };

  /* ===================== 3. SU SİSTEMİ & Na/Cl SINIRLARI ===================== */
  const WATER_SYSTEMS = {
    acik: {
      id: 'acik',
      label: 'Açık Sistem (Serbest Drenaj)',
      short: 'Açık Sistem',
      maxEc: 1.0,
      maxNa: 3.0,
      maxCl: 3.0,
      strictLess: true,
      note: 'Serbest drenajlı açık sistemde ham su EC < 1,0 mS/cm, Na⁺ < 3,0 ve Cl⁻ < 3,0 mmol/L hedeflenir.'
    },
    sinirli: {
      id: 'sinirli',
      label: 'Sınırlı Drenajlı Sistem',
      short: 'Sınırlı Drenaj',
      maxEc: 0.5,
      maxNa: 1.5,
      maxCl: 1.5,
      strictLess: true,
      note: 'Sınırlı drenajda ham su EC < 0,5 mS/cm, Na⁺ < 1,5 ve Cl⁻ < 1,5 mmol/L olmalıdır.'
    },
    kapali: {
      id: 'kapali',
      label: 'Kapalı Sistem (Resirkülasyon)',
      short: 'Kapalı Sistem',
      maxEc: null,
      maxNa: 0.7,
      maxCl: 0.9,
      strictLess: false,
      note: 'Domates resirkülasyon (kapalı) sisteminde ham su Na⁺ ≤ 0,7 ve Cl⁻ ≤ 0,9 mmol/L sınırı uygulanır.'
    }
  };

  /* ===================== 4. FERTİGASYON PRESETLERİ ===================== */
  const NUTRIENT_PRESETS = [
    { id: 'N', label: 'Azot (N)', fa: 14.01, tank: 'A / B', mode: 'element', hint: 'Örnek: 150 ppm × 100 / 1000 = 15 g/L (100× stok)' },
    { id: 'P', label: 'Fosfor (P)', fa: 30.97, tank: 'B Tankı', mode: 'element', hint: 'Fosfat Ca ile çökmemesi için B tankına konur.' },
    { id: 'K', label: 'Potasyum (K)', fa: 39.10, tank: 'B Tankı', mode: 'element', hint: 'KNO₃, KH₂PO₄ veya K₂SO₄ kaynaklı verilebilir.' },
    { id: 'Ca', label: 'Kalsiyum (Ca)', fa: 40.08, tank: 'A Tankı', mode: 'element', hint: 'Sülfat ve fosfat ile çökmemesi için kesinlikle A tankına konur.' },
    { id: 'Mg', label: 'Magnezyum (Mg)', fa: 24.31, tank: 'B Tankı', mode: 'element', hint: 'MgSO₄ genelde B tankına alınır.' },
    { id: 'S', label: 'Kükürt (S)', fa: 32.07, tank: 'B Tankı', mode: 'element', hint: 'Sülfat kaynakları A tankındaki Ca ile karıştırılmaz.' },
    { id: 'CaNO3', label: 'Kalsiyum Nitrat 5{Ca(NO₃)₂·2H₂O}·NH₄NO₃', fa: 1080.5, tank: 'A Tankı', mode: 'salt', hint: '1 mol gübre: 5 mol Ca, 11 mol NO₃⁻ ve 1 mol NH₄⁺ sağlar.' },
    { id: 'KNO3', label: 'Potasyum Nitrat (KNO₃)', fa: 101.1, tank: 'B Tankı', mode: 'salt', hint: 'Çoğunlukla B tankında çözülür.' },
    { id: 'KH2PO4', label: 'Monopotasyum Fosfat (KH₂PO₄)', fa: 136.1, tank: 'B Tankı', mode: 'salt', hint: 'Fosfat kaynağıdır; kesinlikle B tankına konur.' },
    { id: 'FeDTPA', label: 'Demir Şelatı (Fe-DTPA %6 Fe)', fa: 55.85, tank: 'A Tankı', mode: 'fe_dtpa', purity: 0.06, hint: '10 µmol/L Fe → ≈ 9,32 mg/L ürün (100× stokta ≈ 932 g/m³).' },
    { id: 'Borax', label: 'Borax (Na₂B₄O₇·10H₂O)', fa: 381.2, tank: 'B Tankı', mode: 'borax', atomsPerMol: 4, hint: '1 mol Borax 4 mol Bor içerir; 20 µmol/L B → 1,91 mg/L Borax.' },
    { id: 'custom', label: 'Özel FA', fa: 100.0, tank: 'Kontrol Edin', mode: 'element', hint: 'Formül ağırlığını (FA, g/mol) kendiniz girin.' }
  ];

  /* ===================== 5. ASİT PRESETLERİ ===================== */
  const ACID_PRESETS = {
    hno3_65: { id: 'hno3_65', label: 'Nitrik Asit (HNO₃ %65)', ew: 63.01, purity: 0.65, density: 1.40, nutrient: 'N', nutrientFa: 14.01 },
    hno3_67: { id: 'hno3_67', label: 'Nitrik Asit (HNO₃ %67)', ew: 63.01, purity: 0.67, density: 1.41, nutrient: 'N', nutrientFa: 14.01 },
    h3po4_85: { id: 'h3po4_85', label: 'Fosforik Asit (H₃PO₄ %85)', ew: 98.00, purity: 0.85, density: 1.69, nutrient: 'P', nutrientFa: 30.97 },
    custom: { id: 'custom', label: 'Özel Asit', ew: 63.01, purity: 0.65, density: 1.40, nutrient: '', nutrientFa: 0 }
  };

  /* ===================== 6. GÖZLEM KATEGORİLERİ ===================== */
  const NOTE_CATEGORIES = [
    {
      id: 'Hastalık/Zararlı',
      short: 'Hastalık',
      cssClass: 'cat-pest',
      tags: ['Biyolojik mücadele', 'Sıfır kalıntı kontrol', 'Beyazsinek', 'Tuta absoluta', 'Kırmızı örümcek', 'Kurşuni küf', 'Çiçek burnu çürüklüğü']
    },
    {
      id: 'İklim',
      short: 'İklim',
      cssClass: 'cat-climate',
      tags: ['12 periyot stratejisi', 'Gün batımı sıcaklığı', 'Plant empowerment', 'Yoğuşma riski', 'Yüksek VPD', 'Çatı havalandırma', 'Gölge perdesi']
    },
    {
      id: 'Sulama',
      short: 'Sulama',
      cssClass: 'cat-irrigation',
      tags: ['Radyasyon pulse', 'Tıkanık damlatıcı', 'CU testi', 'A–B stok tankı', 'Na⁺/Cl⁻ artışı', 'Asit nötralizasyon', 'Deşarj ayarı']
    },
    {
      id: 'Bakım',
      short: 'Bakım',
      cssClass: 'cat-maintenance',
      tags: ['Koltuk alma', 'İpe sarma', 'Alt yaprak alma', 'Substrat kontrolü', 'Dezenfeksiyon', '25 gün ara bakım', 'İşçilik planı']
    },
    {
      id: 'Kalite/Hasat',
      short: 'Kalite',
      cssClass: 'cat-quality',
      tags: ['Bombus kontrolü', 'Brix ölçümü', 'Titre edilebilir asitlik', 'Salkım renk', 'Et kalınlığı', 'Raf ömrü', 'Hasat verim']
    },
    {
      id: 'Tesis/Enerji',
      short: 'Tesis',
      cssClass: 'cat-facility',
      tags: ['Dora-2 jeotermal', 'Giriş–dönüş sıcaklığı', 'Isı eşanjörü', 'Otomasyon kontrolü', 'RO / UV hattı', 'Paketleme', 'Sıfır atık']
    }
  ];

  /* ===================== YARDIMCILAR ===================== */
  function parseLocaleNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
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
    const factor = Math.pow(10, decimals);
    const rounded = Math.round((value + (value >= 0 ? 1e-9 : -1e-9)) * factor) / factor;
    if (Math.abs(rounded) < Math.pow(10, -decimals) / 2) {
      return '0,' + '0'.repeat(decimals);
    }
    return (rounded > 0 ? '+' : '−') + Math.abs(rounded).toFixed(decimals).replace('.', ',');
  }

  function formatCsvNum(value, decimals, delimiter) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    const factor = Math.pow(10, decimals);
    const rounded = Math.round((value + (value >= 0 ? 1e-9 : -1e-9)) * factor) / factor;
    const s = rounded.toFixed(decimals);
    return delimiter === ';' ? s.replace('.', ',') : s;
  }

  function getActiveSubstrateConfig(facility) {
    const id = facility && SUBSTRATES[facility.substrate] ? facility.substrate : 'kokopit';
    const base = SUBSTRATES[id];
    const seasonId = facility && SEASONS[facility.season] ? facility.season : 'bahar';

    if (id === 'ozel' && facility && facility.customSubstrate) {
      const c = facility.customSubstrate;
      const dMin = Number.isFinite(Number(c.drainMin)) ? Number(c.drainMin) : 20;
      const dMax = Number.isFinite(Number(c.drainMax)) ? Number(c.drainMax) : 30;
      const ecDelta = Number.isFinite(Number(c.ecDeltaWarn)) ? Number(c.ecDeltaWarn) : 1.5;
      return {
        ...base,
        name: (c.name && c.name.trim()) ? c.name.trim() : 'Özel Ortam',
        fullName: (c.name && c.name.trim()) ? c.name.trim() : 'Özel Karışım / Ortam',
        phInMin: Number.isFinite(Number(c.phInMin)) ? Number(c.phInMin) : 5.5,
        phInMax: Number.isFinite(Number(c.phInMax)) ? Number(c.phInMax) : 6.0,
        phDrainMin: Number.isFinite(Number(c.phDrainMin)) ? Number(c.phDrainMin) : 5.5,
        phDrainMax: Number.isFinite(Number(c.phDrainMax)) ? Number(c.phDrainMax) : 6.5,
        ecDeltaWarn: ecDelta,
        ecDeltaDanger: ecDelta + 0.4,
        targetDrainMin: dMin,
        targetDrainMax: Math.max(dMin, dMax),
        seasonId,
        seasonLabel: SEASONS[seasonId].label
      };
    }

    const sRange = base.seasons[seasonId] || base.seasons.bahar;
    return {
      ...base,
      targetDrainMin: sRange.min,
      targetDrainMax: sRange.max,
      seasonId,
      seasonLabel: sRange.label
    };
  }

  /* ===================== VPD HESABI (FAO-56 Tetens 0.6108) ===================== */
  function saturationVaporPressure(tempC) {
    return 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  }

  function dewPointC(tempC, rhPct) {
    const safeRh = Math.max(1, Math.min(100, rhPct));
    const gamma = Math.log(safeRh / 100) + (17.27 * tempC) / (237.3 + tempC);
    return (237.3 * gamma) / (17.27 - gamma);
  }

  function calculateVpd(airTempC, rhPct, leafOffsetC, stageId) {
    const stage = VPD_STAGES[stageId] || VPD_STAGES.meyve;
    if (!Number.isFinite(airTempC) || !Number.isFinite(rhPct) || !Number.isFinite(leafOffsetC)) {
      return null;
    }
    if (airTempC < -10 || airTempC > 60 || rhPct <= 0 || rhPct > 100 || leafOffsetC < -15 || leafOffsetC > 15) {
      return { error: 'Lütfen geçerli aralık girin (Sıcaklık: −10..60 °C, Nem: %1..100, Ofset: −15..+15 °C).' };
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
    const tempDeltaFromOpt = airTempC - 26.0;

    let status = 'ideal';
    let badge = 'İDEAL';
    let headline = 'İdeal Aralıkta';
    let tip = stage.idealTip;

    if (condensation || vpd < stage.warnLow) {
      status = 'danger';
      badge = 'TEHLİKE';
      headline = condensation ? 'Yoğuşma / Çiğlenme Riski!' : 'Çok Düşük VPD';
      tip = condensation
        ? `Yaprak sıcaklığı (${formatTr(leafTempC, 1)} °C) çiğ noktasına (${formatTr(dewPoint, 1)} °C) indi. Botrytis riskine karşı ısıtma + havalandırmayı artırın.`
        : stage.lowDangerTip;
    } else if (vpd >= 2.20) {
      status = 'danger';
      badge = 'TEHLİKE';
      headline = 'Kritik Stres / Çatlama!';
      tip = 'VPD ≥ 2,20 kPa: şiddetli su stresi, stoma kapanması ve meyve çatlaması riski! Gölgeleme/sisleme ve sulama sıklığını acil kontrol edin.';
    } else if (vpd > stage.warnHigh) {
      status = 'danger';
      badge = 'TEHLİKE';
      headline = 'Aşırı Yüksek VPD';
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
      airTempC, rhPct, leafOffsetC, leafTempC,
      svpAir, avpAir, svpLeaf, airVpd, vpd, rawLeafVpd, dewPoint, condensation,
      tempDeltaFromOpt, stage, status, badge, headline, tip, markerPct
    };
  }

  /* ===================== EC/pH, KÜTLE DENGESİ & ORTAM BAZLI ANALİZ ===================== */
  function evaluateDrainStatus(drainPct, subCfg) {
    if (!Number.isFinite(drainPct)) return 'unknown';
    const min = subCfg.targetDrainMin;
    const max = subCfg.targetDrainMax;
    if (subCfg.isNoMedium) {
      if (drainPct >= min && drainPct <= 105) return 'ideal';
      if (drainPct >= min - 15) return 'warning';
      return 'danger';
    }
    if (drainPct >= min && drainPct <= max) return 'ideal';
    if (drainPct >= min - 5 && drainPct <= max + 5) return 'warning';
    return 'danger';
  }

  function enrichEcRecords(records, facility) {
    const activeCfg = getActiveSubstrateConfig(facility);
    const sortedAsc = [...records].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    let prev = null;

    return sortedAsc.map((rec) => {
      const recSubId = rec.substrateId && SUBSTRATES[rec.substrateId] ? rec.substrateId : activeCfg.id;
      const recSeason = rec.seasonId && SEASONS[rec.seasonId] ? rec.seasonId : activeCfg.seasonId;
      const subCfg = getActiveSubstrateConfig({
        substrate: recSubId,
        season: recSeason,
        customSubstrate: rec.customSubstrate || (facility && facility.customSubstrate)
      });

      const drainPct = rec.waterInL > 0 ? (rec.drainL / rec.waterInL) * 100 : null;
      const etL = Number.isFinite(rec.waterInL) && Number.isFinite(rec.drainL)
        ? rec.waterInL - rec.drainL
        : null;
      const ecDeltaInOut = Number.isFinite(rec.drainEc) && Number.isFinite(rec.ecIn)
        ? rec.drainEc - rec.ecIn
        : null;
      const prevDrainEcDiff = prev && Number.isFinite(rec.drainEc) && Number.isFinite(prev.drainEc)
        ? rec.drainEc - prev.drainEc
        : null;

      const drainStatus = evaluateDrainStatus(drainPct, subCfg);

      let ecStatus = 'ideal';
      if (rec.drainEc > subCfg.drainEcDanger || (ecDeltaInOut !== null && ecDeltaInOut > subCfg.ecDeltaDanger)) ecStatus = 'danger';
      else if (rec.drainEc > subCfg.drainEcMax || (ecDeltaInOut !== null && (ecDeltaInOut > subCfg.ecDeltaWarn || ecDeltaInOut < 0))) ecStatus = 'warning';

      const phWarn = rec.phIn < subCfg.phInMin || rec.phIn > subCfg.phInMax ||
        rec.drainPh < subCfg.phDrainMin || rec.drainPh > subCfg.phDrainMax;

      const lowDrainEcWarn = ecDeltaInOut !== null && ecDeltaInOut <= 0.1 && !subCfg.isNoMedium;

      const enriched = {
        ...rec,
        substrateId: recSubId,
        substrateLabel: rec.substrateLabel || subCfg.name,
        seasonId: recSeason,
        targetDrainMin: subCfg.targetDrainMin,
        targetDrainMax: subCfg.targetDrainMax,
        isNoMedium: subCfg.isNoMedium,
        drainPct,
        etL,
        ecDeltaInOut,
        prevDrainEcDiff,
        drainStatus,
        ecStatus,
        phWarn,
        lowDrainEcWarn
      };
      prev = rec;
      return enriched;
    });
  }

  /* ===================== A–B STOK TANKI & ENJEKTÖR ===================== */
  function calculateStock(presetId, inputMode, inputVal, customFa, factorK, tankL) {
    const preset = NUTRIENT_PRESETS.find((p) => p.id === presetId) || NUTRIENT_PRESETS[0];
    const fa = presetId === 'custom' ? customFa : preset.fa;
    const K = Number.isFinite(factorK) && factorK > 0 ? factorK : 100;
    const volL = Number.isFinite(tankL) && tankL > 0 ? tankL : 1000;

    if (!Number.isFinite(inputVal) || inputVal < 0 || !Number.isFinite(fa) || fa <= 0) return null;

    let targetPpm = 0;
    let targetMmol = 0;
    let productMgL = 0;
    let specialNote = preset.hint;

    if (preset.mode === 'fe_dtpa') {
      if (inputMode === 'umol') {
        targetMmol = inputVal / 1000;
        targetPpm = targetMmol * fa;
      } else if (inputMode === 'mmol') {
        targetMmol = inputVal;
        targetPpm = inputVal * fa; // mg Fe / L
      } else {
        targetPpm = inputVal;
        targetMmol = inputVal / fa;
      }
      productMgL = targetPpm / preset.purity; // mg Fe-DTPA / L
    } else if (preset.mode === 'borax') {
      // 1 mol Borax (381.2 g) = 4 mol B (4 × 10.81 = 43.24 g)
      const bAtomMass = 10.81;
      if (inputMode === 'umol') {
        targetMmol = inputVal / 1000; // mmol B / L
        targetPpm = targetMmol * bAtomMass;
        productMgL = (targetMmol / 4) * preset.fa;
      } else if (inputMode === 'mmol') {
        targetMmol = inputVal; // mmol B / L
        targetPpm = inputVal * bAtomMass;
        productMgL = (inputVal / 4) * preset.fa;
      } else {
        targetPpm = inputVal; // mg B / L
        targetMmol = inputVal / bAtomMass;
        productMgL = (targetMmol / 4) * preset.fa;
      }
    } else {
      if (inputMode === 'umol') {
        targetMmol = inputVal / 1000;
        targetPpm = targetMmol * fa;
      } else if (inputMode === 'mmol') {
        targetMmol = inputVal;
        targetPpm = inputVal * fa;
      } else {
        targetPpm = inputVal;
        targetMmol = inputVal / fa;
      }
      productMgL = targetPpm;
    }

    const stockGl = (productMgL * K) / 1000;
    const stockGm3 = stockGl * 1000;
    // Stok tankında element için: 1 mol/L'deki karşılık
    const totalTankG = stockGl * volL;
    const totalTankKg = totalTankG / 1000;

    return {
      preset,
      fa,
      targetMmol,
      targetPpm,
      productMgL,
      stockGl,
      stockGm3,
      totalTankG,
      totalTankKg,
      factorK: K,
      tankL: volL,
      specialNote
    };
  }

  function calculateInjector(flowQ_Lh, targetC_mgL, nutrientRatioPct, dilutionR, durationH) {
    if (!Number.isFinite(flowQ_Lh) || flowQ_Lh <= 0 ||
        !Number.isFinite(targetC_mgL) || targetC_mgL < 0 ||
        !Number.isFinite(nutrientRatioPct) || nutrientRatioPct <= 0 ||
        !Number.isFinite(dilutionR) || dilutionR <= 0 ||
        !Number.isFinite(durationH) || durationH < 0) {
      return null;
    }
    const c_gL = targetC_mgL / 1000; // g/L
    const ratio = nutrientRatioPct / 100;
    const mDot_gH = (flowQ_Lh * c_gL) / ratio; // g ürün / saat
    const q_Lh = flowQ_Lh / dilutionR; // enjektör debisi L/saat
    const cStock_gL = mDot_gH / q_Lh; // stok tankı derişimi g/L
    const V_L = q_Lh * durationH; // toplam enjekte stok hacmi L
    const totalProductKg = (mDot_gH * durationH) / 1000;
    return { mDot_gH, q_Lh, cStock_gL, V_L, totalProductKg };
  }

  /* ===================== SU KALİTESİ, Na/Cl & ASİT NÖTRALİZASYON ===================== */
  function evaluateWaterQuality(systemId, rawEc, rawNa, rawCl, rootNa, rootCl) {
    const sys = WATER_SYSTEMS[systemId] || WATER_SYSTEMS.kapali;
    const checks = [];

    const cmp = (val, limit, strict) => (strict ? val < limit : val <= limit);

    if (Number.isFinite(rawEc) && sys.maxEc !== null) {
      const ok = cmp(rawEc, sys.maxEc, sys.strictLess);
      checks.push({
        label: 'Ham Su EC',
        valText: `${formatTr(rawEc, 2)} mS/cm`,
        limitText: `${sys.strictLess ? '<' : '≤'} ${formatTr(sys.maxEc, 1)}`,
        status: ok ? 'ideal' : 'danger',
        msg: ok ? 'Uygun' : 'Sınır üstü (RO / seyreltme gerekli)'
      });
    }

    if (Number.isFinite(rawNa)) {
      const ok = cmp(rawNa, sys.maxNa, sys.strictLess);
      checks.push({
        label: 'Ham Su Na⁺',
        valText: `${formatTr(rawNa, 2)} mmol/L`,
        limitText: `${sys.strictLess ? '<' : '≤'} ${formatTr(sys.maxNa, 1)}`,
        status: ok ? 'ideal' : 'danger',
        msg: ok ? 'Uygun' : 'Na⁺ birikim riski'
      });
    }

    if (Number.isFinite(rawCl)) {
      const ok = cmp(rawCl, sys.maxCl, sys.strictLess);
      checks.push({
        label: 'Ham Su Cl⁻',
        valText: `${formatTr(rawCl, 2)} mmol/L`,
        limitText: `${sys.strictLess ? '<' : '≤'} ${formatTr(sys.maxCl, 1)}`,
        status: ok ? 'ideal' : 'danger',
        msg: ok ? 'Uygun' : 'Cl⁻ birikim riski'
      });
    }

    let rootBleedPct = null;
    if (Number.isFinite(rootNa)) {
      const rootLimit = 15.0;
      let st = 'ideal';
      let msg = 'Eşik altında (maks 15 mmol/L / 345 ppm)';
      if (rootNa > rootLimit) {
        st = 'danger';
        msg = 'Eşik aşıldı! Yapay EC artışı & K⁺ baskılanması; drenaj deşarjı yapın.';
      } else if (rootNa >= 12.0) {
        st = 'warning';
        msg = 'Sınıra yaklaşıyor (12–15 mmol/L). Deşarj oranını gözden geçirin.';
      }
      checks.push({
        label: 'Kök Bölgesi Na⁺',
        valText: `${formatTr(rootNa, 1)} mmol/L (${formatTr(rootNa * 23, 0)} ppm)`,
        limitText: '≤ 15,0 mmol/L',
        status: st,
        msg
      });

      if (Number.isFinite(rawNa) && rawNa > 0 && rootNa > 0) {
        // Kütlesel denge tahmini: Na_ham * I = Na_kök * B => B/I ≈ Na_ham / Na_hedef
        rootBleedPct = Math.min(100, (rawNa / Math.min(rootLimit, Math.max(rootNa, 1))) * 100);
      }
    }

    if (Number.isFinite(rootCl)) {
      const clRef = Number.isFinite(rootNa) ? Math.min(15.0, rootNa) + 0.5 : 15.5;
      const st = rootCl > 15.5 ? 'danger' : rootCl > clRef ? 'warning' : 'ideal';
      checks.push({
        label: 'Kök Bölgesi Cl⁻',
        valText: `${formatTr(rootCl, 1)} mmol/L`,
        limitText: 'Na⁺ eşiği + 0,2–0,5',
        status: st,
        msg: st === 'ideal' ? 'Uygun' : st === 'warning' ? 'Na⁺ eşiğine göre yüksek' : 'Kritik Cl⁻ birikimi'
      });
    }

    return { system: sys, checks, rootBleedPct };
  }

  function calculateAcidNeutralization(flowQ_Lh, hco3Raw, hco3Target, acidId, customAcid, safetyMarginPct) {
    const acid = acidId === 'custom'
      ? { ...ACID_PRESETS.custom, ...customAcid }
      : (ACID_PRESETS[acidId] || ACID_PRESETS.hno3_65);

    if (!Number.isFinite(flowQ_Lh) || flowQ_Lh <= 0 ||
        !Number.isFinite(hco3Raw) || hco3Raw < 0 ||
        !Number.isFinite(hco3Target) || hco3Target < 0 ||
        !Number.isFinite(acid.ew) || acid.ew <= 0 ||
        !Number.isFinite(acid.purity) || acid.purity <= 0 || acid.purity > 1 ||
        !Number.isFinite(acid.density) || acid.density <= 0) {
      return null;
    }

    const deltaMmol = Math.max(0, hco3Raw - hco3Target);
    const ewHco3 = 61.02;
    const c_mgL = deltaMmol * ewHco3;
    const eqPerHour = (flowQ_Lh * c_mgL) / 1000 / ewHco3; // === flowQ_Lh * deltaMmol / 1000
    const margin = Number.isFinite(safetyMarginPct) && safetyMarginPct >= 0 ? safetyMarginPct / 100 : 0;

    const mPure_gH = eqPerHour * acid.ew * (1 + margin);
    const mComm_gH = mPure_gH / acid.purity;
    const vComm_mLH = mComm_gH / acid.density; // g / (g/mL) = mL
    const vComm_LH = vComm_mLH / 1000;

    // 1 mmol/L H⁺ (fazla dozaj dahil) -> reçeteye eklenen N (HNO₃) veya P (H₃PO₄)
    const addedNutrientPpm = acid.nutrientFa > 0 ? deltaMmol * (1 + margin) * acid.nutrientFa : 0;

    return {
      acid,
      deltaMmol,
      c_mgL,
      eqPerHour,
      mPure_gH,
      mComm_gH,
      vComm_mLH,
      vComm_LH,
      addedNutrientPpm
    };
  }

  /* ===================== DAMLATICI CU & RADYASYON ===================== */
  function calculateCu(rawText) {
    if (!rawText) return null;
    const text = String(rawText).trim();
    let tokens;
    if (/[;\n]/.test(text)) {
      tokens = text.split(/[;\n\s]+/);
    } else if (/,\s+/.test(text)) {
      // "120, 118, 125" veya "12,5, 11,8" gibi virgül + boşluk ayracı
      tokens = text.split(/,\s+|\s+/);
    } else {
      tokens = text.split(/\s+/);
    }
    const nums = tokens
      .map((t) => t.replace(/,+$/, '').trim())
      .filter(Boolean)
      .map(parseLocaleNumber)
      .filter((n) => Number.isFinite(n) && n >= 0);
    if (nums.length < 2) return null;
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    if (mean <= 0) return null;
    const sumAbs = nums.reduce((s, x) => s + Math.abs(x - mean), 0);
    const cu = Math.max(0, (1 - sumAbs / (nums.length * mean)) * 100);
    const minVal = Math.min(...nums);
    const maxVal = Math.max(...nums);

    let status = 'ideal';
    let label = 'İyi Eş Dağılım';
    if (cu < 88.71) {
      status = 'danger';
      label = 'Düşük CU — Tıkanıklık/Basınç Kontrolü';
    } else if (cu < 92) {
      status = 'warning';
      label = 'Kabul Edilebilir (İzleyin)';
    }
    return { count: nums.length, mean, minVal, maxVal, cu, status, label };
  }

  function calculateRadiationIrrigation(radJcm2, mlPerJoule, pulseMl, targetDrainPct) {
    if (!Number.isFinite(radJcm2) || radJcm2 < 0 ||
        !Number.isFinite(mlPerJoule) || mlPerJoule <= 0 ||
        !Number.isFinite(pulseMl) || pulseMl <= 0) {
      return null;
    }
    const etTargetMl = radJcm2 * mlPerJoule; // bitki başı tahmini tüketim
    const dFrac = Math.max(0, Math.min(0.7, (Number.isFinite(targetDrainPct) ? targetDrainPct : 25) / 100));
    const totalInMl = dFrac < 1 ? etTargetMl / (1 - dFrac) : etTargetMl;
    const drainMl = totalInMl - etTargetMl;
    const pulses = totalInMl > 0 ? Math.max(1, Math.round(totalInMl / pulseMl)) : 0;
    return { etTargetMl, totalInMl, drainMl, pulses, actualDrainPct: totalInMl > 0 ? (drainMl / totalInMl) * 100 : 0 };
  }

  /* ===================== ÜRETİM EKONOMİSİ, BOMBUS & CO₂ ===================== */
  function calculateEconomics(areaM2, yieldKgM2, pricePerKg, laborSavingPct, co2KgM2Yr, downtimeDays) {
    const a = Number.isFinite(areaM2) && areaM2 > 0 ? areaM2 : 79400;
    const areaDa = a / 1000;
    const y = Number.isFinite(yieldKgM2) && yieldKgM2 >= 0 ? yieldKgM2 : 0;
    const p = Number.isFinite(pricePerKg) && pricePerKg >= 0 ? pricePerKg : 0;

    const totalKg = a * y;
    const totalTon = totalKg / 1000;
    const sectorMinTon = (a * 30) / 1000;
    const sectorMaxTon = (a * 34) / 1000;
    const revenue = totalKg * p;
    const bombusMax = Math.ceil(areaDa * 2);
    const co2TonYr = Number.isFinite(co2KgM2Yr) && co2KgM2Yr >= 0 ? (a * co2KgM2Yr) / 1000 : 0;
    const co2MinTon = (a * 20) / 1000;
    const co2MaxTon = (a * 25) / 1000;

    return {
      areaM2: a, areaDa, yieldKgM2: y, totalTon,
      sectorMinTon, sectorMaxTon,
      revenue,
      laborSavingPct: Number.isFinite(laborSavingPct) ? laborSavingPct : 34,
      bombusMax,
      co2TonYr, co2MinTon, co2MaxTon,
      downtimeDays: Number.isFinite(downtimeDays) ? downtimeDays : 25
    };
  }

  /* ===================== TARİH, FİLTRE, CSV & STAJ ÖZETİ ===================== */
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
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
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

  function buildCombinedCsv(enrichedEc, notes, delimiter) {
    const d = delimiter === ';' ? ';' : ',';
    const headers = [
      'Tür',
      'Tarih / Saat',
      'Konum / Sıra',
      'Ortam (Substrat)',
      'Mevsim',
      'Radyasyon (J/cm²)',
      'Verilen Su (L)',
      'Verilen EC (mS/cm)',
      'Verilen pH',
      'Drenaj (L)',
      'Drenaj (%)',
      'ET=I-D (L)',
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
        const sLabel = SEASONS[r.seasonId] ? SEASONS[r.seasonId].label : '';
        lines.push([
          'EC/pH & Drenaj',
          formatDateTimeTr(r.timestamp),
          r.location,
          r.substrateLabel || '',
          sLabel,
          Number.isFinite(r.radiationJcm2) ? formatCsvNum(r.radiationJcm2, 0, d) : '',
          formatCsvNum(r.waterInL, 2, d),
          formatCsvNum(r.ecIn, 2, d),
          formatCsvNum(r.phIn, 2, d),
          formatCsvNum(r.drainL, 2, d),
          r.drainPct !== null ? formatCsvNum(r.drainPct, 1, d) : '',
          r.etL !== null ? formatCsvNum(r.etL, 2, d) : '',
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
          n.substrateLabel || '',
          '', '', '', '', '', '', '', '', '', '', '', '',
          n.category,
          n.urgent ? 'Evet' : 'Hayır',
          n.description
        ].map((v) => csvCell(v, d)).join(d));
      }
    }

    return '\uFEFF' + lines.join('\r\n');
  }

  function buildInternshipSummary(enrichedEc, notes, periodLabel, facility) {
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const subCfg = getActiveSubstrateConfig(facility);
    const sys = WATER_SYSTEMS[facility && facility.waterSystem] || WATER_SYSTEMS.kapali;
    const areaText = `${formatTr((facility && facility.areaM2 ? facility.areaM2 : 79400) / 1000, 1)} da`;

    const lines = [];
    lines.push(`SULTAN SERA / TOPRAKSIZ DOMATES STAJ ÖZETİ`);
    lines.push(`Dönem: ${periodLabel} | Tarih: ${formatDateTimeTr(new Date().toISOString())}`);
    lines.push(`Tesis: ${areaText} | Ortam: ${subCfg.name} | Sistem: ${sys.short}`);
    lines.push(`--------------------------------`);

    if (enrichedEc.length === 0 && notes.length === 0) {
      lines.push(`Bu dönem için kayıtlı ölçüm veya gözlem yok.`);
      return lines.join('\n');
    }

    lines.push(`1. GENEL ÖZET`);
    lines.push(`• EC/pH & Drenaj ölçümü: ${enrichedEc.length}`);
    lines.push(`• Gözlem notu: ${notes.length}`);

    if (enrichedEc.length > 0) {
      const drainPcts = enrichedEc.map((r) => r.drainPct).filter((v) => Number.isFinite(v));
      const avgInEc = avg(enrichedEc.map((r) => r.ecIn));
      const avgDrainEc = avg(enrichedEc.map((r) => r.drainEc));
      const avgInPh = avg(enrichedEc.map((r) => r.phIn));
      const avgDrainPh = avg(enrichedEc.map((r) => r.drainPh));
      const avgDrainPct = avg(drainPcts);
      const totalInL = enrichedEc.reduce((s, r) => s + r.waterInL, 0);
      const totalDrainL = enrichedEc.reduce((s, r) => s + r.drainL, 0);
      const totalEtL = totalInL - totalDrainL;
      const minDrain = Math.min(...drainPcts);
      const maxDrain = Math.max(...drainPcts);

      const usedSubs = [...new Set(enrichedEc.map((r) => r.substrateLabel).filter(Boolean))];

      lines.push('');
      lines.push(`2. SULAMA, KÜTLE DENGESİ & EC/pH`);
      if (usedSubs.length > 0) lines.push(`• Kullanılan ortam(lar): ${usedSubs.join(', ')}`);
      lines.push(`• Toplam verilen / drenaj / ET: ${formatTr(totalInL, 2)} / ${formatTr(totalDrainL, 2)} / ${formatTr(totalEtL, 2)} L`);
      lines.push(`• Ort. drenaj oranı: %${formatTr(avgDrainPct, 1)} (Min %${formatTr(minDrain, 1)} – Maks %${formatTr(maxDrain, 1)})`);
      lines.push(`• Ort. verilen EC / pH: ${formatTr(avgInEc, 2)} mS/cm / pH ${formatTr(avgInPh, 2)}`);
      lines.push(`• Ort. drenaj EC / pH: ${formatTr(avgDrainEc, 2)} mS/cm / pH ${formatTr(avgDrainPh, 2)}`);
      lines.push(`• Ort. ΔEC (Drenaj − Giriş): ${formatSignedTr(avgDrainEc - avgInEc, 2)} mS/cm`);

      if (enrichedEc.length >= 2) {
        const first = enrichedEc[0];
        const last = enrichedEc[enrichedEc.length - 1];
        lines.push(`• Dönem içi drenaj EC: ${formatTr(first.drainEc, 2)} → ${formatTr(last.drainEc, 2)} (${formatSignedTr(last.drainEc - first.drainEc, 2)})`);
      }

      lines.push('');
      lines.push(`Ölçüm Detayları:`);
      for (const r of enrichedEc) {
        const diffPart = r.prevDrainEcDiff !== null ? ` | Önceki ΔEC: ${formatSignedTr(r.prevDrainEcDiff, 2)}` : '';
        const radPart = Number.isFinite(r.radiationJcm2) ? ` | ${formatTr(r.radiationJcm2, 0)} J/cm²` : '';
        lines.push(
          `- ${formatDateTimeTr(r.timestamp)} | ${r.location} [${r.substrateLabel}]: Verilen ${formatTr(r.waterInL, 2)} L (EC ${formatTr(r.ecIn, 2)}, pH ${formatTr(r.phIn, 2)}) → Drenaj ${formatTr(r.drainL, 2)} L (%${formatTr(r.drainPct, 1)}, EC ${formatTr(r.drainEc, 2)}, pH ${formatTr(r.drainPh, 2)})${diffPart}${radPart}`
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
      lines.push(`3. GÖZLEMLER & UYGULAMALAR`);
      lines.push(`• Dağılım: ${distText}${urgentCount > 0 ? ` (Acil: ${urgentCount})` : ''}`);
      for (const n of sortedNotes) {
        const urgentTag = n.urgent ? ' [ACİL]' : '';
        const subTag = n.substrateLabel ? ` [${n.substrateLabel}]` : '';
        lines.push(`- ${formatDateTimeTr(n.timestamp)} | ${n.category}${urgentTag}${subTag} (${n.location}): ${n.description}`);
      }
    }

    return lines.join('\n');
  }

  global.SeraCalc = {
    VPD_STAGES,
    SUBSTRATES,
    SEASONS,
    WATER_SYSTEMS,
    NUTRIENT_PRESETS,
    ACID_PRESETS,
    NOTE_CATEGORIES,
    parseLocaleNumber,
    formatTr,
    formatSignedTr,
    getActiveSubstrateConfig,
    saturationVaporPressure,
    dewPointC,
    calculateVpd,
    enrichEcRecords,
    calculateStock,
    calculateInjector,
    evaluateWaterQuality,
    calculateAcidNeutralization,
    calculateCu,
    calculateRadiationIrrigation,
    calculateEconomics,
    toLocalInputValue,
    formatDateTimeTr,
    filterByPeriod,
    buildCombinedCsv,
    buildInternshipSummary
  };
})(window);
