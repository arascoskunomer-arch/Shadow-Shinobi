# Shadow Shinobi — 3D Prototype 0.4

Bu sürüm, mobil oynanış ve geri bildirim sorunlarını ele alan küçük bir 3D prototiptir.

## 0.4 yenilikleri
- Joystick hareketi kamera yönüne göre hesaplanır; ekranın sağına itmek karakteri ekranda sağa taşır, yukarı itmek ileri götürür.
- Saldırı yerine sol avuçtan çıkan fantastik enerji atımı kullanılır; yakındaki hedefe yönelir.
- Düşmanların üzerinde can göstergesi bulunur. İsabet anında renk/denge tepkisi, geri itilme ve yenilme küçülme animasyonu görünür.
- Karakterler; eklem grupları, yüz maskesi, saç/başlık, omuz parçaları, dizlikler ve kumaş kuyruklarıyla yeniden oluşturuldu.
- Yürüme, boşta duruş, enerji kullanımı, sıçrama ve düşman hareketleri için daha akıcı prosedürel animasyonlar eklendi.
- Telefon performansı için piksel oranı sınırlandı, gölge haritası küçültüldü ve tüm modeller kodla üretildi.
- Three.js sürümü 0.187.0 olarak güncellendi; oyun kütüphaneyi jsDelivr üzerinden yükler.

## Yayınlama
`index.html`, `style.css`, `game.js` ve `README.md` dosyalarını GitHub deposunun ana dizinine yükleyin. GitHub Pages kaynağı `main` / root olmalıdır. Three.js CDN'den yüklendiği için internet bağlantısı gerekir.

## Sürüm sınırı
Bu 0.4 sürümü, 20 MB sınırının çok altındadır ve harici model/texture paketi içermez. Görsel kalite önceki prototipe göre prosedürel ayrıntılarla artırılmıştır; ancak bu henüz fotogerçekçi modelleme veya profesyonel mocap animasyonu değildir. Gerçek cihazda performans ve dokunmatik kontrollerin son testi, GitHub Pages'e yüklendikten sonra yapılmalıdır.
