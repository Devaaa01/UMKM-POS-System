# Perbandingan model Gemini

Diperbarui 2026-12-03 13:23 WIB. Data contoh, 20 pertanyaan; 5 pertama diulang sampai 3 kali.

| Metrik | gemini-3.5-flash-lite | gemini-3.8-flash |
| --- | ---: | ---: |
| Panggilan selesai | 30/30 | 0/30 |
| Latensi median | 0.9 s | - |
| Latensi terlama | 1.5 s | - |
| Lebih dari 20 s | 0 | - |
| Lolos guardrails | 30/30 | - |
| Angka sama di 3 percobaan | 1/5 | - |
| Rata-rata token masuk / keluar | 1469 / 137 | - |
| Biaya per 1.000 request (tarif berbayar) | US$0.78 | - |

Pemakaian saat uji memakai free tier (tanpa biaya). Biaya dihitung dari tarif berbayar per 3 Desember 2026; tarif 3.8 Flash adalah harga perkenalan sampai 31 Desember 2026.

## Jawaban percobaan pertama (untuk menilai relevansi)

**Berapa omset hari ini?**

- `gemini-3.5-flash-lite`: Omset hari ini Rp1.250.000 dari 31 pesanan, naik dibanding periode sebelumnya (Rp1.180.000 dari 29 pesanan).

**Dibanding sebelumnya, penjualan naik atau turun?**

- `gemini-3.5-flash-lite`: Hari ini omset Rp1.250.000 dari 31 pesanan dan 78 item terjual, naik dibanding periode sebelumnya yang sebesar Rp1.180.000 dari 29 pesanan.

**Jam berapa paling sepi?**

- `gemini-3.5-flash-lite`: Jam paling sepi adalah pukul 10.00, 15.00, dan 20.00.

**Menu apa yang paling laku?**

- `gemini-3.5-flash-lite`: Menu utama terlaris adalah Ayam Paket Lengkap sebanyak 18 item, sedangkan minuman terlaris adalah Es Teh Manis sebanyak 20 item.

**Promo apa yang cocok untuk jam sepi?**

- `gemini-3.5-flash-lite`: Paling sepi pukul 10.00, 15.00, 20.00 dengan masing-masing 1 pesanan. Cocok untuk siapkan promo di jam-jam tersebut.

**Berapa jumlah pesanan hari ini?**

- `gemini-3.5-flash-lite`: Jumlah pesanan hari ini adalah 31 pesanan, naik dibanding periode sebelumnya yang 29 pesanan.

**Berapa rata-rata belanja per pesanan?**

- `gemini-3.5-flash-lite`: Rata-rata belanja per pesanan hari ini adalah Rp40.323, dibanding periode sebelumnya Rp40.690.

**Jam berapa paling ramai?**

- `gemini-3.5-flash-lite`: Jam paling ramai pukul 12.00 dengan 6 pesanan.

**Minuman apa yang paling laku?**

- `gemini-3.5-flash-lite`: Minuman paling laku hari ini adalah Es Teh Manis sebanyak 20 item.

**Berapa pendapatan dari Ayam Paket Lengkap?**

- `gemini-3.5-flash-lite`: Pendapatan dari Ayam Paket Lengkap adalah Rp360.000 dengan jumlah 18 item.

**Berapa Ayam + Nasi yang terjual?**

- `gemini-3.5-flash-lite`: Ayam + Nasi yang terjual hari ini adalah 11 item.

**Lebih banyak yang makan di tempat atau bawa pulang?**

- `gemini-3.5-flash-lite`: Pemesanan bawa pulang tercatat 17 pesanan, sedangkan makan di tempat 14 pesanan.

**Berapa omset dari pesanan bawa pulang?**

- `gemini-3.5-flash-lite`: Omset dari pesanan bawa pulang sebesar Rp690.000 dari 17 pesanan.

**Ada bahan yang perlu segera dibeli?**

- `gemini-3.5-flash-lite`: Ada bahan yang perlu segera dibeli, yaitu Ikan Lele dengan stok 2, di bawah batas minimum 3.

**Ada transaksi yang dibatalkan?**

- `gemini-3.5-flash-lite`: Hari ini ada 1 transaksi yang dibatalkan, dibanding periode sebelumnya yaitu 0 transaksi.

**Menu mana yang perlu didorong penjualannya?**

- `gemini-3.5-flash-lite`: Penjualan hari ini didominasi oleh menu utama Ayam Paket Lengkap dan Ayam + Nasi, serta minuman Es Teh Manis.

**Jam berapa saya harus siap karena pembeli banyak?**

- `gemini-3.5-flash-lite`: Paling ramai pukul 12.00 dengan 6 pesanan.

**Ringkas penjualan hari ini.**

- `gemini-3.5-flash-lite`: Hari ini omset Rp1.250.000 dari 31 pesanan dan 78 item, naik dibanding periode sebelumnya (Rp1.180.000 dari 29 pesanan dan 72 item).

**Apa yang sebaiknya saya perhatikan besok?**

- `gemini-3.5-flash-lite`: Omset hari ini Rp1.250.000 dari 31 pesanan dan 78 item, naik dibanding periode sebelumnya (Rp1.180.000 dari 29 pesanan dan 72 item). Stok Ikan Lele saat ini sisa 2, di bawah batas minimal 3.

**Berapa keuntungan hari ini?**

- `gemini-3.5-flash-lite`: Data keuntungan belum tersedia. Yang tercatat baru penjualan, dengan omset Rp1.250.000.
