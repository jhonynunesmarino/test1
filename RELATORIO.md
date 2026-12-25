# BOT DIVERSÃO — #link também baixa foto (24/12/2026)
Se o link não tiver vídeo, o bot manda a foto (até 5, quando o yt-dlp entrega). Se o link for de vídeo e o download falhar, manda a capa avisando. Só postagens públicas. Testado só com respostas simuladas.

---

# BOT DIVERSÃO — figurinha no quadrado (24/12/2026)
`#s`, `#sanimado` e `#sa` cortam as faixas pretas e preenchem o quadrado (as sobras das laterais ou de cima e baixo são cortadas). `#s inteira` / `#sa inteira` mostram tudo. Imagem com fundo transparente não é cortada.

---

# BOT DIVERSÃO — Parte 6: pesquisa melhor e expansão (24/12/2026)

## Pesquisa
- "Resposta rápida" no topo de `#pesquisar` e `#wiki` quando a Wikipédia tem o artigo exato.
- Perguntas ("quem foi…", "o que é…") buscam só o assunto na Wikipédia.
- Resultados mais relacionados primeiro, no máximo 2 do mesmo site, sem rastreadores no link.
- Plano B quando as fontes não trazem nada (ex.: vídeos sem yt-dlp).
- Contas são respondidas na hora. Novo `#resumo <assunto>`.

## Comandos novos
- Ferramentas: `#calc` `#converter` `#clima` `#cotacao` `#cep` `#traduzir` `#senha` `#lembrete`
- Diversão: `#bola` `#ship` `#chance` `#nota` `#piada` `#curiosidade` `#elogio` `#frase` `#sorte`
- Grupo: `#enquete` `#regras` `#aniversario` `#boasvindas` `#todos`
- `#menu ferramentas` (ou `#9`); categorias novas em `#grupo`: ferramentas e galera.
- Mais perguntas de quiz, verdade, desafio, eu nunca, forca etc.

A estrutura do RPG não foi alterada.

## Testes
`npm test`: 926 ok, 4 falhas que a v5 recebida já tinha: o número de dono real no config e
3 testes do filtro adulto (`src/data/pesquisa-bloqueio.json` não tem os termos adultos).
Os serviços de internet foram testados só com respostas simuladas.

---

# BOT DIVERSÃO — Parte 5: mídia (24/12/2026)

- `#s` confere o conteúdo real do arquivo, limita tamanho/duração e busca ficar em 100 KB (parada) ou 500 KB (animada).
- Novos: `#sanimado`, `#sa`, `#ajudamidia`, `#som`. Menu de mídia atualizado.
- Figurinha com som nativa, com alternativa (figurinha + áudio) se o envio falhar ou com `#sa separado`.
- Temporários antigos são apagados ao conectar.
- `#play` e `#video` sem mudança, a pedido.
- Conversões testadas com ffmpeg real; download e envio simulados. Falta testar no WhatsApp.

---

# BOT DIVERSÃO — Parte 4: atalhos (24/12/2026)

- Atalhos em `src/lib/atalhos.js` e comando `#atalhos`, também no menu de ajuda.
- Aceita maiúsculas, acentos e espaços a mais.
- O ZIP agora tem a pasta `bot-rpg-diversao`.

---

# BOT DIVERSÃO — aluguel, menus, mídia e personagem único (24/12/2026)

- `#aluguel` (desligado até o dono ligar), com validade por dias, data ou ilimitado.
- `#grupo` e `#antilink` agora são só do dono.
- `#play` e `#video`: mantidos como antes, a pedido.
- Chave Pix do aluguel definida na configuração.
- Menu de mídia, listas em todos os submenus e itens bloqueados escondidos.
- Número e @lid da mesma pessoa usam um só personagem (`dados/identidades.json`). Se já havia dois, vale o de maior nível; o outro fica guardado.
- Novo `#sticker`.
- Não testado em WhatsApp real.

---

# BOT DIVERSÃO — Parte 2: restrições por grupo (23/12/2026)

- Comando `#grupo` (ver README): bloquear e liberar categorias ou comandos, modos, perfis, restaurar, autorizados, configuração à distância.
- Regras em `src/lib/grupos.js`, gravadas em `dados/grupos.json`. Sem configuração, nada muda.
- Valem também para apelidos, botões antigos e jogadas sem prefixo.
- Admin é reconhecido pelos participantes informados pelo WhatsApp (id, lid ou número).
- `npm test`: cerca de 826 ok; as 4 falhas são as antigas. Não testado em WhatsApp real.

---

# BOT DIVERSÃO — Parte 1: auditoria e correções (23/12/2026)

