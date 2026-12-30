#!/usr/bin/env python3
"""Classifica as cores das bandeiras e valida/gera/aplica paises/bandeiras.json."""

import argparse
import colorsys
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAISES = ROOT / "paises"
TOOLS = Path(__file__).resolve().parent
TMP = ROOT / "tmp"
RAW = TMP / "flag-colors-raw.json"
FLAGS_SRC = TMP / "flags-all"
BANDEIRAS = PAISES / "bandeiras.json"
SVGS = PAISES / "bandeiras"

PAL_ORDER = ["verde", "amarelo", "azul", "vermelho", "branco", "preto", "laranja", "marrom", "roxo"]
NAMEHEX = {"red": "#ff0000", "gray": "#808080", "gold": "#ffd700", "purple": "#800080"}

# Ajustes manuais de curadoria: detalhes de brasões/escudos e casos especiais.
REMOVE = {
    "084": ["amarelo"],                       # Belize: detalhe do brasão
    "320": ["amarelo"],                       # Guatemala: detalhe do brasão
    "332": ["verde"],                         # Haiti: detalhe do brasão
    "484": ["rosa"],                          # México: detalhe do brasão
    "724": ["cinza"],                         # Espanha: detalhe do brasão
    "438": ["preto"],                         # Liechtenstein: detalhe da coroa
    "498": ["laranja"],                       # Moldávia: detalhe do brasão
    "499": ["azul", "verde"],                 # Montenegro: detalhe do brasão
    "674": ["verde", "amarelo", "vermelho"],  # San Marino: detalhe do brasão
    "242": ["amarelo"],                       # Fiji: detalhe do escudo
    "795": ["amarelo"],                       # Turcomenistão: detalhe do tapete
    "218": ["marrom"],                        # Equador: detalhe do brasão
}
RENAME = {
    "051": {"amarelo": "laranja"},            # Armênia: laranja (damasco)
}


