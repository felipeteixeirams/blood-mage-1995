# Menu principal no estilo Doom 2

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1
**Esforço:** —

## Contexto
O menu "Grimório & Opções" em duas colunas com caixas foi reprovado pelo responsável no iPhone. Substitui o desenho da UI-08.

## Objetivo
Uma lista única sobre a arte do título, como na [prévia aprovada](assets/menu-doom-mockup.png).

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: aprovou a prévia, cinco itens, o conteúdo de Grimório e Ajustes, o foco inicial e a centralização da arte.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Menu atual e navegação | `src/components/menu/TitleMenu.tsx`, `useTitleInput.ts` | 2026-12-25 |
| Arte 960x540 em `Scale.FIT`; logo desenhado na cena | `MainMenu.tsx`, `TitleScene.ts:25-26`, `:232-239` | 2026-12-25 |
| Arte 37,5 px à direita do centro em 844x390 | captura da prévia; causa não analisada | 2026-12-25 |
| Press Start 2P não desenha "Ó" maiúsculo | prévia | 2026-12-25 |

## Escopo
1. **Lista:** CONTINUAR, CAMPANHA, ARCADE, GRIMÓRIO, AJUSTES, centralizada, sem caixas, bordas ou título. Press Start 2P 24 px, linhas de 50 px (tocáveis na largura de 320 px), começando a 118 px do topo em 844x390; abaixo de 360 px de altura, reduzir proporcionalmente sem ficar abaixo de 48 px por linha, rolando se preciso. O acento do "Ó" é desenhado por CSS (bloco de 6x3 px como na prévia).
2. **Cores:** texto em degradê vertical `#ff7a5c` 12%, `#e0342a` 48%, `#a3140f` 88%, contorno `#170203` de 2 px; item focado `#fffdf0`, `#ffe2a0`, `#e8a63c`, com gota de sangue em pixel art 18 px à esquerda.
3. **Fundo:** arte do título visível, com véu `radial-gradient(ellipse 36% 80% at 50% 55%, rgba(5,2,4,.82), rgba(5,2,4,.62) 70%, rgba(5,2,4,.48))`. Logo `title-logo.png` de 108 px no topo; o logo da cena fica oculto enquanto o menu está aberto.
4. **Fechar:** X discreto, área de 48 px, a 44 px da lateral ou fora da área segura, o que for maior.
5. **Grimório:** mesma tela e estilo, com TALENTOS, BESTIÁRIO, CONQUISTAS, RECORDES e VOLTAR. B e Esc voltam à lista principal.
6. **Ajustes:** o grupo Áudio do `SettingsPanel` ganha a chave "Som" e o botão "Teste de Áudio" (saem do menu).
7. **Foco inicial:** CONTINUAR se há campanha salva (`hasSavedCampaign()` em `utils/localStorage.ts`, verdadeiro só se a chave existe e é válida); senão CAMPANHA. O comportamento de CONTINUAR não muda.
8. **Tela inicial:** remover o selo "BLOODMAGE 1995" do canto e centralizar a arte na área visível (reproduzir com teste antes).
9. Manter teclado, gamepad, toque e as proteções contra clique precoce e A segurado.

## Fora de escopo
Faixa preta do iPhone (TEC-32), conteúdo das janelas, arte nova.

## Arquivos e contratos
`components/menu/*`, `MainMenu.tsx`, `SettingsPanel.tsx`, `TitleScene.ts`, `utils/localStorage.ts`, testes, e2e e `docs/ui/`.

## Critérios de aceite
- **MD-1** O TitleMenu deve exibir exatamente os cinco itens do escopo, em lista única e sem caixas.
- **MD-2** Cada item do TitleMenu deve ter área de toque de pelo menos 48 px de altura.
- **MD-3** Quando o menu abre e há campanha salva, o TitleMenu deve focar CONTINUAR.
- **MD-4** Se não há campanha salva, então o TitleMenu deve focar CAMPANHA.
- **MD-5** Quando GRIMÓRIO é acionado, o TitleMenu deve exibir os cinco itens do Grimório.
- **MD-6** Onde a opção de áudio existia no menu, o SettingsPanel deve oferecê-la.
- **MD-7** Enquanto a tela mede 844x390, o centro da arte deve coincidir com o centro da área visível, com tolerância de 2 px.
- **MD-8** A tela inicial deve omitir o selo do canto.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| MD-1, MD-3 a MD-6 | testes de `TitleMenu` e `SettingsPanel` |
| MD-2, MD-7, MD-8 | e2e em 844x390 e 568x320 |
| Aparência e toque no iPhone | playtest humano |
