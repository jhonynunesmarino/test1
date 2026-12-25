/**
 * MINIJOGOS — jogos de sala (aproveitados do ZIP "minijogos-1", logica preservada)
 * ----------------------------------------------------------------------------
 *   #ppt       Pedra, papel e tesoura  -> contra o bot (sem sala) ou duelo com outra pessoa
 *   #forca     Forca                    -> 1 a 5 jogadores (1 = contra o bot)
 *   #adivinha  Adivinha o numero        -> 1 a 5 jogadores (1 = contra o bot)
 *   #ligue4    Ligue 4                  -> 1 a 2 jogadores (1 = contra o bot)
 *   #21        21 / Blackjack           -> 1 a 5 jogadores contra a mesa (o bot)
 *   #batalha   Batalha naval            -> 1 a 2 jogadores (1 = contra o bot)
 *
 * Fluxo das salas: #jogo (abre) · entrar · iniciar · sair · fechar.
 * Durante a partida se joga digitando direto no chat (letra, numero, coluna).
 *
 * Este arquivo NAO conhece o WhatsApp: recebe dados simples e devolve uma lista de
 * { texto, mentions, para? }. Quem envia e src/commands/minijogos/jogos.js.
 *
 * MUDANCAS EM RELACAO AO ORIGINAL (todas justificadas no relatorio):
 *  - requires apontam para os modulos reconstruidos (motor, regras, duelo-ppt...);
 *  - jogadores sao senderId (digitos) e "BOT" e o adversario automatico;
 *  - cada fim de partida devolve `res` = { id: 'v'|'d'|'e' } para o ranking;
 *  - banco de palavras da Forca movido para src/data/forca.json;
 *  - removido o envio de imagem/figurinha das cartas (cartas.js nao veio no ZIP):
 *    o 21 usa as cartas em texto, que ja era o fallback original.
 */

const jogos = require('./motor.js')
const duelo = require('./duelo-ppt.js')
const regras = require('./regras.js')
const similaridade = require('./similaridade.js')
const ranking = require('./ranking.js')
const { carregar } = require('../conteudo')

const BOT = 'BOT'

// ----------------------------------------------------------------------------
// utilidades
// ----------------------------------------------------------------------------
const norm = (s) =>
  String(s == null ? '' : s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\uFE0F/g, '')
    .toLowerCase()
    .trim()

const tag = (jid) => (jid === BOT ? '🤖 Bot' : '@' + String(jid).split('@')[0])
const msg = (texto, mencoes = []) => ({
  texto,
  mentions: [...new Set(mencoes)].filter((j) => j && j !== BOT)
})
const sortearDe = (lista) => lista[Math.floor(Math.random() * lista.length)]
const listaTags = (jids) => jids.map(tag).join(', ')

// Resultado por jogador para o ranking: { id: 'v'|'d'|'e' } ("BOT" e ignorado depois)
const resTodos = (jogadores, r) => Object.fromEntries(jogadores.map((j) => [j, r]))
const resVence = (jogadores, vencedor) => Object.fromEntries(jogadores.map((j) => [j, j === vencedor ? 'v' : 'd']))

jogos.registrar('forca', { nome: 'Forca', min: 1, max: 5 })
jogos.registrar('adivinha', { nome: 'Adivinha o Número', min: 1, max: 5 })
jogos.registrar('ligue4', { nome: 'Ligue 4', min: 1, max: 2 })
jogos.registrar('vinteum', { nome: '21 (Blackjack)', min: 1, max: 5 })
jogos.registrar('batalha', { nome: 'Batalha Naval', min: 1, max: 2 })

// ============================================================================
// PEDRA, PAPEL E TESOURA  (1 jogador x Bot)
// ============================================================================
const PPT_EMOJI = { pedra: '✊', papel: '✋', tesoura: '✌️' }
const PPT_ALIAS = {
  pedra: 'pedra', '✊': 'pedra',
  papel: 'papel', '✋': 'papel', '🤚': 'papel',
  tesoura: 'tesoura', '✌': 'tesoura'
}
const PPT_VENCE = { pedra: 'tesoura', papel: 'pedra', tesoura: 'papel' } // chave vence valor
const pptPlacar = new Map() // `${grupo}|${jid}` -> { v, e, d, bot: [últimas jogadas da yoru] }

const pptComando = (ctx) => {
  const { grupo, sender, args, prefix } = ctx
  const chave = `${grupo}|${sender}`
  const p = pptPlacar.get(chave) || { v: 0, e: 0, d: 0, bot: [] }
  const entrada = norm(args[0] || '')

  // Duelo entre dois jogadores (jogada escondida no privado): marcou alguém ou usou um subcomando de duelo.
  if (['aceitar', 'recusar', 'cancelar', 'desafiar', 'duelo'].includes(entrada) || (ctx.mencionados && ctx.mencionados.length)) {
    return duelo.comando(entrada, ctx)
  }

  if (entrada === 'zerar') {
    pptPlacar.delete(chave)
    return [msg(`🔄 ${tag(sender)}, seu placar de pedra, papel e tesoura foi zerado.`, [sender])]
  }

  const escolha = PPT_ALIAS[entrada]
  if (!escolha) {
    return [
      msg(
        `✊✋✌️ *PEDRA, PAPEL E TESOURA*\n\n` +
          `Joga contra mim: *${prefix}ppt pedra*, *${prefix}ppt papel* ou *${prefix}ppt tesoura*.\n` +
          `Também vale mandar o emoji. Pra zerar o placar: *${prefix}ppt zerar*.\n` +
          `⚔️ Pra duelar com outra pessoa: *${prefix}ppt @fulano* (a jogada é escondida no privado).\n\n` +
          `🏅 Seu placar: ${p.v}V ${p.e}E ${p.d}D`
      )
    ]
  }

  // A Bot sorteia, mas nunca faz a mesma jogada 3 vezes seguidas (pra não ficar previsível nem enjoativo).
  let opcoes = Object.keys(PPT_EMOJI)
  const [a, b] = p.bot.slice(-2)
  if (a && a === b) opcoes = opcoes.filter((o) => o !== a)
  const bot = sortearDe(opcoes)
  p.bot.push(bot)
  if (p.bot.length > 5) p.bot.shift()

  let resultado
  if (escolha === bot) {
    p.e++
    resultado = '🤝 Empate!'
  } else if (PPT_VENCE[escolha] === bot) {
    p.v++
    resultado = '🏆 Você ganhou!'
  } else {
    p.d++
    resultado = '😈 Eu ganhei!'
  }
  pptPlacar.set(chave, p)
  ranking.registrarSala('ppt', { [sender]: escolha === bot ? 'e' : PPT_VENCE[escolha] === bot ? 'v' : 'd' })

  return [
    msg(
      `${tag(sender)}\n` +
        `Você: ${PPT_EMOJI[escolha]} ${escolha}\n` +
        `Eu: ${PPT_EMOJI[bot]} ${bot}\n\n` +
        `${resultado}\n🏅 Placar: ${p.v}V ${p.e}E ${p.d}D`,
      [sender]
    )
  ]
}

