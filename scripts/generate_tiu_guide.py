"""Render the public TIU guide. Requires ReportLab and Segoe UI or DejaVu Sans."""

import argparse
import json
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Flowable, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "frontend/src/content/tiu-guide.json"
OUTPUT = ROOT / "frontend/public/panduan/cara-cepat-tiu-cpns.pdf"
INK = colors.HexColor("#15213A")
MUTED = colors.HexColor("#4D5B75")
ACCENT = colors.HexColor("#4033A0")
PALE = colors.HexColor("#F0EEFF")
LINE = colors.HexColor("#D7DBE7")
PAPER = colors.HexColor("#F7F8FC")
MARGIN = 44
WIDTH = A4[0] - 2 * MARGIN


def register_fonts():
    candidates = [
        (Path("C:/Windows/Fonts"), "segoeui.ttf", "segoeuib.ttf"),
        (Path("/usr/share/fonts/truetype/dejavu"), "DejaVuSans.ttf", "DejaVuSans-Bold.ttf"),
    ]
    for directory, regular, bold in candidates:
        if (directory / regular).is_file() and (directory / bold).is_file():
            pdfmetrics.registerFont(TTFont("Guide", directory / regular))
            pdfmetrics.registerFont(TTFont("GuideBold", directory / bold))
            pdfmetrics.registerFontFamily("Guide", normal="Guide", bold="GuideBold")
            return
    raise SystemExit("Install DejaVu Sans or Segoe UI to render the guide.")


BODY = ParagraphStyle("Body", fontName="Guide", fontSize=11, leading=16, textColor=INK, spaceAfter=6)
SMALL = ParagraphStyle("Small", parent=BODY, fontSize=9.5, leading=14, textColor=MUTED, spaceAfter=4)
SECTION = ParagraphStyle("Section", parent=SMALL, fontName="GuideBold", textColor=ACCENT, spaceBefore=3)
DISPLAY = ParagraphStyle("Display", parent=BODY, fontName="GuideBold", fontSize=32, leading=38, spaceAfter=10)
TITLE = ParagraphStyle("Title", parent=DISPLAY, fontSize=23, leading=28, spaceAfter=6)
SUBTITLE = ParagraphStyle("Subtitle", parent=BODY, fontName="GuideBold", fontSize=13, leading=17, spaceBefore=7)
LEAD = ParagraphStyle("Lead", parent=BODY, fontSize=12, leading=17, textColor=MUTED, spaceAfter=12)
PAGE_REF = ParagraphStyle("Page ref", parent=SMALL, alignment=TA_RIGHT)


def plain(value, style=BODY):
    return Paragraph(escape(value), style)


def label(name, value, style=BODY):
    return Paragraph(f"<b>{escape(name)}.</b> {escape(value)}", style)


def local_link(text, destination):
    return f'<link href="#{destination}" color="#4033A0">{escape(text)}</link>'


def box(contents, fill=PAPER):
    table = Table([[contents]], colWidths=[WIDTH])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), fill),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 13),
        ("RIGHTPADDING", (0, 0), (-1, -1), 13),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    return table


