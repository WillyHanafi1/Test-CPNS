import { shuffle } from "./logic";
export const pairs = [
  [
    "Saya menyusun urutan kerja sebelum mulai.",
    "Saya memulai dari bagian yang paling jelas.",
  ],
  [
    "Saya menguji ide lewat diskusi.",
    "Saya menulis draf sebelum meminta tanggapan.",
  ],
  [
    "Saya lebih mudah belajar dari contoh.",
    "Saya lebih mudah belajar dari prinsip dasar.",
  ],
  [
    "Saya menikmati tugas mendalam yang panjang.",
    "Saya menikmati beberapa tugas pendek yang beragam.",
  ],
  [
    "Saya merangkum rapat dengan diagram.",
    "Saya merangkum rapat dengan daftar poin.",
  ],
  [
    "Saya memilih memberi masukan secara lisan.",
    "Saya memilih memberi masukan secara tertulis.",
  ],
  [
    "Saya memeriksa rincian satu demi satu.",
    "Saya memeriksa gambaran besar lebih dahulu.",
  ],
  [
    "Saya menyukai jadwal kerja yang tetap.",
    "Saya menyukai jadwal kerja yang fleksibel.",
  ],
  [
    "Saya menyiapkan beberapa alternatif sekaligus.",
    "Saya memperdalam satu alternatif terlebih dahulu.",
  ],
  [
    "Saya meminta masukan di tengah proses.",
    "Saya meminta masukan setelah draf selesai.",
  ],
  [
    "Saya memilih berdiskusi berdua.",
    "Saya memilih berdiskusi dalam kelompok.",
  ],
  ["Saya mencatat ide saat muncul.", "Saya merangkum ide pada akhir sesi."],
  [
    "Saya lebih sering mengatur pembagian tugas.",
    "Saya lebih sering menyatukan hasil kerja.",
  ],
  [
    "Saya membandingkan beberapa sumber sejak awal.",
    "Saya memulai dari satu sumber utama.",
  ],
  [
    "Saya memakai daftar periksa tertulis.",
    "Saya memakai pengingat di kalender.",
  ],
  [
    "Saya menyukai peran yang melibatkan banyak pertemuan.",
    "Saya menyukai peran dengan waktu fokus panjang.",
  ],
  [
    "Saya mencoba alat baru lewat latihan mandiri.",
    "Saya belajar alat baru lewat demonstrasi rekan.",
  ],
  [
    "Saya menjelaskan hasil lewat angka.",
    "Saya menjelaskan hasil lewat contoh kasus.",
  ],
  [
    "Saya memulai hari dengan tugas terberat.",
    "Saya memulai hari dengan tugas singkat.",
  ],
  [
    "Saya nyaman menunjukkan proses kerja saya.",
    "Saya nyaman mempresentasikan hasil akhir.",
  ],
  [
    "Saya menyelesaikan satu berkas setiap kali.",
    "Saya memproses berkas sejenis sekaligus.",
  ],
  [
    "Saya menggunakan catatan untuk mengingat janji.",
    "Saya menggunakan alarm untuk mengingat janji.",
  ],
  ["Saya menentukan target per hari.", "Saya menentukan target per minggu."],
  [
    "Saya memecah persoalan menjadi langkah kecil.",
    "Saya memetakan hubungan antarbagian dahulu.",
  ],
];
export const scale = [
  "Sangat tidak setuju",
  "Tidak setuju",
  "Netral",
  "Setuju",
  "Sangat setuju",
];
export type Prompt = { id: number; order: number[] };
export type Response = Prompt & { value: number | null; ms: number };
export function makeSet(likert: boolean, count: number) {
  const ids = shuffle(pairs.map((_, i) => i)).slice(0, count);
  const base = ids.map((id) => ({
    id,
    order: likert ? [0, 1, 2, 3, 4] : shuffle([0, 1]),
  }));
  // Repeat one quarter after at least half a block. Swap paired alternatives.
  const repeats = shuffle(base.slice(0, count / 2)).slice(0, count / 4);
  return base.concat(
    repeats.map(({ id, order }) => ({
      id,
      order: likert ? order : [...order].reverse(),
    })),
  );
}
export function consistency(rows: Response[]) {
  const seen = new Map<number, Response>();
  const checks: { id: number; first: number; again: number }[] = [];
  for (const row of rows) {
    const prev = seen.get(row.id);
    if (prev && prev.value !== null && row.value !== null)
      checks.push({ id: row.id, first: prev.value, again: row.value });
    seen.set(row.id, row);
  }
  return checks;
}