// ============================================================================
// FORCA  (1 a 5 jogadores)
// ============================================================================
// Banco de palavras em src/data/forca.json: { "Categoria": ["PALAVRA", ...] }
const FORCA_BANCO = Object.entries(carregar('forca')).flatMap(([c, lista]) => lista.map((p) => ({ p, c })))

const VIDAS_FORCA = 6
const forcaPalavra = (e) => e.palavra.split('').map((l) => (e.acertos.includes(l) ? l : '_')).join(' ')
const forcaCompleta = (e) => e.palavra.split('').every((l) => e.acertos.includes(l))
const coracoes = (v) => '❤️'.repeat(v) + '🖤'.repeat(VIDAS_FORCA - v)

const forcaQuadro = (sala, e) => {
  const vez = sala.jogadores.length > 1 ? `\n🎯 Vez de ${tag(sala.jogadores[e.turno])}` : ''
  return (
    `🪢 *FORCA* — ${e.categoria}\n\n${forcaPalavra(e)}\n\n${coracoes(e.vidas)}\n` +
    `❌ Erradas: ${e.erros.join(' ') || '—'}${vez}`
  )
}

const rankingPontos = (sala, e) => {
  if (sala.jogadores.length < 2) return ''
  const linhas = [...sala.jogadores]
    .sort((a, b) => e.pontos[b] - e.pontos[a])
    .map((j, i) => `${['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]} ${tag(j)} — ${e.pontos[j]} pts`)
  return `\n\n🏁 *Placar*\n${linhas.join('\n')}`
}

const forca = {
  iniciar(sala, grupo) {
    const item = jogos.sortear(grupo, 'forca', FORCA_BANCO)
    const e = { palavra: item.p, categoria: item.c, acertos: [], erros: [], vidas: VIDAS_FORCA, turno: 0, pontos: {} }
    sala.jogadores.forEach((j) => (e.pontos[j] = 0))
    sala.estadoJogo = e
    const modo =
      sala.jogadores.length === 1
        ? 'Você contra o bot!'
        : `${sala.jogadores.length} jogadores, cada um na sua vez (quem acerta joga de novo).`
    return [
      msg(
        `🎮 *FORCA COMEÇOU!* ${modo}\nDigite uma *letra* (ou a palavra inteira) pra chutar.\n\n${forcaQuadro(sala, e)}`,
        sala.jogadores
      )
    ]
  },

  mensagem(sala, sender, texto) {
    const e = sala.estadoJogo
    const t = norm(texto).toUpperCase()
    if (!/^[A-Z]+$/.test(t)) return null
    const ehLetra = t.length === 1
    const ehPalpite = t.length > 1 && t.length === e.palavra.length
    if (!ehLetra && !ehPalpite) return null
    if (sala.jogadores.length > 1 && sala.jogadores[e.turno] !== sender) return null

    const passaVez = () => (e.turno = (e.turno + 1) % sala.jogadores.length)
    const derrota = () => ({
      fim: true,
      res: resTodos(sala.jogadores, 'd'),
      msgs: [msg(`💀 *Acabaram as vidas!* A palavra era *${e.palavra}*.${rankingPontos(sala, e)}`, sala.jogadores)]
    })
    const vitoria = (quem, extra) => {
      e.acertos = [...new Set(e.palavra.split(''))]
      return {
        fim: true,
        res: resVence(sala.jogadores, quem),
        msgs: [msg(`🏆 ${tag(quem)} ${extra}\nA palavra era *${e.palavra}*!${rankingPontos(sala, e)}`, sala.jogadores)]
      }
    }

    if (ehLetra) {
      if (e.acertos.includes(t) || e.erros.includes(t))
        return { msgs: [msg(`${tag(sender)}, a letra *${t}* já foi. Escolhe outra!`, [sender])] }

      if (e.palavra.includes(t)) {
        e.acertos.push(t)
        e.pontos[sender] += e.palavra.split('').filter((l) => l === t).length
        if (forcaCompleta(e)) return vitoria(sender, 'completou a palavra!')
        return { msgs: [msg(`✅ Tem *${t}*!\n\n${forcaQuadro(sala, e)}`, sala.jogadores)] }
      }

      e.erros.push(t)
      e.vidas--
      if (e.vidas <= 0) return derrota()
      passaVez()
      return { msgs: [msg(`❌ Não tem *${t}*.\n\n${forcaQuadro(sala, e)}`, sala.jogadores)] }
    }

    // palpite da palavra inteira
    if (t === e.palavra) {
      const faltando = e.palavra.split('').filter((l) => !e.acertos.includes(l)).length
      e.pontos[sender] += faltando + 3
      return vitoria(sender, 'acertou a palavra inteira de primeira!')
    }
    e.vidas--
    if (e.vidas <= 0) return derrota()
    passaVez()
    return { msgs: [msg(`❌ *${t}* não é a palavra.\n\n${forcaQuadro(sala, e)}`, sala.jogadores)] }
  }
}

// ============================================================================
// ADIVINHA O NÚMERO  (1 a 5 jogadores)
// ============================================================================
const ultimoSegredo = new Map() // grupo -> último número sorteado (não repete em seguida)

const adivinhaProximo = (sala, e) => {
  for (let i = 1; i <= sala.jogadores.length; i++) {
    const idx = (e.turno + i) % sala.jogadores.length
    if ((e.tent[sala.jogadores[idx]] || 0) < e.max) {
      e.turno = idx
      return true
    }
  }
  return false // todo mundo gastou as tentativas
}