class Diagram(Flowable):
    def __init__(self, kind):
        super().__init__()
        self.kind = kind
        self.width = WIDTH
        self.height = 85

    def draw(self):
        canvas = self.canv
        style = {
            "serial": ("Atas", "Kanan", "Bawah", "Kiri", "?"),
            "analogi": ("A", "B", "C", "?"),
            "matriks": ("Panel A", "Panel B", "Hasil"),
        }
        labels = style[self.kind]
        step = min(84, self.width / len(labels))
        origin = (self.width - step * len(labels)) / 2 + step / 2
        for index, title in enumerate(labels):
            x = origin + step * index
            canvas.setStrokeColor(LINE)
            canvas.setFillColor(PAPER)
            canvas.roundRect(x - 28, 19, 56, 56, 7, stroke=1, fill=1)
            canvas.setFillColor(INK)
            canvas.setFont("Guide", 9)
            canvas.drawCentredString(x, 5, title)
            if self.kind == "matriks":
                active = ((0, 1), (1, 2), (0, 2))[index]
                for cell in range(3):
                    canvas.setStrokeColor(ACCENT)
                    canvas.setFillColor(ACCENT if cell in active else colors.white)
                    canvas.rect(x - 20 + cell * 14, 40, 12, 12, stroke=1, fill=1)
            elif title == "?":
                canvas.setFont("GuideBold", 18)
                canvas.drawCentredString(x, 40, "?")
            elif self.kind == "serial":
                dx, dy = ((0, 19), (19, 0), (0, -19), (-19, 0))[index]
                canvas.setFillColor(ACCENT)
                canvas.circle(x + dx, 47 + dy, 3.4, stroke=0, fill=1)
                canvas.setStrokeColor(ACCENT)
                if index in (0, 3):
                    canvas.circle(x, 47, 7, stroke=1, fill=0)
                elif index == 1:
                    self.triangle(x, 47, False)
                else:
                    canvas.rect(x - 6.5, 40.5, 13, 13)
            else:
                canvas.setFillColor(ACCENT)
                canvas.setStrokeColor(ACCENT)
                direction = 1 if index == 0 else -1
                tip = x - 13 * direction
                canvas.line(tip - 9 * direction, 47, tip, 47)
                canvas.line(tip, 47, tip - 4 * direction, 51)
                canvas.line(tip, 47, tip - 4 * direction, 43)
                self.triangle(x, 47, index != 0)

    def triangle(self, x, y, filled):
        path = self.canv.beginPath()
        path.moveTo(x, y + 8)
        path.lineTo(x - 7, y - 5)
        path.lineTo(x + 7, y - 5)
        path.close()
        self.canv.drawPath(path, stroke=1, fill=int(filled))


def heading(text, destination, style=TITLE):
    paragraph = plain(text, style)
    paragraph.destination = destination
    paragraph.outline_title = text
    return paragraph


class GuideDocument(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, "destination"):
            self.canv.bookmarkPage(flowable.destination)
            self.canv.addOutlineEntry(flowable.outline_title, flowable.destination)


def cover(data):
    chapters = data["chapters"]
    page_by_id = {chapter["id"]: index for index, chapter in enumerate(chapters, start=2)}
    toc = [[plain("Materi", SECTION), plain("Halaman", PAGE_REF)]]
    for section in data["sections"]:
        count = sum(topic["count"] for topic in section["topics"])
        toc.append([plain(f'{section["name"]}  /  {count} soal di bank', SECTION), ""])
        for chapter in chapters:
            if chapter["section"] == section["name"]:
                key = chapter["id"]
                toc.append([Paragraph(local_link(chapter["title"], key), SMALL), plain(str(page_by_id[key]), PAGE_REF)])
    toc.append([Paragraph(local_link("Kunci latihan", "kunci"), SMALL), plain(str(len(chapters) + 2), PAGE_REF)])
    table = Table(toc, colWidths=[WIDTH - 65, 65])
    table.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, 0), 0.7, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
        ("TOPPADDING", (0, 0), (-1, -1), 1),
    ]))
    return [
        heading("Cara Cepat TIU CPNS", "daftar-isi", DISPLAY),
        plain("Strategi verbal, numerik, dan figural untuk latihan SKD 2026", LEAD),
        box([
            plain(f'{data["questions"]} soal TIU ditelaah dari {data["packages"]} paket TOCPNS.', SUBTITLE),
            plain("Soal dikelompokkan berdasarkan cara menyelesaikannya. Contoh dan latihan di panduan ini ditulis baru dengan pola yang sejenis.", SMALL),
        ], PALE),
        Spacer(1, 10),
        plain("Cara memakai panduan", SUBTITLE),
        plain("Baca contoh sampai paham alasan tiap langkah. Tutup contoh, kerjakan latihan tanpa melihat kunci, lalu catat bagian yang membuatmu ragu. Ulangi beberapa hari kemudian dengan tipe soal campuran.", SMALL),
        plain("Saat berlatih dengan timer, kerjakan dulu tipe soal yang langkah awalnya sudah jelas. Tandai soal yang belum bisa kamu lanjutkan dan kerjakan lagi pada putaran berikutnya.", SMALL),
        Spacer(1, 5),
        table,
    ]


