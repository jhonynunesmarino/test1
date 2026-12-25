# Comandos do bot

Prefixo padrão `#`. 139 comandos (lista gerada a partir de `src/commands`).

## geral

| Comando | Aliases | Descrição |
|---|---|---|
| `#antilink` | `anti-link` |   |
| `#testebotao` | `botao` `botoes` | Exemplo de mensagem com botões (máx. 3)  |

## brincadeiras

| Comando | Aliases | Descrição |
|---|---|---|
| `#verdadeoudesafio` | `vod` `vd` | Verdade ou desafio (com botões)  |
| `#verdade` | — | Uma pergunta de verdade  |
| `#desafio` | — | Um desafio leve e divertido  |
| `#eununca` | `nunca` | Eu nunca... (quem já fez, conta!)  |
| `#provavel` | `maisprovavel` `quemeprovavel` | Quem é mais provável de...? (o bot aponta alguém)  |
| `#escolha` | `vocepref` `voceprefere` `wyr` | Você prefere A ou B?  |
| `#pergunta` | `perguntaaleatoria` `papo` | Pergunta aleatória para puxar assunto  |
| `#desafiorapido` | `dr` `rapido` | Desafio relâmpago de palavras  |
| `#roleta` | `roletadeatividades` `atividade` | Roleta de atividades (ou de opções suas)  |
| `#quiz` | `conhecimentos` `perguntaquiz` | Quiz de conhecimentos gerais (responda com #resp A)  |
| `#resp` | `responder` `resposta` | Responde ao quiz (A, B, C ou D)  |
| `#adivinhequem` | `quemsoueu` `adivinhe` | Adivinhe quem sou eu (dicas progressivas)  |
| `#chute` | `palpite` | Chuta a resposta do Adivinhe quem  |
| `#dica` | — | Mais uma dica do Adivinhe quem  |
| `#desistir` | `revelar` | Revela a resposta do Adivinhe quem e encerra a rodada *(admin)* *(grupo)* |
| `#brincadeiras` | `menubrincadeiras` `brincar` | Menu de brincadeiras  |

## dados

| Comando | Aliases | Descrição |
|---|---|---|
| `#dado` | — | Lança um dado de 6 lados  |
| `#d6` | — | Lança 1d6 (aceita modificador, ex.: +3)  |
| `#d20` | — | Lança 1d20 (aceita modificador, ex.: +3)  |
| `#rolar` | `roll` `r` | Rola dados. Ex.: #rolar 2d6 ou #rolar 1d20+5  |
| `#moeda` | `caraoucoroa` `cc` | Cara ou coroa  |
| `#sorteio` | `sortear` | Sorteia um participante ou uma opção  |
| `#dados` | `dadosajuda` | Menu e ajuda do sistema de dados  |

## minijogos

| Comando | Aliases | Descrição |
|---|---|---|
| `#ppt` | `pedrapapeltesoura` | Pedra, papel e tesoura (contra o bot ou duelo com @alguém)  |
| `#forca` | — | Forca (1 a 5 jogadores)  |
| `#adivinha` | `adivinhanumero` | Adivinha o número de 1 a 100  |
| `#ligue4` | `connect4` | Ligue 4 (contra o bot ou 2 jogadores)  |
| `#21` | `vinteum` `blackjack` | 21 / Blackjack contra a mesa  |
| `#batalha` | `batalhanaval` `navios` | Batalha naval (contra o bot ou 2 jogadores)  |
| `#pedir` | — | 21: pede mais uma carta  |
| `#parar` | — | 21: para de pedir cartas  |
| `#jogos` | `minijogos` `menujogos` | Menu de minijogos  |
| `#rankjogos` | `rankingjogos` `rankmini` | Ranking dos minijogos (opcional: #rankjogos forca)  |

## dono

| Comando | Aliases | Descrição |
|---|---|---|
| `#darmoedas` | — | Dá moedas: #darmoedas @pessoa <valor> *(dono)* |
| `#daritem` | — | Dá um item: #daritem @pessoa <item> [qtd] *(dono)* |
| `#resetarrpg` | — | Apaga o personagem de alguém: #resetarrpg @pessoa *(dono)* |
| `#backup` | — | Copia os dados (dados/*.json) para dados/backups/<data> *(dono)* |

## rpg

| Comando | Aliases | Descrição |
|---|---|---|
| `#cacar` | `hunt` `batalhar` `lutar` | Caça um monstro: #cacar [área]  |
| `#chefe` | `boss` | Enfrenta o chefe da área (1x por hora)  |
| `#combate` | `painel` `lutando` | Reabre o painel do combate atual (botões)  |
| `#atacar` | `atk` `ataque` | Ataque básico no combate/duelo  |
| `#habilidade` | `skill` `hab` `magia` | Usa uma habilidade: #habilidade <número> (sem número abre a lista)  |
| `#fugir` | `correr` `run` | Foge do combate (ou desiste do duelo)  |
| `#trabalhar` | `work` | Ganha moedas e XP (a cada 1 hora)  |
| `#diario` | `daily` | Recompensa diária (a cada 24 h, com sequência)  |
| `#loja` | `shop` `mercado` | Loja: #loja [categoria] [classe] [raridade] [slot] [página]  (armas, armaduras, acessorios, pocoes, exclusivos, pergaminhos, materiais, especiais)  |
| `#item` | `info` `detalhes` | Detalhes de um item: #item <nome>  |
| `#comprar` | `buy` | Compra um item: #comprar <item> [qtd]  |
| `#vender` | `sell` | Vende itens: #vender <item> [qtd] ou #vender tudo (materiais)  |
| `#transferir` | `pix` `pagar` `dar` | Transfere moedas: #transferir @pessoa <valor> (taxa de 5%)  |
| `#racas` | `raças` `races` | Lista as 12 raças ou mostra uma: #racas [nome]  |
| `#raca` | `raça` `trocarraca` | Escolhe/troca sua raça: #raca <nome> (1ª troca grátis para fichas sem escolha)  |
| `#classe` | `class` | Detalhes de uma classe: #classe <nome>  |
| `#comparar` | `compare` `cmp` | Compara um item com o que você veste: #comparar <item>  |
| `#personagem` | `heroi` `hub` | Central do personagem: ficha, raça, classe, atributos, equipamentos, poções e descanso  |
| `#inventario` | `inv` `mochila` `bag` | Mochila: #inventario [categoria]  |
| `#equipamentos` | `equipado` `gear` | Mostra o que você veste e os bônus totais  |
| `#equipar` | `equip` | Equipa uma arma, armadura, capacete, luvas, botas, anel, amuleto ou relíquia  |
| `#desequipar` | `unequip` `tirar` | Remove um equipamento: #desequipar arma\|armadura\|capacete\|luvas\|botas\|anel\|amuleto\|acessorio  |
| `#usar` | `use` `pocao` | Usa poção/pergaminho/item: #usar [item] (em combate gasta o turno)  |
| `#pocoes` | `pocoesmenu` | Lista suas poções (em combate abre o seletor)  |
| `#areas` | `mapa` `regioes` | Áreas de exploração e seus chefes  |
| `#explorar` | `explore` | Explora uma área e encontra eventos (a cada 5 min)  |
| `#masmorra` | `dungeon` `masmorras` | Masmorras: #masmorra (lista) · #masmorra <nome> (entra)  |
| `#missoes` | `missao` `quests` | Missões diárias (use #missoes coletar)  |
| `#evento` | `eventodia` `hoje` | Evento do dia (bônus de XP/moedas)  |
| `#criar` | `registrar` | Cria seu personagem: #criar <classe> [raça] [nome]  |
| `#ficha` | `perfilrpg` `status` | Mostra a ficha do seu personagem (ou de quem você marcar)  |
| `#classes` | — | Lista as classes e seus atributos iniciais  |
| `#habilidades` | `skills` `magias` | Suas habilidades de classe  |
| `#distribuir` | `atributo` `pontos` | Gasta pontos livres: #distribuir força 2  |
| `#atributos` | `attr` | Seus atributos e pontos livres (com botões para distribuir)  |
| `#descansar` | `dormir` `rest` | Recupera 100% de vida e mana (recarga de 10 min; não gasta se já estiver cheio)  |
| `#pets` | `meuspets` `zoologico` | Seus pets e o pet ativo  |
| `#pet` | — | Ativa um pet: #pet <nome>  |
| `#guardarpet` | — | Guarda o pet ativo  |
| `#alimentar` | `evoluirpet` | Evolui um pet com rações: #alimentar <pet>  |
| `#profissoes` | `profissao` `oficio` | Suas profissões (ferreiro e alquimista) e atalhos  |
| `#receitas` | `recipes` | Lista receitas: #receitas [ferreiro\|alquimista]  |
| `#fabricar` | `craft` `forjar` | Fabrica um item: #fabricar <receita> [qtd]  |
| `#aprimorar` | `upgrade` `melhorar` | Aprimora um equipamento: #aprimorar <item\|slot>  |
| `#duelo` | `pvp` `desafiar` | Desafia alguém: #duelo @pessoa [aposta] *(grupo)* |
| `#aceitar` | `accept` | Aceita um desafio de duelo  |
| `#recusar` | `decline` | Recusa/cancela um desafio de duelo pendente  |
| `#rank` | `ranking` `top` | Rankings: #rank [nivel\|moedas\|vitorias\|monstros\|conquistas\|guildas\|jogos]  |
| `#conquistas` | `achievements` `trofeus` | Suas conquistas  |
| `#guilda` | `guild` `clan` | Guildas: criar <nome> · entrar <nome> · sair · info · membros  |
| `#perfil` | `profile` `eu` | Seu perfil: RPG, minijogos e brincadeiras  |

## utilidades

| Comando | Aliases | Descrição |
|---|---|---|
| `#comandos` | `listacomandos` `cmds` | Lista todos os comandos por categoria  |
| `#menu` | `start` `inicio` `m` | Menu principal (ou #menu rpg, #menu 1...)  |
| `#rpg` | `menurpg` | Menu do RPG  |
| `#menuperfil` | — | Menu de perfil  |
| `#menurank` | `rankings` `menurankings` | Menu de rankings  |
| `#ajuda` | `help` `ajudar` | Ajuda  |
| `#pesquisar` | `buscar` `pesquisa` `procurar` `google` | Pesquisa na internet e escolhe o tipo sozinho: #pesquisar <o que você quer>  |
| `#videos` | `ytb` `youtube` | Pesquisa vídeos: #videos <termos>  |
| `#imagens` | `imagem` `foto` `fotos` | Pesquisa imagens: #imagens <termos>  |
| `#noticias` | `noticia` `notícias` `news` | Pesquisa notícias: #noticias <assunto>  |
| `#sites` | `site` `web` | Pesquisa sites: #sites <termos>  |
| `#wiki` | `wikipedia` `oque` | Informações sobre um assunto: #wiki <assunto>  |
| `#codigo` | `github` `repo` | Pesquisa repositórios de código: #codigo <termos>  |
| `#verificar` | `checarlink` `linkseguro` | Confere se um link parece seguro (sem abrir): #verificar <link>  |
| `#ping` | — | Testa se o bot está online  |
| `#video` | `vídeo` `link` `baixar` | Baixa o vídeo de um link: #video <link> (ou responda uma mensagem com o link)  |

## novidades

| Comando | Aliases | Descrição |
|---|---|---|
| `#resumo` | `resumir` | Resumo completo de um assunto: #resumo <assunto> |
| `#calc` | `calcular` `calculadora` | Calculadora: #calc 25% de 80 · #calc (10+5)*3 |
| `#converter` | `conv` | Converte unidades: #converter 10 km mi |
| `#clima` | `tempo` `previsao` | Previsão do tempo: #clima Maringá |
| `#cotacao` | `dolar` `euro` `bitcoin` | Dólar, euro, libra, peso e bitcoin agora |
| `#cep` | — | Consulta um CEP: #cep 87013-000 |
| `#traduzir` | `traducao` `translate` | Traduz: #traduzir en bom dia (ou responda uma mensagem) |
| `#senha` | `gerarsenha` | Gera uma senha forte (só no privado): #senha 16 |
| `#bola` | `bola8` `8ball` | Bola 8 mágica: #bola vou passar? |
| `#ship` | `shippar` | Combina duas pessoas: #ship @a @b |
| `#chance` | — | Qual a chance? #chance de chover |
| `#nota` | `avaliar` | Dá uma nota: #nota meu time |
| `#piada` | `piadas` | Conta uma piada |
| `#curiosidade` | `fato` | Uma curiosidade |
| `#elogio` | `elogiar` | Elogia alguém: #elogio @pessoa |
| `#frase` | `motivacao` | Frase para animar o dia |
| `#sorte` | `sortedodia` | Sua sorte de hoje |
| `#regras` | — | Mostra as regras do grupo (admin: #regras definir <texto>) *(grupo)* |
| `#boasvindas` | `bemvindo` | Liga/desliga boas-vindas: #boasvindas on \| off \| texto <msg> *(admin)* *(grupo)* |
| `#enquete` | `votacao` | Cria enquete: #enquete Pizza ou lanche? \| Pizza \| Lanche *(grupo)* |
| `#todos` | `chamar` `marcar` | Marca todos do grupo: #todos reunião agora *(admin)* *(grupo)* |
| `#aniversario` | `niver` `aniversarios` | Aniversários do grupo: #aniversario 25/12 *(grupo)* |
| `#lembrete` | `lembrar` `lembreme` | Lembrete: #lembrete 30m tirar o bolo |
