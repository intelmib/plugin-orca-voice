#!/usr/bin/env python3
"""Gera apenas os diagramas de fluxo. As capturas do Orca e do Android são arquivos PNG."""
from html import escape
from pathlib import Path

OUT = Path(__file__).parent / "images"
FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif"
INK = "#e8e9ec"
BG, MUTED, LIGHT, MARK = "#f4f5f7", "#9aa0aa", "#ffffff", "#e8590c"

TEXTS = {
    "en": {
        "agent": "Agent finishes a reply", "plugin": "Voice for Orca plugin", "plugin_sub": "turns the text into speech",
        "computer": "Computer speakers", "phone": "Phone (Voice for Orca app)", "via": "NetBird tunnel",
        "in_use_phone": ["Message sent with the", "phone screen on"], "locked_phone": ["Message sent with the", "phone locked"],
        "to_phone": ["The reply speaks", "on the phone"], "to_computer": ["The reply speaks", "on the computer"],
    },
    "pt-BR": {
        "agent": "O agente termina a resposta", "plugin": "Plugin Voice for Orca", "plugin_sub": "transforma o texto em fala",
        "computer": "Alto-falante do computador", "phone": "Celular (app Voice for Orca)", "via": "Túnel NetBird",
        "in_use_phone": ["Mensagem enviada com a", "tela do celular ligada"], "locked_phone": ["Mensagem enviada com o", "celular bloqueado"],
        "to_phone": ["A resposta fala", "no celular"], "to_computer": ["A resposta fala", "no computador"],
    },
}


def rect(x, y, w, h, fill, rx=8, stroke=None):
    border = f' stroke="{stroke}" stroke-width="1.5"' if stroke else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{border}/>'


def text(x, y, value, size=14, fill=INK, weight=400, anchor="start"):
    return (f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" '
            f'text-anchor="{anchor}">{escape(value)}</text>')


def lines(x, y, values, size=14, fill=INK, weight=400, anchor="start"):
    return "".join(text(x, y + index * (size + 5), value, size, fill, weight, anchor) for index, value in enumerate(values))


def arrow(x1, y1, x2, y2, color=MARK):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="2.5" marker-end="url(#head-{color[1:]})"/>'


def svg(w, h, body):
    heads = "".join(
        f'<marker id="head-{color[1:]}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">'
        f'<path d="M0 0L10 5L0 10z" fill="{color}"/></marker>' for color in (MARK, MUTED))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="{FONT}">'
            f'<defs>{heads}</defs>{rect(0, 0, w, h, BG, 12)}{body}</svg>\n')


def overview(t):
    box = lambda x, y, title, sub, fill: rect(x, y, 230, 76, fill, 12) + text(x + 115, y + (34 if sub else 44), title, 15, LIGHT, 700, "middle") + (
        text(x + 115, y + 56, sub, 12, "#d6dae2", 400, "middle") if sub else "")
    body = box(30, 112, t["agent"], "", "#5b6270") + box(335, 112, t["plugin"], t["plugin_sub"], "#2b6cb0")
    body += box(640, 40, t["computer"], "", "#3d8b5f") + box(640, 184, t["phone"], t["via"], "#b3531a")
    body += arrow(262, 150, 331, 150, MUTED) + arrow(567, 135, 636, 90, MUTED) + arrow(567, 165, 636, 212, MUTED)
    return svg(900, 300, body)


def routing(t):
    def row(y, sent, result, screen, lock, fill):
        out = rect(60, y, 74, 124, "#111318", 14) + rect(66, y + 8, 62, 108, screen, 8)
        out += text(97, y + 70, lock, 24, "#555", 400, "middle") + lines(160, y + 56, sent, 16, "#1b1c1f", 600)
        out += arrow(420, y + 62, 520, y + 62, MUTED) + rect(540, y + 22, 300, 80, fill, 12)
        return out + lines(690, y + 56, result, 16, LIGHT, 700, "middle")
    body = row(30, t["in_use_phone"], t["to_phone"], "#dfe8ff", "", "#b3531a")
    body += row(186, t["locked_phone"], t["to_computer"], "#22252b", "🔒", "#3d8b5f")
    return svg(900, 340, body)


FIGURES = {"overview": overview, "routing": routing}

for language, texts in TEXTS.items():
    folder = OUT / language
    folder.mkdir(parents=True, exist_ok=True)
    for name, draw in FIGURES.items():
        (folder / f"{name}.svg").write_text(draw(texts), encoding="utf-8")
