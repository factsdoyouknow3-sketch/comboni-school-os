#!/usr/bin/env python3
"""Generate: 'Update the z.ai web' — Business Professional release report (.docx).

python-docx per user requirement. Business Professional style:
A4, full-page validated cover wrapper, real TOC field (bound to Heading 1/2,
cached entries + updateFields on open), running header (report title) on all
pages except cover, centered page-number footer, roman front matter / arabic
body numbering, palette: deep forest #0D4A36 + antique gold #C88A14 (no blue).

Usage: gen-update-report.py <output.docx> [pages_json]
  pages_json: {"<entry text>": <body page int>, ...} for cached TOC numbers.
"""
import json
import sys

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_ROW_HEIGHT_RULE
from docx.enum.text import WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, Twips, RGBColor

# ---------------------------------------------------------------- palette ----
FOREST = "0D4A36"   # deep forest green
GOLD = "C88A14"     # antique gold
GOLD_D = "8A6216"   # dark gold (H2)
CHAR = "1F2422"     # charcoal ink
GRAY = "555963"     # secondary ink
LINE = "D8D2C2"     # hairline
IVORY = "F7F4EC"    # alt row fill
WHITE = "FFFFFF"

SERIF = "Cambria"
SANS = "Calibri"


def rgb(h):
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


# ------------------------------------------------------------ low level ----
def letterspace(run, pts):
    rpr = run._r.get_or_add_rPr()
    sp = OxmlElement("w:spacing")
    sp.set(qn("w:val"), str(int(pts * 20)))
    rpr.append(sp)


def para_border(p, edge="bottom", color=GOLD, sz=12, space=6):
    ppr = p._p.get_or_add_pPr()
    pbdr = ppr.find(qn("w:pBdr"))
    if pbdr is None:
        pbdr = OxmlElement("w:pBdr")
        ppr.append(pbdr)
    el = OxmlElement("w:" + edge)
    el.set(qn("w:val"), "single")
    el.set(qn("w:sz"), str(sz))
    el.set(qn("w:space"), str(space))
    el.set(qn("w:color"), color)
    pbdr.append(el)


def shade_cell(cell, fill):
    tcpr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcpr.append(shd)


def shade_para(p, fill):
    ppr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    ppr.append(shd)


def table_borders(table, color=LINE, sz=4):
    tblpr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(sz))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        borders.append(el)
    tblpr.append(borders)


def no_borders(table):
    tblpr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "none")
        el.set(qn("w:sz"), "0")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), "auto")
        borders.append(el)
    tblpr.append(borders)


def cell_margins(table, top=70, bottom=70, left=110, right=110):
    tblpr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for k, v in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement("w:" + k)
        el.set(qn("w:w"), str(v))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tblpr.append(mar)


def fixed_layout(table, width_twips):
    tblpr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblpr.append(layout)
    tw = OxmlElement("w:tblW")
    tw.set(qn("w:w"), str(width_twips))
    tw.set(qn("w:type"), "dxa")
    tblpr.append(tw)


def row_no_split(row, header=False):
    trpr = row._tr.get_or_add_trPr()
    cs = OxmlElement("w:cantSplit")
    trpr.append(cs)
    if header:
        th = OxmlElement("w:tblHeader")
        trpr.append(th)


def field(paragraph, instr, cached=""):
    run = paragraph.add_run()
    f1 = OxmlElement("w:fldChar")
    f1.set(qn("w:fldCharType"), "begin")
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = instr
    f2 = OxmlElement("w:fldChar")
    f2.set(qn("w:fldCharType"), "separate")
    t = OxmlElement("w:t")
    t.text = cached
    f3 = OxmlElement("w:fldChar")
    f3.set(qn("w:fldCharType"), "end")
    for el in (f1, it, f2, t, f3):
        run._r.append(el)
    return run


def pg_num_type(section, fmt, start=1):
    sectpr = section._sectPr
    for old in sectpr.findall(qn("w:pgNumType")):
        sectpr.remove(old)
    el = OxmlElement("w:pgNumType")
    el.set(qn("w:fmt"), fmt)
    el.set(qn("w:start"), str(start))
    pgmar = sectpr.find(qn("w:pgMar"))
    if pgmar is not None:
        pgmar.addnext(el)
    else:
        sectpr.append(el)


