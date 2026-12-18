# SeraNot — Akıllı Sera Staj Asistanı

Topraksız domates yetiştirilen akıllı seralarda staj yaparken mobilde (PWA olarak), güneş ışığında ve tek elle kullanıma uygun, çevrimdışı çalışan web uygulaması.

## Özellikler
- **VPD Hesapla**: Hava sıcaklığı (°C), bağıl nem (%) ve yaprak sıcaklığı ofseti (varsayılan `−2 °C`) ile anlık yaprak-hava VPD (kPa) ve çiğ noktası hesabı. Domates gelişim dönemlerine göre (`Fide`, `Vejetatif`, `Çiçek / Meyve`) İdeal / Uyarı / Tehlike durum kartı ve tek tıkla iklim notuna aktarma.
- **EC/pH & Drenaj**: Otomatik tarih/saat, sera bölümü/sıra, verilen su ve drenaj ölçümleri. Canlı ve liste üzerinde otomatik **drenaj yüzdesi (%)**, **ΔGiriş-Drenaj EC** ve **önceki kayıtla EC farkı**.
- **Gözlem Notları**: `Hastalık/Zararlı`, `İklim`, `Sulama`, `Bakım` kategorileri, hızlı etiketler, konum, açıklama ve acil/takip işareti.
- **Rapor / Dışa Aktar**: Dönem filtreli kronolojik liste, staj defterine kopyalanabilir özet, tek tıkla UTF-8 BOM’lu CSV indirme (`Excel TR ;` ve `Standart ,`) ve JSON yedekleme/geri yükleme.

## Veri Gizliliği ve Çevrimdışı Kullanım
- Tüm kayıtlar yalnızca cihazınızın tarayıcısında (`localStorage`) saklanır; sunucuya gönderilmez.
- Service Worker (`sw.js`) sayesinde ilk açılıştan sonra internet bağlantısı olmadan çalışır.

## Telefona Kurulum (PWA)
GitHub Pages bağlantısını telefonunuzun tarayıcısında (Chrome / Safari) açıp **Ana Ekrana Ekle** seçeneğiyle uygulama olarak kurabilirsiniz.
