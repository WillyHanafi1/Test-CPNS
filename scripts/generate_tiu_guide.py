"""Render the public TIU guide. Requires ReportLab and Segoe UI or DejaVu Sans."""

import argparse
import json
import math
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Flowable,
    HRFlowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "frontend/src/content/tiu-guide.json"
OUTPUT = ROOT / "frontend/public/panduan/cara-cepat-tiu-cpns.pdf"
INK = colors.HexColor("#15213A")
MUTED = colors.HexColor("#4D5B75")
ACCENT = colors.HexColor("#4033A0")
ACCENT_SOFT = colors.HexColor("#6358C7")
TEAL = colors.HexColor("#0F766E")
PALE = colors.HexColor("#F1EFFF")
FORMULA_BG = colors.HexColor("#F5F4FF")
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


BODY = ParagraphStyle("Body", fontName="Guide", fontSize=10.3, leading=14.6, textColor=INK, spaceAfter=4.5)
SMALL = ParagraphStyle("Small", parent=BODY, fontSize=9.1, leading=13.0, textColor=MUTED, spaceAfter=3)
SECTION = ParagraphStyle("Section", parent=SMALL, fontName="GuideBold", textColor=ACCENT, spaceBefore=2, spaceAfter=2)
DISPLAY = ParagraphStyle("Display", parent=BODY, fontName="GuideBold", fontSize=30, leading=36, spaceAfter=8)
TITLE = ParagraphStyle("Title", parent=DISPLAY, fontSize=21.5, leading=26, spaceAfter=4)
SUBTITLE = ParagraphStyle("Subtitle", parent=BODY, fontName="GuideBold", fontSize=11.5, leading=15, spaceBefore=0, spaceAfter=3)
LEAD = ParagraphStyle("Lead", parent=BODY, fontSize=11.2, leading=15.5, textColor=MUTED, spaceAfter=7)
FORMULA_HEAD = ParagraphStyle(
    "FormulaHead",
    parent=SMALL,
    fontName="GuideBold",
    fontSize=8.0,
    leading=10.5,
    textColor=ACCENT,
    spaceAfter=3,
)
FORMULA = ParagraphStyle(
    "Formula",
    parent=BODY,
    fontName="GuideBold",
    fontSize=9.1,
    leading=13.0,
    textColor=INK,
    leftIndent=10,
    firstLineIndent=-10,
    spaceAfter=2,
)
GRID_CELL = ParagraphStyle(
    "GridCell",
    parent=BODY,
    fontName="GuideBold",
    fontSize=8.9,
    leading=11.5,
    textColor=INK,
    alignment=1,
    spaceAfter=0,
)
STEP = ParagraphStyle(
    "Step",
    parent=BODY,
    fontSize=9.9,
    leading=14.0,
    leftIndent=14,
    firstLineIndent=-14,
    spaceAfter=2.5,
)
ANSWER_INLINE = ParagraphStyle("AnswerInline", parent=BODY, fontSize=10.0, leading=14.2, textColor=INK, spaceBefore=2, spaceAfter=1)
PAGE_REF = ParagraphStyle("Page ref", parent=SMALL, alignment=TA_RIGHT)
KEY_ROW = ParagraphStyle("KeyRow", parent=BODY, fontSize=9.2, leading=12.8, spaceAfter=4.2)
CTA_TEXT = ParagraphStyle("CtaText", parent=BODY, fontSize=9.3, leading=13.2, textColor=INK, spaceAfter=0)


def _fmt(value):
    return escape(value).replace("\n", "<br/>")


def plain(value, style=BODY):
    return Paragraph(_fmt(value), style)


def label(name, value, style=BODY):
    return Paragraph(f"<b>{escape(name)}.</b> {_fmt(value)}", style)


def local_link(text, destination):
    return f'<link href="#{destination}" color="#4033A0">{escape(text)}</link>'