def enable_update_fields(doc):
    s = doc.settings.element
    el = OxmlElement("w:updateFields")
    el.set(qn("w:val"), "true")
    compat = s.find(qn("w:compat"))
    if compat is not None:
        compat.addprevious(el)
    else:
        s.append(el)


def styled_run(p, text, font=SANS, size=10.5, color=CHAR, bold=False, italic=False):
    r = p.add_run(text)
    r.font.name = font
    r.font.size = Pt(size)
    r.font.color.rgb = rgb(color)
    r.bold = bold
    r.italic = italic
    return r


# ---------------------------------------------------------------- content ----
TITLE = "z.ai Web Update"
SUBTITLE = "COMBONI OS v7.0 \u201cThe Newsroom\u201d \u2014 Release and Deployment Report"
HEADER_LEFT = "z.ai Web Update \u2014 COMBONI OS v7.0 Release Report"
HEADER_RIGHT = "Comboni School \u00b7 Internal"

H1S = [
    "1. Executive Summary",
    "2. Release Context and Scope",
    "3. Content Governance and Access Control",
    "4. Deployment and Verification",
    "5. Risks and Recommended Next Steps",
    "6. Conclusion",
]
H2S = [
    "2.1 Platform and Version Timeline",
    "2.2 News Experience for Students",
    "2.3 Navigation and Carousel",
    "2.4 Publishing Workflow and Staff Access",
    "5.1 Residual Risks and Mitigations",
    "5.2 Recommended Next Steps and Ownership",
]
ENTRIES = [(1, t) for t in H1S[:1]] + [(2, H2S[0])] + [(1, H1S[1])] + [
    (2, t) for t in H2S[1:4]
] + [(1, H1S[2])] + [(1, H1S[3])] + [(1, H1S[4])] + [(2, t) for t in H2S[4:]] + [
    (1, H1S[5])
]


