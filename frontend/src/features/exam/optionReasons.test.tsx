import { expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import {
  AnswerChoices,
  ReviewChoices,
  type ReviewQuestion,
} from "./ExamLayout";
import { optionReasons } from "./optionReasons";

const tkp: ReviewQuestion = {
  id: "tkp",
  number: 66,
  segment: "TKP",
  content: "Bagaimana menangani laporan?",
  selected_option_id: "id-E",
  discussion: [
    "Jawaban dengan skor tertinggi adalah **Opsi C** (5 poin).",
    "",
    "- **Opsi C (5 poin):** Warga mendapat **nomor aduan** dan jadwal.",
    "- **Opsi E (4 poin):** Jadwal tindak lanjut belum jelas.",
    "- **Opsi A (3 poin):** Warga harus mendatangi loket kembali.",
    "- **Opsi D (2 poin):** Laporan hanya diteruskan secara lisan.",
    "- **Opsi B (1 poin):** Laporan tidak tercatat.",
  ].join("\r\n"),
  options: Array.from("ABCDE", (label, i) => ({
    id: "id-" + label,
    label,
    content: "Tindakan " + label,
    score: [3, 1, 5, 2, 4][i],
  })),
};
const options = tkp.options.map((o) => ({
  ...o,
  score: o.label === "C" ? 5 : 0,
}));
const parse = (text: string) => optionReasons(text, tkp.options, "TKP");

test("review matches labels rather than score order, highlights selected vs best and leaves other reasons available", () => {
  render(<ReviewChoices question={tkp} zoom={vi.fn()} />);
  expect(
    screen.getByRole("complementary", { name: "Perbandingan jawaban" }),
  ).toHaveTextContent("E dan C · Selisih 1 poin");
  const list = within(screen.getByRole("list", { name: "Opsi soal 66" }));
  expect(list.getAllByRole("listitem")).toHaveLength(5);
  const details = (label: string) =>
    list.getByText(new RegExp("Mengapa opsi " + label)).closest("details");
  expect(details("C")).toHaveAttribute("open");
  expect(details("C")).toHaveTextContent("nomor aduan");
  expect(details("E")).toHaveAttribute("open");
  expect(details("E")).toHaveTextContent("Jadwal tindak lanjut");
  expect(details("A")).not.toHaveAttribute("open");
  expect(details("A")).toHaveTextContent("mendatangi loket");
});

test("an active exam never renders comparisons, weights or reasons", () => {
  render(
    <AnswerChoices
      question={tkp}
      selected="id-E"
      disabled={false}
      choose={vi.fn()}
      zoom={vi.fn()}
    />,
  );
  expect(
    screen.queryByText(/Jadwal tindak lanjut|Mengapa opsi|poin/),
  ).toBeNull();
  expect(screen.queryByRole("complementary")).toBeNull();
});

test("review preserves inline math and clickable diagrams in authored explanations", () => {
  const zoom = vi.fn();
  const discussion =
    "- **Opsi C:** Hasil $2+2=4$ ![Skema](https://example.test/skema.png)";
  render(
    <ReviewChoices
      question={{ ...tkp, options, discussion, segment: "TIU" }}
      zoom={zoom}
    />,
  );
  expect(document.querySelector(".katex")).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Perbesar skema" }));
  expect(zoom).toHaveBeenCalledWith({
    src: "https://example.test/skema.png",
    label: "Skema",
  });
});

test("older TKP prose is recognized only with a complete matching set", () => {
  const compact =
    "Jawaban dengan skor tertinggi adalah Opsi C (5 poin). Opsi C=5 (tuntas), Opsi E=4 (jadwal belum jelas), Opsi A=3 (kunjungan ulang), Opsi D=2 (pesan lisan), Opsi B=1 (tidak tercatat).";
  expect(parse(compact).reasons.get("E")).toBe("jadwal belum jelas");
  expect(parse(compact.split(", Opsi B")[0]).reasons.size).toBe(0);
  const scored =
    "Opsi B (1) Tidak tercatat. Opsi D (skor 2) Hanya lisan. Opsi E (4) Jadwal tidak jelas. Opsi A (skor 3) Kembali. Opsi C (5) Masalah tuntas.";
  expect(parse(scored).reasons.get("D")).toBe("Hanya lisan.");
  expect(parse(scored.replace("D (skor 2)", "D (skor 4)")).issue).toContain(
    "opsi D",
  );
});

test("partial bullets are allowed, stale scores, duplicate labels and incorrect keys are withheld", () => {
  expect(parse("- **Opsi A (3 poin):** Loket tutup.").reasons.size).toBe(1);
  for (const text of [
    "- **Opsi A (1 poin):** Loket tutup.",
    "- **Opsi A:** Alasan lama.\n- **Opsi A:** Alasan baru.",
    "Jawaban dengan skor tertinggi adalah **Opsi A** (5 poin).\n- **Opsi A:** Keliru.",
  ]) {
    const result = parse(text);
    expect(result.issue).toBeTruthy();
    expect(result.reasons.size).toBe(0);
  }
});

test("no speculative assignments for grouped options, fenced examples or references in math", () => {
  const text =
    "Opsi A dan D kurang tepat karena tertukar.\n```\n- **Opsi B:** Contoh saja.\n```\n$$\n- Opsi C: 4\n$$";
  expect(optionReasons(text, options, "TWK").reasons.size).toBe(0);
  expect(
    optionReasons("Pembahasan belum tersedia.", options, "TIU").reasons.size,
  ).toBe(0);
  const intro =
    "Jawaban yang benar adalah Opsi C. Keputusan dibuat bersama. Opsi E salah karena mengabaikan pendapat warga.";
  const { reasons } = optionReasons(intro, options, "TWK");
  expect(reasons.get("C")).toBe("Keputusan dibuat bersama.");
  expect(reasons.get("E")).toBe(
    "Opsi E salah karena mengabaikan pendapat warga.",
  );
});

test("blank and tied answers have no arbitrary comparison", () => {
  const { rerender } = render(
    <ReviewChoices
      question={{ ...tkp, selected_option_id: null }}
      zoom={vi.fn()}
    />,
  );
  expect(screen.queryByRole("complementary")).toBeNull();
  rerender(
    <ReviewChoices
      question={{
        ...tkp,
        options: tkp.options.map((o) => ({
          ...o,
          score: o.label === "D" ? 5 : o.score,
        })),
      }}
      zoom={vi.fn()}
    />,
  );
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(screen.queryByText(/Mengapa opsi/)).toBeNull();
});
