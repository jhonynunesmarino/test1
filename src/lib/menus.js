// ============================================================
// 🏰 MENUS — conteúdo e desenho dos menus. Sem WhatsApp aqui.
// ------------------------------------------------------------
// Cada item é [comando, descrição, emoji]. O PRIMEIRO termo do comando precisa
// existir de verdade, e todo comando visível precisa estar em algum menu
// (os testes conferem os dois). Visual em src/ui/whatsapp.js.
// Botões: no máximo 3 por mensagem. O texto SEMPRE traz a lista completa.
// ============================================================
const { painel } = require('../ui/whatsapp')

// Categorias do menu principal: [número, chave, emoji, nome, resumo]
const CATEGORIAS = [
    [1, 'brincadeiras', '🎭', 'Diversão', 'brincadeiras e mistérios'],
    [2, 'minijogos', '🎮', 'Minijogos', 'forca, velha, 21, impostor...'],
    [3, 'rpg', '⚔️', 'RPG', 'herói, combate e aventura'],
    [4, 'dados', '🎲', 'Dados e sorteios', 'd4 a d100, moeda, sorteio'],
    [5, 'rankings', '🏆', 'Rankings', 'quem está na frente'],
    [6, 'perfil', '👤', 'Meu perfil', 'cartão, títulos, histórico'],
    [7, 'midia', '🎵', 'Música e mídia', 'play, figurinhas, vídeo'],
    [8, 'admin', '🛠️', 'Administração', 'grupo e moderação'],
    [9, 'ferramentas', '🧰', 'Utilidades e pesquisa', 'clima, cotação, busca...'],
    [10, 'ajuda', '📚', 'Ajuda', 'como usar o bot']
]

