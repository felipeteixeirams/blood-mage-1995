# Auditoria da experiência do jogador

**Contexto:** auditoria crítica de 2026-12-24 sobre o commit `615960f`, com planos de implementação. São propostas: nada aqui está aprovado nem implementado.
**Leia quando:** for escolher o próximo trabalho no jogo. Specs: [definição](../README.md).

## Veredito
**Hoje o jogo não pode ser jogado até o fim do primeiro andar.** O ataque básico gasta vida e não dispara, a troca de andar congela a tela, renascer não funciona e há estados sem saída. Os testes passam (553) porque nenhum percorre uma partida. Balancear ou criar conteúdo antes da Onda 0 é desperdício.

## Onde está cada plano
| Parte | Conteúdo |
|---|---|
| [01-visual-e-ux.md](01-visual-e-ux.md) | VIS: fontes, legibilidade, HUD, menu, tutorial |
| [02-combate.md](02-combate.md) | CMB: combate, IA, chefe, balance, controles, contas de TTK |
| [03-progressao.md](03-progressao.md) | PRG: economia, campanha, loot, save, motivo para voltar |
| [04-tecnica.md](04-tecnica.md) | TEC: vazamentos, pausa, áudio, carregamento, testes |

Cada item traz evidência, plano, critério de aceite, esforço (P, M, G) e se depende de decisão.

## Confiança
- **Reproduzido em execução e conferido por mais de uma frente:** freeze na troca de andar (PRG-01), Blood Bolt (CMB-01), desmaio infectado (CMB-03), renascer (PRG-03), pausa (CMB-06).
- **Só leitura de código:** marcado como `[BUG-CÓD]` ou `[C]` nas partes. Confirmar com teste antes de corrigir.
- **Não validado:** FPS em celular, áudio, toque, gamepad e game feel: precisa de playtest humano.

## Ondas
IDs juntos com `=` são o mesmo problema visto por duas frentes: implementar uma vez.

### Onda 0: o jogo precisa funcionar
| ID | Problema | Sev. | Esf. |
|---|---|---|---|
| TEC-17 | Teste de ponta a ponta de partida, morte e troca de andar (fazer primeiro) | Médio | M |
| CMB-01 = PRG-02, com CMB-07 | Ataque básico não dispara e drena vida; pool não recicla | Crítico | P |
| PRG-01, PRG-05 | Congela ao trocar de andar (tela preta); andares se acumulam | Crítico | M |
| PRG-03 = TEC-02, TEC-10 | "Renascer na Vila" não faz nada; morte sem momento | Crítico | M |
| CMB-03 = PRG-04 | Desmaiado e infectado fica caído para sempre | Crítico | P |
| CMB-02 | Inimigo "zumbi" morto por dano contínuo | Crítico | P/M |
| TEC-01 | Cada partida deixa um jogo Phaser vivo na memória | Crítico | P |
| CMB-06 = TEC-04, PRG-12 | Pausa e janelas não pausam; escolhas de nível se perdem | Crítico | M |
| TEC-03 | Tela de morte fora da tela no celular | Crítico | P |
| CMB-05 | Não existe esquiva no toque | Crítico | M |
| CMB-04, TEC-14 | Gamepad não move; sem pausa por ESC ou Start | Crítico | M |
| VIS-01 | 4 fontes corrompidas | Crítico | P |

### Onda 1: o jogo para de mentir
| ID | Problema | Sev. |
|---|---|---|
| PRG-06, PRG-08, PRG-09 | Cristais infinitos, baú paga várias vezes, prestígio repetível | Crítico |
| PRG-07, PRG-10, PRG-11 | Ferreiro e Clérigo não entregam; dificuldades e talentos sem efeito | Crítico/Alto |
| PRG-17, PRG-18 | Campanha perde a quest; metas impossíveis | Crítico |
| PRG-15, PRG-16 | Loot piora item e apaga relíquia; run anterior vaza | Alto |
| CMB-08, CMB-09, CMB-10, CMB-11 | Esquiva inimiga quase total; telégrafos falsos; cão preso | Alto |
| CMB-13 = PRG-22 | Sala inicial dá imunidade total | Alto |
| CMB-14, CMB-15, CMB-20 | Câmera fica torta; i-frames e cura errados; escudo causa dano absurdo | Alto |
| PRG-19 = TEC-09 | Partida não é salva; "Continuar" começa do zero | Alto |
| TEC-06, TEC-07, TEC-08 | Sons presos; segundo plano ignorado; distorção a cada tiro | Alto |
| VIS-02, VIS-04, VIS-05 | Cena ilegível; ajustes e HUD sobrepostos | Alto |