def box(contents, fill=PAPER, pad_v=7):
    table = Table([[contents]], colWidths=[WIDTH])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), fill),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), pad_v),
        ("BOTTOMPADDING", (0, 0), (-1, -1), pad_v),
    ]))
    return table


def formula_box(lines, grid=None):
    rows = [Paragraph("POLA CEPAT", FORMULA_HEAD)]
    if grid:
        inner_w = WIDTH - 22
        cols = len(grid[0])
        grid_table = Table(
            [[Paragraph(_fmt(cell), GRID_CELL) for cell in row] for row in grid],
            colWidths=[inner_w / cols] * cols,
        )
        grid_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.45, LINE),
            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))
        rows.extend([grid_table, Spacer(1, 5)])
    for item in lines:
        rows.append(Paragraph(f'<font color="#4033A0">•</font> {_fmt(item)}', FORMULA))
    table = Table([[rows]], colWidths=[WIDTH])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), FORMULA_BG),
        ("LINEBEFORE", (0, 0), (0, -1), 3.0, ACCENT),
        ("LINEABOVE", (0, 0), (-1, 0), 0.5, LINE),
        ("LINEBELOW", (0, -1), (-1, -1), 0.5, LINE),
        ("LINEAFTER", (-1, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("RIGHTPADDING", (0, 0), (-1, -1), 11),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


class Diagram(Flowable):
    HEIGHTS = {
        "matriks": 134,
        "serial": 82,
        "analogi": 82,
        "venn": 106,
        "slots": 64,
        "graf": 88,
        "deret": 72,
    }

    def __init__(self, kind):
        super().__init__()
        self.kind = kind
        self.width = WIDTH - 24
        self.height = self.HEIGHTS[kind]

    def draw(self):
        dispatch = {
            "matriks": self.draw_matrix,
            "serial": self.draw_panels,
            "analogi": self.draw_panels,
            "venn": self.draw_venn,
            "slots": self.draw_slots,
            "graf": self.draw_graf,
            "deret": self.draw_deret,
        }
        dispatch[self.kind]()

    def draw_panels(self):
        canvas = self.canv
        style = {
            "serial": ("1", "2", "3", "4", "?"),
            "analogi": ("A", "B", "C", "D (?)"),
        }
        labels = style[self.kind]
        step = min(84, self.width / len(labels))
        origin = (self.width - step * len(labels)) / 2 + step / 2
        for index, title in enumerate(labels):
            x = origin + step * index
            canvas.setStrokeColor(LINE)
            canvas.setFillColor(colors.white)
            canvas.roundRect(x - 27, 20, 54, 54, 7, stroke=1, fill=1)
            canvas.setFillColor(MUTED)
            canvas.setFont("GuideBold", 8.5)
            canvas.drawCentredString(x, 6, title)
            if "?" in title:
                canvas.setFillColor(ACCENT)
                canvas.setFont("GuideBold", 18)
                canvas.drawCentredString(x, 40, "?")
            elif self.kind == "serial":
                dx, dy = ((0, 18), (18, 0), (0, -18), (-18, 0))[index]
                canvas.setFillColor(ACCENT)
                canvas.circle(x + dx, 47 + dy, 3.3, stroke=0, fill=1)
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
                middle = x + (17 if index == 1 else -17)
                tip = middle + 4 * direction
                canvas.line(tip - 9 * direction, 47, tip, 47)
                canvas.line(tip, 47, tip - 4 * direction, 51)
                canvas.line(tip, 47, tip - 4 * direction, 43)
                self.triangle(x, 47, index != 0)

    def draw_matrix(self):
        canvas = self.canv
        panels = (
            ((0, 1), "triangle"), ((1, 2), "square"), ((0, 2), "circle"),
            ((0, 2), "square"), ((0, 1, 2), "circle"), ((1,), "triangle"),
            ((1, 2), "circle"), ((0,), "triangle"), ((), "?"),
        )
        for index, (active, shape) in enumerate(panels):
            row, col = divmod(index, 3)
            x = self.width / 2 + (col - 1) * 72
            y = 110 - row * 41
            canvas.setStrokeColor(LINE)
            canvas.setFillColor(colors.white)
            canvas.roundRect(x - 32, y - 17, 64, 34, 6, stroke=1, fill=1)
            canvas.setStrokeColor(ACCENT)
            canvas.setFillColor(ACCENT)
            if shape == "?":
                canvas.setFont("GuideBold", 15)
                canvas.drawCentredString(x, y - 5, "?")
                continue
            for cell in range(3):
                canvas.setFillColor(ACCENT if cell in active else colors.white)
                canvas.rect(x + (cell - 1) * 10 - 3, y + 5, 6, 6, stroke=1, fill=1)
            if shape == "triangle":
                self.triangle(x, y - 8, False)
            elif shape == "square":
                canvas.rect(x - 5, y - 13, 10, 10)
            else:
                canvas.circle(x, y - 8, 5)

    def draw_venn(self):
        """Silogisme set diagram: Relawan malam ⊂ Kartu akses, Tamu disjoint, Tim arsip intersects Relawan malam."""
        c = self.canv
        cx = self.width / 2
        # Outer circle: Punya kartu akses
        c.setStrokeColor(ACCENT)
        c.setFillColor(colors.HexColor("#EFEDFF"))
        c.setLineWidth(1.1)
        c.circle(cx - 52, 54, 37, stroke=1, fill=1)
        c.setFillColor(ACCENT)
        c.setFont("GuideBold", 8.0)
        c.drawCentredString(cx - 52, 95, "Punya kartu akses")

        # Inner circle: Relawan malam
        c.setStrokeColor(ACCENT)
        c.setFillColor(colors.white)
        c.circle(cx - 50, 50, 22, stroke=1, fill=1)
        c.setFillColor(INK)
        c.setFont("Guide", 7.6)
        c.drawCentredString(cx - 48, 53, "Relawan")
        c.drawCentredString(cx - 48, 43, "malam")

        # Overlapping dashed circle: Tim arsip
        c.saveState()
        c.setDash(3, 2)
        c.setStrokeColor(TEAL)
        c.setLineWidth(1.2)
        c.circle(cx - 100, 47, 25, stroke=1, fill=0)
        c.restoreState()
        c.setFillColor(TEAL)
        c.setFont("GuideBold", 8.0)
        c.drawCentredString(cx - 134, 76, "Tim arsip")

        # Highlight intersection member dot
        c.setFillColor(TEAL)
        c.circle(cx - 72, 48, 3.3, stroke=0, fill=1)
        c.setFont("GuideBold", 7.6)
        c.drawCentredString(cx - 86, 6, "• anggota irisan (punya kartu akses, bukan tamu)")

        # Disjoint circle: Tamu
        c.setStrokeColor(MUTED)
        c.setFillColor(colors.white)
        c.setLineWidth(1.1)
        c.circle(cx + 86, 54, 27, stroke=1, fill=1)
        c.setFillColor(MUTED)
        c.setFont("GuideBold", 8.5)
        c.drawCentredString(cx + 86, 51, "Tamu")
        c.setFont("Guide", 7.5)
        c.drawCentredString(cx + 22, 57, "terpisah")
        c.drawCentredString(cx + 22, 47, "(tidak beririsan)")

    def draw_slots(self):
        """Analitis 4-slot sequence with [Beni–Dara] grouped block."""
        c = self.canv
        names = ["Ema", "Beni", "Dara", "Nara"]
        box_w, box_h, gap = 74, 28, 10
        total_w = 4 * box_w + 3 * gap
        start_x = (self.width - total_w) / 2
        y = 14
        for idx, name in enumerate(names):
            x = start_x + idx * (box_w + gap)
            is_target = idx == 2
            c.setFillColor(PALE if is_target else colors.white)
            c.setStrokeColor(ACCENT if is_target else LINE)
            c.setLineWidth(1.3 if is_target else 0.8)
            c.roundRect(x, y, box_w, box_h, 5, stroke=1, fill=1)
            c.setFillColor(ACCENT if is_target else INK)
            c.setFont("GuideBold", 9.5)
            c.drawCentredString(x + box_w / 2, y + 10, name)
            c.setFillColor(MUTED)
            c.setFont("Guide", 7.8)
            c.drawCentredString(x + box_w / 2, 3, f"Slot {idx + 1}")
        # Bracket above slot 2 & 3: Blok [Beni–Dara]
        x1 = start_x + 1 * (box_w + gap) + 6
        x2 = start_x + 2 * (box_w + gap) + box_w - 6
        by = y + box_h + 6
        c.setStrokeColor(ACCENT)
        c.setLineWidth(1.0)
        c.line(x1, by - 3, x1, by + 3)
        c.line(x1, by + 3, x2, by + 3)
        c.line(x2, by + 3, x2, by - 3)
        c.setFillColor(ACCENT)
        c.setFont("GuideBold", 8)
        c.drawCentredString((x1 + x2) / 2, by + 6, "Blok [Beni–Dara]")
        # Label above slot 4: Posisi pasti
        x4 = start_x + 3 * (box_w + gap) + box_w / 2
        c.setFillColor(TEAL)
        c.drawCentredString(x4, by + 6, "Posisi pasti")

    def draw_graf(self):
        """Directed graph S->A, S->B, A->B, A->T, B->T with cumulative route counts."""
        c = self.canv
        cx = self.width / 2
        nodes = {
            "S": (cx - 125, 44, "1"),
            "A": (cx - 15, 68, "1"),
            "B": (cx - 15, 20, "2"),
            "T": (cx + 105, 44, "3"),
        }
        edges = [("S", "A"), ("S", "B"), ("A", "B"), ("A", "T"), ("B", "T")]
        r = 15
        c.setStrokeColor(MUTED)
        c.setFillColor(MUTED)
        c.setLineWidth(1.1)
        for u, v in edges:
            x1, y1, _ = nodes[u]
            x2, y2, _ = nodes[v]
            ang = math.atan2(y2 - y1, x2 - x1)
            sx, sy = x1 + r * math.cos(ang), y1 + r * math.sin(ang)
            ex, ey = x2 - (r + 2) * math.cos(ang), y2 - (r + 2) * math.sin(ang)
            c.line(sx, sy, ex, ey)
            # Arrowhead
            head = 5.5
            for delta in (2.6, -2.6):
                ax = ex + head * math.cos(ang + delta)
                ay = ey + head * math.sin(ang + delta)
                c.line(ex, ey, ax, ay)
        for name, (x, y, cnt) in nodes.items():
            is_end = name == "T"
            c.setFillColor(PALE if is_end else colors.white)
            c.setStrokeColor(ACCENT)
            c.setLineWidth(1.4 if is_end else 1.0)
            c.circle(x, y, r, stroke=1, fill=1)
            c.setFillColor(INK)
            c.setFont("GuideBold", 9.5)
            c.drawCentredString(x, y - 3.5, name)
            # Route-count pill above/beside node
            c.setFillColor(ACCENT if is_end else TEAL)
            c.setFont("GuideBold", 7.8)
            label_y = y + 18 if name != "B" else y - 24
            c.drawCentredString(x, label_y, f"{cnt} cara" if name != "T" else "1 + 2 = 3 rute")

    def draw_deret(self):
        """Dual-track sequence diagram: 5, 96, 8, 48, 11, 24, 14, 12."""
        c = self.canv
        items = ["5", "96", "8", "48", "11", "24", "14", "12"]
        step = 48
        start_x = (self.width - step * (len(items) - 1)) / 2
        y = 35
        # Upper arcs: odd positions (+3)
        c.setStrokeColor(ACCENT)
        c.setFillColor(ACCENT)
        c.setLineWidth(1.0)
        c.setFont("GuideBold", 7.6)
        for i in (0, 2, 4):
            x1, x2 = start_x + i * step, start_x + (i + 2) * step
            p = c.beginPath()
            p.moveTo(x1, y + 12)
            p.curveTo(x1 + 14, y + 29, x2 - 14, y + 29, x2, y + 12)
            c.drawPath(p, stroke=1, fill=0)
            c.drawCentredString((x1 + x2) / 2, y + 27, "+3")
        # Lower arcs: even positions (÷2)
        c.setStrokeColor(TEAL)
        c.setFillColor(TEAL)
        for i in (1, 3, 5):
            x1, x2 = start_x + i * step, start_x + (i + 2) * step
            p = c.beginPath()
            p.moveTo(x1, y - 10)
            p.curveTo(x1 + 14, y - 27, x2 - 14, y - 27, x2, y - 10)
            c.drawPath(p, stroke=1, fill=0)
            c.drawCentredString((x1 + x2) / 2, y - 31, "÷2")
        # Draw number pills
        for idx, val in enumerate(items):
            x = start_x + idx * step
            is_ans = idx >= 6
            c.setFillColor(PALE if is_ans else colors.white)
            c.setStrokeColor(ACCENT if idx % 2 == 0 else TEAL)
            c.setLineWidth(1.3 if is_ans else 0.9)
            c.roundRect(x - 15, y - 9, 30, 20, 5, stroke=1, fill=1)
            c.setFillColor(ACCENT if is_ans else INK)
            c.setFont("GuideBold", 9.5)
            c.drawCentredString(x, y - 2.5, val)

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
    toc = [[plain("Materi", SECTION), plain("Mulai dari sini", SECTION), plain("Hal.", PAGE_REF)]]
    for section in data["sections"]:
        toc.append([plain(section["name"], SECTION), "", ""])
        for chapter in chapters:
            if chapter["section"] == section["name"]:
                key = chapter["id"]
                toc.append([
                    Paragraph(local_link(chapter["title"], key), SMALL),
                    plain(chapter["cue"], SMALL),
                    plain(str(page_by_id[key]), PAGE_REF),
                ])
    toc.append([Paragraph(local_link("Kunci latihan", "kunci"), SMALL), "", plain(str(len(chapters) + 2), PAGE_REF)])
    table = Table(toc, colWidths=[169, WIDTH - 205, 36])
    table.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, 0), 0.7, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
    ]))
    return [
        heading(data["title"], "daftar-isi", DISPLAY),
        plain("Ringkasan pola cepat, contoh langkah demi langkah, dan latihan untuk 10 sub-materi TIU CPNS 2026.", LEAD),
        table,
    ]


