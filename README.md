# Shaxmat Arena

Lokal va onlayn rejimlar bitta Node.js serveridan ishlaydi. Node.js 22.13 yoki yangiroq versiya kerak. Alohida paket o‘rnatish talab qilinmaydi.

```sh
npm start
```

Standart manzil `http://localhost:3000`. `HOST` va `PORT` orqali tinglash manzilini sozlash mumkin. `ARENA_DATABASE` onlayn xonalar saqlanadigan SQLite fayli manzilini belgilaydi. Standart fayl `data/rooms.sqlite`.

Onlayn o‘yin uchun ikkala o‘yinchi bir server manzilini ochadi. Biri xona yaratadi, ikkinchisi shu kod bilan qo‘shiladi. Uzoqdan o‘ynash uchun ikkalasiga ham ochiladigan manzil kerak. Serverga joylashda HTTPS ishlating va SQLite fayli joylashadigan katalogni server qayta ishga tushganida ham saqlang.

Oflayn partiya, doska sozlamalari va yechilgan masalalar joriy brauzerda saqlanadi. Onlayn xonada yurishlar va vaqt serverda tekshiriladi. Masofa orqali o‘ynashda raqibning yurishi odatda keyingi bir soniyalik yangilanishda ko‘rinadi.

40 ta qo‘shimcha taktik masala [Lichess ochiq masalalar bazasi](https://database.lichess.org/#puzzles) dan olingan. Har masalaning asl identifikatori ma’lumotlar faylida saqlangan.

## Tekshirish

```sh
npm run check
npm test
```

Testlar vaqtinchalik SQLite bazasi va lokal serverdan foydalanadi. Haqiqiy o‘yinlar bazasiga tegmaydi. Xona yaratish, qo‘shilish, navbat, ruxsat, noqonuniy yurish, server qayta ishga tushgandan so‘ng xona saqlanishi, mat va skinlar tekshiriladi.

## Interfeys

- 2D va 3D doska, 6 xil dona skini; tanlov brauzerda saqlanadi.
- To‘liq ekranda dumaloq qaytarish va tavsiya tugmalari.
- Mat/g‘alabada konfetti va klaviatura bilan boshqariladigan natija dialogi. Escape yoki «Doskani ko‘rish» bilan yopiladi.
- Animatsiyani kamaytirish tizim sozlamasi hurmat qilinadi.

## Production

Node.js 22.13+ ishlating. `HOST=127.0.0.1`, alohida `PORT` va doimiy katalogdagi `ARENA_DATABASE` bilan systemd orqali ishga tushiring. HTTPS reverse proxy orqali shu serverga yo‘naltiring. Bazani, onlayn xona tokenlarini, `.env` va shaxsiy kalitlarni GitHubga yuklamang.

`dist` ilovaning to‘liq brauzer modullarini saqlaydi; build bosqichi yo‘q. Three.js va chess.js litsenziyalari `dist/three-license.txt` va `dist/chess-license.txt` ichida.
