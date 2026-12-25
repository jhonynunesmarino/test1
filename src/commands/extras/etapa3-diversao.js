// ETAPA 3 — 100 comandos de sorteios, jogos rápidos e diversão
const { criar, falha, fmt, num, inteiro, itens, rnd, um, mistura } = require('./_base')
const { criarStore } = require('../../lib/store')

const db = criarStore('extras-jogos', { segredos: {}, pontos: {} })
// sorte "do dia": o mesmo texto/pessoa dá o mesmo valor até a meia-noite (America/Sao_Paulo)
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const hash = (t) => require('crypto').createHash('sha256').update(t).digest().readUInt32BE(0)
const L = (s) => s.split('|')
const barra = (p) => '█'.repeat(Math.round(p / 10)) + '░'.repeat(10 - Math.round(p / 10))

// "medidor": porcentagem do dia para a pessoa
const med = (nome, emoji, rotulo) => [nome, `Medidor de ${rotulo} (brincadeira)`, '', (s, ctx) => {
    const p = hash(`${nome}|${(s || ctx.senderId).toLowerCase()}|${hoje()}`) % 101
    return `${emoji} *${rotulo}* ${s ? `de ${s.slice(0, 40)}` : `de ${ctx.pushname}`}\n${barra(p)} ${p}%`
}, { opcional: true }]
// frase sorteada de uma lista própria
const sorte = (nome, desc, titulo, lista) => [nome, desc, '', () => `${titulo}\n\n${um(L(lista))}`]
// jogo de pergunta: mostra a pergunta e guarda a resposta para #rsp
const charada = (nome, desc, lista) => [nome, desc, '', (s, ctx) => {
    const [p, r] = um(lista)
    db.data.segredos[ctx.from] = r; db.salvar()
    return `❓ ${p}\n\nResponda com *${ctx.prefix}rsp sua resposta* (ou ${ctx.prefix}entregarresposta).`
}]
const limpa = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/^(o|a|um|uma) /, '').trim()
const serie = (n, f) => Array.from({ length: n }, f)
const EMOJI_FRUTA = ['🍒', '🍋', '🍇', '🍉', '⭐', '💎']
const baralho = () => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].flatMap((v) => ['♠️', '♥️', '♦️', '♣️'].map((n) => v + n))

