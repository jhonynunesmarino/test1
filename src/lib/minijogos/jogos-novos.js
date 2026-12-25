// ============================================================
// 🎲 JOGOS NOVOS (v3) — mesmo contrato dos jogos de sala
// ------------------------------------------------------------
// iniciar(sala, grupo) → [mensagens] ou { fim, res, msgs }
// mensagem(sala, jogador, texto) → null (não é jogada) ou { msgs, fim?, res? }
// Sem WhatsApp aqui: "para" numa mensagem = enviar no privado daquele jogador.
// ============================================================
const motor = require('./motor')
const { carregar } = require('../conteudo')
const { rng, embaralhar } = require('../aleatorio')
const { normalizar } = require('../util')

const BOT = 'BOT'
const tag = (j) => (j === BOT ? '🤖 Bot' : `@${j}`)
const msg = (texto, mentions = [], para) => ({ texto, mentions: [...new Set(mentions)].filter((j) => j && j !== BOT), ...(para ? { para } : {}) })
const vence = (jogadores, ids) => Object.fromEntries(jogadores.map((j) => [j, ids.includes(j) ? 'v' : 'd']))
const todos = (jogadores, r) => Object.fromEntries(jogadores.map((j) => [j, r]))
const placar = (pontos) => Object.entries(pontos).sort((a, b) => b[1] - a[1]).map(([j, p], i) => `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${tag(j)} — ${p}`).join('\n')
// fim de um jogo por pontos: vence quem fez mais (empate no topo = empate)
function fimPorPontos(sala, pontos, titulo) {
    const max = Math.max(...Object.values(pontos))
    const melhores = sala.jogadores.filter((j) => pontos[j] === max)
    let res
    if (max === 0) res = todos(sala.jogadores, 'd')
    else if (sala.jogadores.length > 1 && melhores.length > 1) res = Object.fromEntries(sala.jogadores.map((j) => [j, melhores.includes(j) ? 'e' : 'd']))
    else res = vence(sala.jogadores, melhores)
    return { fim: true, res, msgs: [msg(`🏁 *${titulo}*\n\n${placar(pontos)}`, sala.jogadores)] }
}

// ============================================================ JOGO DA VELHA
const LINHAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const ganhou = (t, s) => LINHAS.some((l) => l.every((i) => t[i] === s))
const NUM = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']
const desenhar = (t) => [0, 3, 6].map((i) => [0, 1, 2].map((k) => (t[i + k] === 'X' ? '❌' : t[i + k] === 'O' ? '⭕' : NUM[i + k])).join('')).join('\n')
const livres = (t) => t.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0)
function minimax(t, vez) {
    if (ganhou(t, 'O')) return 1
    if (ganhou(t, 'X')) return -1
    const l = livres(t)
    if (!l.length) return 0
    const notas = l.map((i) => { t[i] = vez; const n = minimax(t, vez === 'O' ? 'X' : 'O'); t[i] = null; return n })
    return vez === 'O' ? Math.max(...notas) : Math.min(...notas)
}
function jogadaBotVelha(t, sorte = rng) {
    const l = livres(t)
    if (sorte.chance(0.25)) return sorte.pick(l)      // erra às vezes, para dar para ganhar
    const notas = l.map((i) => { t[i] = 'O'; const n = minimax(t, 'X'); t[i] = null; return n })
    const melhor = Math.max(...notas)
    return sorte.pick(l.filter((_, k) => notas[k] === melhor))
}
const velha = {
    regras: (p) => `❌⭕ *JOGO DA VELHA*\n1 jogador (contra o bot) ou 2. Na sua vez digite o número da casa (1 a 9).`,
    iniciar(sala) {
        const e = { tab: Array(9).fill(null), jog: sala.jogadores.length === 1 ? [sala.jogadores[0], BOT] : [...sala.jogadores], turno: 0 }
        sala.estadoJogo = e
        return [msg(`❌⭕ *VALENDO!*\n❌ ${tag(e.jog[0])} × ⭕ ${tag(e.jog[1])}\n\n${desenhar(e.tab)}\n\n🎯 Vez de ${tag(e.jog[0])}: digite de 1 a 9`, e.jog)]
    },
    mensagem(sala, quem, texto) {
        const e = sala.estadoJogo, t = String(texto).trim()
        if (!/^[1-9]$/.test(t) || e.jog[e.turno] !== quem) return null
        const casa = Number(t) - 1
        if (e.tab[casa]) return { msgs: [msg(`${tag(quem)}, essa casa já está ocupada.`, [quem])] }
        const fim = (txt, res) => ({ fim: true, res, msgs: [msg(`${desenhar(e.tab)}\n\n${txt}`, e.jog)] })
        const conferir = (i) => {
            const s = i === 0 ? 'X' : 'O'
            if (ganhou(e.tab, s)) return fim(`🏆 ${tag(e.jog[i])} venceu!`, vence(sala.jogadores, [e.jog[i]]))
            if (!livres(e.tab).length) return fim('🤝 Deu velha!', todos(sala.jogadores, 'e'))
            return null
        }
        e.tab[casa] = e.turno === 0 ? 'X' : 'O'
        let r = conferir(e.turno)
        if (r) return r
        e.turno = 1 - e.turno
        if (e.jog[e.turno] === BOT) {
            e.tab[jogadaBotVelha(e.tab)] = 'O'
            r = conferir(1)
            if (r) return r
            e.turno = 0
        }
        return { msgs: [msg(`${desenhar(e.tab)}\n\n🎯 Vez de ${tag(e.jog[e.turno])}`, e.jog)] }
    }
}

