# SHADOW SHINOBI — Prototype 0.2

**Bu paket, önceki kontrol denemesinin geliştirilmiş oynanabilir web prototipidir. Tam oyun veya Android APK değildir.**

## Bu sürümde gerçekten bulunanlar
- Mobil tarayıcı için tam ekran Canvas oyun sahnesi.
- Sol dokunmatik joystick ve masaüstünde WASD/ok tuşları.
- Oyun alanını sürükleyerek yatay kamera dönüşü ve dikey kamera eğimi.
- Arkadan görünen beyaz saçlı, siyah kıyafetli ninja.
- Kamera yönüne göre hareket.
- Beş temel düşman arketipi: samuray, suikastçı, okçu, oni ve gölge ruhu.
- Farklı düşman davranışları: yaklaşma, yandan dolaşma, mesafe koruma/uzaktan saldırı ve hızlı atılma.
- Yakın dövüş, shuriken, kaçınma.
- Can, XP, seviye ve yetenek puanı.
- Silah seçimi: katana, çift katana, odachi, naginata ve kusarigama. Her birinin hasar, hız ve menzil değerleri farklı.
- Temel yetenek geliştirme paneli.
- Orman, torii kapısı, fenerler, sis ve hızlandırılmış gündüz-akşam-gece döngüsü.

## Henüz bulunmayanlar
15 saatlik hikâye, Türkçe seslendirme, gerçek açık dünya bölgeleri, görev zincirleri, kalıcı kayıt, envanter/loot, gerçek boss savaşları, zırh/kıyafet koleksiyonu, kapsamlı silah yükseltme ağacı ve Android APK bu sürümde yoktur. Bunlar sonraki geliştirme aşamalarıdır.

## Telefonda deneme
En kolay yöntem GitHub Pages:
1. ZIP'i telefona indirip çıkart.
2. GitHub'da yeni bir repository oluştur.
3. ZIP içindeki `index.html`, `style.css`, `game.js` ve `README.md` dosyalarını repository'nin ana dizinine yükle. ZIP dosyasını tek başına yüklemek oyunu yayınlamaz.
4. Repository → Settings → Pages → Build and deployment → Deploy from a branch seç.
5. Branch olarak `main`, klasör olarak `/(root)` seçip Save'e bas.
6. Birkaç dakika sonra Pages adresini aç.

GitHub Pages, web prototipini yayınlar; tek başına APK üretmez. Bu sürüm internetsiz de çalışacak şekilde harici kütüphane veya görsel indirmez.

## Kontroller
- Sol joystick: hareket.
- Oyun alanında parmağı sağa/sola sürükle: kamera yatay döner.
- Oyun alanında yukarı/aşağı sürükle: kamera eğimi değişir.
- Saldırı: yakınındaki ve önündeki düşmana vurur.
- Shuriken: ileri fırlatır.
- Kaçın: kısa mesafeli atılma.
- KARAKTER: silah ve yetenek panelini açar.
- Bilgisayarda WASD / ok tuşları da kullanılabilir.

## Teknik doğrulama
Proje saf HTML/CSS/JavaScript'tir; bağımlılık veya derleme adımı yoktur. `index.html` GitHub Pages üzerinden sunulmalıdır. Mobil cihazda gerçek performans ve dokunmatik hissi kullanıcı cihazında test edilmelidir.
