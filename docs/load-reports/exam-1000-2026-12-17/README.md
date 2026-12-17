# Data Agregat Simulasi 1.000 Peserta (17 Desember 2026)

Folder ini hanya berisi data agregat dan observasi sintetis anonim (tanpa log mentah, token, email, header HTTP, atau body permintaan). Lihat laporan lengkap, analisis akar penyebab, dan rencana perbaikan di [Laporan Uji Beban 1.000 Peserta](../../exam-load-1000-2026-12-17.md) serta cara mengulang simulasi di [Panduan Simulasi Ujian Serentak](../../../infra/verification/exam_load/README.md).

## Daftar Berkas

| Berkas | Sumber | Isi |
| --- | --- | --- |
| [`summary.json`](summary.json) | `infra/verification/exam_load/aggregate.py off old new` | Ringkasan lengkap per varian (`off`, `old`, `new`), 14 kohort, statistik HTTP mentah, sampel antrean 5 detik, penggunaan CPU/memori container, hasil 2.240 perpindahan soal Chromium (`browser`), dan isolasi paint skor (`paint`). |
| [`cohorts.csv`](cohorts.csv) | `infra/verification/exam_load/aggregate.py` | Tabel panjang (long format) metrik p50/p95/p99 per varian dan per 14 kohort (semua peserta, 10 profil perilaku, dan 3 gelombang pengumpulan). |
| [`participants.csv`](participants.csv) | `infra/verification/exam_load/diagnostics.py` | 3.000 baris ringkasan anonim per peserta virtual (`vu` 0–999 untuk `off`, `old`, `new`): profil, gelombang, jumlah jawaban tersimpan, durasi penilaian DB, status berhenti, latensi autosave/submit/skor, status laporan analisis. |
| [`windows.csv`](windows.csv) | `infra/verification/exam_load/diagnostics.py` | Agregasi permintaan per jendela 30 detik relatif terhadap tenggat (`from_deadline_s..until_deadline_s`) per jenis operasi: jumlah selesai, sukses, 503, timeout, lainnya, retry, p50/p95 sukses, dan maksimum. |
| [`poll-browser.json`](poll-browser.json) | `infra/verification/exam_load/check-poll.spec.cjs` | Bukti reproduksi bug polling 2,5 detik di Chromium pada latensi `/exam/result/{id}` 800 ms vs 3.500 ms (jumlah pembatalan klien, waktu tampil skor, dan jejak tiap request). |
| [`old-cpu.json`](old-cpu.json) | `infra/verification/exam_load/cpu.py old` | Mikrobenchmark CPU Python murni dan ukuran payload untuk format aktivitas/laporan v1 (`0e22521`). |
| [`new-cpu.json`](new-cpu.json) | `infra/verification/exam_load/cpu.py new` | Mikrobenchmark CPU Python murni dan ukuran payload untuk format aktivitas/laporan v2 (`b3e1b69`). |

## Konvensi Nilai

- Seluruh durasi dalam milidetik (`ms`) kecuali kolom bertanda `_s` (detik) atau `_us` (mikrodetik pada `*-cpu.json`).
- Persentil menggunakan metode *nearest rank*.
- Pada `summary.json`: array di `groups` berurutan `[p50, p95, p99]`; array di `raw`, `resources`, `browser`, dan `paint` berurutan `[count, p50, p95, p99, max]`. Nilai `null` atau kosong berarti tidak teramati sampel.
- `wrong_stored_score` baru ditambahkan ke skrip replay sesudah uji historis 17 Desember 2026 dijalankan, sehingga tidak hadir sebagai kunci di `summary.json` historis ini (konsistensi skor terhadap bobot soal pada `old` diverifikasi terpisah terhadap PostgreSQL saat pengujian berlangsung).