## Corrigido
1. Ctrl+C, SIGTERM ou fechar o Termux podiam perder a última gravação.
2. Um arquivo de dados corrompido era substituído por um vazio. Agora é guardado e há cópia `.bak`.
3. AntiLink era burlado colocando `#` antes do link.
4. Dono não era reconhecido no privado quando o WhatsApp entregava o remetente como `@lid`.
5. Duelo podia ser aceito ou jogado fora do grupo de origem.
6. `#resetarrpg` em alguém em duelo quebrava o duelo e a aposta do outro sumia.
7. `#alimentar` sem nome evoluía o primeiro pet, não o ativo.
8. `#constructor`, `#__proto__` etc. geravam mensagem de erro.
9. `#figsom` sem limite de tamanho nem de tempo; podia ficar travado em "ocupado".
10. `#play` permitia várias buscas simultâneas da mesma pessoa.
11. `t_play.js` não rodava no `npm test`.
12. Nome do bot passou a ser BOT DIVERSÃO.

Descanso: já recuperava 100% de vida e mana, com 10 min de intervalo salvo em disco. Regra mantida.

## Testes
`npm test`: cerca de 790 verificações ok (o total varia com os sorteios), 4 falhas que já existiam (filtro de busca adulta desligado no código: 3; `numerodono` real no arquivo de configuração: 1).
Não testado em WhatsApp ou Termux reais; `#play` não testado contra o YouTube.

## Ao atualizar
Este pacote não traz `dados/` nem `database/`. Mantenha as suas pastas.

---

# Relatório

## Versão 2.2.0 — pesquisa na internet e dados sem limite prático

- `src/lib/pesquisa/`, `src/commands/utilidades/pesquisa.js`, menu `#menu pesquisa`, `tests/t_pesquisa.js`.
- `#rolar`: até 100.000 dados; lados e modificador com até 100 dígitos (BigInt, sorteio por `crypto`).
- **As fontes de pesquisa NÃO foram testadas ao vivo** (o ambiente de desenvolvimento não acessa esses sites);
  os testes usam respostas simuladas. Rode `node tools/testar-pesquisa.js` no aparelho.
- DuckDuckGo e Bing são lidos sem API oficial: podem mudar de formato ou limitar o acesso.

## Versão 2.1.0 — vídeo por link

Comando `#video` / `#link` (`src/lib/video/`, `src/commands/utilidades/video.js`, testes em `tests/t_video.js`).
Testado com `yt-dlp` e `ffmpeg` reais contra um servidor local (WebM convertido para MP4 H.264/AAC).
**Não testado com YouTube, TikTok, Instagram etc.** nem no Termux/WhatsApp reais.

## Versão 2.0.0 — expansão do RPG

**Entregue**
- 12 classes, 12 raças, ficha versão 3 (fichas antigas migradas: Humano + 1 troca grátis).
- ~600 itens, novos slots (capa, mão secundária), armas de duas mãos, raridade mítica, 37 poções.
- Novas mecânicas de habilidade (drenar, sacrificar vida, invocar, atordoar, enfraquecer, buffs) no PvE e no duelo.
- Telas `#habilidades`, `#atributos`, `#distribuir` com os números efetivos; `#classes` resumida; `#receitas` paginada.
- Receitas, drops, bônus de masmorra, caixas e missões para as poções e armas novas.
- Balanceamento recalibrado; a auditoria agora clona a ficha a cada luta (antes o personagem simulado subia
  de nível entre as lutas e os resultados saíam inflados).

**Testes:** `npm test` = 0 falhas (pouco mais de 700 verificações; o total varia um pouco conforme sorteios nos testes antigos).
A suíte nova é `tests/t_expansao.js`.

**Balanceamento** (`docs/AUDITORIA.md`, 300 lutas por célula, sem alertas): desgaste médio em monstros comuns
dentro de 5–40% em todas as classes (raça Humano; poucas combinações de raça chegam a 41%); chefe do nível vencido em ~79–100%; diferença entre raças ≤ 15 pontos;
nenhuma combinação acima dos tetos. O chefe de uma área recém-liberada pode ser quase impossível (0%): isso é
esperado até subir alguns níveis. Nas masmorras, algumas classes concluem bem menos que a média (ver a tabela).

**Descanso:** mantido em 10 min / 100%. A caça já não tem recarga, o chefe tem recarga de 60 min e o descanso é
bloqueado dentro de masmorra; o efeito principal é economizar poções.

**Limitações**
- Não testado em WhatsApp nem Termux reais (socket falso).
- A auditoria é uma simulação com uma estratégia fixa; jogadores reais podem jogar melhor ou pior.
- No duelo, algumas passivas por turno (drenar no ataque básico, regeneração, mana por turno, velocidade) não se aplicam.
- Mudanças em `classes.json`/`racas.json` valem também para personagens já existentes das classes antigas.

---

# Integração original (versão 1.0)

## 1. Arquivos reaproveitados

| Origem | Arquivo | Uso |
|---|---|---|
| bot-base | `index.js`, `connect.js` | inalterados (conexão, pareamento, reconexão) |
| bot-base | `handler.js` | mantido; **só 1 bloco adicionado** (jogadas sem prefixo → `interceptadores`) |
| bot-base | `src/commands/index.js` (carregador) | mantido (auto-carrega `src/commands/**`) |
| bot-base | `src/lib/store.js` | mantido (JSON atômico) — todos os bancos novos usam |
| bot-base | `src/lib/util.js`, `src/utils/interactive.js` | mantidos (botões com fallback) |
| bot-base | `src/commands/antilink.js`, `ping.js`, `testebotao.js`, `comandos.js` | mantidos (`comandos.js` ganhou rótulos e filtro de comandos ocultos) |
| minijogos-1 | `minijogos-1.js` (6 jogos) | adaptado para `src/lib/minijogos/jogos-sala.js` (regras dos jogos preservadas) |