def build(out_path, pages=None):
    pages = pages or {}
    doc = Document()
    cp = doc.core_properties
    cp.title = "z.ai Web Update \u2014 COMBONI OS v7.0 Release Report"
    cp.author = "Comboni OS Development Team"
    cp.subject = "News system upgrade \u2014 release and deployment report"
    cp.comments = "Business Professional internal report"

    # ---- styles ----
    st = doc.styles["Normal"]
    st.font.name = SANS
    st.font.size = Pt(10.5)
    st.font.color.rgb = rgb(CHAR)
    st.paragraph_format.line_spacing = 1.3
    st.paragraph_format.space_after = Pt(6)

    h1 = doc.styles["Heading 1"]
    h1.font.name = SERIF
    h1.font.size = Pt(15)
    h1.font.bold = True
    h1.font.color.rgb = rgb(FOREST)
    h1.paragraph_format.space_before = Pt(18)
    h1.paragraph_format.space_after = Pt(8)
    h1.paragraph_format.keep_with_next = True
    h1.paragraph_format.line_spacing = 1.15

    h2 = doc.styles["Heading 2"]
    h2.font.name = SERIF
    h2.font.size = Pt(12)
    h2.font.bold = True
    h2.font.color.rgb = rgb(GOLD_D)
    h2.paragraph_format.space_before = Pt(12)
    h2.paragraph_format.space_after = Pt(5)
    h2.paragraph_format.keep_with_next = True
    h2.paragraph_format.line_spacing = 1.15

    lb = doc.styles["List Bullet"]
    lb.font.name = SANS
    lb.font.size = Pt(10.5)
    lb.font.color.rgb = rgb(CHAR)
    lb.paragraph_format.space_after = Pt(3)
    lb.paragraph_format.line_spacing = 1.25

    # ================================================================ COVER ==
    sec1 = doc.sections[0]
    sec1.page_width, sec1.page_height = Twips(11906), Twips(16838)
    for attr in ("top_margin", "bottom_margin", "left_margin", "right_margin"):
        setattr(sec1, attr, Twips(600))

    cover = doc.add_table(rows=5, cols=1)
    no_borders(cover)
    cell_margins(cover, 0, 0, 0, 0)
    fixed_layout(cover, 10706)
    heights = [500, 3000, 4600, 2600, 4938]

    def cover_cell(i, valign):
        row = cover.rows[i]
        row.height = Twips(heights[i])
        row.height_rule = WD_ROW_HEIGHT_RULE.EXACTLY
        row_no_split(row)
        c = row.cells[0]
        c.width = Twips(10706)
        c.vertical_alignment = valign
        return c

    # r1 — accent band + eyebrow
    c = cover_cell(0, WD_CELL_VERTICAL_ALIGNMENT.TOP)
    band = c.paragraphs[0]
    band.paragraph_format.space_after = Pt(0)
    band.paragraph_format.line_spacing = 1.0
    shade_para(band, FOREST)
    styled_run(band, " ", size=3)
    p = c.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(0)
    r = styled_run(p, "COMBONI SCHOOL \u2014 INTERNAL REPORT", size=9, color=GOLD, bold=True)
    letterspace(r, 1.6)
    para_border(p, "bottom", GOLD, sz=8, space=6)

    # r2 — spacer
    c = cover_cell(1, WD_CELL_VERTICAL_ALIGNMENT.TOP)
    c.paragraphs[0].paragraph_format.space_after = Pt(0)

    # r3 — title block
    c = cover_cell(2, WD_CELL_VERTICAL_ALIGNMENT.TOP)
    p = c.paragraphs[0]
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(14)
    styled_run(p, TITLE, font=SERIF, size=32, bold=True)
    p = c.add_paragraph()
    p.paragraph_format.space_after = Pt(10)
    styled_run(p, SUBTITLE, font=SERIF, size=13, color=GRAY)
    para_border(p, "bottom", GOLD, sz=14, space=10)

    # r4 — meta block
    c = cover_cell(3, WD_CELL_VERTICAL_ALIGNMENT.TOP)
    meta = [
        ("DATE", "5 December 2026"),
        ("PREPARED FOR", "Directors and Academic Leadership"),
        ("PREPARED BY", "Comboni OS Development Team"),
        ("RELEASE", "v7.0 \u201cThe Newsroom\u201d \u2014 deployed 5 December 2026, 18:54 (UTC+8)"),
        ("STATUS", "Deployed and verified in production"),
        ("CLASSIFICATION", "Internal"),
    ]
    first = True
    for label, value in meta:
        p = c.paragraphs[0] if first else c.add_paragraph()
        first = False
        p.paragraph_format.space_after = Pt(7)
        p.paragraph_format.line_spacing = 1.15
        r = styled_run(p, label + "   ", size=8.5, color=GOLD, bold=True)
        letterspace(r, 1.0)
        styled_run(p, value, size=10.5)

    # r5 — bottom tagline
    c = cover_cell(4, WD_CELL_VERTICAL_ALIGNMENT.BOTTOM)
    p = c.paragraphs[0]
    p.paragraph_format.space_before = Pt(6)
    r = styled_run(p, "COMBONI OS PLATFORM \u00b7 Z.AI MANAGED HOSTING", size=8.5, color=GRAY)
    letterspace(r, 1.3)
    para_border(p, "top", LINE, sz=6, space=8)

    # =============================================================== TOC =====
    sec2 = doc.add_section(WD_SECTION_START.NEW_PAGE)
    sec2.page_width, sec2.page_height = Twips(11906), Twips(16838)
    sec2.top_margin, sec2.bottom_margin = Cm(2.4), Cm(2.2)
    sec2.left_margin, sec2.right_margin = Cm(2.2), Cm(2.2)
    pg_num_type(sec2, "lowerRoman", 1)

    sec2.header.is_linked_to_previous = False
    hp = sec2.header.paragraphs[0]
    hp.paragraph_format.tab_stops.add_tab_stop(Cm(16.6), WD_TAB_ALIGNMENT.RIGHT)
    hp.paragraph_format.space_after = Pt(2)
    styled_run(hp, HEADER_LEFT, size=8.5, color=GRAY)
    hp.add_run("\t")
    styled_run(hp, HEADER_RIGHT, size=8.5, color=GRAY)
    para_border(hp, "bottom", LINE, sz=6, space=4)

    sec2.footer.is_linked_to_previous = False
    fp = sec2.footer.paragraphs[0]
    fp.alignment = 1
    fr = field(fp, "PAGE \\* roman \\* MERGEFORMAT", "i")
    fr.font.name = SANS
    fr.font.size = Pt(9)
    fr.font.color.rgb = rgb(GRAY)

    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(10)
    styled_run(p, "Contents", font=SERIF, size=15, color=FOREST, bold=True)
    para_border(p, "bottom", GOLD, sz=8, space=6)

    first_entry = True
    for idx, (level, text) in enumerate(ENTRIES):
        ep = doc.paragraphs[0] if False else doc.add_paragraph()
        ep.paragraph_format.space_after = Pt(4)
        ep.paragraph_format.line_spacing = 1.2
        if level == 2:
            ep.paragraph_format.left_indent = Cm(0.6)
        ep.paragraph_format.tab_stops.add_tab_stop(
            Cm(16.6), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS
        )
        if first_entry:
            r = ep.add_run()
            f1 = OxmlElement("w:fldChar")
            f1.set(qn("w:fldCharType"), "begin")
            it = OxmlElement("w:instrText")
            it.set(qn("xml:space"), "preserve")
            it.text = 'TOC \\o "1-2" \\h \\z \\u'
            f2 = OxmlElement("w:fldChar")
            f2.set(qn("w:fldCharType"), "separate")
            r._r.append(f1)
            r._r.append(it)
            r._r.append(f2)
            first_entry = False
        r = styled_run(
            ep,
            text,
            size=10.5 if level == 1 else 10,
            color=CHAR if level == 1 else GRAY,
            bold=(level == 1),
        )
        ep.add_run("\t")
        styled_run(ep, str(pages.get(text, 1)), size=10.5, color=CHAR)
        if idx == len(ENTRIES) - 1:
            r = ep.add_run()
            f3 = OxmlElement("w:fldChar")
            f3.set(qn("w:fldCharType"), "end")
            r._r.append(f3)

    hint = doc.add_paragraph()
    hint.paragraph_format.space_before = Pt(8)
    styled_run(
        hint,
        "Right-click the table of contents and choose \u201cUpdate Field\u201d to refresh page numbers.",
        size=8.5,
        color=GRAY,
        italic=True,
    )

    # ================================================================ BODY ===
    sec3 = doc.add_section(WD_SECTION_START.NEW_PAGE)
    sec3.page_width, sec3.page_height = Twips(11906), Twips(16838)
    sec3.top_margin, sec3.bottom_margin = Cm(2.4), Cm(2.2)
    sec3.left_margin, sec3.right_margin = Cm(2.2), Cm(2.2)
    pg_num_type(sec3, "decimal", 1)
    # header stays linked to section 2 (same title band); footer must switch
    # to arabic — strip the cloned reference to the roman footer part first,
    # otherwise the body pages would keep showing roman numerals.
    for ref in sec3._sectPr.findall(qn("w:footerReference")):
        sec3._sectPr.remove(ref)
    sec3.footer.is_linked_to_previous = False
    fp = sec3.footer.paragraphs[0]
    fp.alignment = 1
    fr = field(fp, "PAGE \\* Arabic \\* MERGEFORMAT", "1")
    fr.font.name = SANS
    fr.font.size = Pt(9)
    fr.font.color.rgb = rgb(GRAY)

    def h1p(text):
        p = doc.add_heading(text, level=1)
        para_border(p, "bottom", GOLD, sz=8, space=6)
        return p

    def h2p(text):
        return doc.add_heading(text, level=2)

    def para(text, after=8):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(after)
        styled_run(p, text)
        return p

    def bullet(lead, rest=""):
        p = doc.add_paragraph(style="List Bullet")
        if lead:
            styled_run(p, lead, bold=True)
        if rest:
            styled_run(p, rest)
        return p

    def caption(text):
        p = doc.add_paragraph()
        p.paragraph_format.keep_with_next = True
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(4)
        styled_run(p, text, size=9.5, color=GRAY, bold=True)
        return p

    def data_table(headers, rows, widths_cm, first_col_bold=False):
        t = doc.add_table(rows=1 + len(rows), cols=len(headers))
        t.autofit = False
        table_borders(t)
        cell_margins(t)
        fixed_layout(t, int(sum(widths_cm) * 567))
        for j, htext in enumerate(headers):
            cell = t.rows[0].cells[j]
            cell.width = Cm(widths_cm[j])
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            shade_cell(cell, FOREST)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            styled_run(p, htext, size=9.5, color=WHITE, bold=True)
        row_no_split(t.rows[0], header=True)
        for i, row in enumerate(rows):
            row_no_split(t.rows[i + 1])
            for j, val in enumerate(row):
                cell = t.rows[i + 1].cells[j]
                cell.width = Cm(widths_cm[j])
                cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                if i % 2 == 1:
                    shade_cell(cell, IVORY)
                p = cell.paragraphs[0]
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.05
                styled_run(
                    p,
                    str(val),
                    size=9.5,
                    bold=(first_col_bold and j == 0),
                )
        gap = doc.add_paragraph()
        gap.paragraph_format.space_after = Pt(2)
        gap.paragraph_format.line_spacing = 1.0
        styled_run(gap, " ", size=4)
        return t

    # ---- 1. Executive Summary ----
    h1p(H1S[0])
    para(
        "On 5 December 2026 the Comboni School web platform \u2014 COMBONI OS, hosted on "
        "z.ai \u2014 was updated to version 7.0, \u201cThe Newsroom\u201d. The release upgrades the "
        "News section end-to-end: an editorial news interface in dark and light themes, a "
        "strictly chronological 3D article carousel, a role-based publishing system with "
        "enforced word limits, and a dedicated staff entry point with one-click publishing."
    )
    para(
        "The update is deployed to production (deployment 2129167339560660992) and verified: "
        "all asset and endpoint checks passed, and twelve articles are live, including one "
        "published end-to-end by a student during verification. This report records what "
        "shipped, the governance now in force, the verification results, and recommended "
        "next steps with owners and dates."
    )

    # ---- 2. Release Context and Scope ----
    h1p(H1S[1])
    h2p(H2S[0])
    bullet("Platform: ", "COMBONI OS, a Next.js application serving student, teacher, and "
           "director modes, hosted on z.ai managed infrastructure at "
           "comboni-school-mtg7.zai-ai.site (site ID 2128883228569690112).")
    bullet("17:24 (UTC+8), 5 December 2026 \u2014 ", "version 6.9 \u201cSolar Vivid\u201d deployed: "
           "daylight redesign of the student home screen (deployment 2129144602999214080).")
    bullet("18:54 (UTC+8), 5 December 2026 \u2014 ", "version 7.0 \u201cThe Newsroom\u201d deployed: "
           "the full News upgrade covered by this report (deployment 2129167339560660992; "
           "2,139 files; 95.6 MB packed).")

    h2p(H2S[1])
    bullet("Themes: ", "an editorial design in two coordinated themes \u2014 dark (obsidian "
           "surfaces with brushed-gold accents) and light (ivory paper, deep forest, and "
           "warm gold) \u2014 both following the platform theme switch.")
    bullet("Cards: ", "photo-led cards present a main image with an in-card gallery of up to "
           "four supporting images, a thumbnail strip, a \u201c+N\u201d overflow tile, and a live "
           "\u201c1 / 5\u201d counter; illustrated cards replace photography with category-specific "
           "3D illustrations (sports, academic, events, clubs, announcements).")
    bullet("Metadata: ", "every card carries a date badge, a category badge, an optional "
           "\u201cLatest\u201d mark on the newest story, a headline with selective gold emphasis, "
           "and a \u201cRead More\u201d action.")
    bullet("Reading view: ", "a full-article \u201cBlackboard\u201d view presents the complete story "
           "on a chalk-finish board with a gallery carousel, author badge, and comfortable "
           "long-form typography.")

    h2p(H2S[2])
    bullet("Ordering: ", "articles are arranged strictly newest-first; the carousel always "
           "opens on the latest story, and no card appears to its left.")
    bullet("Gesture isolation: ", "horizontal swipe switches articles; image galleries "
           "respond only to their own controls and never hijack article navigation.")
    bullet("Boundary lock: ", "the left edge is locked at the newest article with an "
           "elastic resistance effect; readers cannot swipe into empty space.")
    bullet("Controls: ", "drag, rail arrows, mouse wheel, arrow keys, and story dots are "
           "all supported on desktop and mobile.")

    h2p(H2S[3])
    bullet("Composer: ", "a permission-gated \u201cCreate News\u201d action opens a structured "
           "editor with live word counters, a progress bar, a required main image with "
           "preview and replace, up to four supporting images with promote-to-main and "
           "remove controls, category chips, a pin/priority toggle, an illustrated-card "
           "toggle, and an author badge.")
    bullet("Staff entry: ", "teachers and directors reach the same upgraded room through a "
           "3D \u201cNews & Updates \u00b7 School Feed\u201d button in the staff console menu; the view "
           "is identical to the student experience.")
    bullet("Publish flow: ", "on submission the writer returns to the newsroom and the "
           "new story appears at the front of the carousel with a \u201cLatest\u201d badge.")
    bullet("Launch content: ", "eleven sample stories were seeded at launch \u2014 photo-led "
           "and illustrated, spanning every category \u2014 so the carousel, reading view, and "
           "galleries are populated from first load.")

    # ---- 3. Governance ----
    h1p(H1S[2])
    para(
        "All content controls are enforced twice: in the composer, with live counters, and "
        "again at the API on submission. Publishing rights follow the role model in Table 2."
    )
    caption("Table 1. Field limits (enforced at publish)")
    data_table(
        ["Field", "Limit", "Enforcement"],
        [
            ["Title", "12 words maximum", "Live counter; API rejects overrun"],
            ["Summary paragraph", "35 words maximum", "Live counter; API rejects overrun"],
            ["Detailed article", "220 words maximum", "Live counter; API rejects overrun"],
            ["Images", "1 main + up to 4 additional", "Picker validation; five in total"],
        ],
        [4.2, 4.6, 7.8],
    )
    caption("Table 2. Publishing roles and attribution")
    data_table(
        ["Role", "Access", "Attribution badge"],
        [
            ["Director", "Publish by default", "Director"],
            ["Teacher", "Publish by default", "Teacher"],
            ["Student", "Only with canUploadNews permission", "Student"],
        ],
        [3.4, 7.4, 5.8],
    )

    # ---- 4. Deployment and Verification ----
    h1p(H1S[3])
    bullet("Pipeline: ", "the application is built and packaged into a staging directory, "
           "smoke-tested locally, and pushed to z.ai; the previous build is retained, so "
           "rollback is a single redeploy.")
    bullet("Asset verification: ", "all twelve published asset files byte-matched the "
           "build; the home page, login, and news API all returned HTTP 200.")
    bullet("Content verification: ", "the news API returned twelve articles with author "
           "roles Teacher, Student, Director, and Administrator; the three source archives "
           "remain downloadable from the site.")
    bullet("Visual regression: ", "browser and vision-model checks passed in both themes "
           "\u2014 latest badge, gallery counter, Blackboard author badge, and dark-room visual "
           "review (5 of 5 checks passed).")
    bullet("End-to-end proof: ", "a permitted student published \u201cDagim Takes the School "
           "Chess Crown\u201d through the composer during verification; the story appeared "
           "immediately at the front of the carousel.")

    # ---- 5. Risks and Next Steps ----
    h1p(H1S[4])
    h2p(H2S[4])
    caption("Table 3. Residual risks and mitigations")
    data_table(
        ["Risk", "Status and mitigation"],
        [
            ["Gesture conflict between article swipe and image galleries",
             "Controlled \u2014 galleries are isolated from carousel navigation; the left boundary is locked."],
            ["Overlong or low-quality submissions",
             "Controlled \u2014 live counters with hard API caps of 12, 35, and 220 words."],
            ["Unauthorized student publishing",
             "Controlled \u2014 the canUploadNews permission flag; an author badge is attached to every item."],
            ["Theme inconsistency between dark and light modes",
             "Controlled \u2014 dual-theme regression is part of the verification protocol."],
        ],
        [7.0, 9.6],
    )
    h2p(H2S[5])
    caption("Table 4. Recommended next steps")
    data_table(
        ["#", "Action", "Owner", "Target date"],
        [
            ["1", "Circulate a short publishing guide to teachers and directors",
             "Academic leadership", "Mon, 7 Dec 2026"],
            ["2", "Grant canUploadNews selectively to approved students",
             "Directors", "From 7 Dec 2026"],
            ["3", "Hold the first scheduled news review (pinned items, categories)",
             "Directors", "Mon, 14 Dec 2026"],
            ["4", "Report weekly on news activity and engagement",
             "Development team", "Weekly from 8 Dec 2026"],
        ],
        [0.9, 8.1, 3.5, 4.1],
    )

    # ---- 6. Conclusion ----
    h1p(H1S[5])
    para(
        "The z.ai web update to version 7.0 is complete and verified in production. News "
        "is now a governed, high-quality channel shared by students and staff: "
        "presentation, navigation, publishing controls, and permissions were upgraded "
        "together, and every limit is enforced at both the interface and the API. The "
        "actions in Section 5.2 assign ownership for adoption and review."
    )

    enable_update_fields(doc)
    doc.save(out_path)


if __name__ == "__main__":
    out = sys.argv[1]
    pages = json.loads(sys.argv[2]) if len(sys.argv) > 2 else None
    build(out, pages)
    print("saved:", out)
