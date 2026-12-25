// ============================================================
// 👥 GRUPOS — o que cada grupo pode usar (regras + dados/grupos.json)
// ------------------------------------------------------------
// Cada grupo é independente (inclusive os grupos de uma comunidade, que o
// WhatsApp entrega como grupos separados). Sem configuração = tudo liberado.
//
// Decisão para um comando, nesta ordem:
//   restrições desligadas → libera
//   comando bloqueado → nega  ·  comando permitido → libera
//   categoria bloqueada → nega · categoria permitida → libera
//   senão: modo "livre" libera, modo "lista" nega
// ============================================================
const { criarStore } = require('./store')
const { normalizar } = require('./util')

const db = criarStore('grupos', { grupos: {} })

// categoria → [rótulo, comandos (nome principal de cada um)]
const CATEGORIAS = {
    geral: ['🏠 Menus e ajuda', ['menu', 'rpg', 'menudados', 'menuperfil', 'menurank', 'ajuda', 'comandos', 'atalhos', 'ping', 'testebotao', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'menudiversao', 'menuadm']],
    personagem: ['🧙 Personagem', ['criar', 'ficha', 'classes', 'classe', 'racas', 'raca', 'habilidades', 'atributos', 'distribuir', 'descansar', 'personagem', 'perfil', 'inventario', 'equipamentos', 'equipar', 'desequipar', 'usar', 'pocoes', 'pets', 'pet', 'alimentar', 'guardarpet']],
    combate: ['⚔️ Combate', ['cacar', 'chefe', 'combate', 'atacar', 'habilidade', 'fugir']],
    dungeons: ['🏰 Dungeons', ['masmorra']],
    exploracao: ['🗺️ Exploração', ['areas', 'explorar', 'missoes', 'evento', 'npcs', 'falar', 'entregar']],
    economia: ['💰 Economia', ['trabalhar', 'diario', 'profissoes', 'receitas', 'fabricar', 'aprimorar']],
    trocas: ['🤝 Trocas e loja', ['loja', 'item', 'comprar', 'vender', 'transferir', 'comparar']],
    clans: ['🛡️ Clans (guildas)', ['guilda']],
    duelos: ['🥊 Duelos', ['duelo', 'aceitar', 'recusar']],
    rankings: ['🏆 Rankings', ['rank', 'conquistas', 'rankgeral']],
    dados: ['🎲 Dados', ['dado', 'd4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', 'rolar', 'moeda', 'sorteio', 'dados']],
    minijogos: ['🎮 Minijogos', ['ppt', 'forca', 'adivinha', 'ligue4', '21', 'batalha', 'pedir', 'parar', 'jogos', 'rankjogos', 'velha', 'memoria', 'corrida', 'maratona', 'anagrama', 'impostor', 'pptls']],
    brincadeiras: ['😂 Brincadeiras', ['verdadeoudesafio', 'verdade', 'desafio', 'eununca', 'provavel', 'escolha', 'pergunta', 'desafiorapido', 'roleta', 'quiz', 'resp', 'adivinhequem', 'chute', 'dica', 'desistir', 'brincadeiras', 'bola', 'ship', 'chance', 'nota', 'piada', 'curiosidade', 'elogio', 'frase', 'sorte', 'detetive', 'pista', 'acusar', 'historia']],
    perfil: ['🪪 Perfil e social', ['cartao', 'estatisticas', 'historico', 'titulos', 'titulo', 'abraco', 'tocaaqui', 'aplaudir', 'parabenizar']],
    pesquisa: ['🔎 Pesquisa', ['pesquisar', 'resumo', 'videos', 'imagens', 'noticias', 'sites', 'wiki', 'codigo', 'verificar']],
    ferramentas: ['🧰 Ferramentas', ['calc', 'converter', 'senha', 'clima', 'cotacao', 'cep', 'traduzir', 'lembrete']],
    galera: ['🤗 Galera do grupo', ['regras', 'boasvindas', 'enquete', 'todos', 'aniversario']],
    midia: ['🎵 Mídia', ['play', 'playaudio', 'playvideo', 'video', 'figsom', 'sticker', 'sanimado', 'ajudamidia']]
}
// comandos extras: uma categoria por etapa (ex.: #grupo restringir diversaoextra)
for (const [cat, rotulo, arq] of require('./extras-indice')) CATEGORIAS[cat] = [rotulo, require(`../commands/extras/${arq}`).map((c) => c.name)]

// administração: tem checagem própria de permissão e nunca é bloqueada (senão o grupo "trancava")
const SEMPRE = new Set(['grupo', 'aluguel', 'antilink', 'darmoedas', 'daritem', 'resetarrpg', 'backup'])

const PARTE_RPG = ['personagem', 'geral', 'perfil']
const PERFIS = {
    avisos: { rotulo: 'Avisos: nenhum comando (só administração)', modo: 'lista', categorias: [] },
    trocas: { rotulo: 'Trocas: loja, vendas, transferências e personagem', modo: 'lista', categorias: ['trocas', ...PARTE_RPG] },
    clans: { rotulo: 'Clans: guildas, rankings, duelos e personagem', modo: 'lista', categorias: ['clans', 'rankings', 'duelos', 'combate', ...PARTE_RPG] },
    dungeons: { rotulo: 'Dungeons: masmorras, combate e personagem', modo: 'lista', categorias: ['dungeons', 'combate', ...PARTE_RPG] },
    global: { rotulo: 'Global: tudo liberado', modo: 'livre', categorias: [] }
}
const APELIDOS = { avisos: 'avisos', aviso: 'avisos', trocar: 'trocas', troca: 'trocas', trocas: 'trocas', clan: 'clans', clans: 'clans', dungeon: 'dungeons', dungeons: 'dungeons', global: 'global', 'global rpg': 'global' }