// ============================================================ JOGO DA MEMÓRIA
const FIGURAS = ['🍎', '🍌', '🍇', '🍉', '🍓', '🍍', '🥝', '🍒', '🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🚀', '🎸']
const grade = (e, abertas = []) => e.cartas.map((c, i) => (e.achadas.has(i) || abertas.includes(i) ? c : `*${String(i + 1).padStart(2, '0')}*`) + (i % 4 === 3 ? '\n' : '  ')).join('').trim()
const memoria = {
    regras: () => '🧠 *JOGO DA MEMÓRIA*\n1 a 4 jogadores, 8 pares. Na sua vez digite duas casas, ex.: *3 11*. Acertou o par, joga de novo.',
    iniciar(sala) {
        const figs = embaralhar(FIGURAS).slice(0, 8)
        const e = { cartas: embaralhar([...figs, ...figs]), achadas: new Set(), turno: 0, pontos: Object.fromEntries(sala.jogadores.map((j) => [j, 0])), jogadas: 0 }
        sala.estadoJogo = e
        return [msg(`🧠 *MEMÓRIA!*\n\n${grade(e)}\n\n🎯 Vez de ${tag(sala.jogadores[0])}: digite duas casas (ex.: 3 11)`, sala.jogadores)]
    },
    mensagem(sala, quem, texto) {
        const e = sala.estadoJogo
        const m = String(texto).trim().match(/^(\d{1,2})[\s,-]+(\d{1,2})$/)
        if (!m || sala.jogadores[e.turno] !== quem) return null
        const [a, b] = [Number(m[1]) - 1, Number(m[2]) - 1]
        if (a === b || [a, b].some((i) => i < 0 || i > 15 || e.achadas.has(i))) return { msgs: [msg(`${tag(quem)}, escolha duas casas diferentes e ainda fechadas.`, [quem])] }
        e.jogadas++
        const par = e.cartas[a] === e.cartas[b]
        const vista = grade(e, [a, b])
        if (par) { e.achadas.add(a); e.achadas.add(b); e.pontos[quem]++ } else e.turno = (e.turno + 1) % sala.jogadores.length
        if (e.achadas.size === 16) {
            const r = fimPorPontos(sala, e.pontos, `TODOS OS PARES em ${e.jogadas} jogadas`)
            if (sala.jogadores.length === 1) r.res = todos(sala.jogadores, 'v')
            return r
        }
        return { msgs: [msg(`${vista}\n\n${par ? '✅ Par! Joga de novo.' : '❌ Não combinou.'}\n🎯 Vez de ${tag(sala.jogadores[e.turno])}`, sala.jogadores)] }
    }
}