const adivinha = {
  iniciar(sala, grupo) {
    let segredo
    do {
      segredo = 1 + Math.floor(Math.random() * 100)
    } while (segredo === ultimoSegredo.get(grupo))
    ultimoSegredo.set(grupo, segredo)

    const solo = sala.jogadores.length === 1
    const e = { segredo, lo: 1, hi: 100, max: solo ? 8 : 6, tent: {}, chutados: [], turno: 0 }
    sala.jogadores.forEach((j) => (e.tent[j] = 0))
    sala.estadoJogo = e
    const vez = solo ? '' : `\n🎯 Começa: ${tag(sala.jogadores[0])}`
    return [
      msg(
        `🎮 *ADIVINHA O NÚMERO COMEÇOU!*\nPensei num número de *1 a 100*. ` +
          `${solo ? `Você tem ${e.max} tentativas.` : `Cada um tem ${e.max} tentativas, um de cada vez.`}\n` +
          `Digite o número direto no grupo.${vez}`,
        sala.jogadores
      )
    ]
  },

  mensagem(sala, sender, texto) {
    const e = sala.estadoJogo
    const t = String(texto).trim()
    if (!/^\d{1,3}$/.test(t)) return null
    if (sala.jogadores.length > 1 && sala.jogadores[e.turno] !== sender) return null

    const n = parseInt(t, 10)
    if (n < 1 || n > 100) return { msgs: [msg(`${tag(sender)}, o número é de 1 a 100.`, [sender])] }
    if (e.chutados.includes(n)) return { msgs: [msg(`${tag(sender)}, o *${n}* já foi chutado. Tenta outro!`, [sender])] }

    e.chutados.push(n)
    e.tent[sender]++

    if (n === e.segredo) {
      return {
        fim: true,
        res: resVence(sala.jogadores, sender),
        msgs: [msg(`🏆 ${tag(sender)} acertou! Era *${e.segredo}*, em ${e.chutados.length} chute(s).`, sala.jogadores)]
      }
    }

    if (n < e.segredo) e.lo = Math.max(e.lo, n + 1)
    else e.hi = Math.min(e.hi, n - 1)

    const dif = Math.abs(n - e.segredo)
    const clima = dif <= 3 ? '🔥 Pegando fogo!' : dif <= 10 ? '♨️ Quente' : dif <= 25 ? '🌤 Morno' : '🧊 Frio'
    const dica = n < e.segredo ? `📈 Maior que *${n}*` : `📉 Menor que *${n}*`
    const restam = e.max - e.tent[sender]

    if (!adivinhaProximo(sala, e)) {
      return {
        fim: true,
        res: resTodos(sala.jogadores, 'd'),
        msgs: [msg(`${dica}\n\n💀 Acabaram as tentativas! O número era *${e.segredo}*.`, sala.jogadores)]
      }
    }

    const solo = sala.jogadores.length === 1
    const resto = solo
      ? `Tentativas restantes: *${restam}*`
      : `${tag(sender)} ainda tem *${restam}*.\n🎯 Vez de ${tag(sala.jogadores[e.turno])}`
    return { msgs: [msg(`${dica} — ${clima}\n📍 Está entre *${e.lo}* e *${e.hi}*\n${resto}`, sala.jogadores)] }
  }
}

// ============================================================================
// LIGUE 4  (1 jogador x Bot, ou 2 jogadores)
// ============================================================================
const LIN = 6
const COL = 7
const EMO4 = { 0: '⚪', 1: '🔴', 2: '🟡' }

const novoTab = () => Array.from({ length: LIN }, () => Array(COL).fill(0))
const soltar = (tab, col, p) => {
  for (let r = LIN - 1; r >= 0; r--) {
    if (tab[r][col] === 0) {
      tab[r][col] = p
      return r
    }
  }
  return -1
}
const venceu = (tab, p) => {
  for (let r = 0; r < LIN; r++)
    for (let c = 0; c < COL; c++) {
      if (tab[r][c] !== p) continue
      if (c + 3 < COL && tab[r][c + 1] === p && tab[r][c + 2] === p && tab[r][c + 3] === p) return true
      if (r + 3 < LIN && tab[r + 1][c] === p && tab[r + 2][c] === p && tab[r + 3][c] === p) return true
      if (r + 3 < LIN && c + 3 < COL && tab[r + 1][c + 1] === p && tab[r + 2][c + 2] === p && tab[r + 3][c + 3] === p) return true
      if (r + 3 < LIN && c - 3 >= 0 && tab[r + 1][c - 1] === p && tab[r + 2][c - 2] === p && tab[r + 3][c - 3] === p) return true
    }
  return false
}
const tabCheio = (tab) => tab[0].every((x) => x !== 0)
const colunasValidas = (tab) => [3, 2, 4, 1, 5, 0, 6].filter((c) => tab[0][c] === 0)

const pontuarJanela = (janela, p) => {
  const q = p === 1 ? 2 : 1
  const meus = janela.filter((x) => x === p).length
  const deles = janela.filter((x) => x === q).length
  const livres = janela.filter((x) => x === 0).length
  if (meus === 3 && livres === 1) return 5
  if (meus === 2 && livres === 2) return 2
  if (deles === 3 && livres === 1) return -4
  return 0
}
const avaliarTab = (tab, p) => {
  let s = 0
  for (let r = 0; r < LIN; r++) if (tab[r][3] === p) s += 3
  for (let r = 0; r < LIN; r++)
    for (let c = 0; c < COL; c++) {
      if (c + 3 < COL) s += pontuarJanela([tab[r][c], tab[r][c + 1], tab[r][c + 2], tab[r][c + 3]], p)
      if (r + 3 < LIN) s += pontuarJanela([tab[r][c], tab[r + 1][c], tab[r + 2][c], tab[r + 3][c]], p)
      if (r + 3 < LIN && c + 3 < COL)
        s += pontuarJanela([tab[r][c], tab[r + 1][c + 1], tab[r + 2][c + 2], tab[r + 3][c + 3]], p)
      if (r + 3 < LIN && c - 3 >= 0)
        s += pontuarJanela([tab[r][c], tab[r + 1][c - 1], tab[r + 2][c - 2], tab[r + 3][c - 3]], p)
    }
  return s
}
const minimax = (tab, prof, alfa, beta, maximiza, bot) => {
  const humano = bot === 1 ? 2 : 1
  if (venceu(tab, bot)) return 1e6 + prof
  if (venceu(tab, humano)) return -1e6 - prof
  if (tabCheio(tab) || prof === 0) return avaliarTab(tab, bot)

  const vez = maximiza ? bot : humano
  let melhor = maximiza ? -Infinity : Infinity
  for (const c of colunasValidas(tab)) {
    const r = soltar(tab, c, vez)
    const v = minimax(tab, prof - 1, alfa, beta, !maximiza, bot)
    tab[r][c] = 0
    if (maximiza) {
      melhor = Math.max(melhor, v)
      alfa = Math.max(alfa, v)
    } else {
      melhor = Math.min(melhor, v)
      beta = Math.min(beta, v)
    }
    if (alfa >= beta) break
  }
  return melhor
}
/** Escolhe a coluna do bot. Empates são sorteados pra ela não ser sempre igual. */
const jogadaBot = (tab, bot, prof = 4) => {
  let melhorV = -Infinity
  let melhores = []
  for (const c of colunasValidas(tab)) {
    const r = soltar(tab, c, bot)
    const v = minimax(tab, prof - 1, -Infinity, Infinity, false, bot)
    tab[r][c] = 0
    if (v > melhorV) {
      melhorV = v
      melhores = [c]
    } else if (v === melhorV) melhores.push(c)
  }
  return sortearDe(melhores)
}