def chapter_page(chapter):
    key_page = "sumber" if chapter["section"] == "Figural" else "kunci"
    page = [
        plain(chapter["section"], SECTION),
        heading(chapter["title"], chapter["id"]),
        plain(chapter["lead"], LEAD),
        plain("Cara cepat", SUBTITLE),
        *(label(name, method) for name, method in chapter["methods"]),
    ]
    if chapter.get("diagram"):
        page.extend([Spacer(1, 3), Diagram(chapter["diagram"]), Spacer(1, 5)])
    for example in chapter["examples"]:
        page.extend([Spacer(1, 6), box([
            plain(example["title"], SUBTITLE),
            plain(example["question"]),
            *(plain(step) for step in example["solution"]),
        ])])
    page.extend([
        Spacer(1, 8),
        label("Jebakan", chapter["pitfall"], SMALL),
        Spacer(1, 4),
        box([plain("Coba sendiri", SUBTITLE), plain(chapter["practice"][0]),
             Paragraph(local_link("Cek kunci setelah mencoba", key_page), SMALL)], PALE),
    ])
    return page


def keys(chapters):
    for chapter in chapters:
        yield KeepTogether([
            Paragraph(local_link(chapter["title"], chapter["id"]), SECTION),
            plain(chapter["practice"][1]),
        ])


def footer(canvas, doc):
    canvas.setStrokeColor(LINE)
    canvas.line(MARGIN, A4[1] - 38, A4[0] - MARGIN, A4[1] - 38)
    canvas.line(MARGIN, 37, A4[0] - MARGIN, 37)
    canvas.setFillColor(ACCENT)
    canvas.setFont("GuideBold", 9)
    canvas.drawString(MARGIN, A4[1] - 29, "TOCPNS")
    canvas.setFillColor(MUTED)
    canvas.setFont("Guide", 9)
    canvas.drawRightString(A4[0] - MARGIN, A4[1] - 29, "PANDUAN TIU 2026")
    canvas.drawString(MARGIN, 23, "tocpns.my.id/panduan/cara-cepat-tiu")
    canvas.drawRightString(A4[0] - MARGIN, 23, str(doc.page))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    register_fonts()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    doc = GuideDocument(
        str(args.output), pagesize=A4, leftMargin=MARGIN - 6, rightMargin=MARGIN - 6,
        topMargin=48, bottomMargin=48, title=data["title"], author="TOCPNS",
        subject="Panduan belajar berdasarkan analisis soal TIU dalam 21 paket TOCPNS",
        lang="id-ID", invariant=True,
    )
    chapters = data["chapters"]
    story = cover(data)
    for chapter in chapters:
        story.extend([PageBreak(), *chapter_page(chapter)])
    story.extend([
        PageBreak(), heading("Kunci latihan", "kunci"),
        plain("Verbal dan numerik", LEAD),
        *keys(chapter for chapter in chapters if chapter["section"] != "Figural"),
        PageBreak(), heading("Kunci figural dan sumber", "sumber"),
        *keys(chapter for chapter in chapters if chapter["section"] == "Figural"),
        Spacer(1, 10), plain("Dasar panduan", SUBTITLE),
        plain("Pemetaan mencakup 735 butir TIU dari 21 paket TOCPNS. Tiap butir masuk satu submateri utama. Teknik ditulis berdasarkan variasi yang muncul pada soal dan pembahasan, lalu diuji dengan contoh baru."),
        *(label(section["name"], " · ".join(f'{topic["name"]} ({topic["count"]})' for topic in section["topics"]), SMALL)
          for section in data["sections"]),
        Spacer(1, 8), plain("Acuan materi dan cara belajar", SUBTITLE),
    ])
    for title, url in data["sources"]:
        story.append(Paragraph(f'<link href="{escape(url)}" color="#4033A0">{escape(title)}</link>', BODY))
    doc.build(story, onFirstPage=footer, onLaterPages=footer)


if __name__ == "__main__":
    main()