// ============================================================ CORRIDA (aposta de brincadeira, sem moedas)
const CORREDORES = ['🐎', '🐢', '🐇', '🦄', '🐌']
const PISTA = 12
const corrida = {
    regras: () => '🏁 *CORRIDA MALUCA*\n1 a 8 jogadores. Depois de iniciar, cada um digita o número do corredor (1 a 5). Não vale moeda: é só pela glória.',
    iniciar(sala) {
        sala.estadoJogo = { apostas: {} }
        return [msg(`🏁 *APOSTAS ABERTAS!*\n\n${CORREDORES.map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nCada jogador digite *1 a 5*.`, sala.jogadores)]
    },
    mensagem(sala, quem, texto, sorte = rng) {
        const e = sala.estadoJogo, t = String(texto).trim()
        if (!/^[1-5]$/.test(t) || e.apostas[quem]) return null
        e.apostas[quem] = Number(t)
        const faltam = sala.jogadores.filter((j) => !e.apostas[j])
        if (faltam.length) return { msgs: [msg(`✅ ${tag(quem)} apostou no ${CORREDORES[t - 1]}. Faltam ${faltam.length}.`, [quem])] }
        const pos = CORREDORES.map(() => 0)
        while (Math.max(...pos) < PISTA) pos.forEach((_, i) => { pos[i] += sorte.int(0, 3) })
        const max = Math.max(...pos)
        const campeao = sorte.pick(pos.map((p, i) => (p === max ? i : -1)).filter((i) => i >= 0))
        const pistas = pos.map((p, i) => { const k = i === campeao ? PISTA : Math.min(PISTA - 1, p); return `${i + 1} ${'▫️'.repeat(PISTA - k)}${CORREDORES[i]}${i === campeao ? ' 🏆' : ''}` })
        const certos = sala.jogadores.filter((j) => e.apostas[j] === campeao + 1)
        return {
            fim: true, res: vence(sala.jogadores, certos),
            msgs: [msg(`🏁 *RESULTADO*\n\n${pistas.join('\n')}\n\n🥇 ${CORREDORES[campeao]} venceu!\n${certos.length ? `🎉 Acertaram: ${certos.map(tag).join(', ')}` : '😅 Ninguém acertou.'}`, sala.jogadores)]
        }
    }
}

// ============================================================ MARATONA DE QUIZ e ANAGRAMA
const RODADAS = 5
const perguntaTexto = (e) => `❓ *${e.i + 1}/${RODADAS}* ${e.lista[e.i].pergunta}\n\n${e.lista[e.i].opcoes.map((o, i) => `*${'ABCD'[i]})* ${o}`).join('\n')}`
const maratona = {
    regras: () => '🏃 *MARATONA DE QUIZ*\n1 a 8 jogadores, 5 perguntas. Digite A, B, C ou D (uma tentativa por pergunta). Ponto para o primeiro que acertar.',
    iniciar(sala) {
        const e = { lista: embaralhar(carregar('quiz')).slice(0, RODADAS), i: 0, tentou: new Set(), pontos: Object.fromEntries(sala.jogadores.map((j) => [j, 0])) }
        sala.estadoJogo = e
        return [msg(`🏃 *MARATONA!*\n\n${perguntaTexto(e)}`, sala.jogadores)]
    },
    mensagem(sala, quem, texto) {
        const e = sala.estadoJogo, t = String(texto).trim().toUpperCase()
        if (!/^[ABCD]$/.test(t) || e.tentou.has(quem)) return null
        e.tentou.add(quem)
        const q = e.lista[e.i], certa = 'ABCD'.indexOf(t) === q.correta
        if (certa) e.pontos[quem]++
        else if (e.tentou.size < sala.jogadores.length) return { msgs: [msg(`❌ ${tag(quem)} errou.`, [quem])] }
        const cab = certa ? `✅ ${tag(quem)} acertou!` : `❌ Ninguém acertou: era *${'ABCD'[q.correta]}) ${q.opcoes[q.correta]}*`
        e.i++
        e.tentou = new Set()
        if (e.i >= RODADAS) { const r = fimPorPontos(sala, e.pontos, 'FIM DA MARATONA'); r.msgs.unshift(msg(cab, [quem])); return r }
        return { msgs: [msg(`${cab}\n\n${perguntaTexto(e)}`, sala.jogadores)] }
    }
}

const embaralharPalavra = (p) => { let s = p; for (let i = 0; i < 20 && s === p; i++) s = embaralhar([...p]).join(''); return s }
const palavraTexto = (e) => `🔀 *${e.i + 1}/${RODADAS}* (${e.lista[e.i].c})\n\n*${e.lista[e.i].mistura.split('').join(' ')}*\n\nDigite a palavra!`
const anagrama = {
    regras: () => '🔀 *ANAGRAMA*\n1 a 8 jogadores, 5 palavras embaralhadas. Quem escrever certo primeiro leva o ponto. Digite *pular* para trocar.',
    iniciar(sala) {
        const banco = Object.entries(carregar('forca')).flatMap(([c, l]) => l.map((p) => ({ c, p })))
        const lista = embaralhar(banco).slice(0, RODADAS).map((x) => ({ ...x, mistura: embaralharPalavra(x.p) }))
        const e = { lista, i: 0, pontos: Object.fromEntries(sala.jogadores.map((j) => [j, 0])) }
        sala.estadoJogo = e
        return [msg(palavraTexto(e), sala.jogadores)]
    },
    mensagem(sala, quem, texto) {
        const e = sala.estadoJogo, t = normalizar(texto), atual = e.lista[e.i]
        const pular = t === 'pular'
        if (!pular && t !== normalizar(atual.p)) return null     // conversa normal não conta como erro
        const cab = pular ? `⏭️ Era *${atual.p}*` : `✅ ${tag(quem)} acertou: *${atual.p}*`
        if (!pular) e.pontos[quem]++
        e.i++
        if (e.i >= RODADAS) { const r = fimPorPontos(sala, e.pontos, 'FIM DO ANAGRAMA'); r.msgs.unshift(msg(cab, [quem])); return r }
        return { msgs: [msg(`${cab}\n\n${palavraTexto(e)}`, sala.jogadores)] }
    }
}