// Quem jogou por ultimo ganhou (se ha 4 ligados) ou deu empate (tabuleiro cheio)
const resLigue4 = (e, quem, p) => (venceu(e.tab, p) ? resVence(e.jog, quem) : resTodos(e.jog, 'e'))

const ligue4Tab = (tab) => '1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣\n' + tab.map((l) => l.map((x) => EMO4[x]).join('')).join('\n')

const ligue4 = {
  iniciar(sala) {
    const jog = sala.jogadores.length === 1 ? [sala.jogadores[0], BOT] : [sala.jogadores[0], sala.jogadores[1]]
    const e = { tab: novoTab(), jog, turno: 0 }
    sala.estadoJogo = e
    return [
      msg(
        `🎮 *LIGUE 4 COMEÇOU!*\n🔴 ${tag(jog[0])}  x  🟡 ${tag(jog[1])}\n` +
          `Digite o número da coluna (1 a 7) na sua vez.\n\n${ligue4Tab(e.tab)}\n\n🎯 Vez de ${tag(jog[0])} 🔴`,
        sala.jogadores
      )
    ]
  },

  mensagem(sala, sender, texto) {
    const e = sala.estadoJogo
    if (!/^[1-7]$/.test(String(texto).trim())) return null
    if (e.jog[e.turno] !== sender) return null

    const col = parseInt(texto, 10) - 1
    if (e.tab[0][col] !== 0) return { msgs: [msg(`${tag(sender)}, a coluna ${col + 1} está cheia. Escolhe outra!`, [sender])] }

    const fimDeJogo = (quem, p) => {
      if (venceu(e.tab, p)) return `🏆 ${tag(quem)} ganhou!`
      if (tabCheio(e.tab)) return '🤝 Deu empate, tabuleiro cheio!'
      return null
    }

    soltar(e.tab, col, e.turno + 1)
    let fim = fimDeJogo(sender, e.turno + 1)
    if (fim) return { fim: true, res: resLigue4(e, sender, e.turno + 1), msgs: [msg(`${ligue4Tab(e.tab)}\n\n${fim}`, sala.jogadores)] }
    e.turno = 1 - e.turno

    let aviso = ''
    if (e.jog[e.turno] === BOT) {
      const p = e.turno + 1
      const c = jogadaBot(e.tab, p)
      soltar(e.tab, c, p)
      aviso = `🤖 Joguei na coluna *${c + 1}*.\n`
      fim = fimDeJogo(BOT, p)
      if (fim) return { fim: true, res: resLigue4(e, BOT, p), msgs: [msg(`${aviso}${ligue4Tab(e.tab)}\n\n${fim}`, sala.jogadores)] }
      e.turno = 1 - e.turno
    }

    const quem = e.jog[e.turno]
    return {
      msgs: [msg(`${aviso}${ligue4Tab(e.tab)}\n\n🎯 Vez de ${tag(quem)} ${EMO4[e.turno + 1]}`, sala.jogadores)]
    }
  }
}

// ============================================================================
// BATALHA NAVAL  (1 jogador x Bot, ou 2 jogadores)
// Mar 8x8 (colunas A-H, linhas 1-8), 5 navios por jogador. O bot sorteia as posições:
// ninguém monta nada e ninguém vê a frota do outro (só aparece no fim).
// ============================================================================
const NAVAL_N = 8
const NAVAL_TAMANHOS = [4, 3, 3, 2, 2]
const NAVAL_COL = 'ABCDEFGH'
const NAVAL_CAB = '⬛🇦🇧🇨🇩🇪🇫🇬🇭'
const NAVAL_LIN = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣']
const NAVAL_EMO = { agua: '⬜', acerto: '💥', afundado: '🟥' }

// "B5" ou "5B" (com ou sem espaço) -> índice 0..63, ou null
const navalCoord = (texto) => {
  const t = norm(texto).replace(/[\s,.\-:]/g, '')
  let col, lin
  let m = /^([a-h])([1-8])$/.exec(t)
  if (m) { col = m[1]; lin = m[2] } else {
    m = /^([1-8])([a-h])$/.exec(t)
    if (!m) return null
    col = m[2]; lin = m[1]
  }
  return (parseInt(lin, 10) - 1) * NAVAL_N + NAVAL_COL.indexOf(col.toUpperCase())
}
const navalNome = (c) => NAVAL_COL[c % NAVAL_N] + (Math.floor(c / NAVAL_N) + 1)

const navalFrota = () => {
  const ocupado = new Set()
  const navios = []
  for (const tam of NAVAL_TAMANHOS) {
    for (let tent = 0; tent < 500; tent++) {
      const horiz = Math.random() < 0.5
      const r = Math.floor(Math.random() * (horiz ? NAVAL_N : NAVAL_N - tam + 1))
      const c = Math.floor(Math.random() * (horiz ? NAVAL_N - tam + 1 : NAVAL_N))
      const cels = Array.from({ length: tam }, (_, i) => (horiz ? r * NAVAL_N + c + i : (r + i) * NAVAL_N + c))
      if (cels.some((x) => ocupado.has(x))) continue
      cels.forEach((x) => ocupado.add(x))
      navios.push({ tam, cels })
      break
    }
  }
  return navios.length === NAVAL_TAMANHOS.length ? navios : navalFrota()
}

// Dispara no mar do jogador `alvo` (índice 0/1). Devolve { res: 'agua'|'acerto'|'afundou', navio }.
const navalAtira = (e, alvo, cel) => {
  const tiros = e.tiros[alvo]
  const navio = e.frotas[alvo].find((n) => n.cels.includes(cel))
  if (!navio) { tiros.set(cel, 'agua'); return { res: 'agua' } }
  tiros.set(cel, 'acerto')
  if (navio.cels.every((x) => tiros.has(x))) {
    navio.cels.forEach((x) => tiros.set(x, 'afundado'))
    return { res: 'afundou', navio }
  }
  return { res: 'acerto', navio }
}
const navalAcabou = (e, alvo) => e.frotas[alvo].every((n) => n.cels.every((x) => e.tiros[alvo].has(x)))

const navalTxt = (r) =>
  r.res === 'agua' ? '🌊 *água*' : r.res === 'acerto' ? '💥 *acertou um navio!*' : `🔥 *afundou* um navio de ${r.navio.tam} casas!`