const MENUS = {
    principal: {
        titulo: 'MENU PRINCIPAL',
        itens: CATEGORIAS.map(([n, chave, emoji, nome, resumo]) => [`menu ${chave}`, `*${n}* ${emoji} ${nome}\n      _${resumo}_`]),
        rapidos: CATEGORIAS.map(([n, chave, emoji, nome]) => [`${emoji} ${nome}`, `menu ${chave}`])
    },
    brincadeiras: {
        titulo: '🎭 DIVERSÃO', pai: 'principal',
        grupos: [
            ['Verdade e opinião', [['verdadeoudesafio', 'verdade ou desafio', '🎭'], ['verdade', 'pergunta de verdade', '💬'], ['desafio', 'desafio leve', '🎯'], ['eununca', 'eu nunca...', '🙈'], ['provavel', 'quem é mais provável?', '👉'], ['escolha', 'você prefere?', '⚖️'], ['pergunta', 'puxa assunto', '❓']]],
            ['Quiz e adivinhação', [['quiz', 'pergunta rápida', '🧠'], ['resp A', 'responde o quiz', '✍️'], ['adivinhequem', 'quem sou eu?', '🕵️'], ['dica', 'mais uma dica', '💡'], ['chute', 'seu palpite', '🗣️'], ['desistir', 'revela a resposta (admin)', '🏳️']]],
            ['Mistério e criação', [['detetive', 'resolva o caso', '🔎'], ['pista', 'mais uma pista', '🧩'], ['acusar', 'aponta o culpado', '👮'], ['historia', 'história coletiva', '📖']]],
            ['Roleta e sorte', [['roleta', 'roleta de atividades', '🎡'], ['desafiorapido', 'desafio relâmpago', '⚡'], ['bola', 'bola 8 mágica', '🎱'], ['chance', 'qual a chance?', '📊'], ['nota', 'dá uma nota', '📝'], ['sorte', 'sua sorte de hoje', '🔮'], ['ship', 'combina um casal', '💘']]],
            ['Para animar', [['piada', 'conta uma piada', '😄'], ['curiosidade', 'você sabia?', '🤓'], ['elogio', 'elogia alguém', '💐'], ['frase', 'frase do dia', '🌟'], ['brincadeiras', 'abre este menu', '📚']]]
        ],
        botoes: [{ text: '🎭 Verdade/Desafio', id: 'verdadeoudesafio' }, { text: '🧠 Quiz', id: 'quiz' }]
    },
    minijogos: {
        titulo: '🎮 MENU DE MINIJOGOS', pai: 'principal',
        intro: 'Digite o nome do jogo para abrir a sala. Outros mandam *{p}jogo entrar*; o dono, *{p}jogo iniciar*.',
        grupos: [
            ['Tabuleiro e cartas', [['velha', 'jogo da velha', '❌'], ['ligue4', 'ligue 4', '🔴'], ['batalha', 'batalha naval', '🚢'], ['memoria', 'jogo da memória', '🧠'], ['21', 'blackjack', '🃏'], ['pedir', '21: mais uma carta', '➕'], ['parar', '21: para', '✋']]],
            ['Palavras e números', [['forca', 'forca', '🔤'], ['anagrama', 'palavras embaralhadas', '🔀'], ['adivinha', 'adivinhe o número', '🔢'], ['maratona', 'quiz em 5 rodadas', '🏃']]],
            ['Galera', [['impostor', 'ache o impostor (3+)', '🕵️'], ['corrida', 'corrida maluca', '🏁']]],
            ['Rápidos', [['ppt', 'pedra, papel, tesoura', '✊'], ['pptls', '+ lagarto e Spock', '🖖']]],
            ['Placar', [['rankjogos', 'ranking dos jogos', '🏆'], ['jogos', 'abre este menu', '📚']]]
        ],
        botoes: [{ text: '❌ Velha', id: 'velha' }, { text: '🔤 Forca', id: 'forca' }]
    },
    rpg: {
        titulo: '⚔️ MENU RPG',
        pai: 'principal',
        grupos: [
            ['🧙 Herói', [['menu personagem', 'ficha, atributos, habilidades, descanso'], ['menu inventario', 'mochila, equipamentos e itens'], ['menu pets', 'seus companheiros']]],
            ['⚔️ Aventura', [['menu combate', 'caçar, chefes e poções em luta'], ['menu dungeons', 'masmorras'], ['menu exploracao', 'áreas, exploração e missões']]],
            ['💰 Economia', [['menu loja', 'comprar e vender'], ['menu economia', 'trabalho, diário e moedas'], ['menu profissoes', 'fabricação e aprimoramento']]],
            ['🤝 Social', [['duelo', 'desafia um jogador'], ['guilda', 'guildas'], ['conquistas', 'suas conquistas'], ['npcs', 'NPCs e pedidos']]]
        ],
        rapidos: [['🧙 Personagem', 'menu personagem'], ['🎒 Inventário', 'menu inventario'], ['🐾 Pets', 'menu pets'], ['⚔️ Combate', 'menu combate'], ['🏰 Dungeons', 'menu dungeons'], ['🗺️ Exploração', 'menu exploracao'], ['🏪 Loja', 'menu loja'], ['💰 Economia', 'menu economia'], ['⚒️ Profissões', 'menu profissoes'], ['🤝 Duelo/Guilda', 'menu social']],
        botoes: [{ text: '🧙 Ficha', id: 'ficha' }]
    },
    personagem: {
        titulo: '🧙 PERSONAGEM', pai: 'rpg',
        itens: [['criar', 'cria seu herói (12 classes · 12 raças)'], ['personagem', 'central do herói com todas as seções'], ['ficha', 'sua ficha'], ['racas', 'as 12 raças (ex.: racas elfo)'], ['raca', 'escolhe/troca sua raça'], ['classe', 'detalhes de uma classe (ex.: classe monge)'], ['atributos', 'atributos e pontos livres'], ['distribuir', 'gasta pontos (ex.: distribuir força 2)'], ['habilidades', 'habilidades e passivas da classe'], ['classes', 'lista de classes'], ['descansar', 'recupera 100% de vida e mana (a cada 10 min)'], ['perfil', 'perfil completo']],
        rapidos: [['🧙 Central', 'personagem'], ['🧙 Ficha', 'ficha'], ['📊 Atributos', 'atributos'], ['✨ Habilidades', 'habilidades'], ['🏛️ Classes', 'classes'], ['🧬 Raças', 'racas'], ['😴 Descansar', 'descansar'], ['👤 Perfil', 'perfil']]
    },
    inventario: {
        titulo: '🎒 INVENTÁRIO E EQUIPAMENTOS', pai: 'rpg',
        itens: [['inventario', 'sua mochila (ou inventario pocoes)'], ['equipamentos', 'o que você veste e bônus'], ['equipar', 'equipa um item'], ['desequipar', 'guarda um equipamento'], ['comparar', 'compara um item com o que você veste'], ['usar', 'usa poção/pergaminho/ovo'], ['pocoes', 'suas poções']],
        rapidos: [['🎒 Mochila', 'inventario'], ['🛡️ Equipamentos', 'equipamentos'], ['🔧 Equipar', 'equipar'], ['🧤 Desequipar', 'desequipar'], ['🧪 Usar item', 'usar'], ['🧪 Poções', 'pocoes']]
    },
    loja: {
        titulo: '🏪 LOJA', pai: 'rpg',
        intro: 'Categorias: armas, armaduras, acessorios, pocoes, exclusivos, pergaminhos, materiais, especiais. Filtros: classe, raridade e slot — *{p}loja armaduras raro capacete*.',
        itens: [['loja', 'categorias da loja'], ['item', 'detalhes de um item (ex.: item espada de ferro)'], ['comprar', 'compra (ex.: comprar pocao-vida-m 3)'], ['vender', 'vende (ex.: vender osso 2 · vender tudo)']],
        rapidos: [['🏪 Loja', 'loja'], ['⚔️ Armas', 'loja armas'], ['🛡️ Armaduras', 'loja armaduras'], ['💍 Acessórios', 'loja acessorios'], ['🧪 Poções', 'loja pocoes'], ['🏆 Exclusivos', 'loja exclusivos'], ['📜 Pergaminhos', 'loja pergaminhos'], ['📦 Materiais', 'loja materiais'], ['🎁 Especiais', 'loja especiais']]
    },
    combate: {
        titulo: '⚔️ COMBATE', pai: 'rpg',
        itens: [['cacar', 'caça um monstro (cacar caverna)'], ['chefe', 'enfrenta o chefe da área'], ['atacar', 'ataque básico'], ['habilidade', 'usa habilidade (sem número abre a lista)'], ['usar', 'poção/pergaminho (gasta o turno)'], ['fugir', 'tenta fugir'], ['combate', 'reabre o painel da luta']],
        rapidos: [['🗡️ Caçar', 'cacar'], ['👑 Chefe', 'chefe'], ['⚔️ Painel da luta', 'combate'], ['✨ Habilidades', 'habilidade'], ['🧪 Poções', 'pocoes'], ['😴 Descansar', 'descansar']]
    },
    dungeons: {
        titulo: '🏰 DUNGEONS (MASMORRAS)', pai: 'rpg',
        itens: [['masmorra', 'lista as masmorras'], ['combate', 'reabre a luta em andamento'], ['descansar', 'recupere antes de entrar']],
        intro: 'Entre com *{p}masmorra <nome>*. Os andares seguem sem recuperar vida: prepare poções!',
        rapidos: [['🏰 Masmorras', 'masmorra'], ['⚔️ Painel da luta', 'combate'], ['🧪 Poções', 'pocoes'], ['😴 Descansar', 'descansar']]
    },
    exploracao: {
        titulo: '🗺️ EXPLORAÇÃO', pai: 'rpg',
        itens: [['areas', 'áreas e chefes'], ['npcs', 'personagens e pedidos'], ['falar', 'conversa com um NPC'], ['entregar', 'entrega o pedido'], ['explorar', 'eventos de exploração (5 min)'], ['missoes', 'missões diárias'], ['evento', 'evento do dia']],
        rapidos: [['🗺️ Áreas', 'areas'], ['🧭 Explorar', 'explorar'], ['📜 Missões', 'missoes'], ['🎉 Evento do dia', 'evento']]
    },
    economia: {
        titulo: '💰 ECONOMIA', pai: 'rpg',
        itens: [['trabalhar', 'ganha moedas e XP (1h)'], ['diario', 'recompensa diária'], ['transferir', 'envia moedas (taxa 5%)'], ['loja', 'loja'], ['vender', 'vende itens']],
        rapidos: [['💼 Trabalhar', 'trabalhar'], ['🎁 Diário', 'diario'], ['🏪 Loja', 'loja'], ['🎒 Mochila', 'inventario'], ['🏆 Mais ricos', 'rank moedas']]
    },
    profissoes: {
        titulo: '⚒️ PROFISSÕES E FABRICAÇÃO', pai: 'rpg',
        itens: [['profissoes', 'ferreiro e alquimista'], ['receitas', 'lista de receitas'], ['fabricar', 'fabrica (ex.: fabricar vida-m 3)'], ['aprimorar', 'aprimora equipamentos (+1 a +10)']],
        rapidos: [['⚒️ Profissões', 'profissoes'], ['📖 Receitas', 'receitas'], ['🔨 Aprimorar', 'aprimorar'], ['📦 Materiais', 'loja materiais']]
    },
    pets: {
        titulo: '🐾 PETS', pai: 'rpg',
        itens: [['pets', 'seus pets'], ['pet', 'ativa um pet (ex.: pet lobinho)'], ['alimentar', 'evolui um pet com rações'], ['guardarpet', 'guarda o pet ativo']],
        intro: 'Ovos: *{p}loja especiais* → *{p}usar ovo*. Rações: *{p}loja especiais*.',
        rapidos: [['🐾 Meus pets', 'pets'], ['🥚 Ovos e rações', 'loja especiais'], ['🍖 Evoluir pet', 'alimentar'], ['🧪 Usar ovo', 'usar']]
    },
    social: {
        titulo: '🤝 SOCIAL', pai: 'rpg',
        itens: [['duelo', 'desafia um jogador'], ['aceitar', 'aceita um duelo'], ['recusar', 'recusa um duelo'], ['guilda', 'guildas'], ['conquistas', 'suas conquistas'], ['rank nivel', 'ranking de níveis']],
        rapidos: [['⚔️ Duelo', 'duelo'], ['🏰 Guilda', 'guilda'], ['🏅 Conquistas', 'conquistas'], ['🏆 Ranking', 'rank nivel']]
    },
    dados: {
        titulo: '🎲 MENU DE DADOS', pai: 'principal',
        grupos: [
            ['Dados', [['d4', 'dado de 4', '🔺'], ['d6', 'dado de 6', '🎲'], ['d20', 'dado de 20', '🎯'], ['d100', 'dado de 100', '💯'], ['d8', 'também d10 e d12', '🔷'], ['dado', 'um dado comum', '🎲'], ['rolar 2d6+3', 'rolagem personalizada', '🧮'], ['dados ajuda', 'explica tudo', '📖']]],
            ['Sorteios', [['moeda', 'cara ou coroa', '🪙'], ['sorteio', 'participante ou opções', '🎟️']]]
        ],
        botoes: [{ text: '🎲 d20', id: 'd20' }, { text: '🪙 Moeda', id: 'moeda' }]
    },
    rankings: {
        titulo: '🏆 MENU DE RANKINGS', pai: 'principal',
        grupos: [
            ['Jogadores', [['rankgeral', 'ranking geral', '👑'], ['rankjogos', 'minijogos e vitórias', '🎮'], ['estatisticas', 'seus números', '📊']]],
            ['RPG', [['rank nivel', 'maiores níveis', '⭐'], ['rank moedas', 'mais ricos', '💰'], ['rank vitorias', 'duelos vencidos', '⚔️'], ['rank monstros', 'caçadores', '👹'], ['rank conquistas', 'mais conquistas', '🏅'], ['rank guildas', 'melhores guildas', '🏰']]]
        ],
        botoes: [{ text: '👑 Geral', id: 'rankgeral' }, { text: '🎮 Jogos', id: 'rankjogos' }]
    },
    perfil: {
        titulo: '👤 MENU DE PERFIL', pai: 'principal',
        grupos: [
            ['Você', [['perfil', 'perfil completo', '👤'], ['cartao', 'cartão de jogador', '🪪'], ['estatisticas', 'estatísticas', '📊'], ['historico', 'últimas partidas', '🕘']]],
            ['Títulos e conquistas', [['titulos', 'lista de títulos', '🎖️'], ['titulo', 'escolhe um título', '✏️'], ['conquistas', 'conquistas do RPG', '🏅']]],
            ['RPG', [['ficha', 'sua ficha', '🧙'], ['inventario', 'sua mochila', '🎒'], ['guilda', 'sua guilda', '🏰']]],
            ['Interações (marque com @)', [['abraco', 'abraçar', '🤗'], ['tocaaqui', 'toca aqui', '🙏'], ['aplaudir', 'aplaudir', '👏'], ['parabenizar', 'parabenizar', '🎉']]]
        ],
        botoes: [{ text: '🪪 Cartão', id: 'cartao' }, { text: '📊 Estatísticas', id: 'estatisticas' }]
    },
    midia: {
        titulo: '🎵 MÚSICA E MÍDIA', pai: 'principal',
        intro: 'Para figurinhas, envie o arquivo com o comando na legenda ou responda a ele.',
        grupos: [
            ['Música e vídeo', [['play <nome>', 'busca música: áudio ou vídeo', '🎵'], ['playaudio <link>', 'só o áudio', '🎧'], ['playvideo <link>', 'só o vídeo', '📺'], ['video <link>', 'baixa vídeo/foto do link', '🎬']]],
            ['Figurinhas', [['sticker', 'foto vira figurinha', '🖼️'], ['sanimado', 'figurinha animada', '🎞️'], ['figsom', 'figurinha com som', '🔊']]],
            ['Ajuda', [['ajudamidia', 'como usar cada um', '❓']]]
        ]
    },
    admin: {
        titulo: '🛠️ ADMINISTRAÇÃO', pai: 'principal',
        intro: '👑 só o dono · 🛡️ admin do grupo',
        grupos: [
            ['Grupo', [['regras', 'regras do grupo', '📜'], ['boasvindas', 'saudação de entrada 🛡️', '👋'], ['todos', 'chama todo mundo 🛡️', '📢'], ['enquete', 'cria uma votação', '📊'], ['aniversario', 'aniversários', '🎂']]],
            ['Moderação e acesso', [['antilink', 'liga/desliga 👑', '🔗'], ['grupo', 'restrições por grupo 👑', '👥'], ['aluguel', 'aluguel do bot', '💳']]],
            ['Dono', [['menu dono', 'ferramentas do dono', '👑']]]
        ]
    },
    pesquisa: {
        titulo: '🔎 PESQUISA NA INTERNET', pai: 'ferramentas',
        grupos: [['Buscar', [['pesquisar <pergunta>', 'escolhe o tipo', '🔎'], ['videos <termos>', 'vídeos', '🎬'], ['imagens <termos>', 'imagens', '🖼️'], ['noticias <assunto>', 'notícias', '📰'], ['sites <termos>', 'sites', '🌐'], ['wiki <assunto>', 'informações', '📚'], ['resumo <assunto>', 'explica o assunto', '📝'], ['codigo <termos>', 'repositórios', '💻'], ['verificar <link>', 'link é seguro?', '🛡️']]]],
        rapidos: [['📰 Notícias do dia', 'noticias Brasil hoje'], ['🔎 Como pesquisar', 'pesquisar']]
    },
    dono: {
        titulo: '👑 MENU DO DONO', pai: 'admin',
        grupos: [
            ['Bot', [['grupo', 'comandos por grupo', '👥'], ['aluguel', 'liberar e cobrar', '💳'], ['antilink', 'AntiLink', '🔗'], ['testebotao', 'testa botões', '🔘']]],
            ['RPG', [['darmoedas', 'dá moedas', '💰'], ['daritem', 'dá item', '🎁'], ['resetarrpg', 'apaga personagem', '♻️'], ['backup', 'cópia dos dados', '💾']]]
        ]
    },
    ferramentas: {
        titulo: '🧰 UTILIDADES E PESQUISA', pai: 'principal',
        grupos: [
            ['Úteis', [['calc', 'calculadora', '🧮'], ['converter', 'unidades', '📏'], ['clima', 'previsão do tempo', '🌦️'], ['cotacao', 'dólar, euro, bitcoin', '💱'], ['cep', 'endereço pelo CEP', '📮'], ['traduzir', 'tradutor', '🌍'], ['senha', 'senha forte', '🔐'], ['lembrete', 'aviso depois', '⏰']]],
            ['Internet', [['menu pesquisa', 'menu de pesquisa', '🔎']]]
        ]
    },
    ajuda: {
        titulo: '📚 AJUDA', pai: 'principal',
        intro: '• Comandos começam com *{p}*.\n• Cada categoria tem seu menu.\n• Botões não apareceram? Digite o comando.',
        grupos: [['Ajuda', [['comandos', 'lista TODOS os comandos', '📚'], ['atalhos', 'abreviações', '⚡'], ['menu', 'menu principal', '🏰'], ['ping', 'bot online?', '🏓']]]],
        botoes: [{ text: '⚡ Atalhos', id: 'atalhos' }, { text: '📚 Comandos', id: 'comandos' }]
    }
}

