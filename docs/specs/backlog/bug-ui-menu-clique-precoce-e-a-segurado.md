# Menu: clique precoce e A segurado na confirmação

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** UI-09
**Prioridade:** P1
**Esforço:** —

## Contexto
Os testes da UI-09 revelaram dois defeitos já existentes (relato da sessão de execução): um clique logo que o menu aparece aciona o botão errado (OPÇÕES abre CAMPANHA); a confirmação "Recomeçar Campanha" fecha sozinha se o A do gamepad ficar segurado por mais de cerca de 150 ms.

## Objetivo
Cada acionamento atinge só o botão apontado, uma vez.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: aceitar os testes da UI-09 e corrigir os dois.

## Fatos técnicos verificados
Relato da execução com os testes da UI-09; causa não analisada nesta spec. Reproduzir com o teste que falha antes de corrigir.

## Escopo
1. Integrar os testes da UI-09.
2. Corrigir o menu para não aceitar acionamento enquanto os botões ainda não estão na posição desenhada.
3. Fazer a confirmação reagir só a um novo pressionamento: o A que a abriu precisa ser solto antes.

## Fora de escopo
Redesenho do menu (UI-07). Se o UI-07 já tiver substituído o menu, aplicar MC-1 ao menu novo.

## Arquivos e contratos
Cena do título, componente de confirmação da Campanha, navegação por gamepad e testes da UI-09.

## Critérios de aceite
- **MC-1** Quando o jogador clica um botão do menu logo após ele aparecer, o menu deve acionar somente esse botão.
- **MC-2** Enquanto o A que abriu a confirmação segue pressionado, a confirmação deve permanecer aberta.
- **MC-4** Enquanto o A que abriu os Talentos segue pressionado, o TalentsModal deve permanecer aberto.
- **MC-3** Quando o jogador pressiona A de novo, a confirmação deve acionar a opção em foco.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| MC-1 | e2e da UI-09 |
| MC-2 a MC-4 | teste de gamepad da UI-09 |
| Controle físico | playtest humano |