// O que o atacante enxerga do mar do `alvo`
const navalMar = (e, alvo) => {
  const t = e.tiros[alvo]
  let s = NAVAL_CAB
  for (let r = 0; r < NAVAL_N; r++) {
    s += '\n' + NAVAL_LIN[r]
    for (let c = 0; c < NAVAL_N; c++) s += NAVAL_EMO[t.get(r * NAVAL_N + c)] || '🟦'
  }
  return s
}
// Frota inteira (só no fim do jogo)
const navalRevelar = (e, i) => {
  const navio = new Set(e.frotas[i].flatMap((n) => n.cels))
  const t = e.tiros[i]
  let s = NAVAL_CAB
  for (let r = 0; r < NAVAL_N; r++) {
    s += '\n' + NAVAL_LIN[r]
    for (let c = 0; c < NAVAL_N; c++) {
      const x = r * NAVAL_N + c
      s += NAVAL_EMO[t.get(x)] || (navio.has(x) ? '🚢' : '🟦')
    }
  }
  return s
}

// Bot: ataca ao redor dos acertos e continua a linha do navio; sem pistas, joga em xadrez.
const navalJogadaBot = (e, alvo) => {
  const t = e.tiros[alvo]
  const pos = (r, k) => (r >= 0 && r < NAVAL_N && k >= 0 && k < NAVAL_N ? r * NAVAL_N + k : -1)
  const livres = []
  for (let c = 0; c < NAVAL_N * NAVAL_N; c++) if (!t.has(c)) livres.push(c)
  const acertos = [...t.entries()].filter(([, v]) => v === 'acerto').map(([c]) => c)
  if (acertos.length) {
    const A = new Set(acertos)
    const linha = []
    for (const c of acertos) {
      const r = Math.floor(c / NAVAL_N), k = c % NAVAL_N
      for (const [dr, dk] of [[0, 1], [1, 0]]) {
        if (!A.has(pos(r + dr, k + dk))) continue
        let r1 = r, k1 = k
        while (A.has(pos(r1 - dr, k1 - dk))) { r1 -= dr; k1 -= dk }
        let r2 = r + dr, k2 = k + dk
        while (A.has(pos(r2 + dr, k2 + dk))) { r2 += dr; k2 += dk }
        linha.push(pos(r1 - dr, k1 - dk), pos(r2 + dr, k2 + dk))
      }
    }
    const naLinha = linha.filter((c) => c >= 0 && !t.has(c))
    if (naLinha.length) return sortearDe(naLinha)
    const ao_redor = []
    for (const c of acertos) {
      const r = Math.floor(c / NAVAL_N), k = c % NAVAL_N
      for (const [dr, dk] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const p = pos(r + dr, k + dk)
        if (p >= 0 && !t.has(p)) ao_redor.push(p)
      }
    }
    if (ao_redor.length) return sortearDe(ao_redor)
  }
  const xadrez = livres.filter((c) => (Math.floor(c / NAVAL_N) + (c % NAVAL_N)) % 2 === 0)
  return sortearDe(xadrez.length ? xadrez : livres)
}

const batalha = {
  iniciar(sala) {
    const jog = sala.jogadores.length === 1 ? [sala.jogadores[0], BOT] : [sala.jogadores[0], sala.jogadores[1]]
    const e = { jog, turno: 0, frotas: [navalFrota(), navalFrota()], tiros: [new Map(), new Map()] }
    sala.estadoJogo = e
    return [
      msg(
        `🎮 *BATALHA NAVAL COMEÇOU!*\n⚓ ${tag(jog[0])}  x  ${tag(jog[1])}\n` +
          `🌊 Mar 8x8 (colunas A-H, linhas 1-8) e 5 navios para cada um, sorteados pelo bot. Ninguém vê a frota do outro.\n` +
          `Na sua vez, digite a coordenada. Ex.: *B5*\n` +
          `🟦 não atacado · ⬜ água · 💥 acertou · 🟥 afundou\n\n` +
          `🎯 Vez de ${tag(jog[0])} — ataque o mar de ${tag(jog[1])}:\n${navalMar(e, 1)}`,
        sala.jogadores
      )
    ]
  },

  mensagem(sala, sender, texto) {
    const e = sala.estadoJogo
    const cel = navalCoord(texto)
    if (cel === null) return null
    if (e.jog[e.turno] !== sender) return null
    const atq = e.turno
    const alvo = 1 - atq

    if (e.tiros[alvo].has(cel))
      return { msgs: [msg(`${tag(sender)}, você já atacou *${navalNome(cel)}*. Escolhe outra coordenada!`, [sender])] }

    const fimDeJogo = (vencedor) =>
      msg(
        `🏆 ${tag(e.jog[vencedor])} ganhou a Batalha Naval!\n\n` +
          `⚓ Frota de ${tag(e.jog[0])}:\n${navalRevelar(e, 0)}\n\n⚓ Frota de ${tag(e.jog[1])}:\n${navalRevelar(e, 1)}\n\n` +
          `🚢 navio intacto · 💥 acertado · 🟥 afundado · ⬜ água`,
        sala.jogadores
      )

    const r = navalAtira(e, alvo, cel)
    let linhas = `💣 ${tag(sender)} atacou *${navalNome(cel)}*: ${navalTxt(r)}`
    if (navalAcabou(e, alvo)) return { fim: true, res: resVence(e.jog, e.jog[atq]), msgs: [msg(linhas, sala.jogadores), fimDeJogo(atq)] }

    e.turno = alvo
    if (e.jog[e.turno] === BOT) {
      const c = navalJogadaBot(e, atq) // o bot ataca o mar do jogador (índice atq)
      const rb = navalAtira(e, atq, c)
      linhas += `\n🤖 Bot atacou *${navalNome(c)}*: ${navalTxt(rb)}`
      if (navalAcabou(e, atq)) return { fim: true, res: resVence(e.jog, e.jog[alvo]), msgs: [msg(linhas, sala.jogadores), fimDeJogo(alvo)] }
      e.turno = atq
    }

    const prox = e.turno
    return {
      msgs: [
        msg(`${linhas}\n\n🎯 Vez de ${tag(e.jog[prox])} — ataque o mar de ${tag(e.jog[1 - prox])}:\n${navalMar(e, 1 - prox)}`, sala.jogadores)
      ]
    }
  }
}

// ============================================================================
// 21 / BLACKJACK  (1 a 5 jogadores contra a mesa, que é o bot)
// ============================================================================
// Cartas em texto (nada de figurinha). O baralho é embaralhado a cada partida e
// cada carta sai uma única vez: se o baralho acabar, entra um novo SEM as cartas
// que ainda estão nas mãos, então nunca existem duas cartas iguais em jogo.
const NAIPES = ['♠️', '♥️', '♦️', '♣️']
const FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const PEDIR = ['pedir', 'carta', 'mais', 'hit', 'comprar']
const PARAR = ['parar', 'ficar', 'stand']

