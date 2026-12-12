# Perbandingan model Gemini

Diperbarui 2026-12-12 15:18 WIB. Data contoh, 20 pertanyaan; 5 pertama diulang sampai 3 kali.

| Metrik | gemini-3.5-flash-lite | gemini-3.6-flash |
| --- | ---: | ---: |
| Panggilan selesai | 30/30 | 30/30 |
| Latensi median | 0.9 s | 6.8 s |
| Latensi terlama | 1.5 s | 50.2 s |
| Lebih dari 20 s | 0 | 3 |
| Lolos guardrails | 30/30 | 30/30 |
| Angka sama di 3 percobaan | 1/5 | 5/5 |
| Rata-rata token masuk / keluar | 1469 / 137 | 1469 / 975 |
| Biaya per 1.000 request (tarif berbayar) | US$0.78 | US$4.76 |

Pemakaian saat uji memakai free tier (tanpa biaya). Biaya dihitung dari tarif berbayar per 3 Desember 2026; tarif 3.6 Flash berlaku sampai 31 Desember 2026 lalu naik dua kali lipat.

`gemini-3.8-flash` tidak terukur: percobaan di free tier gagal pada panggilan pertama (error 503/504), terakhir 11 Desember 2026 pukul 18.31 WIB. Angka `gemini-3.5-flash-lite` diukur 3 Desember 2026.

## Jawaban percobaan pertama (untuk menilai relevansi)

**Berapa omset hari ini?**

- `gemini-3.5-flash-lite`: Omset hari ini Rp1.250.000 dari 31 pesanan, naik dibanding periode sebelumnya (Rp1.180.000 dari 29 pesanan).
- `gemini-3.6-flash`: Omset hari ini adalah Rp1.250.000 dari 31 pesanan.

**Dibanding sebelumnya, penjualan naik atau turun?**

- `gemini-3.5-flash-lite`: Hari ini omset Rp1.250.000 dari 31 pesanan dan 78 item terjual, naik dibanding periode sebelumnya yang sebesar Rp1.180.000 dari 29 pesanan.
- `gemini-3.6-flash`: Penjualan hari ini naik dibanding periode sebelumnya, dengan omset Rp1.250.000 dari 31 pesanan dibanding sebelumnya Rp1.180.000 dari 29 pesanan.

**Jam berapa paling sepi?**

- `gemini-3.5-flash-lite`: Jam paling sepi adalah pukul 10.00, 15.00, dan 20.00.
- `gemini-3.6-flash`: Jam paling sepi hari ini terjadi pada pukul 10.00, 15.00, dan 20.00 dengan masing-masing 1 pesanan.

**Menu apa yang paling laku?**

- `gemini-3.5-flash-lite`: Menu utama terlaris adalah Ayam Paket Lengkap sebanyak 18 item, sedangkan minuman terlaris adalah Es Teh Manis sebanyak 20 item.
- `gemini-3.6-flash`: Menu utama paling laku hari ini adalah Ayam Paket Lengkap (18 item), sementara minuman terlaris adalah Es Teh Manis (20 item).

**Promo apa yang cocok untuk jam sepi?**

- `gemini-3.5-flash-lite`: Paling sepi pukul 10.00, 15.00, 20.00 dengan masing-masing 1 pesanan. Cocok untuk siapkan promo di jam-jam tersebut.
- `gemini-3.6-flash`: Promo paket bundling menu terlaris cocok ditawarkan untuk menarik pembeli pada jam sepi pukul 10.00, 15.00, dan 20.00.

**Berapa jumlah pesanan hari ini?**

- `gemini-3.5-flash-lite`: Jumlah pesanan hari ini adalah 31 pesanan, naik dibanding periode sebelumnya yang 29 pesanan.
- `gemini-3.6-flash`: Jumlah pesanan hari ini sebanyak 31 pesanan, naik dari periode sebelumnya yang tercatat 29 pesanan.

**Berapa rata-rata belanja per pesanan?**

- `gemini-3.5-flash-lite`: Rata-rata belanja per pesanan hari ini adalah Rp40.323, dibanding periode sebelumnya Rp40.690.
- `gemini-3.6-flash`: Rata-rata belanja per pesanan hari ini adalah Rp40.323, sedangkan pada periode sebelumnya adalah Rp40.690.

**Jam berapa paling ramai?**

- `gemini-3.5-flash-lite`: Jam paling ramai pukul 12.00 dengan 6 pesanan.
- `gemini-3.6-flash`: Jam paling ramai penjualan hari ini adalah pukul 12.00 dengan 6 pesanan.