// ============================================================ IMPOSTOR
const impostor = {
    regras: () => '🕵️ *IMPOSTOR*\n3 a 10 jogadores. Cada um recebe a palavra secreta no privado, menos o impostor. Conversem dando pistas e depois cada um digita o NÚMERO de quem acha que é o impostor.',
    iniciar(sala) {
        const banco = Object.entries(carregar('forca')).flatMap(([c, l]) => l.map((p) => ({ c, p })))
        const item = rng.pick(banco)
        const e = { ...item, impostor: rng.pick(sala.jogadores), votos: {} }
        sala.estadoJogo = e
        const lista = sala.jogadores.map((j, i) => `${i + 1}. ${tag(j)}`).join('\n')
        return [
            ...sala.jogadores.map((j) => msg(j === e.impostor ? `🕵️ Você é o *IMPOSTOR*!\nCategoria: ${e.c}. Disfarce!` : `🤫 A palavra secreta é *${e.p}* (${e.c}).`, [], j)),
            msg(`🕵️ *IMPOSTOR COMEÇOU!*\nCategoria: *${e.c}*. Olhem o privado.\n\n${lista}\n\nCada um dá uma pista no grupo. Depois, votem digitando o número.\n_Não recebeu? Mande um oi no privado do bot, feche e abra outra sala._`, sala.jogadores)
        ]
    },
    mensagem(sala, quem, texto) {
        const e = sala.estadoJogo, t = String(texto).trim()
        if (!/^\d{1,2}$/.test(t)) return null
        const alvo = sala.jogadores[Number(t) - 1]
        if (!alvo) return null
        if (alvo === quem) return { msgs: [msg(`${tag(quem)}, não vale votar em você.`, [quem])] }
        e.votos[quem] = alvo
        const faltam = sala.jogadores.length - Object.keys(e.votos).length
        if (faltam) return { msgs: [msg(`🗳️ ${tag(quem)} votou. Faltam ${faltam}.`, [quem])] }
        const conta = {}
        for (const v of Object.values(e.votos)) conta[v] = (conta[v] || 0) + 1
        const max = Math.max(...Object.values(conta))
        const acusados = Object.keys(conta).filter((j) => conta[j] === max)
        const pego = acusados.length === 1 && acusados[0] === e.impostor
        return {
            fim: true,
            res: vence(sala.jogadores, pego ? sala.jogadores.filter((j) => j !== e.impostor) : [e.impostor]),
            msgs: [msg(`${pego ? '🎉 *PEGARAM O IMPOSTOR!*' : '😈 *O IMPOSTOR ESCAPOU!*'}\nEra ${tag(e.impostor)}. Palavra: *${e.p}*`, sala.jogadores)]
        }
    }
}

motor.registrar('velha', { nome: 'Jogo da Velha', min: 1, max: 2 })
motor.registrar('memoria', { nome: 'Jogo da Memória', min: 1, max: 4 })
motor.registrar('corrida', { nome: 'Corrida Maluca', min: 1, max: 8 })
motor.registrar('maratona', { nome: 'Maratona de Quiz', min: 1, max: 8 })
motor.registrar('anagrama', { nome: 'Anagrama', min: 1, max: 8 })
motor.registrar('impostor', { nome: 'Impostor', min: 3, max: 10 })

const JOGOS = { velha, memoria, corrida, maratona, anagrama, impostor }
const ROTAS = { velha: 'velha', jogodavelha: 'velha', memoria: 'memoria', corrida: 'corrida', maratona: 'maratona', anagrama: 'anagrama', impostor: 'impostor' }

module.exports = { JOGOS, ROTAS, _interno: { ganhou, jogadaBotVelha } }