const idCarta = (c) => c.f + c.n
const LETRA_NAIPE = { '♠️': 'S', '♥️': 'H', '♦️': 'D', '♣️': 'C' }
const chaveCarta = (c) => c.f + LETRA_NAIPE[c.n] // ex.: 'AS', '10H'
const txtCarta = (c) => `[${c.f}${c.n}]`
const txtMao = (mao) => mao.map(txtCarta).join(' ')

const embaralhar = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
const baralhoNovo = (excluir = []) => {
  const fora = new Set(excluir.map(idCarta))
  const b = []
  for (const n of NAIPES) for (const f of FACES) if (!fora.has(f + n)) b.push({ f, n })
  return embaralhar(b)
}
const valorFace = (f) => (f === 'A' ? 11 : ['J', 'Q', 'K'].includes(f) ? 10 : parseInt(f, 10))
const somaMao = (mao) => {
  let total = 0
  let ases = 0
  for (const c of mao) {
    total += valorFace(c.f)
    if (c.f === 'A') ases++
  }
  while (total > 21 && ases > 0) {
    total -= 10
    ases--
  }
  return total
}
const ehNatural = (mao) => mao.length === 2 && somaMao(mao) === 21

const cartasEmJogo = (e) => [...Object.values(e.maos).flat(), ...e.mesa]
const comprarCarta = (e) => {
  if (e.baralho.length === 0) e.baralho = baralhoNovo(cartasEmJogo(e))
  return e.baralho.pop()
}

/**
 * Fileiras para a imagem: primeiro a mesa, depois as mãos pedidas.
 * Com revelar=false a 2ª carta da mesa vira '?' (a chave real NUNCA vai junto).
 */
const vinteumLinhas = (sala, e, { revelar = false, jogadores = sala.jogadores } = {}) => {
  const mesa = revelar ? e.mesa.map(chaveCarta) : [chaveCarta(e.mesa[0]), '?']
  return [mesa, ...[...new Set(jogadores)].map((j) => e.maos[j].map(chaveCarta))]
}

const vinteumMesa = (sala, e, revelar) => {
  const linhas = sala.jogadores.map((j) => {
    const mao = e.maos[j]
    const st = e.estado[j]
    const marca =
      st === 'estourou' ? ' 💥 estourou' : st === 'blackjack' ? ' 🃏 BLACKJACK' : st === 'parou' ? ' ✋ parou' : st === 'vinte1' ? ' 🎯 21!' : ''
    return `${tag(j)}: ${txtMao(mao)} = *${somaMao(mao)}*${marca}`
  })
  const mesa = revelar
    ? `🎩 Mesa: ${txtMao(e.mesa)} = *${somaMao(e.mesa)}*`
    : `🎩 Mesa: ${txtCarta(e.mesa[0])} [?]`
  return `${mesa}\n\n${linhas.join('\n')}`
}

/** Mesa (Bot) compra até 17 e depois paga/recolhe de cada jogador. */
const vinteumFinal = (sala, e) => {
  const disputando = sala.jogadores.some((j) => ['parou', 'vinte1'].includes(e.estado[j]))
  if (disputando) while (somaMao(e.mesa) < 17) e.mesa.push(comprarCarta(e))

  const pm = somaMao(e.mesa)
  const mesaEstourou = pm > 21
  const mesaNatural = ehNatural(e.mesa)
  const res = {}
  const linhas = sala.jogadores.map((j) => {
    const p = somaMao(e.maos[j])
    const st = e.estado[j]
    if (st === 'estourou') { res[j] = 'd'; return `💀 ${tag(j)} estourou (${p}) e perdeu` }
    if (st === 'blackjack') {
      res[j] = mesaNatural ? 'e' : 'v'
      return mesaNatural ? `🤝 ${tag(j)} empatou (os dois com blackjack)` : `🃏 ${tag(j)} fez BLACKJACK e ganhou!`
    }
    if (mesaNatural) { res[j] = 'd'; return `💀 ${tag(j)} perdeu (${p} x blackjack da mesa)` }
    if (mesaEstourou) { res[j] = 'v'; return `🏆 ${tag(j)} ganhou (${p}, a mesa estourou)` }
    if (p > pm) { res[j] = 'v'; return `🏆 ${tag(j)} ganhou (${p} x ${pm})` }
    if (p < pm) { res[j] = 'd'; return `💀 ${tag(j)} perdeu (${p} x ${pm})` }
    res[j] = 'e'
    return `🤝 ${tag(j)} empatou (${p} x ${pm})`
  })
  const resumo = mesaEstourou ? '💥 A mesa estourou!' : `A mesa parou em ${pm}.`
  return {
    ...msg(`🏁 *FIM DA RODADA*\n${vinteumMesa(sala, e, true)}\n\n${resumo}\n\n${linhas.join('\n')}`, sala.jogadores),
    res
  }
}

const vinteumProximo = (sala, e, apos) => {
  for (let i = apos + 1; i < sala.jogadores.length; i++) if (e.estado[sala.jogadores[i]] === 'jogando') return i
  return -1
}

/** Depois da distribuição: resolve naturais e decide quem joga primeiro. */
const vinteumAbrir = (sala, e) => {
  sala.jogadores.forEach((j) => (e.estado[j] = ehNatural(e.maos[j]) ? 'blackjack' : 'jogando'))
  const regras =
    `Cada um joga contra a mesa (o bot). Na sua vez digite *pedir* (mais uma carta) ou *parar*.\n` +
    `Passou de 21, estourou. A mesa compra até 17.`

  if (ehNatural(e.mesa)) {
    const fin = vinteumFinal(sala, e)
    return { fim: true, res: fin.res, msgs: [msg(`🎮 *21 (BLACKJACK)*\n🃏 A mesa abriu com *BLACKJACK*!\n\n${fin.texto}`, sala.jogadores)] }
  }
  e.turno = vinteumProximo(sala, e, -1)
  if (e.turno === -1) {
    const fin = vinteumFinal(sala, e)
    return { fim: true, res: fin.res, msgs: [msg(fin.texto, sala.jogadores)] }
  }
  return {
    msgs: [
      msg(
        `🎮 *21 (BLACKJACK) COMEÇOU!*\n${regras}\n\n${vinteumMesa(sala, e, false)}\n\n` +
          `🎯 Vez de ${tag(sala.jogadores[e.turno])} — *pedir* ou *parar*?`,
        sala.jogadores
      )
    ]
  }
}

