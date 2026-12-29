# AGENTS.md

Regras para agentes que trabalham neste repositório.

## Commits

- Use **Conventional Commits** (`feat`, `fix`, `chore`, `docs`, `refactor`...), com escopo curto: `feat(roleta): ...`.
- Faça **um commit por modificação** (um arquivo ou uma feature coesa por commit); não agrupe mudanças não relacionadas.
- Mensagens de commit em português, no imperativo e com descrição curta.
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
- Não há lint configurado: valide a sintaxe abrindo a página no navegador e conferindo o console; para JS com Node disponível, use `node --check`.
- Ao usar `innerHTML` com dados dinâmicos, escape o conteúdo (ex.: `esc()`) ou prefira `textContent`/`createElement` para input do usuário; evite `eval` e `new Function`.
- Links externos com `target="_blank"` devem usar `rel="noopener noreferrer"`.
- Não adicione configurações de lint ou ferramentas externas sem pedir ao usuário.

## Documentação

- Ao adicionar um jogo ou página nova, atualize o `README.md` (tabela de jogos) e o `index.html`.

## Estilo

- Siga as convenções do projeto: HTML em português, `lang="pt-BR"`, tema claro/escuro via variáveis CSS e `data-theme`.
- Altere apenas o necessário para a tarefa; não modifique código não relacionado.
- Responda no idioma do usuário (português por padrão).