def declared_colors(svg_text):
    hexes = {"#000000"}  # paths sem fill usam preto implícito
    for m in re.finditer(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b", svg_text):
        h = m.group(1).lower()
        if len(h) == 3:
            h = "".join(ch * 2 for ch in h)
        hexes.add("#" + h)
    for m in re.finditer(r'fill\s*=\s*"([a-z]+)"', svg_text):
        if m.group(1) in NAMEHEX:
            hexes.add(NAMEHEX[m.group(1)])
    return hexes, ("Gradient" in svg_text)


def classify(hx):
    hx = hx.lstrip("#")
    r, g, b = [int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    h *= 360
    if v < 0.12:
        return "preto"
    if s < 0.10:
        return "branco" if v > 0.85 else ("preto" if v < 0.35 else "cinza")
    if 10 <= h < 50 and v < 0.62 and s > 0.25:
        return "marrom"
    if h >= 330 and s < 0.40 and v > 0.80:
        return "rosa"
    if h < 15 or h >= 340:
        return "vermelho"
    if h < 40:
        return "laranja"
    if h < 70:
        return "amarelo"
    if h < 180:
        return "verde"
    if h < 255:
        return "azul"
    if h < 320:
        return "roxo"
    return "rosa"


def build_cores(cid, raw):
    svg_file = FLAGS_SRC / f"{cid}.svg"
    if not svg_file.exists():
        raise FileNotFoundError(f"SVG ausente: {svg_file}. Rode antes: python3 paises/tools/baixar-bandeiras.py")
    declared, gradient = declared_colors(svg_file.read_text(encoding="utf-8"))
    found = {}
    for item in raw[cid]:
        if item["pct"] < 0.15:
            continue
        hx = item["hex"].lower()
        if not gradient and hx not in declared:
            continue
        name = classify(hx)
        name = RENAME.get(cid, {}).get(name, name)
        if name in REMOVE.get(cid, []):
            continue
        if name not in found:
            found[name] = {"nome": name, "hex": hx.upper()}
    cores = [found[name] for name in PAL_ORDER if name in found]
    if not cores:
        raise RuntimeError(f"Nenhuma cor principal encontrada para {cid}")
    names = [c["nome"] for c in cores]
    if len(names) != len(set(names)):
        raise RuntimeError(f"Cores duplicadas para {cid}: {names}")
    return cores


def load_inputs():
    world = json.loads((PAISES / "world.json").read_text(encoding="utf-8"))
    if not RAW.exists():
        sys.exit("Arquivo tmp/flag-colors-raw.json não encontrado. Rode antes: node paises/tools/analisar-cores.mjs")
    raw = json.loads(RAW.read_text(encoding="utf-8"))
    return world, raw


def build_entries(world, raw):
    entries = {}
    for c in world["countries"]:
        cid = c["id"]
        if cid not in raw:
            raise RuntimeError(f"ID sem análise de cores: {cid}")
        entries[cid] = {"flag": f"bandeiras/{cid}.svg", "cores": build_cores(cid, raw)}
    return entries


def format_json(entries):
    lines = []
    for cid in sorted(entries):
        e = entries[cid]
        lines.append(f'  "{cid}": {{')
        lines.append(f'    "flag": "{e["flag"]}",')
        lines.append('    "cores": [')
        core_lines = [f'      {{ "nome": "{c["nome"]}", "hex": "{c["hex"]}" }}' for c in e["cores"]]
        lines.append(",\n".join(core_lines))
        lines.append("    ]")
        lines.append("  }")
    return "{\n" + ",\n".join(lines) + "\n}\n"


def cmd_validar():
    world, raw = load_inputs()
    if not BANDEIRAS.exists():
        print("paises/bandeiras.json não encontrado.")
        return 1
    atual = json.loads(BANDEIRAS.read_text(encoding="utf-8"))
    entries = build_entries(world, raw)
    ids = [c["id"] for c in world["countries"]]
    errors = []
    if set(atual) != set(ids):
        faltando = sorted(set(ids) - set(atual))
        sobrando = sorted(set(atual) - set(ids))
        errors.append(f"IDs divergentes: faltando={faltando}, sobrando={sobrando}")
    for cid in ids:
        if cid not in atual:
            continue
        gen, got = entries[cid], atual[cid]
        if got.get("flag") != gen["flag"]:
            errors.append(f"{cid}: flag divergente: {got.get('flag')} != {gen['flag']}")
        cur_set = {(c["nome"], c["hex"].upper()) for c in got.get("cores", [])}
        gen_set = {(c["nome"], c["hex"].upper()) for c in gen["cores"]}
        if cur_set != gen_set:
            errors.append(f"{cid}: cores divergem: repo={sorted(cur_set)} gerado={sorted(gen_set)}")
        repo_svg = PAISES / got.get("flag", "")
        src_svg = FLAGS_SRC / f"{cid}.svg"
        if not repo_svg.exists():
            errors.append(f"{cid}: SVG ausente no repo: {repo_svg.relative_to(ROOT)}")
        elif not src_svg.exists():
            errors.append(f"{cid}: SVG ausente em tmp/flags-all")
        elif repo_svg.read_bytes() != src_svg.read_bytes():
            errors.append(f"{cid}: SVG do repo difere do baixado")
    if errors:
        print("VALIDAÇÃO FALHOU:")
        for e in errors[:60]:
            print(" -", e)
        if len(errors) > 60:
            print(f" ... e mais {len(errors) - 60} erros")
        return 1
    print(f"OK: {len(ids)} países reproduzidos (cores e bandeiras) sem diferenças.")
    return 0


def cmd_gerar():
    world, raw = load_inputs()
    entries = build_entries(world, raw)
    TMP.mkdir(parents=True, exist_ok=True)
    out = TMP / "bandeiras-geradas.json"
    out.write_text(format_json(entries), encoding="utf-8")
    print(f"{len(entries)} países gerados em {out.relative_to(ROOT)}")


def cmd_aplicar(continentes):
    world, raw = load_inputs()
    entries = build_entries(world, raw)
    atual = json.loads(BANDEIRAS.read_text(encoding="utf-8")) if BANDEIRAS.exists() else {}
    ids = [c["id"] for c in world["countries"] if not continentes or c["c"] in continentes]
    SVGS.mkdir(parents=True, exist_ok=True)
    for cid in ids:
        atual[cid] = entries[cid]
        shutil.copyfile(FLAGS_SRC / f"{cid}.svg", SVGS / f"{cid}.svg")
    BANDEIRAS.write_text(format_json(atual), encoding="utf-8")
    print(f"{len(ids)} países aplicados em {BANDEIRAS.relative_to(ROOT)} (total {len(atual)})")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("acao", nargs="?", default="validar", choices=["validar", "gerar", "aplicar"],
                   help="validar (padrão) compara sem alterar; gerar cria tmp/bandeiras-geradas.json; aplicar escreve no repo")
    p.add_argument("--continente", action="append", choices=["A", "N", "S", "Z", "E", "O"],
                   help="Limita aplicar a continentes (pode repetir)")
    args = p.parse_args()
    if args.acao == "validar":
        sys.exit(cmd_validar())
    if args.acao == "gerar":
        cmd_gerar()
    else:
        cmd_aplicar(set(args.continente or []))


if __name__ == "__main__":
    main()
