# Kontrak API AI — v1 (draf)

Status: disetujui AE, **menunggu persetujuan FS**. Sumber kebenaran: `app/schemas.py`. Contoh JSON ada di `examples/` (angkanya ilustrasi).

## Alur

```
Frontend → PHP /api/ai/*  →  AI service /v1/*  →  Gemini
          (cek token,        (stateless)
           rangkum DB)
```

Frontend tidak memanggil AI service secara langsung. PHP mengirim header `X-Internal-Key`.

## Endpoint

| AI service | Usulan proxy PHP | Request | Response 200 | Tersedia |
| --- | --- | --- | --- | --- |
| `GET /health` | – | – | `{status, version}` | Fase 0 |
| `POST /v1/insight` | `POST /api/ai/insight` | `insight_request.json` | `assistant_response.json` | Sudah |
| `POST /v1/chat` | `POST /api/ai/chat` | `chat_request.json` | `assistant_response.json` | Sudah |
| `POST /v1/recommendations` | `POST /api/ai/recommendations` | `recommendation_request.json` | `recommendation_response.json` | Sudah |

## Cara PHP mengisi ringkasan penjualan

| Field | Wajib | Aturan |
| --- | --- | --- |
| `period` | ya | `today`, `7days`, atau `month` (sama dengan `/api/reports/summary`) |
| `timezone` | tidak | Default `Asia/Jakarta` |
| `kpi` | ya | Tanpa transaksi void, kecuali `void_count`. `portions_sold` menghitung semua unit menu |
| `previous_kpi` | tidak | `today`: kemarin. `7days`: 7 hari sebelumnya. `month`: jumlah hari yang sama di bulan lalu |
| `top_menu` | ya | Maksimal 10, urut `qty` terbanyak. Kosong jika belum ada penjualan |
| `peak_hours` | ya | Semua jam operasional, termasuk yang 0 pesanan (agar jam sepi terlihat). Untuk `today`, hanya jam yang sudah lewat (jam yang sedang berjalan belum dimasukkan), supaya jam yang belum tiba tidak terbaca sepi. Kosong jika belum ada penjualan |
| `by_channel` | tidak | `dine_in`, `takeaway`, `whatsapp`, `grabfood`, `shopeefood`, `gofood` |
| `low_stock` | tidak | Bahan dengan `stock <= min_stock` |

Field lain ditolak. `customer_note` dan data pelanggan tidak boleh dikirim.

## Rekomendasi menu

Request: `product_ids` (isi keranjang, `products.id`) dan `limit` (1–5, default 3). Response: daftar `product_id` berurut dari `score` tertinggi; produk yang sudah di keranjang tidak ikut.

- PHP mengambil nama, harga, dan ketersediaan dari database, lalu membuang produk yang tidak tersedia. Minta `limit: 5` jika ingin tetap menampilkan 3.
- `score` hanya untuk mengurutkan, jangan ditampilkan sebagai persentase.
- `strategy: popularity` berarti keranjang tidak dikenal model (misalnya hanya menu baru), sehingga yang dikirim adalah menu terlaris.
- Daftar bisa lebih pendek dari `limit`, atau kosong.
- Model mengenal id 1–24 dari seed saat ini. Menu baru tidak direkomendasikan sampai model dilatih ulang.
- Tidak memakai Gemini, jadi tidak menghabiskan kuota.

## Error

Format: `{error, message, fallback?}`. `message` berbahasa Indonesia dan bisa langsung ditampilkan.

Batas waktu panggilan Gemini 20 detik, jadi timeout di PHP harus lebih lama (misalnya 30 detik). PHP perlu membaca body juga saat status bukan 200, karena `fallback` ada di sana.

Pertanyaan di luar topik tetap berstatus 200, dengan `in_scope: false`, `summary` berisi kalimat penolakan, serta `highlights` dan `recommendations` kosong. Jawaban model yang memuat angka di luar payload dibuang dan menjadi 502 dengan `fallback`.

Insight yang sama disimpan di memori selama satu hari (`source: "cache"`). Jika penjualan nol, jawabannya `rule_based` tanpa memanggil Gemini.

| HTTP | `error` | Kapan | `fallback` |
| --- | --- | --- | --- |
| 401 | `unauthorized` | `X-Internal-Key` salah atau tidak ada | tidak |
| 422 | `invalid_request` | Payload tidak sesuai skema | tidak |
| 429 | `rate_limited` | Kuota Gemini habis | ya |
| 502 | `upstream_invalid_response` | Jawaban model tidak bisa dipakai | ya |
| 503 | `upstream_unavailable` | Gemini tidak bisa dihubungi | ya |
| 504 | `upstream_timeout` | Gemini terlalu lambat | ya |

`fallback` berisi ringkasan rule-based, hanya untuk `/v1/insight` dan `/v1/chat`. Jika AI service sendiri mati, PHP/frontend harus menampilkan pesannya sendiri.

## Yang diperlukan dari FS

1. Proxy `/api/ai/*` dengan pemeriksaan token (termasuk `expires_at`) dan role owner.
2. Query agregasi: `void_count`, `top_menu`, `peak_hours`, `previous_kpi`.
3. Timezone `Asia/Jakarta` di PHP dan MySQL.
4. Kolom jalur penjualan untuk enam nilai `by_channel`.