// Comandos extras: menu #menu extras → 5 etapas → páginas de 20 comandos
const EXTRAS = require('./extras-indice')
MENUS.extras = { titulo: '🧩 COMANDOS EXTRAS (500)', pai: 'principal', itens: EXTRAS.map(([chave, rotulo]) => [`menu ${chave}`, rotulo]) }
for (const [chave, rotulo, arq] of EXTRAS) {
    const cmds = require(`../commands/extras/${arq}`)
    const paginas = []
    for (let i = 0; i < cmds.length; i += 20) {
        const p = `${chave}${paginas.length + 1}`
        const parte = cmds.slice(i, i + 20)
        MENUS[p] = { titulo: `${rotulo} ${paginas.length + 1}`, pai: chave, intro: 'Mande o comando sozinho para ver o exemplo de uso.', itens: parte.map((c) => [c.name, c.description.slice(0, 30).trim()]) }
        paginas.push([`menu ${p}`, `${parte[0].name} … ${parte[parte.length - 1].name}`])
    }
    MENUS[chave] = { titulo: rotulo, pai: 'extras', itens: paginas }
}
MENUS.ferramentas.grupos.push(['Extras', [['menu extras', 'mais 500 comandos', '🧩']]])

// todo submenu ganha a lista de opções (até 10, o limite do WhatsApp)
const itensDe = (m) => [...(m.itens || []), ...(m.grupos || []).flatMap(([, itens]) => itens)]
for (const [chave, m] of Object.entries(MENUS)) {
    if (chave === 'principal' || m.rapidos) continue
    m.rapidos = itensDe(m).filter(([c]) => !c.includes('<')).slice(0, 10).map(([c]) => [c.charAt(0).toUpperCase() + c.slice(1), c])
}

