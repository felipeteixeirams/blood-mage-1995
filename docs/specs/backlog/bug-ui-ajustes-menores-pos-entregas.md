# Ajustes menores depois das entregas de HUD

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
Defeitos menores anotados pela execução ao entregar o HUD.

## Objetivo
Corrigir os itens abaixo sem mudar regra de jogo.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: seguir as recomendações. A esquiva de 54 px em 568x320 fica como está, para teste em aparelho.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Padrão de tamanho: ataque principal `large`, demais `medium` | `SkillsOverlay.tsx:216` | 2026-12-25 |
| Ao salvar posição sem layout anterior, usa `medium` | `SkillsOverlay.tsx:136`, `:169` | 2026-12-25 |
| `GameScene` repassa `settings.floatingStick` sem padrão | `GameScene.ts:449`, `:461`, `:1294` | 2026-12-25 |

## Escopo
1. Recarga do botão de esquiva com fonte de 11 px (`SkillsOverlay.tsx`).
2. Ao salvar posição ou tamanho de uma magia sem layout, usar o tamanho padrão dela (o principal continua `large`).
3. Sem `floatingStick` salvo, o jogo usa `true`, como a tela mostra. Um `false` salvo é respeitado.
4. Teste de Áudio e documentos: o texto sobre batimento passa a descrever o que o `soundEngine` toca hoje.
5. Testes intermitentes, nesta ordem: "recuperar o corpo com E" (RN-1/4/5/8), `dash-touch` e o GP-1 de gamepad. Achar a causa (há suspeita de subida de nível no meio do teste) e estabilizar sem pular teste. Se a causa for defeito do jogo, não corrigir aqui: relatar.

## Fora de escopo
Tamanho do botão de esquiva; layouts já salvos.

## Arquivos e contratos
`hud/SkillsOverlay.tsx`, `scenes/GameScene.ts`, `components/SoundTestModal.tsx`, `tests/e2e/`, testes e docs afetados.

## Critérios de aceite
- **AM-1** Enquanto a esquiva recarrega, o SkillsOverlay deve exibir o tempo com 11 px.
- **AM-2** Quando o jogador move o ataque principal no editor, o SkillsOverlay deve salvá-lo como `large`.
- **AM-3** Se `floatingStick` está ausente, então a GameScene deve usar o stick flutuante.
- **AM-4** O Teste de Áudio deve descrever apenas sons que o jogo toca.
- **AM-5** Quando os três testes rodam 10 vezes seguidas, eles devem passar em todas.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AM-1, AM-2 | teste do `SkillsOverlay` |
| AM-3 | teste unitário |
| AM-4 | leitura contra o `soundEngine` |
| AM-5 | `--repeat-each=10` |
