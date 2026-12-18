# SeraNot v2 — Akıllı Sera Mühendislik ve Staj Asistanı

MB Holding **Sultan Sera** (79.400 m², Dora-2 JES entegre jeotermal ısıtmalı topraksız salkım domates serası) ve benzeri modern cam seralarda ziraat mühendisi / stajyerlerin mobilde, güneş ışığında ve **çevrimdışı (PWA)** kullanabileceği teknik asistan uygulaması.

## Değiştirilebilir Topraksız Tarım Ortamı (Substrat) Desteği
Uygulama tek bir ortamla sınırlı değildir. Üst bardaki ortam seçici veya `EC/pH` sekmesindeki şeritten anlık olarak değiştirilebilir:
- **Kokopit** (Hindistan cevizi torfu)
- **Taşyünü** (Rockwool)
- **Perlit**
- **Pomza / Volkanik Tüf**
- **Genleşmiş Kil** (LECA)
- **NFT / DWC** (Substratsız su kültürü)
- **Özel Ortam / Karışım** (drenaj %, giriş/drenaj pH ve ΔEC eşikleri özelleştirilebilir)

Her ortam için **Kış / Bulutlu**, **Bahar / Normal** ve **Yaz / Yüksek Işınım** modlarına göre hedef drenaj ve pH/EC uyarı aralıkları otomatik güncellenir; kayıtlar hangi ortamda alındıysa o etiketle saklanır ve CSV/staj özetine aktarılır.

## 5 Sekmeli Yapı
1. **VPD Hesapla**: FAO-56 Tetens denklemi (`eₛ = 0,6108 × exp(17,27·T / (T+237,3))`) ile yaprak ve hava VPD'si, çiğ noktası, `eₛ / eₐ` buhar basınçları, 26 °C optimum sapması ve dönem bazlı (`Fide / Kökl.`, `Vejetatif`, `Çiçek / Meyve`) İdeal / Uyarı / Tehlike kartı.
2. **EC/pH & Drenaj**: Ortam/mevsim bazlı drenaj %, kütle dengesi (`ET = I − D`), opsiyonel radyasyon (`J/cm²`), `ΔEC (Drenaj − Giriş)` ve önceki kayıtla EC farkı.
3. **Mühendis Hesap**:
   - **A–B Stok & Enjektör**: `ppm`, `mmol/L` ve `µmol/L` dönüşümleri, 100× tank tartımı (Fe-DTPA %6 Fe, Borax, Ca-nitrat, KNO₃, KH₂PO₄ vb.), enjektör debisi ve günlük gübre tüketimi.
   - **Su & Asit**: Açık / Sınırlı / Kapalı (resirkülasyon) sistemler için EC, Na⁺ ve Cl⁻ sınır kontrolü, kök bölgesi Na⁺=15 mmol/L eşiği / tahmini deşarj oranı, bikarbonat (`HCO₃⁻`) asit nötralizasyonu (HNO₃ %65 / %67, H₃PO₄ %85, özel asit) ve reçeteden düşülecek +N/+P miktarı.
   - **Sulama / CU**: Radyasyon temelli darbeli (pulse) sulama hesabı ve damlatıcı Eş Dağılım Katsayısı (`CU`, referans %88,71–96,76).
   - **Verim & Kalite**: Alan (79.400 m²), verim (25–27 vs. 30–34 kg/m²), işçilik (−%34), bombus kovan tavanı (2/da), CO₂ referansı, sezon arası 25 gün bakım, Brix/asitlik/raf ömrü not aktarımı ve sahada doğrulanacak tesis içi veri kontrol listesi.
4. **Gözlem Notları**: 6 kategori (`Hastalık/Zararlı`, `İklim`, `Sulama`, `Bakım`, `Kalite/Hasat`, `Tesis/Enerji`), hızlı etiketler ve acil/takip işareti.
5. **Rapor / Dışa Aktar**: Dönem filtreli kronolojik liste, staj defterine kopyalanabilir özet, ortam/mevsim/radyasyon/ET sütunlu UTF-8 BOM'lu CSV indirme (`;` ve `,`) ve JSON yedekleme/geri yükleme.

## Veri Gizliliği ve Çevrimdışı Çalışma
Tüm veriler yalnızca cihazınızın tarayıcısında (`localStorage`) saklanır; `sw.js` (`seranot-v2.0.0`) sayesinde ilk açılıştan sonra internet bağlantısı olmadan çalışır.

Canlı adres: https://calisermahir-sudo.github.io/seranot/
