# Evaluasi model rekomendasi menu

Dibuat oleh `training/train_recommender.py`. Data **sintetis** dari tim DS, 2026-06-01 sampai 2026-11-30.

## Pembersihan data

| Langkah | Jumlah |
| --- | ---: |
| Baris pesanan mentah | 5598 |
| Pesanan duplikat dibuang | 69 |
| Pesanan batal atau void dibuang | 53 |
| Baris item mentah | 16763 |
| Item duplikat dibuang | 193 |
| Nama menu rusak, produk diambil dari id | 456 |
| Id produk salah atau kosong, diambil dari nama | 174 |
| Item tidak bisa dikenali | 0 |
| Pesanan valid untuk model | 5476 |

Jumlah (`quantity`) tidak dipakai: model hanya perlu tahu produk apa yang dipesan.

## Cara uji

Satu produk disembunyikan dari sebuah pesanan, lalu model menebaknya dari produk lain (hanya pesanan dengan minimal 2 produk). Karena jawaban benarnya hanya satu, precision@3 maksimal 33,3%.

## Validasi (Oktober, 2609 percobaan), untuk memilih metode

| Metode | precision@1 | precision@3 | hit rate@3 |
| --- | ---: | ---: | ---: |
| popularity (baseline) | 23.2% | 14.3% | 42.9% |
| confidence | 27.1% | 17.0% | 51.0% |
| cosine | 29.2% | 18.3% | 54.8% |
| lift | 11.1% | 7.9% | 23.8% |

Dipilih: **cosine** (precision@3 tertinggi di antara metode co-occurrence).

## Uji akhir (November, 2478 percobaan)

| Metode | precision@1 | precision@3 | hit rate@3 |
| --- | ---: | ---: | ---: |
| popularity (baseline) | 23.6% | 14.8% | 44.4% |
| confidence | 26.2% | 17.0% | 50.9% |
| cosine | 29.5% | 18.4% | 55.2% |
| lift | 10.9% | 7.6% | 22.9% |