// Números do menu principal → chave
const NUMEROS = Object.fromEntries(CATEGORIAS.map(([n, chave]) => [n, chave]))

// Apelidos digitáveis → chave
const APELIDOS = {
    rpg: 'rpg', diversao: 'brincadeiras', admin: 'admin', administracao: 'admin', dados: 'dados', dado: 'dados', jogos: 'minijogos', minijogos: 'minijogos', minijogo: 'minijogos',
    brincadeiras: 'brincadeiras', brincadeira: 'brincadeiras', rank: 'rankings', rankings: 'rankings', ranking: 'rankings',
    perfil: 'perfil', pesquisa: 'pesquisa', pesquisar: 'pesquisa', busca: 'pesquisa', ajuda: 'ajuda', help: 'ajuda', principal: 'principal',
    personagem: 'personagem', heroi: 'personagem', atributos: 'personagem', habilidades: 'personagem', classes: 'personagem',
    inventario: 'inventario', mochila: 'inventario', equipamentos: 'inventario', equipamento: 'inventario',
    loja: 'loja', mercado: 'loja', combate: 'combate', luta: 'combate', dungeons: 'dungeons', dungeon: 'dungeons', masmorras: 'dungeons', masmorra: 'dungeons',
    exploracao: 'exploracao', explorar: 'exploracao', economia: 'economia', profissoes: 'profissoes', profissao: 'profissoes', fabricacao: 'profissoes',
    pets: 'pets', pet: 'pets', social: 'social', dono: 'dono', midia: 'midia', musica: 'midia', figurinhas: 'midia',
    ferramentas: 'ferramentas', utilidades: 'ferramentas', galera: 'ferramentas'
}

