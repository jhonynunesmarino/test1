// ============================================================
// 🎮 MOTOR DE JOGOS — salas por grupo (reconstruído a partir do uso em jogos-sala.js)
// ------------------------------------------------------------
// O ZIP "minijogos-1" trazia só o arquivo dos jogos, que chamava este módulo
// (antes "src/jogos.js") sem incluí-lo. Aqui está a implementação completa
// do contrato que os jogos esperam:
//
//   registrar(chave, {nome,min,max})   CATALOGO
//   obter(chat)  abrir  entrar  sair  iniciar  fechar  tocar  sortear
//
// Regras:
//  • 1 sala por chat (grupo ou privado). No privado dá para jogar sozinho contra o bot.
//  • Jogadores são identificados pelo senderId (só dígitos).
//  • Só o dono da sala inicia; ninguém entra depois que a partida começou.
//  • Inatividade: sala aberta ou em andamento sem movimento por TEMPO_MAX_MS é
//    encerrada (checagem preguiçosa em obter() + varredura periódica no boot).
//  • Tudo em memória: partidas são curtas; o que importa (ranking) vai para o perfil.
// ============================================================
const { rng } = require('../aleatorio')

const CATALOGO = {}
const salas = new Map()

const config = { tempoAbertaMs: 10 * 60 * 1000, tempoAndamentoMs: 10 * 60 * 1000 }

function registrar(chave, cfg) {
    CATALOGO[chave] = { min: 1, max: 1, ...cfg }
}

const limite = (s) => (s.estado === 'em_andamento' ? config.tempoAndamentoMs : config.tempoAbertaMs)
const expirada = (s, agora = Date.now()) => agora - s.atualizadoEm > limite(s)

// Sala do chat (ou null). Sala vencida por inatividade conta como inexistente.
function obter(chat) {
    const s = salas.get(chat)
    if (!s) return null
    if (expirada(s)) { salas.delete(chat); return null }
    return s
}

function abrir(chat, jogo, dono) {
    const cfg = CATALOGO[jogo]
    if (!cfg) return { ok: false, erro: 'Jogo desconhecido.' }
    if (obter(chat)) return { ok: false, erro: 'Já existe uma partida neste chat.' }
    const agora = Date.now()
    const sala = { jogo, dono, jogadores: [dono], estado: 'aberta', estadoJogo: null, criadaEm: agora, atualizadoEm: agora }
    salas.set(chat, sala)
    return { ok: true, sala }
}

function entrar(chat, jogador) {
    const sala = obter(chat)
    if (!sala) return { ok: false, erro: 'Não há sala aberta aqui.' }
    if (sala.estado !== 'aberta') return { ok: false, erro: 'A partida já começou.' }
    if (sala.jogadores.includes(jogador)) return { ok: false, erro: 'Você já está na sala.' }
    const cfg = CATALOGO[sala.jogo]
    if (sala.jogadores.length >= cfg.max) return { ok: false, erro: `A sala está cheia (${cfg.max}).` }
    sala.jogadores.push(jogador)
    sala.atualizadoEm = Date.now()
    return { ok: true, sala }
}

function sair(chat, jogador) {
    const sala = obter(chat)
    if (!sala) return { ok: false, erro: 'Não há sala aberta aqui.' }
    if (!sala.jogadores.includes(jogador)) return { ok: false, erro: 'Você não está na sala.' }
    sala.jogadores = sala.jogadores.filter((j) => j !== jogador)
    if (!sala.jogadores.length) { salas.delete(chat); return { ok: true, fechada: true } }
    if (sala.dono === jogador) sala.dono = sala.jogadores[0]
    sala.atualizadoEm = Date.now()
    return { ok: true, sala }
}

function iniciar(chat, jogador) {
    const sala = obter(chat)
    if (!sala) return { ok: false, erro: 'Não há sala aberta aqui.' }
    if (sala.estado !== 'aberta') return { ok: false, erro: 'A partida já começou.' }
    if (sala.dono !== jogador) return { ok: false, erro: 'Só quem abriu a sala pode iniciar.' }
    const cfg = CATALOGO[sala.jogo]
    if (sala.jogadores.length < cfg.min) return { ok: false, erro: `Precisa de pelo menos ${cfg.min} jogador(es).` }
    sala.estado = 'em_andamento'
    sala.atualizadoEm = Date.now()
    return { ok: true, sala }
}

function fechar(chat) { return salas.delete(chat) }

// Marca atividade (chamado a cada jogada válida)
function tocar(chat) {
    const s = salas.get(chat)
    if (s) s.atualizadoEm = Date.now()
}

// Sorteia um item do banco sem repetir o último do mesmo chat/jogo
const ultimoItem = new Map()
function sortear(chat, jogo, banco) {
    const chave = `${chat}|${jogo}`
    let idx = rng.int(0, banco.length - 1)
    if (banco.length > 1 && idx === ultimoItem.get(chave)) idx = (idx + 1) % banco.length
    ultimoItem.set(chave, idx)
    if (ultimoItem.size > 2000) ultimoItem.clear()
    return banco[idx]
}

// Remove e devolve as salas vencidas (o boot avisa os grupos)
function varrer(agora = Date.now()) {
    const vencidas = []
    for (const [chat, sala] of salas) {
        if (expirada(sala, agora)) { salas.delete(chat); vencidas.push({ chat, sala }) }
    }
    return vencidas
}

const _resetar = () => { salas.clear(); ultimoItem.clear() }

module.exports = { CATALOGO, config, registrar, obter, abrir, entrar, sair, iniciar, fechar, tocar, sortear, varrer, _resetar }
