#!/usr/bin/env python3
"""Baixa os SVGs das bandeiras do flag-icons (versão pinada) para tmp/flags-all."""

import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOLS = Path(__file__).resolve().parent
FLAG_ICONS_REF = "800b69b1fdc022f14592d15ee4335d1db3b0f723"
BASE_URL = f"https://cdn.jsdelivr.net/gh/lipis/flag-icons@{FLAG_ICONS_REF}/flags/4x3"
OUT = ROOT / "tmp" / "flags-all"


def main():
    world = json.loads((ROOT / "paises" / "world.json").read_text(encoding="utf-8"))
    alpha2 = json.loads((TOOLS / "alpha2.json").read_text(encoding="utf-8"))
    ids = [c["id"] for c in world["countries"]]
    missing = [cid for cid in ids if cid not in alpha2]
    if missing:
        sys.exit(f"IDs sem código alpha-2 em alpha2.json: {missing}")

    OUT.mkdir(parents=True, exist_ok=True)

    def download(cid):
        url = f"{BASE_URL}/{alpha2[cid]}.svg"
        with urllib.request.urlopen(url, timeout=30) as resp:
            data = resp.read()
        if not data.lstrip().startswith(b"<svg"):
            raise RuntimeError(f"Resposta não parece SVG para {cid}: {url}")
        (OUT / f"{cid}.svg").write_bytes(data)
        return cid

    with ThreadPoolExecutor(max_workers=12) as pool:
        count = sum(1 for _ in pool.map(download, ids))
    print(f"{count} bandeiras baixadas de flag-icons@{FLAG_ICONS_REF[:7]} para {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