function resolverMenu(texto) {
    const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
    if (!t) return 'principal'
    if (t === 'extras' || /^(texto|contas|jogosextra|dia|organizar)[1-5]?$/.test(t)) return Object.hasOwn(MENUS, t) ? t : null
    if (NUMEROS[t]) return NUMEROS[t]
    return APELIDOS[t] || null
}

// esconde o que o grupo não pode usar; `pode(comando)` vem de quem chama
function filtrar(chave, pode, vistos = new Set()) {
    const m = MENUS[chave]
    if (!m || !pode) return m
    vistos.add(chave)
    const ok = (c) => {
        const [nome, sub] = c.split(' ')
        if (nome !== 'menu') return pode(nome)
        const destino = resolverMenu(sub)
        if (vistos.has(destino)) return true
        const f = filtrar(destino, pode, new Set(vistos))
        return Boolean(f && (f.itens?.length || f.grupos?.length))
    }
    const f = { ...m }
    if (m.itens) f.itens = m.itens.filter(([c]) => ok(c))
    if (m.grupos) f.grupos = m.grupos.map(([g, itens]) => [g, itens.filter(([c]) => ok(c))]).filter(([, itens]) => itens.length)
    if (m.rapidos) f.rapidos = m.rapidos.filter(([, c]) => ok(c))
    if (m.botoes) f.botoes = m.botoes.filter((b) => ok(b.id))
    return f
}