### Onda 2: o jogo fica bom
| ID | Tema | Sev. |
|---|---|---|
| CMB-18 = PRG-14 | Identidade: sangue como recurso, destino da mana | Alto |
| CMB-19, CMB-21, CMB-24 | Balance: ataque básico, status, curva por andar | Alto/Médio |
| CMB-16 = PRG-21 | Chefe com fases; fora do andar 1 | Alto |
| CMB-12, CMB-23 | Mira assistida; peso e reação dos inimigos | Alto/Médio |
| CMB-22 = PRG-13, PRG-23 | Melhorias e magias que cumprem o texto | Alto |
| PRG-20 | Final da campanha | Alto |
| CMB-17, CMB-25 | Avisos de explosão; níveis múltiplos | Médio |
| CMB-26, CMB-27, CMB-28, CMB-29, CMB-30, CMB-31 | Atalhos, recargas, câmera, entrada, leitura de dano | Médio |
| TEC-05, TEC-11, TEC-12 | 60 FPS no celular | Alto/Médio |
| TEC-13, TEC-15, TEC-16 | Mix de áudio, peso de download, carregamento | Médio |
| VIS-03, VIS-06, VIS-07, VIS-08, VIS-09 | Arte coerente, HUD, menu, desktop, tutorial | Alto/Médio |

### Onda 3: motivo para voltar
| ID | Tema |
|---|---|
| PRG-28, PRG-29, PRG-27 | Objetivo visível, vitória, tela de morte que ensina |
| PRG-24, PRG-33 | Salas especiais, seed, desafio diário |
| PRG-30, PRG-31, PRG-32 | Loja permanente, contratos, variedade de build |
| PRG-25, PRG-26, PRG-34, PRG-35, PRG-36 | Specs citadas, recordes falsos, dicas, limpeza |
| CMB-32, CMB-33, CMB-34, VIS-10 | Polimento |

## Decisões que são suas
| # | Pergunta | Recomendação e motivo |
|---|---|---|
| 1 | O ataque básico custa vida? | Não: ataque automático não pode matar o próprio jogador |
| 2 | Magias em vida; e a mana? | Magias em vida sem poder matar; remover a mana: é a identidade do jogo |
| 3 | Janelas pausam? | Todas: o jogo é solo |
| 4 | Infecção no desmaio | Regenera pela metade: mantém a punição sem travar |
| 5 | Arcade renasce? | Não: só a Campanha; no Arcade, nova partida preserva o sentido do recorde |
| 6 | Salvar a partida? | Só a Campanha, por andar; no Arcade, confirmar antes de sair |
| 7 | Imunidade na sala inicial | Só na Safe House, para o cerco ensinar de verdade |
| 8 | Chefe e final | Minichefes nos andares 3 e 6, Senhor das Sombras no 7, depois modo infinito |
| 9 | Porta da cabana | Trancada até falar com Maelen e pegar a adaga |
| 10 | Legibilidade ou atmosfera? | Legibilidade: sem ela o combate telegrafado não existe |
| 11 | Arte dos inimigos | Priorizar os 4 comuns, o chefe e Maelen |
| 12 | Criar CI com teste de ponta a ponta? | Sim: os defeitos da Onda 0 passaram por 553 testes |

Os valores de balance propostos (dano, tempos, curvas) estão nas partes e também precisam do seu aceite.
