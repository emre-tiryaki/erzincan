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

Backend ilk açılışta `backend/data/demo.sqlite` dosyasını oluşturup demo kayıtlarını yükler. Başka bir konum için sunucuyu başlatmadan önce `DB_PATH` ayarlayın. Gecikmeler sunucu yeniden başlatıldığında korunur. **Sıfırla** yalnızca aktif gecikmeyi temizler.

## Docker ile çalıştırma

Yalnızca Docker (Compose ile) gerekir. Depo kökünde çalıştırın.

```sh
docker compose up --build
```

Arayüz `http://localhost:8080`, API `http://localhost:3000` adresindedir. Sağlık kontrolü için `curl localhost:3000/health` kullanın. `docker compose down` servisleri durdurur. SQLite dosyası `backend-data` adlı Docker volume'ünde kalır. Mobil uygulama Expo Go ile çalışır ve 3000 portundaki API'ye bağlanır.

## Demo provası

1. **Planı Gör** ile ilk planı açın. Demo takvimi 14 Kasım 2026'da başlar.
2. **Gecikme Bildir** ile içme suyu işinin altı günlük gecikmesini açın. Kanalizasyon ve elektrik işleriyle oluşan iki çakışmayı kontrol edin.
3. **Yeniden Planla** ile A, B ve C seçeneklerini karşılaştırın. A ve C, kış kazı yasağı nedeniyle mart ayına sarkar. B saha doğrulaması gerektirir. C, kurallara uyan en düşük maliyetli seçenek olarak vurgulanır.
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