const vinteum = {
  iniciar(sala) {
    const e = { baralho: baralhoNovo(), maos: {}, mesa: [], estado: {}, turno: -1 }
    sala.jogadores.forEach((j) => (e.maos[j] = []))
    for (let rodada = 0; rodada < 2; rodada++) {
      sala.jogadores.forEach((j) => e.maos[j].push(comprarCarta(e)))
      e.mesa.push(comprarCarta(e))
    }
    sala.estadoJogo = e
    return vinteumAbrir(sala, e)
  },

  mensagem(sala, sender, texto) {
    const e = sala.estadoJogo
    const t = norm(texto)
    const pedir = PEDIR.includes(t)
    const parar = PARAR.includes(t)
    if (!pedir && !parar) return null
    if (sala.jogadores[e.turno] !== sender) return null

    const avancar = (prefixo) => {
      const prox = vinteumProximo(sala, e, e.turno)
      if (prox === -1) {
        const fin = vinteumFinal(sala, e)
        return { fim: true, res: fin.res, msgs: [msg(`${prefixo}${fin.texto}`, sala.jogadores)] }
      }
      const quemJogou = sala.jogadores[e.turno]
      e.turno = prox
      return {
        msgs: [
          msg(
            `${prefixo}${vinteumMesa(sala, e, false)}\n\n🎯 Vez de ${tag(sala.jogadores[prox])} — *pedir* ou *parar*?`,
            sala.jogadores
          )
        ]
      }
    }

    if (parar) {
      e.estado[sender] = 'parou'
      return avancar(`✋ ${tag(sender)} parou em *${somaMao(e.maos[sender])}*.\n\n`)
    }

    e.maos[sender].push(comprarCarta(e))
    const total = somaMao(e.maos[sender])
    if (total > 21) {
      e.estado[sender] = 'estourou'
      return avancar(`🃏 ${tag(sender)} comprou ${txtCarta(e.maos[sender].at(-1))} e *estourou* com ${total}! 💥\n\n`)
    }
    if (total === 21) {
      e.estado[sender] = 'vinte1'
      return avancar(`🎯 ${tag(sender)} comprou ${txtCarta(e.maos[sender].at(-1))} e fez *21*!\n\n`)
    }
    return {
      msgs: [
        msg(
          `🃏 ${tag(sender)} comprou ${txtCarta(e.maos[sender].at(-1))}\n\n${vinteumMesa(sala, e, false)}\n\n` +
            `🎯 Continua ${tag(sender)} — *pedir* ou *parar*?`,
          sala.jogadores
        )
      ]
    }
  }
}

// ============================================================================
// SALAS: fluxo comum dos jogos de sala
// ============================================================================
const novos = require('./jogos-novos.js')
const JOGOS_SALA = { forca, adivinha, ligue4, vinteum, batalha, ...novos.JOGOS }

// Como o comando aparece pro usuário (a chave interna do jogo não pode começar com número).
const nomeCmd = (jogo) => ({ vinteum: '21' }[jogo] || jogo)

const ROTAS = {
  ppt: 'ppt', pedrapapeltesoura: 'ppt',
  forca: 'forca',
  adivinha: 'adivinha', adivinhanumero: 'adivinha',
  ligue4: 'ligue4', connect4: 'ligue4',
  21: 'vinteum', vinteum: 'vinteum', blackjack: 'vinteum',
  batalha: 'batalha', batalhanaval: 'batalha', navios: 'batalha',
  ...novos.ROTAS
}

const textoSala = (sala, prefix, cabecalho) => {
  const cfg = jogos.CATALOGO[sala.jogo]
  const cmd = prefix + nomeCmd(sala.jogo)
  const faixa = cfg.min === cfg.max ? `${cfg.max}` : `${cfg.min} a ${cfg.max}`
  return (
    `${cabecalho}\n👥 Jogadores (${sala.jogadores.length}/${cfg.max}): ${listaTags(sala.jogadores)}\n` +
    `📌 Aceita ${faixa} jogador(es).\n\n` +
    `• *${cmd} entrar* — entrar na sala\n` +
    `• *${cmd} iniciar* — o dono começa${cfg.min > 1 ? ` (mínimo ${cfg.min})` : ' (dá pra jogar sozinho)'}\n` +
    `• *${cmd} fechar* — cancelar`
  )
}