function montarTexto(chave, prefix = '#', pode) {
    const m = filtrar(chave, pode)
    if (!m) return null
    const p = (t) => t.replace(/\{p\}/g, prefix)
    const item = ([c, d, emoji]) => `${emoji ? emoji + ' ' : '▸ '}*${prefix}${c}* — ${d}`
    const secoes = []
    if (m.intro) secoes.push({ linhas: [p(m.intro)] })
    if (chave === 'principal') {
        secoes.push({ linhas: m.itens.map(([, d]) => d) })
        secoes.push({ linhas: [`Responda com o *número* ou`, `digite *${prefix}menu rpg*`] })
    } else {
        for (const [titulo, itens] of m.grupos || []) secoes.push({ titulo, linhas: itens.map(item) })
        if (m.itens) secoes.push({ linhas: m.itens.map(item) })
        const volta = m.pai && m.pai !== 'principal' ? `menu ${m.pai}` : 'menu'
        secoes.push({ linhas: [`↩️ *${prefix}${volta}*`] })
    }
    return painel(m.titulo, secoes)
}

// Todos os "primeiros termos" de comando citados nos menus (para o teste de consistência)
function comandosCitados() {
    const out = new Set()
    for (const m of Object.values(MENUS)) {
        for (const [c] of itensDe(m)) out.add(c.split(' ')[0])
        for (const b of m.botoes || []) out.add(b.id.split(' ')[0])
        for (const [, id] of m.rapidos || []) out.add(id.split(' ')[0])
    }
    return [...out]
}

// Funcionalidades = entradas distintas oferecidas nos menus (sem contar navegação)
const totalFuncionalidades = () => new Set(Object.values(MENUS).flatMap(itensDe).map(([c]) => c.replace(/ <.*/, '')).filter((c) => !c.startsWith('menu'))).size

module.exports = { MENUS, NUMEROS, CATEGORIAS, resolverMenu, filtrar, montarTexto, comandosCitados, totalFuncionalidades }
