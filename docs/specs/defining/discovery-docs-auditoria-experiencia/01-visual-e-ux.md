# Auditoria visual e de experiência (VIS)

**Mestre:** [auditoria](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** D
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

Feita jogando em Chromium headless (1280x720 e iPhone 13 deitado, WebGL por software). Cor, brilho e sensação precisam de playtest humano em aparelho real.

## VIS-01 · Crítico · As 4 fontes do jogo estão corrompidas
- **O jogador sente:** nunca vê a tipografia projetada; o navegador usa fonte genérica.
- **Evidência:** `public/fonts/{cinzel,vt323,pressstart2p,unifrakturmaguntia}.woff2` têm de 5 mil a 11 mil sequências `U+FFFD` (bytes passados por texto UTF-8); console: `Failed to decode downloaded font`. A única versão no Git (`058363a`) já está corrompida.
- **Plano:** (1) obter de `@fontsource/{cinzel,vt323,press-start-2p,unifrakturmaguntia}` 5.3.1 (registro npm), subconjuntos `latin` e `latin-ext`; (2) copiar com `cp` ou `Buffer` e conferir o cabeçalho `wOF2`; (3) `scripts/verify-assets.cjs` passa a reprovar fonte, imagem ou áudio com `U+FFFD` repetido; (4) revisar telas, pois o layout foi ajustado com a fonte de reserva.
- **Aceite:** console sem erro de fonte; `verify` falha com um binário corrompido de teste.
- **Esforço:** P · **Decisão:** não.

## VIS-02 · Alto · A cena é escura e confusa demais para um jogo de telégrafos
- **O jogador sente:** não distingue inimigo, chão e enfeite.
- **Evidência (capturas):** inimigos viram silhuetas pretas; o piso de losangos repetidos compete com as entidades; manchas laranja grandes e sem forma parecem erro; o telégrafo é um traço fino e escuro.
- **Plano:** reduzir o contraste interno do piso; contorno ou luz de borda em inimigos; piso mínimo de luz ambiente e controle de brilho; telégrafo com preenchimento pulsante; trocar as manchas por objetos legíveis. Estende `feature-grafico-calibracao-visual-por-bioma`, que deve ganhar a meta de contraste.
- **Aceite:** contraste entidade/chão de pelo menos 3:1 em cada bioma, medido em captura; playtest no celular.
- **Esforço:** M · **Decisão:** sim. Recomendo legibilidade antes de atmosfera.

## VIS-03 · Alto · Dois jogos visuais no mesmo quadro
- **Evidência:** o jogador é arte PixelLab detalhada; inimigos e NPCs são formas procedurais simples (esqueleto amarelo, chefe feito de retângulos).
- **Plano:** promover as specs `feature-assets-sprites-inimigo-piloto` e `-bestiario`: primeiro os 4 inimigos mais comuns, o chefe e Maelen.
- **Aceite:** nenhum inimigo do andar 1 usa textura procedural. **Esforço:** G · **Decisão:** sim (orçamento de arte). Recomendo priorizar.

## VIS-04 · Alto · Tela de ajustes sobreposta
- **Evidência (captura):** os botões de CRT, distorção, idioma e tremor ficam em cima do controle de sensibilidade; textos longos estouram os botões. A tela é um segundo `Phaser.Game` (`SettingsModal.tsx:25`).
- **Plano:** reescrever em React com rolagem, reaproveitando a decisão da spec `bug-ui-fora-do-react-e-codigo-morto` (que não registra a sobreposição).
- **Aceite:** em 667x375, 844x390 e 1280x720 nenhum controle se sobrepõe. **Esforço:** M · **Decisão:** não.

## VIS-05 · Alto · HUD colide consigo mesmo no celular
- **Evidência (capturas):** o nome da área fica sob a barra de sangue; a fileira de ícones e "CONTRATOS" cobrem o botão de ataque e parte das magias; o aviso de tutorial ocupa o meio da tela; no menu, "TESTE DE ÁUDIO" cobre "RECORDES".
- **Plano:** três zonas fixas (topo para estado, canto superior direito para um único botão de menu, canto inferior direito só para combate); ícones secundários dentro da pausa; tutorial no terço superior.
- **Aceite:** em 667x375 nenhum retângulo do HUD intersecta outro. **Esforço:** M · **Decisão:** sim. Recomendo recolher os ícones no menu de pausa.

## VIS-06 · Médio · HUD informa mal
- **Evidência:** o cronômetro aparece cortado ("00:"); a cabana mostra "CALABOUÇO (ANDAR 1)" (`GameStats.tsx:27`); botões mostram só custo em "MP" (o custo real é vida), sem nome, tecla ou recarga legível; não há objetivo.
- **Plano:** nome próprio da zona; largura fixa no cronômetro; custo correto; tecla no desktop; linha de objetivo (ver PRG-28).
- **Aceite:** nenhum texto cortado nas 3 resoluções. **Esforço:** P · **Decisão:** não.

## VIS-07 · Médio · O menu se contradiz e expõe ferramenta de desenvolvedor
- **Evidência:** "PRESSIONE PARA INICIAR" junto de 4 botões; "CONTINUAR" sem jogo salvo; "TESTE DE ÁUDIO" público; letras C/P/A/O parecem botões de gamepad no toque.
- **Plano:** remover a chamada; mostrar "Continuar" só com save válido (PRG-19); teste de áudio só em desenvolvimento; letras só com teclado.
- **Aceite:** primeira visita mostra Campanha, Arcade e Opções, sem itens de desenvolvedor. **Esforço:** P · **Decisão:** não.

## VIS-08 · Médio · Desktop recebe a interface de toque
- **Evidência:** "MOVER" e os círculos de magia aparecem sem teclas em 1280x720; o tutorial fala em "Toque".
- **Plano:** detectar o último dispositivo usado; no teclado, barra de magias com teclas e sem joystick.
- **Aceite:** com mouse e teclado não aparece joystick. **Esforço:** M · **Decisão:** não.

## VIS-09 · Médio · Tutorial despeja e não ensina
- **Evidência:** aviso de chefe e "aprenda o ritual" nos primeiros segundos, em letra de cerca de 9 px, durante o combate.
- **Plano:** 4 passos guiados na primeira partida (mover, atacar, esquivar, magia), cada um só avança quando executado; inimigos inertes até o fim; opção de pular.
- **Aceite:** jogador novo não recebe dano antes de executar os 4 passos. **Esforço:** M · **Decisão:** sim. Recomendo na primeira Campanha.

## VIS-10 · Baixo · Acabamento de texto
- **Evidência:** texto cinza pequeno nos modais; "EPIC" em inglês na interface em português; quadro de ícone vazio no inventário; "Í" sai minúsculo na fonte de pixel.
- **Plano:** corpo mínimo de 12 px, contraste 4,5:1, tradução das raridades, ícone real; rever o "Í" depois do VIS-01.
- **Aceite:** auditoria de acessibilidade sem falha de contraste. **Esforço:** P · **Decisão:** não.
