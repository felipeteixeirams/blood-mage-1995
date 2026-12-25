# Minimapa compacto e arco de skills (rodada 2, parte B)

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** [parte A](feature-ui-hud-menu-de-pausa-unico.md)
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
Minimapa de 100-120 px opaco (`Minimap.tsx:57-59`). O ataque principal (1º do `skillPreset`) tem 64-80 px e posições fixas pensadas para tamanhos menores (`SkillsOverlay.tsx:171-202`); a recarga já é um leque com segundos (`:344-357`), mas com texto de 9 px e base no `cooldownMs` sem redução (`:163-164`), e o intervalo do HUD não lê `blood_tendrils` nem `corpse_burst` (`GameplayHUD.tsx:153`).

## Objetivo
Minimapa menor e translúcido que amplia ao toque; ataque principal grande, demais em arco, recarga legível no botão.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: minimapa menor e semitransparente, toque amplia; ataque principal maior, demais magias em arco, recarga no botão; respeitar o editor "Skills no HUD" e os layouts salvos.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Layout salvo: `settings.hudLayout[id] = {x, y, size}` em `position: fixed` | `SkillsOverlay.tsx:167-188`, `localStorage.ts:247-251` | 2026-12-25 |
| Padrão `minimapAlpha` 0,65 | `localStorage.ts:191` | 2026-12-25 |
| Teste exige esquiva de 64 px | `DashButton.test.tsx` (ET-1) | 2026-12-25 |

## Escopo
1. **Minimapa fechado:** largura 80 px, `p-1`, fundo `#0f0b09` a 40% (área do mapa: `bg-black/40`), `opacity: minimapAlpha`; cabeçalho só "PISO N" (remover "MAPA").
2. **Ampliado:** toque (`pointerdown` com `stopPropagation` e `stopImmediatePropagation`) alterna para 200 px, `z-40`, fundo a 90%, opacidade 1, ancorado no canto superior direito dele (cresce para a esquerda e para baixo, sem empurrar os vizinhos); novo toque fecha. Estado local, não persistido.
3. **Tamanhos**, iguais em qualquer largura: `large` 96 px (`w-24 h-24`, ícone `w-10`), `medium` 56 px (`w-14`, ícone `w-6`), `small` 48 px (`w-12`, ícone `w-5`), esquiva 64 px. Padrão: índice 0 `large`, demais `medium`; slots vazios seguem a mesma regra.
4. **Arco:** contêiner `w-52 h-52` (208 px). Posições `(right, bottom)` em px: índice 0 `(0, 0)`; esquiva `(144, 16)`; índice 1 `(131, 84)`; índice 2 `(84, 131)`; índice 3 `(20, 148)`. Com `leftHandedMode`, o mesmo valor vira `(left, bottom)`, inclusive a esquiva (substitui `left-full ml-2`).
5. **Invólucro** (`GameplayHUD.tsx:551-554`): `bottom-5 md:bottom-6` vira `bottom-0` (a `safe-area-bottom` continua).
6. **Tela muito baixa:** com altura <=359 px e `hudLayout` ausente, o contêiner usa `scale(0.85)` com origem no canto inferior do lado dele. Com `hudLayout`, sem transform (quebraria o `position: fixed`).
7. **Layouts salvos:** mantêm `x`, `y`, `size`; só limitar `left` a `innerWidth - tamanho` e `top` a `innerHeight - tamanho`, sem regravar.
8. **Recarga** (já no botão): segundos em 16 px no `large` e 11 px nos demais; a fração usa como base o maior restante visto na recarga atual (ref por magia, zera ao chegar a 0); a lista de `GameplayHUD.tsx:153` passa a ter as oito magias de `SPELL_TO_SKILLKEY`.
9. Docs: `docs/ui/hud.md`.

## Fora de escopo
Custo, mana e desbloqueio das magias; joystick; escala ou opacidade novas; editor de layout.

## Arquivos e contratos
Alterar `Minimap.tsx`, `SkillsOverlay.tsx`, `GameplayHUD.tsx`, testes. Sem mudança em `gameStore.ts` nem no schema.

## Critérios de aceite
- **MA-1** Enquanto o minimapa está fechado, o Minimap deve medir 80 px de largura com fundo translúcido.
- **MA-2** Quando o jogador toca no minimapa, o Minimap deve alternar entre 80 e 200 px.
- **MA-3** Onde não há `hudLayout`, o SkillsOverlay deve exibir o índice 0 com 96 px.
- **MA-4** Onde não há `hudLayout`, o SkillsOverlay deve posicionar os botões conforme o item 4, sem sobreposição entre eles.
- **MA-5** Onde há posição salva, o SkillsOverlay deve usá-la.
- **MA-6** Se a posição salva deixa o botão fora da tela, então o SkillsOverlay deve limitá-lo à borda.
- **MA-7** Enquanto uma magia recarrega, o SkillsOverlay deve desenhar no botão o leque proporcional e os segundos.
- **MA-8** Onde `leftHandedMode` está ligado, o SkillsOverlay deve espelhar o arco.
- **MA-9** Enquanto a tela mede 800x414 ou 568x320 e não há `hudLayout`, o arco não deve cobrir o minimapa fechado nem o botão de pausa.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| MA-1, MA-2 | teste de componente `Minimap.test.tsx` |
| MA-3 a MA-8 | `SkillsOverlay` em Vitest (estilos e classes); `DashButton.test.tsx` continua passando |
| MA-9 | e2e `boundingBox` nos dois tamanhos |
| Alcance do polegar, leitura no aparelho | **não validado: precisa de playtest humano** |