module.exports = criar('etapa3', [
    med('gostosura', '😋', 'fofura'), med('inteligencia', '🧠', 'esperteza'), med('preguica', '🦥', 'preguiça'), med('sono', '😴', 'sono'), med('fome', '🍔', 'fome'),
    med('carisma', '✨', 'carisma'), med('sortudo', '🍀', 'sorte'), med('drama', '🎭', 'drama'), med('fofoca', '👀', 'curiosidade sobre fofoca'), med('coragem', '🦁', 'coragem'),
    med('paciencia', '🧘', 'paciência'), med('romantismo', '🌹', 'romantismo'), med('humor', '😂', 'bom humor'), med('criatividade', '🎨', 'criatividade'), med('foco', '🎯', 'foco'),
    med('animacao', '🎉', 'animação'), med('teimosia', '🐂', 'teimosia'), med('pontualidade', '⏰', 'pontualidade'), med('vicio', '📱', 'vício em celular'), med('gamer', '🎮', 'nível gamer'),
    med('chef', '👨‍🍳', 'talento na cozinha'), med('cantor', '🎤', 'talento pra cantar'), med('dancarino', '💃', 'talento na dança'), med('atleta', '🏅', 'espírito atleta'), med('detetive2', '🕵️', 'faro de detetive'),

    sorte('biscoito', 'Biscoito da sorte', '🥠 *Biscoito da sorte*', 'Uma boa notícia está a caminho.|Sua paciência vai valer a pena.|Um velho amigo vai lembrar de você.|O passo pequeno de hoje abre uma porta grande.|Confie no seu trabalho.|Ria mais: faz bem e é de graça.|Uma ideia simples resolve o problema.|Peça ajuda, alguém quer dar.'),
    sorte('conselho', 'Um conselho rápido', '💡 *Conselho*', 'Beba água.|Durma antes de decidir algo grande.|Anote a ideia agora.|Termine o que começou antes de abrir outra coisa.|Agradeça alguém hoje.|Salve o trabalho.|Faça a tarefa chata primeiro.|Responda com calma, não com pressa.'),
    sorte('desculpa', 'Gerador de desculpas engraçadas', '🙈 *Desculpa oficial*', 'O despertador pediu folga.|Meu gato sentou no celular.|A internet ficou tímida.|Eu estava treinando para ficar parado.|O ônibus passou em outra dimensão.|Minha meia sumiu e levou meu tempo.|O café não fez efeito.|Achei que hoje era ontem.'),
    sorte('apelido', 'Sorteia um apelido divertido', '🏷️ *Seu novo apelido*', 'Capitão Soneca|Mestre do Pastel|Faísca|Doutor Meme|Jacaré Zen|Pipoca Turbo|Sabonete Ninja|Lorde Cafezinho|Trovão Manso|Coxinha Lendária'),
    sorte('superpoder', 'Qual seu superpoder hoje?', '🦸 *Superpoder de hoje*', 'Achar vaga na primeira tentativa|Nunca perder o carregador|Saber quando o leite vai ferver|Lembrar o nome de todo mundo|Dobrar lençol de elástico|Acordar antes do despertador|Entender letra de médico|Pausar o tempo por 5 minutos'),
    sorte('animalsecreto', 'Seu animal do dia', '🐾 *Hoje você é*', 'uma capivara tranquila 🦫|um gato mandão 🐈|um golden animado 🐕|uma coruja noturna 🦉|um panda dorminhoco 🐼|uma abelha ocupada 🐝|um polvo multitarefa 🐙|um pinguim elegante 🐧'),
    sorte('comida', 'O que comer agora?', '🍽️ *Sugestão*', 'Arroz, feijão, ovo e salada|Macarrão ao alho e óleo|Tapioca recheada|Omelete de legumes|Cuscuz com queijo|Sopa de legumes|Sanduíche natural|Strogonoff'),
    sorte('filme', 'Sugere um gênero de filme', '🎬 *Hoje assista*', 'uma comédia dos anos 90|um suspense com reviravolta|uma animação|um documentário de natureza|uma ficção científica|um filme brasileiro|um clássico em preto e branco|uma aventura para a família'),
    sorte('atividade2', 'Ideia contra o tédio', '🕹️ *Que tal*', 'arrumar uma gaveta|caminhar 15 minutos|aprender 5 palavras em outro idioma|ligar para alguém da família|desenhar de olhos fechados|cozinhar algo novo|ler 10 páginas|fazer uma lista de metas'),
    sorte('cantada', 'Cantada leve e boba', '😏 *Cantada*', 'Você é Wi-Fi? Senti uma conexão.|Me chama de tabela e diz que rolou um clima.|Você não é Google, mas tem tudo que eu procuro.|Seu nome é Domingo? Porque eu não queria que acabasse.|Você é café? Porque tirou meu sono.'),
    sorte('trocadilho', 'Um trocadilho', '🥁 *Trocadilho*', 'O que o zero disse ao oito? Belo cinto!|Por que o livro de matemática está triste? Muitos problemas.|O que a impressora falou? Essa folha é sua ou é impressão minha?|Qual o rei dos queijos? O reiqueijão.|Por que o jacaré tirou o filho da escola? Porque ele réptil de ano.'),
    sorte('motivo', 'Um motivo pra sorrir', '😊 *Lembre-se*', 'Você já venceu dias difíceis antes.|Alguém fica feliz quando você aparece.|Aprender devagar ainda é aprender.|Hoje tem comida boa em algum lugar.|Um cachorro acaba de ver o dono e está muito feliz.'),
    sorte('tema', 'Tema para conversar no grupo', '🗣️ *Assunto*', 'Qual comida você comeria todo dia?|Praia ou campo?|Qual foi seu primeiro emprego?|Que música não sai da sua cabeça?|Se ganhasse na loteria, qual a primeira compra?|Qual desenho marcou sua infância?'),
    sorte('mimica', 'Sorteia algo para mímica', '🤐 *Faça a mímica de*', 'pescador|astronauta|galinha|motorista de ônibus|escovar os dentes|tocar violino|andar na lua|fritar ovo|goleiro|mágico'),
    sorte('desenhar', 'Sorteia algo para desenhar', '✏️ *Desenhe*', 'um elefante de patins|uma casa na árvore|um robô chef|um peixe de chapéu|uma cidade nas nuvens|um dragão tomando café|um carro voador'),
    sorte('personagemrpg', 'Cria ideia de personagem', '🧝 *Personagem*', 'Anã ferreira que tem medo de fogo|Elfo arqueiro que usa óculos|Orc poeta|Humana ladra que devolve tudo|Mago que esquece os feitiços|Bardo desafinado e confiante'),

    charada('charada', 'Charada para o grupo', [['O que é que quanto mais se tira, maior fica?', 'buraco'], ['O que tem dentes e não morde?', 'pente'], ['O que sobe e nunca desce?', 'idade'], ['O que tem pescoço e não tem cabeça?', 'garrafa'], ['O que anda com os pés na cabeça?', 'piolho'], ['O que cai em pé e corre deitado?', 'chuva']]),
    charada('charadacasa', 'Charada sobre objetos de casa', [['Tem ponteiros mas não aponta o dedo.', 'relogio'], ['Guarda o frio e acende quando abre.', 'geladeira'], ['Quanto mais enxuga, mais molhada fica.', 'toalha'], ['Tem quatro pés e não anda.', 'mesa']]),
    charada('animal', 'Adivinhe o animal', [['Sou grande, cinza e tenho tromba.', 'elefante'], ['Tenho pescoço enorme e manchas.', 'girafa'], ['Carrego minha casa nas costas e sou lento.', 'tartaruga'], ['Durmo de cabeça para baixo e voo à noite.', 'morcego'], ['Sou o maior animal do planeta.', 'baleia azul']]),
    charada('capital', 'Adivinhe a capital', [['Capital do Japão?', 'toquio'], ['Capital da Austrália?', 'camberra'], ['Capital do Canadá?', 'ottawa'], ['Capital do Peru?', 'lima'], ['Capital do Egito?', 'cairo'], ['Capital do Ceará?', 'fortaleza'], ['Capital do Paraná?', 'curitiba'], ['Capital do Amazonas?', 'manaus']]),
    charada('bandeira', 'Que país é essa bandeira?', [['🇯🇵', 'japao'], ['🇧🇷', 'brasil'], ['🇨🇦', 'canada'], ['🇫🇷', 'franca'], ['🇦🇷', 'argentina'], ['🇵🇹', 'portugal'], ['🇮🇹', 'italia'], ['🇩🇪', 'alemanha']]),
    charada('emojifilme', 'Adivinhe o filme pelos emojis', [['🦁👑', 'rei leao'], ['🚢🧊💔', 'titanic'], ['🐟🔍🌊', 'procurando nemo'], ['🕷️🧑', 'homem aranha'], ['❄️👸⛄', 'frozen'], ['🦖🏝️', 'jurassic park']]),
    charada('emojiditado', 'Adivinhe a palavra pelos emojis', [['☀️🌻', 'girassol'], ['🌧️🏹🌈', 'arco iris'], ['🐝➕🌸', 'mel'], ['🥶📦', 'geladeira']]),
    charada('contarapida', 'Conta rápida para resolver', serie(40, () => { const a = rnd(5, 60), b = rnd(5, 60); return [`Quanto é ${a} + ${b}?`, String(a + b)] })),
    charada('contamult', 'Desafio de multiplicação', serie(40, () => { const a = rnd(3, 19), b = rnd(3, 19); return [`Quanto é ${a} × ${b}?`, String(a * b)] })),
    charada('sequencialogica', 'Descubra o próximo número', [['2, 4, 8, 16, ?', '32'], ['1, 4, 9, 16, ?', '25'], ['1, 1, 2, 3, 5, ?', '8'], ['3, 6, 9, 12, ?', '15'], ['100, 90, 81, 73, ?', '66']]),
    charada('embaralhada', 'Leia a palavra ao contrário', ['banana', 'computador', 'cachorro', 'janela', 'futebol', 'chocolate', 'bicicleta', 'escola'].map((w) => [`Palavra: *${[...w].reverse().join('').toUpperCase()}* está ao contrário. Qual é?`, w])),
    charada('semvogal', 'Complete a palavra sem vogais', ['abacaxi', 'sorvete', 'girassol', 'telefone', 'professor', 'montanha'].map((w) => [`Qual palavra é *${w.replace(/[aeiou]/g, '_').toUpperCase()}*?`, w])),
    charada('antonimo', 'Diga o antônimo', [['Antônimo de "claro"?', 'escuro'], ['Antônimo de "alto"?', 'baixo'], ['Antônimo de "quente"?', 'frio'], ['Antônimo de "cheio"?', 'vazio'], ['Antônimo de "rápido"?', 'lento']]),
    charada('coletivo', 'Qual é o coletivo?', [['Coletivo de peixes?', 'cardume'], ['Coletivo de lobos?', 'alcateia'], ['Coletivo de abelhas?', 'enxame'], ['Coletivo de estrelas?', 'constelacao'], ['Coletivo de navios?', 'frota']]),
    ['rsp', 'Responde a charada atual', 'buraco', (s, ctx) => {
        const r = db.data.segredos[ctx.from] || falha('Não há pergunta aberta. Peça uma com #charada.')
        if (limpa(s) !== limpa(r)) return '❌ Ainda não. Tente de novo!'
        delete db.data.segredos[ctx.from]
        const k = `${ctx.from}|${ctx.senderId}`
        db.data.pontos[k] = { nome: ctx.pushname, n: (db.data.pontos[k]?.n || 0) + 1 }; db.salvar()
        return `✅ Acertou, ${ctx.pushname}! Total: ${db.data.pontos[k].n} ponto(s).`
    }],
    ['entregarresposta', 'Revela a resposta e encerra', '', (s, ctx) => { const r = db.data.segredos[ctx.from]; if (!r) return 'Não há pergunta aberta.'; delete db.data.segredos[ctx.from]; db.salvar(); return `A resposta era: *${r}*` }],
    ['placarcharada', 'Placar das charadas neste chat', '', (s, ctx) => Object.entries(db.data.pontos).filter(([k]) => k.startsWith(ctx.from + '|')).sort((a, b) => b[1].n - a[1].n).slice(0, 10).map(([, v], i) => `${i + 1}. ${v.nome} — ${v.n}`).join('\n') || 'Ninguém pontuou ainda.'],

    ['escolher', 'Escolhe uma opção', 'pizza, lanche, sushi', (s) => `👉 Escolho: *${um(itens(s, 2))}*`],
    ['ordemsorteio', 'Sorteia a ordem dos nomes', 'Ana, Bia, Caio', (s) => mistura(itens(s, 2)).map((x, i) => `${i + 1}º ${x}`).join('\n')],
    ['times', 'Divide nomes em 2 times', 'Ana, Bia, Caio, Duda', (s) => { const l = mistura(itens(s, 2)); return `🔵 ${l.filter((_, i) => i % 2 === 0).join(', ')}\n🔴 ${l.filter((_, i) => i % 2).join(', ')}` }],
    ['grupos3', 'Divide nomes em 3 equipes', 'Ana, Bia, Caio, Duda, Edu, Fê', (s) => { const l = mistura(itens(s, 3)); return [0, 1, 2].map((g) => `Equipe ${g + 1}: ${l.filter((_, i) => i % 3 === g).join(', ')}`).join('\n') }],
    ['duplas', 'Forma duplas', 'Ana, Bia, Caio, Duda', (s) => { const l = mistura(itens(s, 2)); const r = []; while (l.length) r.push(l.splice(0, 2).join(' + ')); return r.join('\n') }],
    ['amigosecreto', 'Sorteia quem tira quem (lista visível)', 'Ana, Bia, Caio', (s) => { const l = mistura(itens(s, 3)); return l.map((x, i) => `${x} → ${l[(i + 1) % l.length]}`).join('\n') + '\n\n_Resultado visível a todos no chat._' }],
    ['ganhadores', 'Sorteia N vencedores: N nomes', '2 Ana, Bia, Caio', (s) => { const [n, ...r] = s.split(' '); const l = itens(r.join(' '), 1); return mistura(l).slice(0, inteiro(num(n), 1, l.length)).map((x) => `🏆 ${x}`).join('\n') }],
    ['palito', 'Palitinho: quem perde?', 'Ana, Bia, Caio', (s) => `🥢 Tirou o palito menor: *${um(itens(s, 2))}*`],
    ['numero', 'Número aleatório: min max', '1 100', (s) => { const [a, b] = s.split(/\s+/).map(num); if (b === undefined || b < a) falha('Informe mínimo e máximo.'); return `🎲 ${rnd(inteiro(a, -1e9, 1e9), inteiro(b, -1e9, 1e9))}` }],
    ['megasena', 'Sorteia 6 números de 1 a 60', '', () => `🍀 ${mistura(serie(60, (_, i) => i + 1)).slice(0, 6).sort((a, b) => a - b).join(' - ')}\n_Só um palpite aleatório._`],
    ['quina', 'Sorteia 5 números de 1 a 80', '', () => `🍀 ${mistura(serie(80, (_, i) => i + 1)).slice(0, 5).sort((a, b) => a - b).join(' - ')}`],
    ['lotofacil', 'Sorteia 15 números de 1 a 25', '', () => `🍀 ${mistura(serie(25, (_, i) => i + 1)).slice(0, 15).sort((a, b) => a - b).join(' - ')}`],
    ['cacaniquel', 'Caça-níquel sem aposta', '', () => { const r = serie(3, () => um(EMOJI_FRUTA)); return `🎰 ${r.join(' | ')}\n${new Set(r).size === 1 ? 'JACKPOT! 🎉' : new Set(r).size === 2 ? 'Quase!' : 'Não foi dessa vez.'}` }],
    ['carta', 'Tira uma carta do baralho', '', () => `🃏 ${um(baralho())}`],
    ['mao', 'Recebe 5 cartas', '', () => `🃏 ${mistura(baralho()).slice(0, 5).join('  ')}`],
    ['guerracartas', 'Sua carta contra a do bot', '', () => { const v = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], a = rnd(0, 12), b = rnd(0, 12); return `Você: ${v[a]} × Bot: ${v[b]}\n${a > b ? '🏆 Você venceu!' : a < b ? '🤖 O bot venceu!' : '🤝 Empate!'}` }],
    ['parouimpar', 'Par ou ímpar: par 3', 'par 3', (s) => { const [e, n] = s.toLowerCase().split(/\s+/); if (!['par', 'impar', 'ímpar'].includes(e)) falha('Escolha par ou impar.'); const eu = inteiro(num(n), 0, 10), bot = rnd(0, 10), par = (eu + bot) % 2 === 0; return `Você ${eu} + bot ${bot} = ${eu + bot} (${par ? 'par' : 'ímpar'})\n${(e === 'par') === par ? '🏆 Você ganhou!' : '🤖 Eu ganhei!'}` }],
    ['maiormenor', 'O próximo número é maior ou menor que 50?', 'maior', (s) => { const e = s.toLowerCase(); if (e !== 'maior' && e !== 'menor') falha('Digite maior ou menor.'); const n = rnd(1, 100); return `Saiu ${n}. ${n === 50 ? 'Deu 50: empate.' : (e === 'maior') === n > 50 ? '✅ Acertou!' : '❌ Errou!'}` }],
    ['chuteaogol', 'Cobre um pênalti: esquerda, meio, direita', 'meio', (s) => { const d = ['esquerda', 'meio', 'direita'], e = s.toLowerCase(); if (!d.includes(e)) falha('Escolha esquerda, meio ou direita.'); const g = um(d); return `🧤 O goleiro foi para: ${g}\n${g === e ? '❌ DEFENDEU!' : '⚽ GOOOL!'}` }],
    ['pescar', 'Vá pescar', '', () => `🎣 Você pescou: ${um(['um lambari 🐟', 'um tucunaré gigante 🐠', 'uma bota velha 👢', 'um polvo 🐙', 'nada 🌊', 'um tesouro 💰', 'um peixe-palhaço 🐠', 'um caranguejo 🦀'])}`],
    ['mina', 'Campo minado: escolha de 1 a 9', '5', (s) => { const e = inteiro(num(s), 1, 9), b = mistura(serie(9, (_, i) => i + 1)).slice(0, 2); const g = serie(9, (_, i) => b.includes(i + 1) ? '💣' : '🟩'); return `${g.slice(0, 3).join('')}\n${g.slice(3, 6).join('')}\n${g.slice(6).join('')}\n${b.includes(e) ? '💥 BUM!' : '✅ Escapou!'}` }],
    ['porta', 'Escolha 1 de 3 portas', '2', (s) => { const e = inteiro(num(s), 1, 3), p = rnd(1, 3); return e === p ? `🚪 Porta ${e}: 🎁 Prêmio!` : `🚪 Porta ${e}: 🐐 um bode. O prêmio estava na ${p}.` }],
    ['corridacavalo', 'Corrida: aposte de 1 a 4', '2', (s) => { const e = inteiro(num(s), 1, 4), p = serie(4, () => rnd(3, 12)), v = p.indexOf(Math.max(...p)) + 1; return p.map((n, i) => `${i + 1} ${'·'.repeat(n)}🐎`).join('\n') + `\n${v === e ? '🏆 Seu cavalo venceu!' : `Venceu o ${v}.`}` }],
    ['simnao', 'Responde sim ou não', 'vai chover?', () => um(['✅ Sim', '❌ Não'])],
    ['quando', 'Quando vai acontecer?', 'eu viajar', (s) => `⏳ ${um(['Hoje mesmo', 'Semana que vem', 'Em 3 meses', 'Ano que vem', 'Quando menos esperar', 'Daqui a uns 2 anos'])}`],
    ['quem', 'Sorteia e marca alguém do grupo', 'é o mais dorminhoco', async (s, ctx, { sock }) => { if (!ctx.participants?.length) falha('Não consegui ver os participantes.'); const j = um(ctx.participants).id; await sock.sendMessage(ctx.from, { text: `👉 @${j.split('@')[0]} ${s.slice(0, 100)}`, mentions: [j] }) }, { groupOnly: true }],
    ['elogioaleatorio', 'Elogia o texto/nome', 'Ana', (s) => `💐 ${s.slice(0, 40)}, ${um(['você ilumina o grupo!', 'seu astral é ótimo!', 'que pessoa incrível!', 'você manda muito bem!'])}`],
    ['historinha', 'Gera uma mini-história com um nome', 'Lia', (s) => `📖 ${s.slice(0, 30)} ${um(['achou um mapa', 'ganhou um dragão', 'abriu uma padaria', 'entrou num portal'])} ${um(['numa terça chuvosa', 'no quintal da avó', 'no meio do mercado', 'à meia-noite'])} e ${um(['virou lenda', 'riu por uma hora', 'fez novos amigos', 'voltou para o jantar'])}.`],
    ['nomebanda', 'Cria nome de banda', '', () => `🎸 ${um(['Os', 'As'])} ${um(['Capivaras', 'Pastéis', 'Meteoros', 'Cactos', 'Sombras', 'Jujubas'])} ${um(['Elétricas', 'do Sul', 'Lunares', 'Sem Freio', 'Tropicais'])}`],
    ['nomeempresa', 'Sugere nomes para negócio', 'doces', (s) => serie(3, () => `• ${um(['Casa', 'Ateliê', 'Ponto', 'Mundo', 'Estação'])} ${um(['do', 'de'])} ${s.slice(0, 20)} ${um(['Express', 'Prime', '& Cia', 'da Vila', 'Feliz'])}`).join('\n')],
    ['senhapalavras', 'Senha fácil de lembrar', '', () => `🔐 ${serie(3, () => um(['lua', 'pato', 'café', 'rio', 'pedra', 'vento', 'mel', 'trem', 'folha', 'sol', 'gelo', 'mapa', 'sino', 'uva'])).join('-')}-${rnd(1000, 9999)}\n_Troque algo antes de usar._`],
    ['pin', 'PIN aleatório de N dígitos', '6', (s) => serie(inteiro(num(s), 4, 12), () => rnd(0, 9)).join('')],
    ['corhex', 'Cor aleatória em HEX', '', () => { const h = rnd(0, 0xffffff).toString(16).padStart(6, '0').toUpperCase(); return `🎨 #${h}\nRGB(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4), 16)})` }],
    ['moedas3', 'Lança várias moedas (1 a 20)', '5', (s) => { const l = serie(inteiro(num(s), 1, 20), () => um(['Cara', 'Coroa'])); return `${l.join(', ')}\nCaras: ${l.filter((x) => x === 'Cara').length}` }],
    ['roletarussa2', 'Roleta do mico: quem paga a prenda', 'Ana, Bia, Caio', (s) => `🎯 A roleta parou em *${um(itens(s, 2))}*.\nPrenda: ${um(['mande um áudio cantando', 'conte uma piada', 'elogie alguém do grupo', 'fale 3 frutas em 5 segundos'])}.`],
    ['compatibilidade', 'Compatibilidade entre dois nomes', 'Ana, Leo', (s) => { const [a, b] = itens(s.replace(/ e /i, ','), 2); const p = hash([a, b].map((x) => x.toLowerCase()).sort().join('+')) % 101; return `🤝 ${a} + ${b}\n${barra(p)} ${p}%` }],
    ['numerosorte', 'Seu número da sorte de hoje', '', (s, ctx) => `🍀 Número da sorte de hoje: *${hash('n' + ctx.senderId + hoje()) % 100 + 1}*`, ],
    ['cordodia', 'Sua cor do dia', '', (s, ctx) => `🎨 Cor do seu dia: ${['🔴 vermelho', '🟠 laranja', '🟡 amarelo', '🟢 verde', '🔵 azul', '🟣 roxo', '⚫ preto', '⚪ branco'][hash('c' + ctx.senderId + hoje()) % 8]}`],
    ['horoscopo', 'Horóscopo de brincadeira: seu signo', 'leão', (s) => { const g = 'aries touro gemeos cancer leao virgem libra escorpiao sagitario capricornio aquario peixes'.split(' '), k = limpa(s); if (!g.includes(k)) falha('Signo desconhecido.'); return `🔮 *${s}*: ${L('Dia bom para conversar.|Evite pressa nas decisões.|Surpresa positiva à vista.|Cuide do descanso.|Ótimo dia para começar algo.|Alguém precisa de você.')[hash(k + hoje()) % 6]}\n_Só diversão._` }],
    ['memoriaemoji', 'Decore a sequência de emojis', '', () => `🧠 Decore em 10 segundos e apague da cabeça:\n${serie(6, () => um(['🐶', '🐱', '🦊', '🐸', '🐵', '🐼', '🦁', '🐷'])).join(' ')}`],
    ['digitacao', 'Desafio de digitar rápido', '', () => `⌨️ Quem digitar primeiro:\n*${um(['o sapo saltou a sacada', 'três pratos de trigo', 'a aranha arranha a rã', 'bagre branco, branco bagre'])}*`],
    ['categorias', 'Adedonha: letra e temas', '', () => `📝 Letra: *${um([...'ABCDEFGIJLMNOPRSTV'])}*\nNome, animal, cidade, comida, objeto e cor. Valendo!`],
])