const CATEGORIA_DE = new Map()
for (const [cat, [, nomes]] of Object.entries(CATEGORIAS)) for (const n of nomes) CATEGORIA_DE.set(n, cat)

const padrao = () => ({ ativo: true, modo: 'livre', avisar: true, catBloqueadas: [], catPermitidas: [], cmdBloqueados: [], cmdPermitidos: [] })
const obter = (id) => ({ ...padrao(), ...(db.data.grupos[id] || {}) })
const configurado = (id) => Boolean(db.data.grupos[id])
function editar(id, fn) {
    const c = obter(id)
    fn(c)
    db.data.grupos[id] = c
    db.salvar()
    return c
}
function restaurar(id) { delete db.data.grupos[id]; db.salvar() }

// `nome` = nome principal do comando (aliases já resolvidos)
function permitido(grupo, nome) {
    if (SEMPRE.has(nome)) return true
    const c = db.data.grupos[grupo]
    if (!c || c.ativo === false) return true
    if (c.cmdBloqueados?.includes(nome)) return false
    if (c.cmdPermitidos?.includes(nome)) return true
    const cat = CATEGORIA_DE.get(nome)
    if (c.catBloqueadas?.includes(cat)) return false
    if (c.catPermitidas?.includes(cat)) return true
    return c.modo !== 'lista'
}

// comandos que um jogo precisa para funcionar: liberar o jogo libera junto
const VINCULOS = { 21: ['pedir', 'parar'], detetive: ['pista', 'acusar'], npcs: ['falar', 'entregar'], quiz: ['resp', 'dica', 'desistir'], adivinhequem: ['chute', 'dica', 'desistir'] }

// Alvos digitados: "minijogos dungeons" (categorias) ou "#loja vender" (comandos).
// Palavra que é os dois (dados, dungeons...) vale como categoria; com "#" vale como comando.
function interpretarAlvos(palavras, resolverComando) {
    const categorias = [], comandos = [], desconhecidos = [], protegidos = []
    for (const bruto of palavras.flatMap((p) => p.split(',')).filter(Boolean)) {
        const forcado = bruto.startsWith('#')
        const t = bruto.replace(/^#/, '').toLowerCase()
        const cat = !forcado && Object.keys(CATEGORIAS).find((k) => k === normalizar(t))
        const nome = cat ? null : resolverComando(t)
        if (cat) categorias.push(cat)
        else if (nome && SEMPRE.has(nome)) protegidos.push(nome)
        else if (nome) comandos.push(nome)
        else desconhecidos.push(bruto)
    }
    return { categorias, comandos, desconhecidos, protegidos }
}

const mover = (de, para, itens) => [de.filter((x) => !itens.includes(x)), [...new Set([...para, ...itens])]]

function aplicar(id, acao, { categorias, comandos }) {
    if (acao === 'liberar') comandos = [...new Set(comandos.flatMap((n) => [n, ...(VINCULOS[n] || [])]))]
    return editar(id, (c) => {
        c.ativo = true
        if (acao === 'restringir') {
            [c.catPermitidas, c.catBloqueadas] = mover(c.catPermitidas, c.catBloqueadas, categorias)
            ;[c.cmdPermitidos, c.cmdBloqueados] = mover(c.cmdPermitidos, c.cmdBloqueados, comandos)
        } else {
            [c.catBloqueadas, c.catPermitidas] = mover(c.catBloqueadas, c.catPermitidas, categorias)
            ;[c.cmdBloqueados, c.cmdPermitidos] = mover(c.cmdBloqueados, c.cmdPermitidos, comandos)
        }
        // liberar uma categoria inteira desfaz bloqueios individuais dela (e vice-versa)
        const fora = (n) => !categorias.includes(CATEGORIA_DE.get(n)) || comandos.includes(n)
        if (acao === 'restringir') c.cmdPermitidos = c.cmdPermitidos.filter(fora)
        else c.cmdBloqueados = c.cmdBloqueados.filter(fora)
    })
}

// "restringir tudo" / "liberar tudo"
const tudo = (id, acao) => editar(id, (c) => Object.assign(c, { ativo: true, modo: acao === 'restringir' ? 'lista' : 'livre', catBloqueadas: [], catPermitidas: [], cmdBloqueados: [], cmdPermitidos: [] }))

function aplicarPerfil(id, nome) {
    const p = PERFIS[APELIDOS[normalizar(nome)]]
    if (!p) return null
    tudo(id, p.modo === 'lista' ? 'restringir' : 'liberar')
    editar(id, (c) => { c.catPermitidas = [...p.categorias] })
    return p
}

// grupos onde o bot está, comunidades juntas; a mesma ordem vale para "em N"
async function gruposDoBot(sock) {
    const todos = Object.values(await sock.groupFetchAllParticipating())
    const nomePai = (g) => todos.find((x) => x.id === g.linkedParent)?.subject || ''
    return todos.filter((g) => !g.isCommunity)
        .map((g) => ({ ...g, comunidade: nomePai(g) }))
        .sort((a, b) => a.comunidade.localeCompare(b.comunidade) || String(a.subject).localeCompare(String(b.subject)) || a.id.localeCompare(b.id))
}

module.exports = { db, CATEGORIAS, PERFIS, SEMPRE, CATEGORIA_DE, obter, configurado, editar, restaurar, permitido, interpretarAlvos, aplicar, tudo, aplicarPerfil, gruposDoBot }
