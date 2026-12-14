# Kazı Orkestratörü

Erzincan'daki sentetik altyapı işlerini tek bir planda gösterir. Bir iş geciktiğinde çakışmaları ve yeniden planlama seçeneklerini karşılaştırır.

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

Backend ilk açılışta `backend/data/demo.sqlite` dosyasını oluşturur, gerçek yol kataloğunu ve sentetik iş kayıtlarını SQLite'a yükler. Var olan SQLite dosyaları açılışta şema geçişinden geçirilir. Özel bir konum için `DB_PATH` ayarlayın. Atamalar, iş bazındaki gecikmeler ve kaydedilmiş planlar sunucu yeniden başlatıldığında korunur. [Yol verisi, kapsamı ve lisansı](data-assets/README.md).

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

Arayüz `http://localhost:8080`, API `http://localhost:3000` adresindedir. Sağlık kontrolü için `curl localhost:3000/health` kullanın. `docker compose down` servisleri durdurur. SQLite dosyası `backend-data` adlı Docker volume'ünde kalır. Mobil uygulama Expo Go ile çalışır ve 3000 portundaki API'ye bağlanır.

## Demo provası

1. **Planı Gör** ile ilk planı açın. Demo takvimi 14 Kasım 2026'da başlar.
2. **Gecikme Bildir** ile içme suyu işinin altı günlük gecikmesini açın. Kanalizasyon ve elektrik işleriyle oluşan iki çakışmayı kontrol edin.
   Sağ paneldeki **Kırılma noktaları** kaydırıcısıyla erken uyarıyı gösterin: içme suyu işi 0–4 gün gecikirse plan esner, 5 gün ve üstünde iş kış yasağı nedeniyle bahara kalır.
3. **Yeniden Planla** ile A, B, C ve D seçeneklerini karşılaştırın. A ve C, kış kazı yasağı nedeniyle mart ayına sarkar. B saha doğrulaması gerektirir. C, kurallara uyan en düşük maliyetli seçenek olarak vurgulanır. D, 150. günde ayrıca kazılacak fiber genişletmeyi aynı hendeğe alır ve gerekçede kazı ile TL tasarrufunu yazar.
4. **Sıfırla** ile ilk plana dönün. Aynı akışı sunucuyu yeniden başlatmadan tekrarlayın.

Sistem yalnızca öneri verir. Karar ve izin AYKOME'ye aittir. Veriler ve maliyetler sentetiktir.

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
