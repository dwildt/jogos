# AGENTS.md

Regras para agentes que trabalham neste repositório.

## Issues

- Todo pedido de novo app, jogo ou feature deve ter uma issue cadastrada **antes** de iniciar o desenvolvimento (ex.: `gh issue create`).
- Descreva a issue como user story: "Como [quem], quero [o que], para [por quê]".
- Inclua critérios de aceite no formato "Dado [contexto], quando [ação], então [resultado esperado]".
- Ideias e pensares para novos jogos também podem virar issues.
- Atualize ou feche a issue quando o desenvolvimento for concluído.

## Commits

- Use **Conventional Commits** (`feat`, `fix`, `chore`, `docs`, `refactor`...), com escopo curto: `feat(roleta): ...`.
- Faça **um commit por modificação** (um arquivo ou uma feature coesa por commit); não agrupe mudanças não relacionadas.
- Mensagens de commit em português, no imperativo e com descrição curta.
- Se o commit concluir uma issue, inclua a referência de fechamento na mensagem (ex.: `Closes #2`); o GitHub fecha a issue automaticamente ao receber o push.
- **Nunca faça `push`** — enviar para o remoto é sempre tarefa do usuário.
- Não reescreva histórico já publicado (sem `rebase`, `force push` ou `amend` de commits enviados).
- **Nunca commite arquivos gerados ou lixo** (`.DS_Store`, `node_modules`, caches, temporários); verifique o `.gitignore` antes.

## GitHub Pages

- Todo arquivo web deve funcionar como site estático no GitHub Pages: sem build step, sem servidor, sem variáveis de ambiente.
- Prefira HTML/CSS/JS puro, autocontido (CSS e JS inline quando o arquivo for uma página única).
- Não introduza frameworks ou bibliotecas externas sem pedir ao usuário.
- Sem dependências externas obrigatórias: a página deve continuar funcionando offline, só com o arquivo aberto no navegador.
- Antes de concluir, teste manualmente abrindo a página no navegador e verificando o console (sem erros).

## Segurança e dados

- **Nunca** armazene ou commite informação sensível: tokens, senhas, chaves de API, credenciais, e-mails ou dados pessoais.
- Estado local (localStorage) deve ser tratado com cuidado: chaves versionadas (ex.: `*-v1`) e compatibilidade com dados já salvos.
- Não introduza código que exponha, registre em log ou vaze dados do usuário.

## Revisão e segurança mínima

- Reveja o `git diff` antes de commitar e mantenha a mudança focada.
- Ao usar `innerHTML` com dados dinâmicos, escape o conteúdo (ex.: `esc()`) ou prefira `textContent`/`createElement` para input do usuário; evite `eval` e `new Function`.
- Links externos com `target="_blank"` devem usar `rel="noopener noreferrer"`.
- Ferramentas de desenvolvimento versionadas (geração de dados, testes, screenshots) ficam em `<jogo>/tools/` (ex.: `paises/tools/`, `capivarias/tools/`).
- Artefatos temporários (downloads, JSONs intermediários, screenshots, perfis do Chrome) ficam em `tmp/`, que é ignorado pelo git.

## Documentação

- Ao adicionar um jogo ou página nova, atualize o `README.md` (tabela de jogos) e o `index.html`.

## Estilo

- Siga as convenções do projeto: HTML em português, `lang="pt-BR"`, tema claro/escuro via variáveis CSS e `data-theme`.
- Altere apenas o necessário para a tarefa; não modifique código não relacionado.
- Responda no idioma do usuário (português por padrão).