def example_block(example, diagram=None):
    contents = [
        plain(example["title"], SUBTITLE),
        Paragraph(f'<b><font color="#4D5B75">Soal:</font></b> {_fmt(example["question"])}', BODY),
    ]
    if diagram:
        contents.extend([Spacer(1, 3), Diagram(diagram), Spacer(1, 5)])
    contents.extend([
        Spacer(1, 2),
        HRFlowable(width="100%", thickness=0.5, color=LINE, spaceBefore=0, spaceAfter=4),
    ])
    for idx, step in enumerate(example["solution"], start=1):
        contents.append(Paragraph(f'<b><font color="#4033A0">{idx}.</font></b> {_fmt(step)}', STEP))
    if example.get("answer"):
        contents.append(
            Paragraph(f'<b><font color="#4033A0">Jawaban:</font></b> <b>{_fmt(example["answer"])}</b>', ANSWER_INLINE)
        )
    return box(contents, PAPER, pad_v=6)


def chapter_page(chapter):
    page = [
        plain(chapter["section"], SECTION),
        heading(chapter["title"], chapter["id"]),
        plain(chapter["lead"], LEAD),
    ]
    if chapter.get("formula") or chapter.get("formula_grid"):
        page.extend([formula_box(chapter.get("formula", []), grid=chapter.get("formula_grid")), Spacer(1, 6)])
    page.extend(label(name, method) for name, method in chapter["methods"])
    for idx, example in enumerate(chapter["examples"]):
        diag = chapter.get("diagram") if idx == 0 else None
        page.extend([Spacer(1, 5), example_block(example, diagram=diag)])
    page.extend([
        Spacer(1, 6),
        label("Jebakan", chapter["pitfall"], SMALL),
        Spacer(1, 3),
        box(
            [
                plain("Coba sendiri", SUBTITLE),
                plain(chapter["practice"][0], BODY),
                Paragraph(local_link("Lihat kunci latihan →", "kunci"), SMALL),
            ],
            PALE,
            pad_v=6,
        ),
    ])
    return page


