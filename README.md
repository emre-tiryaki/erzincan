# Kazı Orkestratörü

Erzincan'daki altyapı işlerini tek bir planda gösterir. Bir iş geciktiğinde çakışmaları ve yeniden planlama seçeneklerini karşılaştırır.

## Kurulum

Git ve güncel Node.js 22 LTS (22.22.2 veya üzeri) gerekir. Temiz bir klondan depo kökünde çalıştırın.

```sh
git clone https://github.com/OKUYOR/erzincan.git
cd erzincan
npm ci --prefix backend
npm ci --prefix frontend
```

İlk terminalde API'yi başlatın.

```sh
npm run dev --prefix backend
```

İkinci terminalde web arayüzünü başlatın.

```sh
npm run dev --prefix frontend -- --strictPort
```

Arayüzü `http://localhost:5173`, API sağlık kontrolünü `http://localhost:3000/health` adresinden açın. Varsayılanları değiştirirseniz backend'de `PORT` ve `CORS_ORIGIN`, frontend'de `VITE_API_URL` değerlerini eşleştirin. Harita altlığı internet bağlantısı kullanır.

Backend ilk açılışta `backend/data/demo.sqlite` dosyasını oluşturur ve yalnızca Erzincan merkezinin gerçek sokaklarını (OpenStreetMap, `backend/src/erzincan-streets.json`) yazar; iş, kurum veya sentetik kayıt yüklemez. Web ve mobil yalnızca veritabanındaki sokak, kurum ve işleri gösterir; kayıt yoksa boş durum gösterir. Eski sürümün (şema 1) dosyası açılışta silinip yeniden oluşturulur; şema 2 dosyasına sokaklar eklenir, diğer kayıtlar korunur. Başka bir konum için sunucuyu başlatmadan önce `DB_PATH` ayarlayın. Gecikmeler sunucu yeniden başlatıldığında korunur. **Sıfırla** yalnızca aktif gecikmeyi temizler.

Mobil uygulamayı (vatandaş görünümü) denemek için API çalışırken üçüncü bir terminalde başlatın ve QR kodu Expo Go ile okutun. Telefon ile bilgisayar aynı ağda olmalıdır.

```sh
npm ci --prefix mobile
cd mobile && npx expo start
```

## Docker ile çalıştırma

Yalnızca Docker (Compose ile) gerekir. Depo kökünde çalıştırın.

```sh
docker compose up --build
```

Arayüz `http://localhost:8080`, API `http://localhost:3000` adresindedir. Sağlık kontrolü için `curl localhost:3000/health` kullanın. `docker compose down` servisleri durdurur. SQLite dosyası host'taki `backend/data/demo.sqlite` dosyasıdır; `npm run dev` ile aynı veritabanını kullanır. Mobil uygulama Expo Go ile çalışır ve 3000 portundaki API'ye bağlanır.

## Demo provası

Aşağıdaki adımlar veritabanında testlerdeki kayıtların (`shared/test-data.ts`) bulunduğunu varsayar. Uygulama bu kayıtları kendisi yüklemez.

1. **Planı Gör** ile ilk planı açın. Demo takvimi 9 Kasım 2026'da başlar.
2. **Gecikme Bildir** ile içme suyu işinin altı günlük gecikmesini açın. Kanalizasyon ve elektrik işleriyle oluşan iki çakışmayı kontrol edin.
   Sağ paneldeki **Kırılma noktaları** kaydırıcısıyla erken uyarıyı gösterin: içme suyu işi 0–4 gün gecikirse plan esner, 5–9 gün gecikirse bir ek kazı gerekir, 10 gün ve üstünde iş kış yasağı nedeniyle bahara kalır.
3. **Yeniden Planla** ile A, B, C ve D seçeneklerini karşılaştırın. A, kış kazı yasağı nedeniyle mart ayına sarkar. B saha doğrulaması gerektirir. C, kurallara uyan en düşük maliyetli seçenek olarak vurgulanır ve yasaktan önce biter. D, 150. günde ayrıca kazılacak fiber genişletmeyi aynı hendeğe alır ve gerekçede kazı ile TL tasarrufunu yazar.
4. **Sıfırla** ile ilk plana dönün. Aynı akışı sunucuyu yeniden başlatmadan tekrarlayın.

Sistem yalnızca öneri verir. Karar ve izin AYKOME'ye aittir. Maliyet birim tutarları sentetiktir.

## Kontroller

```sh
npm ci --prefix planner
npm run typecheck --prefix planner
npm test --prefix planner
npm run typecheck --prefix backend
npm run lint --prefix backend
npm test --prefix backend
npm run build --prefix frontend
npm test --prefix frontend
```

[API](docs/api.md) · [Veri modeli](docs/data-model.md) · [Planlama algoritması](docs/planner-algorithm.md) · [Mobil uygulama](docs/mobile-app.md)
