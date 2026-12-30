# Ferramentas do Quiz dos Países (bandeiras)

Scripts de desenvolvimento para baixar as bandeiras, analisar as cores dos SVGs, gerar/validar `paises/bandeiras.json` e testar o modo "Cores da bandeira".

Estes arquivos **não fazem parte do runtime** do site: o GitHub Pages continua servindo apenas HTML/CSS/JS e os dados estáticos em `paises/`. As ferramentas só rodam localmente.

## Requisitos

- Python 3 (somente biblioteca padrão)
- Node.js 22+ (usa `fetch` e `WebSocket` globais; testado no Node 26)
- Google Chrome ou Chromium (headless)
- Rede apenas no passo de download das bandeiras

Por padrão o Chrome é procurado nos caminhos comuns (macOS/Linux). Se necessário, defina o executável:

```bash
export CHROME="/caminho/para/chrome"        # ou CHROME_PATH
```

## Fluxo

Rode a partir da raiz do repositório:

```bash
# 1. baixa os SVGs do flag-icons (commit pinado) para tmp/flags-all/
python3 paises/tools/baixar-bandeiras.py

# 2. renderiza os SVGs em canvas via Chrome headless e mede as cores
node paises/tools/analisar-cores.mjs

# 3. confere se o pipeline reproduz exatamente paises/bandeiras.json e paises/bandeiras/*.svg
python3 paises/tools/gerar-bandeiras.py validar

# 4. testes de navegador (sobe e encerra o servidor local sozinho)
node paises/tools/testar-paises.mjs

# 5. screenshots desktop/mobile em tmp/
node paises/tools/screenshot-paises.mjs
```

### Modos do gerador

```bash
python3 paises/tools/gerar-bandeiras.py validar   # padrão: compara sem alterar o repo
python3 paises/tools/gerar-bandeiras.py gerar     # escreve tmp/bandeiras-geradas.json
python3 paises/tools/gerar-bandeiras.py aplicar --continente A
```

`validar` compara conjuntos de cores (ordem não importa) e também confere os SVGs do repo contra os baixados em `tmp/flags-all/`. `aplicar` sobrescreve `paises/bandeiras.json` e copia os SVGs selecionados (sem `--continente`, aplica todos).

## Artefatos temporários (`tmp/`, ignorado pelo git)

- `tmp/flags-all/` — SVGs baixados do flag-icons
- `tmp/flag-colors-raw.json` — cores medidas por renderização
- `tmp/bandeiras-geradas.json` — saída do modo `gerar`
- `tmp/paises-flags2-desktop.png` / `paises-flags2-mobile.png` — screenshots
- `tmp/chrome-*/` — perfis temporários do Chrome (removidos ao final dos scripts)

## Curadoria das cores

- O SVG é renderizado em canvas 160×120; são consideradas as cores declaradas no arquivo (com preto implícito para paths sem `fill`) que cobrem pelo menos 0,15% dos pixels, agrupadas em nomes em pt-BR (`verde`, `amarelo`, `azul`, `vermelho`, `branco`, `preto`, `laranja`, `marrom`, `roxo`).
- Exceções de curadoria (ex.: detalhes de brasões/escudos, Armênia como `laranja`) ficam em `REMOVE` e `RENAME` em `gerar-bandeiras.py`.
- `paises/tools/alpha2.json` mapeia o `id` numérico do `world.json` para o código alpha-2 usado no flag-icons (Kosovo `XKX` → `xk`).

## Origem e licença

- Bandeiras: [`lipis/flag-icons`](https://github.com/lipis/flag-icons), commit pinado `800b69b1fdc022f14592d15ee4335d1db3b0f723` (CDN jsDelivr). O pacote é MIT e os desenhos das bandeiras são de domínio público.
- Mapeamento ISO 3166-1 alpha-2: [`lukes/ISO-3166-Countries-with-Regional-Codes`](https://github.com/lukes/ISO-3166-Countries-with-Regional-Codes), consolidado em `alpha2.json`.

## Observação sobre o GitHub Pages

O deploy atual publica o repositório inteiro (`path: '.'`), então os arquivos de `paises/tools/` também ficam acessíveis publicamente no site. Não há segredo neles; se um dia isso incomodar, o ajuste deve ser feito no workflow de deploy.
