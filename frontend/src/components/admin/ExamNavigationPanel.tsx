import { useState } from "react";
import { useResource } from "@/lib/useResource";
import { ErrorPanel, Loading } from "@/components/AppShell";

const names = {
  button: "Tombol sebelumnya / berikutnya",
  keyboard: "Keyboard",
  sidebar: "Daftar samping",
  map: "Daftar pop-up",
  dialog: "Konfirmasi selesai",
};

type Diagnostics = {
  usage?: {
    views: number;
    exposed: number;
    opened: number;
    ordinary: number;
    score_p95_ms: number | null;
  } | null;
  pending: number;
  oldest_seconds: number | null;
  complete: number;
  partial: number;
  absent: number;
  routes:
    | {
        route: keyof typeof names;
        count: number;
        canceled: number;
        median_ms: number | null;
        p95_ms: number | null;
      }[]
    | null;
};

export default function ExamNavigationPanel() {
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useResource<Diagnostics>(
    "/admin/analytics/exam-navigation",
    open,
  );
  return (
    <details
      className="rounded-xl border border-line bg-surface p-5"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        Pencatatan dan kecepatan navigasi ujian
      </summary>
      {loading && <Loading />}
      {error && <ErrorPanel message={error} retry={reload} />}
      {data && (
        <div className="mt-4 space-y-3 text-sm">
          <p>
            Antrean saat ini · {data.pending} sesi menunggu
            {data.oldest_seconds != null &&
              ` · tertua ${Math.floor(data.oldest_seconds / 60)} menit`}
          </p>
          <p>
            Dalam 7 hari · {data.complete} lengkap · {data.partial} parsial ·{" "}
            {data.absent} tanpa catatan
          </p>
          {data.usage && (
            <p>
              Dari {data.usage.views} kunjungan ke Hasil yang tercatat,{" "}
              {data.usage.ordinary} membuka pembahasan biasa. Tautan prioritas
              dibuka {data.usage.opened} kali dari {data.usage.exposed} tampilan
              {data.usage.exposed > 0 &&
                " (" +
                  (
                    (100 * data.usage.opened) /
                    data.usage.exposed
                  ).toLocaleString("id-ID", { maximumFractionDigits: 1 }) +
                  "%)"}
              .
              {data.usage.score_p95_ms != null &&
                " Waktu dari membuka Hasil sampai skor muncul, p95 " +
                  (data.usage.score_p95_ms / 1000).toLocaleString("id-ID") +
                  " detik."}
            </p>
          )}
          <p className="text-muted">
            Waktu sampai soal tujuan dan gambarnya tampil, termasuk waktu
            perangkat. Tujuh hari kalender WIB. Median dan p95 dibulatkan ke
            atas per 10 ms, mulai 20 perpindahan per cara.
          </p>
          {data.routes?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th>Navigasi</th>
                    <th>Sampel</th>
                    <th>Terputus</th>
                    <th>Median</th>
                    <th>p95</th>
                  </tr>
                </thead>
                <tbody>
                  {data.routes.map((row) => (
                    <tr key={row.route}>
                      <th scope="row">{names[row.route]}</th>
                      <td>{row.count}</td>
                      <td>{row.canceled}</td>
                      <td>
                        {row.median_ms == null ? "—" : row.median_ms + " ms"}
                      </td>
                      <td>{row.p95_ms == null ? "—" : row.p95_ms + " ms"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              {data.routes
                ? "Belum ada sampel navigasi."
                : "Statistik navigasi belum tersedia."}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