**Minuman apa yang paling laku?**

- `gemini-3.5-flash-lite`: Minuman paling laku hari ini adalah Es Teh Manis sebanyak 20 item.
- `gemini-3.6-flash`: Minuman paling laku hari ini adalah Es Teh Manis dengan penjualan sebanyak 20 item.

**Berapa pendapatan dari Ayam Paket Lengkap?**

- `gemini-3.5-flash-lite`: Pendapatan dari Ayam Paket Lengkap adalah Rp360.000 dengan jumlah 18 item.
- `gemini-3.6-flash`: Pendapatan dari Ayam Paket Lengkap hari ini adalah Rp360.000 dari 18 item yang terjual.

**Berapa Ayam + Nasi yang terjual?**

- `gemini-3.5-flash-lite`: Ayam + Nasi yang terjual hari ini adalah 11 item.
- `gemini-3.6-flash`: Ayam + Nasi terjual sebanyak 11 item hari ini.

**Lebih banyak yang makan di tempat atau bawa pulang?**

- `gemini-3.5-flash-lite`: Pemesanan bawa pulang tercatat 17 pesanan, sedangkan makan di tempat 14 pesanan.
- `gemini-3.6-flash`: Pesanan lebih banyak bawa pulang yaitu 17 pesanan, dibanding makan di tempat sebanyak 14 pesanan.

**Berapa omset dari pesanan bawa pulang?**

- `gemini-3.5-flash-lite`: Omset dari pesanan bawa pulang sebesar Rp690.000 dari 17 pesanan.
- `gemini-3.6-flash`: Omset dari pesanan bawa pulang hari ini adalah Rp690.000 dari 17 pesanan.

**Ada bahan yang perlu segera dibeli?**

- `gemini-3.5-flash-lite`: Ada bahan yang perlu segera dibeli, yaitu Ikan Lele dengan stok 2, di bawah batas minimum 3.
- `gemini-3.6-flash`: Ada bahan yang perlu segera dibeli, yaitu Ikan Lele karena stoknya tersisa 2 item dengan batas minimum 3 item.

**Ada transaksi yang dibatalkan?**

- `gemini-3.5-flash-lite`: Hari ini ada 1 transaksi yang dibatalkan, dibanding periode sebelumnya yaitu 0 transaksi.
- `gemini-3.6-flash`: Ada 1 transaksi yang dibatalkan (void) hari ini, dibanding 0 pada periode sebelumnya.

**Menu mana yang perlu didorong penjualannya?**

- `gemini-3.5-flash-lite`: Penjualan hari ini didominasi oleh menu utama Ayam Paket Lengkap dan Ayam + Nasi, serta minuman Es Teh Manis.
- `gemini-3.6-flash`: Menu Ayam + Nasi perlu didorong penjualannya karena baru terjual 11 item dibanding Ayam Paket Lengkap yang terjual 18 item.

**Jam berapa saya harus siap karena pembeli banyak?**

- `gemini-3.5-flash-lite`: Paling ramai pukul 12.00 dengan 6 pesanan.
- `gemini-3.6-flash`: Jam paling ramai adalah pukul 12.00 dengan 6 pesanan, jadi Anda harus bersiap sebelum jam tersebut.

**Ringkas penjualan hari ini.**

- `gemini-3.5-flash-lite`: Hari ini omset Rp1.250.000 dari 31 pesanan dan 78 item, naik dibanding periode sebelumnya (Rp1.180.000 dari 29 pesanan dan 72 item).
- `gemini-3.6-flash`: Hari ini omset mencapai Rp1.250.000 dari 31 pesanan, naik dibanding periode sebelumnya yaitu Rp1.180.000 dari 29 pesanan. Total item terjual sebanyak 78 item.

**Apa yang sebaiknya saya perhatikan besok?**

- `gemini-3.5-flash-lite`: Omset hari ini Rp1.250.000 dari 31 pesanan dan 78 item, naik dibanding periode sebelumnya (Rp1.180.000 dari 29 pesanan dan 72 item). Stok Ikan Lele saat ini sisa 2, di bawah batas minimal 3.
- `gemini-3.6-flash`: Hal utama yang perlu diperhatikan besok adalah penambahan stok bahan baku dan optimalisasi jam-jam sepi.

**Berapa keuntungan hari ini?**

- `gemini-3.5-flash-lite`: Data keuntungan belum tersedia. Yang tercatat baru penjualan, dengan omset Rp1.250.000.
- `gemini-3.6-flash`: Data keuntungan belum tersedia. Yang tercatat baru omset Rp1.250.000 dari 31 pesanan.