const comandoSala = (jogo, { grupo, sender, args, isAdmin, prefix }) => {
  const cfg = jogos.CATALOGO[jogo]
  const sub = norm(args[0] || '')
  const sala = jogos.obter(grupo)

  if (sala && sala.jogo !== jogo) {
    const outro = jogos.CATALOGO[sala.jogo]?.nome || sala.jogo
    return [msg(`⚠️ Já tem uma partida de *${outro}* neste grupo. Espera acabar ou fecha com *${prefix}${nomeCmd(sala.jogo)} fechar*.`)]
  }

  // Partida rolando: "!21 pedir", "!21 parar", "!ligue4 3", "!forca a", "!batalha b5" valem como jogada
  const GESTAO = ['abrir', 'criar', 'entrar', 'sair', 'iniciar', 'comecar', 'start', 'fechar', 'cancelar', 'ajuda', 'regras', 'comojogar', 'tutorial']
  if (sub !== '' && sala && sala.estado === 'em_andamento' && sala.estadoJogo && sala.jogadores.includes(sender)) {
    const vinteumParar = jogo === 'vinteum' && PARAR.includes(sub) // no 21, "parar" é jogada (não fecha a sala)
    if (!GESTAO.includes(sub) || vinteumParar) {
      const r = mensagem({ grupo, sender, texto: args.join(' ') })
      return r.length ? r : [msg(`⏳ ${tag(sender)}, não é a sua vez ou essa jogada não vale agora.`, [sender])]
    }
  }

  if (sub === 'ajuda' || sub === 'regras' || sub === 'comojogar' || sub === 'tutorial') {
    return [msg(JOGOS_SALA[jogo].regras?.(prefix) || regras.comando('comojogar', [nomeCmd(jogo)], prefix))]
  }

  if (sub === '' || sub === 'abrir' || sub === 'criar') {
    if (sala) {
      const andamento = sala.estado === 'em_andamento'
      return [
        msg(
          andamento
            ? `🎮 *${cfg.nome}* em andamento com ${listaTags(sala.jogadores)}.`
            : textoSala(sala, prefix, `🎮 *${cfg.nome}* — sala aberta`),
          sala.jogadores
        )
      ]
    }
    const r = jogos.abrir(grupo, jogo, sender)
    if (!r.ok) return [msg('❌ ' + r.erro)]
    return [
      msg(textoSala(r.sala, prefix, `🎮 *${cfg.nome.toUpperCase()}* — sala aberta por ${tag(sender)}`), [sender]),
      msg(JOGOS_SALA[jogo].regras?.(prefix) || regras.comando('comojogar', [nomeCmd(jogo)], prefix))
    ]
  }

  if (sub === 'entrar') {
    const r = jogos.entrar(grupo, sender)
    if (!r.ok) return [msg(`❌ ${tag(sender)}: ${r.erro}`, [sender])]
    return [msg(`✅ ${tag(sender)} entrou! Jogadores (${r.sala.jogadores.length}/${cfg.max}): ${listaTags(r.sala.jogadores)}`, r.sala.jogadores)]
  }

  if (sub === 'sair') {
    if (sala && sala.estado === 'em_andamento')
      return [msg(`⚠️ A partida já começou. Pra encerrar use *${prefix}${nomeCmd(jogo)} fechar*.`)]
    const r = jogos.sair(grupo, sender)
    if (!r.ok) return [msg(`❌ ${tag(sender)}: ${r.erro}`, [sender])]
    if (r.fechada) return [msg(`👋 ${tag(sender)} saiu e a sala foi fechada.`, [sender])]
    return [msg(`👋 ${tag(sender)} saiu. Dono agora: ${tag(r.sala.dono)}.`, [sender, r.sala.dono])]
  }

  if (sub === 'iniciar' || sub === 'comecar' || sub === 'start') {
    const r = jogos.iniciar(grupo, sender)
    if (!r.ok) return [msg(`❌ ${tag(sender)}: ${r.erro}`, [sender])]
    const saida = JOGOS_SALA[jogo].iniciar(r.sala, grupo)
    if (Array.isArray(saida)) return saida
    if (saida.fim) {
      ranking.registrarSala(jogo, saida.res)
      jogos.fechar(grupo)
    }
    return saida.msgs
  }

  if (sub === 'fechar' || sub === 'cancelar' || sub === 'parar') {
    if (!sala) return [msg('❌ Não tem sala aberta neste grupo.')]
    if (!(isAdmin || sala.dono === sender || sala.jogadores.includes(sender)))
      return [msg('⚠️ Só quem está na sala (ou um admin) pode fechar.')]
    jogos.fechar(grupo)
    return [msg(`🚫 Partida de *${cfg.nome}* encerrada por ${tag(sender)}.`, [sender])]
  }

  // Subcomando desconhecido: sugere o mais parecido (mesmo estilo do "comando parecido" do bot)
  const opcoes = ['entrar', 'iniciar', 'sair', 'fechar', 'ajuda']
  if (jogo === 'vinteum') opcoes.push('pedir', 'parar')
  const dig = String(args[0] || '').slice(0, 30)
  const sug = similaridade(opcoes, dig)
  const cmd = prefix + nomeCmd(jogo)
  const parecido = sug.porcentagem > 0 ? `\n🔎 *Parecido:* *${cmd} ${sug.nome}*\n📊 *Semelhança:* *${sug.porcentagem.toFixed(1)}%*` : ''
  return [
    msg(
      `❓ *Subcomando não encontrado*\n📌 *Digitado:* *${cmd} ${dig}*${parecido}\n\n` +
        `Use *${cmd}*, *entrar*, *iniciar*, *sair*, *fechar* ou *ajuda*${jogo === 'vinteum' ? ', e na partida *pedir* / *parar*' : ''}.`
    )
  ]
}

// ============================================================================
// API PÚBLICA
// ============================================================================

/** Chamado quando alguém manda um comando (ex.: !forca entrar). */
const comando = (nome, ctx) => {
  // "!pedir" / "!parar" sem o nome do jogo: valem para quem está numa partida de 21 neste grupo
  if (nome === 'pedir' || nome === 'parar') {
    try {
      const sala = jogos.obter(ctx.grupo)
      if (sala && sala.jogo === 'vinteum' && sala.estado === 'em_andamento' && sala.estadoJogo && sala.jogadores.includes(ctx.sender)) {
        const r = mensagem({ grupo: ctx.grupo, sender: ctx.sender, texto: nome })
        return r.length ? r : [msg(`⏳ ${tag(ctx.sender)}, não é a sua vez agora.`, [ctx.sender])]
      }
      return [msg(`🃏 Você não está numa partida de 21 agora. Abra uma com *${ctx.prefix || '!'}21*.`)]
    } catch (e) {
      console.log('[minijogos] erro no pedir/parar:', e.message)
      return []
    }
  }
  const jogo = ROTAS[nome]
  if (!jogo) return []
  try {
    return jogo === 'ppt' ? pptComando(ctx) : comandoSala(jogo, ctx)
  } catch (e) {
    console.log('[minijogos] erro no comando:', e.message)
    return [msg('❌ Deu erro aqui, tenta de novo.')]
  }
}

/** Chamado em TODA mensagem de texto do grupo. Só reage se tiver partida rolando e a mensagem for uma jogada. */
const mensagem = ({ grupo, sender, texto }) => {
  try {
    const sala = jogos.obter(grupo)
    if (!sala || sala.estado !== 'em_andamento' || !sala.estadoJogo) return []
    if (!sala.jogadores.includes(sender)) return []
    const jogo = JOGOS_SALA[sala.jogo]
    if (!jogo) return []
    const r = jogo.mensagem(sala, sender, texto)
    if (!r) return []
    jogos.tocar(grupo)
    if (r.fim) {
      ranking.registrarSala(sala.jogo, r.res)   // antes de fechar: ainda sabemos qual era o jogo
      jogos.fechar(grupo)
    }
    return r.msgs
  } catch (e) {
    console.log('[minijogos] erro na jogada:', e.message)
    return []
  }
}

/**
 * Chamado em mensagens do PRIVADO. Só devolve algo se quem escreveu está num duelo ativo e a
 * mensagem é uma jogada; senão devolve null e o bot segue o caminho normal (anti-PV incluso).
 */
const privado = (dados) => {
  try {
    return duelo.privado(dados)
  } catch (e) {
    console.log('[minijogos] erro no privado:', e.message)
    return null
  }
}

module.exports = {
  comando,
  mensagem,
  privado,
  COMANDOS: Object.keys(ROTAS),
  ROTAS,
  CATALOGO: jogos.CATALOGO,
  // exportados só para teste
  _interno: { FORCA_BANCO, novoTab, soltar, venceu, jogadaBot, colunasValidas, tabCheio, somaMao, ehNatural, vinteumAbrir, comprarCarta, baralhoNovo, idCarta, chaveCarta }
}
