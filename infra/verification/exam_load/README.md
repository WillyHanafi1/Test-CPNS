# Simulasi ujian serentak

[Laporan, hasil 17 Desember 2026 dan rencana uji ulang](../../../docs/exam-load-1000-2026-12-17.md) · [Data agregat dan observasi sintetis](../../../docs/load-reports/exam-1000-2026-12-17/)

## Menjalankan pengujian

Jalankan dari akar repositori. Gunakan Python 3.11+, Git dengan kedua commit historis, serta Docker Compose v2 yang mendukung `!reset`. Di Windows, ganti `python` dengan `backend/venv/Scripts/python.exe` bila diperlukan. Script memerlukan akses untuk membangun image dan mengambil dependency. Semua request ujian berjalan di jaringan internal verifikasi. Tidak ada opsi URL eksternal. Jangan menjalankan dua stack verifikasi bersamaan karena subnet `172.31.142.0/24` tetap.

```powershell
python infra/verification/exam_load/run.py new --users 10 --minutes 0.5 --live 10
python infra/verification/exam_load/run.py new
python infra/verification/exam_load/run.py old
python infra/verification/exam_load/run.py off
```

- `new` memakai backend `b3e1b697d856d0ee0737dde9f9070d0d392109eb`. `old` memakai `0e225219e700a5de15907518898eee1cacb4c92d`. `off` memakai backend yang sama dengan `new` dan menghilangkan permintaan aktivitas, analisis serta penggunaan laporan dari pembangkit trafik. Server masih menjalankan tugas berkala. Mengubah flag UI saja menghasilkan perbandingan berbeda.
- Untuk menguji perbaikan setelah di-commit, gunakan `new --head` dan `off --head`. Docker membaca `git archive` dari commit, sehingga perubahan yang belum di-commit tidak masuk backend. Pengaturan Compose dan skrip penguji diambil dari direktori kerja.
- Nilai bawaan adalah 1.000 peserta, 10 soal terakhir lewat HTTP, dan jendela 11 menit setelah lonjakan awal. `--users` menerima 1–1.000 peserta. Gunakan kelipatan 10 agar profil seimbang. `--live` menerima 10–110 soal. `--minutes` mengatur jendela setelah lonjakan. Misalnya `new --users 1000 --live 110 --minutes 95 --head` untuk semua soal tanpa pramuat. Distribusi waktu tetap sintetis. Periksa sisa waktu ujian dan jangan menyamakan hasil dengan simulasi 10 soal.
- Alur membuat project dan volume unik, menerapkan skema dan migrasi, mengisi pengguna sintetis, menjalankan peserta, mengambil snapshot DB, mengukur CPU lalu menghapus project, volume, dan image khusus itu. Jika proses berhenti paksa, periksa nama project yang tercetak sebelum membersihkan hanya project tersebut. Tidak perlu menghapus sumber daya Docker lainnya.
- Lihat direktori `tmp/exam-load/cpns1000-…` yang tercetak. `run.json` mencatat commit dan parameter. `<varian>.log` berisi kejadian, `<varian>-docker.log` sampel sumber daya, `<varian>-cpu.json` satu mikrobenchmark. Jangan mempublikasikan log mentah. Summary dan CSV dihasilkan otomatis. Kode keluar nonnol setelah audit berarti ada nilai, konfirmasi, pekerjaan, atau jawaban yang tidak cocok, atau peserta terhenti. Periksa juga target latensi dan kelengkapan laporan secara terpisah. Kegagalan infrastruktur sebelum audit perlu diagnosis tersendiri.

## Menggabungkan hasil

Salin hanya log klien dan sampel Docker ke satu folder untuk perbandingan lintas varian. Isi nama direktori sesuai output masing-masing. Jangan mencampur run dengan jumlah peserta atau waktu berbeda.

```powershell
$env:EXAM_LOAD_OUTPUT = Join-Path $PWD 'tmp/exam-load/comparison'
New-Item -ItemType Directory -Force -Path $env:EXAM_LOAD_OUTPUT
$folders = @{ new = 'cpns1000-aaa'; old = 'cpns1000-bbb'; off = 'cpns1000-ccc' }
foreach ($v in $folders.Keys) {
    $folder = Join-Path 'tmp/exam-load' $folders[$v]
    foreach ($name in @("$v.log", "$v-docker.log")) {
        Copy-Item -LiteralPath (Join-Path $folder $name) -Destination $env:EXAM_LOAD_OUTPUT
    }
}
python infra/verification/exam_load/aggregate.py off old new
```

`aggregate.py` juga menerima satu atau dua nama varian. `summary.json` memakai persentil nearest rank. Di `groups` urutannya p50, p95, p99. Di `raw` dan `browser` urutannya jumlah, p50, p95, p99, maksimum. Kosong berarti tidak teramati. `cohorts.csv` merangkum profil, `participants.csv` berisi jejak ringkas per peserta buatan, `windows.csv` mengelompokkan permintaan per 30 detik menurut waktu selesai. `wrong_stored_score` pada run baru membandingkan bobot opsi di revisi soal dengan nilai untuk sesi selesai. Audit ini ditambahkan sesudah uji historis. Kolom `score_mismatch` juga menghitung sesi belum selesai dan hanya menggunakan pilihan yang dikonfirmasi klien.

## Mengukur UI secara terpisah

Siapkan dependency frontend dan Chromium Playwright. Jalankan build Next.js dari checkout frontend yang ingin diuji. Pastikan port lokal 3429 kosong. API dan gambar simulasi diintersep di browser. Tes ini tidak meneruskan request ujian ke stack Docker.

```powershell
$env:EXAM_LOAD_OUTPUT = Join-Path $PWD 'tmp/exam-load/comparison'
$env:STEPS = '70'
$env:DRILL_RUN = 'control'
Push-Location frontend
$env:NEXT_PUBLIC_API_URL = 'http://localhost:8017'
npm run build
node node_modules/@playwright/test/cli.js test -c ../infra/verification/exam_load/browser.config.cjs
Pop-Location
```

Untuk mengulang tes navigasi selama beban, jalankan perintah Playwright di terminal lain dari `frontend` dengan argumen tambahan `check-ui`. Gunakan `DRILL_RUN=newload`, `oldload` atau `offload` sesuai run. `control`, `newload` dan `oldload` menguji perekam v1 dan v2 di build yang sama. `offload` memakai kondisi waktu mulai kosong sebagai pembanding tanpa perekam. Setelah file `*-browser.json` tersedia, jalankan ulang `aggregate.py` di folder perbandingan. Uji skor dengan `check-score` mensimulasikan respons cepat dan lambat. Uji tidak mengukur satu browser untuk setiap peserta.

Tes `check-poll` membuka halaman hasil dengan respons pertama `processing`. Setiap respons lanjutan berisi nilai akhir. Dua putaran mengatur latensi 800 dan 3.500 ms. File `poll-browser.json` mencatat waktu sejak respons pertama, pembatalan oleh klien, serta daftar awal, akhir dan status request. Jalankan lagi setelah mengubah strategi polling untuk memeriksa apakah pembatalan berulang sudah hilang.

## Memeriksa perubahan skrip

```powershell
python -m ruff check infra/verification/exam_load --select I,F,E4,E7,E9
python -m ruff format --check infra/verification/exam_load
node frontend/node_modules/prettier/bin/prettier.cjs --check "infra/verification/exam_load/*.cjs"
python infra/verification/exam_load/run.py new --users 10 --minutes 0.5 --live 10
```