def keys(chapters):
    for chapter in chapters:
        link = local_link(chapter["title"], chapter["id"])
        practice = chapter["practice"]
        if len(practice) >= 3:
            ans, exp = practice[1].rstrip("."), practice[2]
            yield Paragraph(
                f'<b>{link}.</b> <b><font color="#4033A0">Jawaban: {_fmt(ans)}</font></b> — {_fmt(exp)}',
                KEY_ROW,
            )
        else:
            yield Paragraph(f"<b>{link}.</b> {_fmt(practice[1])}", KEY_ROW)


def footer(canvas, doc):
    canvas.setStrokeColor(LINE)
    canvas.line(MARGIN, A4[1] - 36, A4[0] - MARGIN, A4[1] - 36)
    canvas.line(MARGIN, 35, A4[0] - MARGIN, 35)
    canvas.setFillColor(ACCENT)
    canvas.setFont("GuideBold", 9)
    canvas.drawString(MARGIN, A4[1] - 28, "TOCPNS")
    canvas.setFillColor(MUTED)
    canvas.setFont("Guide", 9)
    canvas.drawRightString(A4[0] - MARGIN, A4[1] - 28, "PANDUAN TIU 2026")
    canvas.drawString(MARGIN, 21, "tocpns.my.id")
    canvas.drawRightString(A4[0] - MARGIN, 21, str(doc.page))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    register_fonts()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    doc = GuideDocument(
        str(args.output), pagesize=A4, leftMargin=MARGIN - 6, rightMargin=MARGIN - 6,
        topMargin=44, bottomMargin=42, title=data["title"], author="TOCPNS",
        subject="Rangkuman verbal, numerik, dan figural untuk TIU CPNS",
        lang="id-ID", invariant=True,
    )
    chapters = data["chapters"]
    story = cover(data)
    for chapter in chapters:
        story.extend([PageBreak(), *chapter_page(chapter)])
    story.extend([PageBreak(), heading("Kunci latihan", "kunci")])
    for section in data["sections"]:
        story.append(plain(section["name"], SUBTITLE))
        story.extend(keys(chapter for chapter in chapters if chapter["section"] == section["name"]))
    story.append(Spacer(1, 4))
    story.append(
        box(
            [
                Paragraph(
                    '<b><font color="#4033A0">Uji kecepatanmu di simulasi CAT asli.</font></b> '
                    'Kerjakan Tryout SKD CPNS 2026 gratis (110 soal, timer 100 menit, pembahasan langkah demi langkah) di '
                    '<link href="https://tocpns.my.id/catalog" color="#4033A0"><b>tocpns.my.id/catalog</b></link>.',
                    CTA_TEXT,
                )
            ],
            PALE,
            pad_v=6,
        )
    )
    story.append(Spacer(1, 4))
    story.append(plain("Acuan", SECTION))
    for title, url in data["sources"]:
        story.append(Paragraph(f'<link href="{escape(url)}" color="#4033A0">{escape(title)}</link>', SMALL))
    doc.build(story, onFirstPage=footer, onLaterPages=footer)


if __name__ == "__main__":
    main()