## 2. Alterações

- **Handler**: bloco antes de `if (!comando) return` para encaminhar jogadas sem prefixo e DMs do duelo PPT.
- **`boot.js`**: reescrito — varredura a cada 60 s (expira salas de minijogo, duelos PPT e duelos RPG com devolução de apostas); timer limpo ao desconectar.
- **`jogador.js` / `basico.js`**: o exemplo de RPG da base foi substituído pelo RPG completo (fichas antigas são migradas).
- **`menu.js`**: nova navegação (menu principal com 7 opções + submenus) no lugar da listagem automática.
- **Minijogos**: nome "Yoru" → "Bot"; palavras da forca movidas para JSON; ranking ligado ao perfil compartilhado; código de imagens de cartas removido (21 usa o texto original).
- **Config**: nome do bot, chave `botoes`.
- **Quiz**: corrigida uma pergunta de badminton (resposta incorreta no material de origem).
- Novos: dados, brincadeiras, RPG, menus, perfil, identidade, aleatório, anti-flood, 20 JSON de conteúdo, testes, simulador.

## 3. Problema encontrado na base recebida (minijogos)

O ZIP `minijogos-1` continha **apenas `minijogos-1.js`**, que depende de `jogos.js` (motor de salas),
`duelo-ppt.js`, `regras.js`, `similaridade.js` e `cartas.js` — **nenhum incluído**. Foram reconstruídos
a partir do uso (`src/lib/minijogos/{motor,duelo-ppt,regras,similaridade}.js`); `cartas.js` (imagens) foi dispensado.
Se você tiver os originais, o comportamento desses módulos pode diferir em detalhes (textos, tempos).

## 4. Resultado dos testes (`npm test`)

Na versão 1.0 eram 356 verificações. Cobertura daquela versão:

| Área | O que é verificado |
|---|---|
| Base | sintaxe de todos os .js; ausência de `eval`/`new Function`; 92 comandos sem conflito de nomes/aliases |
| Dados | parser (limites, modificadores, entradas inválidas), distribuição do RNG, formato da resposta, soma conferida, anti-flood, `#sorteio`, argumentos que tentam forçar resultado |
| Brincadeiras | JSON válido/sem duplicados, todos os comandos, quiz com 1 tentativa por pessoa e sem recompensa dupla |
| Minijogos | abrir/entrar/sair/iniciar/fechar, só dono inicia, sala cheia/após início, intruso e jogada fora da vez, expiração por inatividade, Forca/Adivinha completos (vitória e derrota), ranking, Ligue 4, 21, Batalha, PPT, duelo PPT |
| RPG | 4 classes, nomes, duplicidade, XP/nível/pontos, combate (vitória, derrota, fuga, habilidade, mana, poção, chefe, masmorra, exploração), economia (compra/venda/transferência/diário/trabalho), inventário, missões, duelos com custódia e expiração, guildas, ranking, conquistas |
| Menus | todos os comandos citados existem, 7 opções, submenus e atalhos, fallback em texto (botão falhando e `botoes:false`) |
| Robustez | permissões dono/admin, entradas hostis, persistência entre processos, arquivo corrompido, pacote sem dados pessoais |
| Concorrência | 50 transferências simultâneas, 20 `#trabalhar` e 10 `#diario` simultâneos, invariantes de moedas e inventário |

Balanceamento do RPG medido por `node tools/simular.js` (monstros comuns: 5–40% de vida perdida; chefes: ~70–100% de vitória com poções).

## 5. Limitações conhecidas

- **Não testado em WhatsApp real**: tudo foi validado com socket falso; botões interativos dependem da versão do WhatsApp/Baileys (há fallback em texto).
- `npm install` e `npm test` foram executados com sucesso a partir do ZIP descompactado (Linux/Node do ambiente de desenvolvimento), mas **não no Termux/Android** nem com a conexão real (`npm start` / pareamento).
- Ligue 4, Batalha naval e 21 têm testes de fluxo básico (iniciar/jogar), não de partida completa e de todas as regras.
- As rotinas de varredura do `boot.js` (avisos em grupo ao expirar) foram verificadas pela lógica de expiração, não por teste de ponta a ponta com timer.
- Salas de minijogo ficam só em memória: reiniciar o bot encerra partidas em andamento (ranking e RPG são persistidos).
- Duelo PPT usa mensagem privada para esconder a jogada: o jogador precisa ter conversa com o bot; em contas com LID, a identificação número × LID pode divergir.
- Vitórias nos minijogos contam no ranking, mas não dão recompensas no RPG.
- 21 sem imagens de cartas (texto).
- Sem testes de carga reais em aparelho Android; o armazenamento JSON é adequado para centenas de jogadores, não para dezenas de milhares.
