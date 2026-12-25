# Mana ausente do HUD e magia paga em sangue (HUD, rodada 1)

**Mestre:** [defining](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente (aprovou "barra de mana e botão apagado sem mana" em 2026-12-25; falta decidir o que consome mana)
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P2 (sugerida)
**Esforço:** —
**Estado vs código:** verificado em 2026-12-25 (leitura estática, não executado).

## Contexto
A mana **não está oculta nem cortada: não existe no HUD** (`PlayerStatus.tsx:148-193` desenha só "SANGUE" (HP) e XP). E uma barra ficaria sempre cheia:

| Fato | Fonte |
|---|---|
| Toda magia cobra `bloodCost` em **HP**; `Player.cast*` não gasta mana | `Player.ts:980-995`, `:1187-1190`; `spells.json` |
| Mana regenera 4/s (2/s envenenado) até 100 | `Player.ts:555-560` |
| Só o toque em Sifão (15) e Escudo (20) desconta mana, na store, e o Player reenvia `stats` a cada quadro | `GameplayHUD.tsx:170-192`, `GameScene.ts:1557-1560` |
| O botão já apaga com `mana < manaCost` (máx. 30), o que na prática não ocorre | `SkillsOverlay.tsx:88` |
| Os botões mostram "-15MP" etc., mas o custo real é em HP e com outro valor | `SkillsOverlay.tsx:335-342` |

## Objetivo
O HUD mostra o recurso que de fato paga a magia e apaga o botão quando ele falta.

## Decisões a confirmar
| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| 1 | O que paga a magia | A) sangue, como hoje: sem barra de mana; rótulo mostra o custo em sangue e o botão apaga com `hp < custo`; B) mana (`manaCost`) no lugar do sangue: barra sob a de vida e botão apagado sem mana; C) os dois | **A**: corrige o HUD sem mudar balance. **B** é o caminho se a intenção aprovada é ter mana como recurso (muda balance e a identidade "custo em sangue") |

## Relação com outras specs
- [Purificar, curativos e custo de magia](../in-progress/bug-mundo-outros-servicos-desfeitos.md) (backlog), OS-3: manda debitar HP **e mana** do HUD no `player.stats`. Implementada assim, só Sifão e Escudo passariam a gastar mana. Decidir esta antes do item de magia daquela.
- [Custo de skill duplicado](bug-combate-custo-de-skill-duplicado.md): mesma decisão (item 2 dela).

## Pendências para promover a backlog
Decisão 1; depois, valores, critérios EARS e arquivos (`PlayerStatus`, `SkillsOverlay`, `GameplayHUD`, e `Player.ts` nas opções B e C).
