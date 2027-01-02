# Jogos

Uma coleção de jogos educacionais para aprender brincando — geografia, lógica, programação e raciocínio.

**👉 [dwildt.github.io/jogos](https://dwildt.github.io/jogos/)**

## Os jogos

| Jogo | Sobre | Onde |
|---|---|---|
| [Copa do Mundo](https://dwildt.github.io/jogos/copa-do-mundo.html) | Partidas de futebol em que o vencedor leva o território do perdedor | Neste repositório |
| [Quiz dos Países](https://dwildt.github.io/jogos/paises/index.html) | Preencha o mapa-múndi, descubra o país destacado ou acerte as cores da bandeira | Neste repositório |
| [Roleta de Nomes](https://dwildt.github.io/jogos/roleta.html) | Sorteio por eliminação a partir de uma lista | Neste repositório |
| [Relógio de Xadrez](https://dwildt.github.io/jogos/xadrez.html) | Cronômetro para partidas de xadrez | Neste repositório |
| [Capivárias](https://dwildt.github.io/jogos/capivarias/index.html) | Quebra-cabeça de pixel art: blocos em filas para as capivaras comerem a arte (Iniciante e Avançado 45×45) | Neste repositório |
| [Enduro](https://dwildt.github.io/enduro/) | Corrida inspirada no clássico do Atari | [dwildt/enduro](https://github.com/dwildt/enduro) |
| [Jogo da Velha](https://dwildt.github.io/tictactoe/) | O clássico tictactoe | [dwildt/tictactoe](https://github.com/dwildt/tictactoe) |
| [Sudoku](https://dwildt.github.io/sudoku/) | Complete a grade sem repetir números | [dwildt/sudoku](https://github.com/dwildt/sudoku) |
| [LogicPath](https://dwildt.github.io/logicpath/) | Programe o caminho do robô, inspirado no Cubetto | [dwildt/logicpath](https://github.com/dwildt/logicpath) |

Ferramentas: [Conversor de pixel art do Capivárias](https://dwildt.github.io/jogos/capivarias/pixelart/).

## Rodando localmente

```bash
npm start
```

Abre em `http://localhost:8000`. É o único comando — não precisa instalar nada antes, o `npx` cuida disso.

## Testes

Os testes e ferramentas de cada jogo ficam dentro da pasta do próprio jogo (`capivarias/tests/`, `xadrez/tests/`, `paises/tools/`), para facilitar levar um jogo para outro projeto. Os testes de navegador usam [Playwright](https://playwright.dev/).

```bash
npm install                       # instala o @playwright/test (devDependency)
npx playwright install chromium   # baixa o navegador de teste (uma vez)
npm test                          # roda tudo (Capivárias e Relógio de Xadrez)
npm run test:capivarias            # só o Capivárias
npm run test:xadrez               # só o Relógio de Xadrez
```

Cada pasta de testes tem o próprio `playwright.config.mjs` e `static-server.mjs` (portas 4173 e 4174) e não depende do `npm start`.

## Adicionando um jogo

1. Copie um bloco `<a class="game-card">` no [index.html](index.html) e ajuste link, ícone, título e descrição.
   - Jogo deste repositório: `href="./nome-do-jogo.html"` e tag `Neste repositório`.
   - Jogo externo: `href` completo, `target="_blank" rel="noopener noreferrer"` e tag `Repositório externo ↗`.
2. Atualize o contador no header e a tabela acima.

## Deploy

Automático: todo push na `main` publica via GitHub Actions ([deploy.yml](.github/workflows/deploy.yml)). O site é estático, sem build.

> Requer *Settings → Pages → Source* configurado como **GitHub Actions**.

## Licença

MIT
