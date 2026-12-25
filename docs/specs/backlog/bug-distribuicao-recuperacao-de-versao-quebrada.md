# Recuperação quando a versão instalada quebra na abertura

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** B
**Depende de:** precache do PWA corrigido (DIS-02)
**Prioridade:** P1
**Esforço:** —

## Contexto
Com o precache ativo, uma versão que falhe antes de montar o app não mostra o aviso de atualização; só fechando todas as janelas.

## Objetivo
O jogador sempre consegue chegar a uma versão nova.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: corrigir.

## Fatos técnicos verificados
Reproduzido pela execução em Chromium (relato de 2026-12-25); não reproduzido nesta spec. Reproduzir antes de corrigir.

## Escopo
1. Script próprio em `index.html`, independente do bundle: se o app não montar em 15 s ou houver erro antes de montar, mostrar "Não foi possível abrir o jogo" e o botão "Atualizar".
2. O botão procura versão nova, ativa a que está em espera e recarrega; sem versão nova, só recarrega.
3. O app avisa o script quando monta.
4. Respeitar a CSP do `vercel.json` (sem relaxá-la; script em arquivo próprio se preciso, no precache).
5. Publicação que mude só os cabeçalhos do `vercel.json` deve mudar a revisão do `index.html` no `sw.js` (ex.: injetar no `index.html`, no build, um hash do `vercel.json`), para o jogador receber o aviso de atualização.

## Fora de escopo
Manifest, `runtimeCaching`, telemetria e redesenho da tela de erro.

## Arquivos e contratos
`index.html`, `public/` (script), `src/main.tsx`, testes e `docs/operations/pwa.md`.

## Critérios de aceite
- **RC-1** Se ocorre um erro antes de o app montar, então a página deve oferecer "Atualizar".
- **RC-2** Se o app não monta em 15 segundos, então a página deve oferecer "Atualizar".
- **RC-3** Quando o jogador aciona "Atualizar" e há versão em espera, a página deve recarregar nela.
- **RC-4** Quando o app monta, a recuperação não deve aparecer.
- **RC-5** Quando só os cabeçalhos do `vercel.json` mudam, o build deve gerar revisão nova do `index.html` no `sw.js`.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| RC-1, RC-2, RC-4 | Playwright com bundle que falha |
| RC-3 | `vite preview` com duas versões |
| RC-5 | teste que compara o `sw.js` de dois builds |
