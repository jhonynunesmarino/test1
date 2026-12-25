// ============================================================
// 😂 BRINCADEIRAS — regras puras (sem WhatsApp)
// ------------------------------------------------------------
// - sorteios sem repetir o último item do mesmo chat
// - Quiz (1 pergunta por grupo, 1 tentativa por pessoa, expira em 60 s)
// - Adivinhe quem (dicas progressivas, expira em 3 min)
// O conteúdo vem de src/data/*.json (fácil de expandir).
// O estado fica em memória: são rodadas curtas e descartáveis.
// ============================================================
const { carregar } = require('./conteudo')
const { rng: rngPadrao } = require('./aleatorio')
const { normalizar } = require('./util')

const TEMPO_QUIZ = 60 * 1000
const TEMPO_ADIVINHE = 3 * 60 * 1000
const LETRAS = ['A', 'B', 'C', 'D']

// ---------------------------------------------------------------
// sorteio sem repetir seguidamente (por chat + lista)
// ---------------------------------------------------------------
const ultimos = new Map()
function sortearSemRepetir(chat, nome, lista, rng = rngPadrao) {
    if (!lista.length) return undefined
    const chave = `${chat}|${nome}`
    let idx = rng.int(0, lista.length - 1)
    if (lista.length > 1 && idx === ultimos.get(chave)) idx = (idx + 1) % lista.length
    ultimos.set(chave, idx)
    if (ultimos.size > 2000) ultimos.clear()
    return lista[idx]
}

// ---------------------------------------------------------------
// QUIZ
// ---------------------------------------------------------------
const quizzes = new Map() // chat -> estado

function iniciarQuiz(chat, rng = rngPadrao, agora = Date.now()) {
    const atual = quizzes.get(chat)
    if (atual && agora < atual.expira) return { ok: false, erro: 'Já existe uma pergunta aberta aqui. Responda com a letra!', quiz: atual }

    const q = sortearSemRepetir(chat, 'quiz', carregar('quiz'), rng)
    // embaralha as opções (Fisher-Yates com o rng) sem perder qual é a correta
    const ordem = q.opcoes.map((_, i) => i)
    for (let i = ordem.length - 1; i > 0; i--) {
        const j = rng.int(0, i)
        ;[ordem[i], ordem[j]] = [ordem[j], ordem[i]]
    }
    const quiz = {
        pergunta: q.pergunta,
        categoria: q.categoria,
        opcoes: ordem.map((i) => q.opcoes[i]),
        correta: ordem.indexOf(q.correta),
        expira: agora + TEMPO_QUIZ,
        tentaram: new Set()
    }
    quizzes.set(chat, quiz)
    return { ok: true, quiz }
}

function textoQuiz(quiz) {
    return `🧠 *QUIZ* — ${quiz.categoria}\n\n${quiz.pergunta}\n\n` +
        quiz.opcoes.map((o, i) => `*${LETRAS[i]})* ${o}`).join('\n')
}

// Responde com letra (A-D) ou número (1-4). Cada pessoa tem UMA tentativa.
function responderQuiz(chat, id, texto, agora = Date.now()) {
    const quiz = quizzes.get(chat)
    if (!quiz || agora >= quiz.expira) {
        quizzes.delete(chat)
        return { ok: false, erro: 'Não há pergunta aberta. Use *quiz* para começar.' }
    }
    const t = String(texto || '').trim().toUpperCase()
    let idx = LETRAS.indexOf(t)
    if (idx < 0 && /^[1-4]$/.test(t)) idx = Number(t) - 1
    if (idx < 0 || idx >= quiz.opcoes.length) return { ok: false, erro: 'Responda com A, B, C ou D.' }
    if (quiz.tentaram.has(id)) return { ok: false, erro: 'Você já respondeu esta pergunta.' }
    quiz.tentaram.add(id)
    if (idx === quiz.correta) {
        quizzes.delete(chat)               // encerra ANTES de premiar: ninguém ganha duas vezes
        return { ok: true, certa: true, resposta: `${LETRAS[quiz.correta]}) ${quiz.opcoes[quiz.correta]}` }
    }
    return { ok: true, certa: false }
}

// ---------------------------------------------------------------
// ADIVINHE QUEM ("quem sou eu?")
// ---------------------------------------------------------------
const adivinhes = new Map()

function iniciarAdivinhe(chat, rng = rngPadrao, agora = Date.now()) {
    const atual = adivinhes.get(chat)
    if (atual && agora < atual.expira) return { ok: false, erro: 'Já tem uma rodada aberta. Use *chute palavra* ou *dica*.', jogo: atual }
    const item = sortearSemRepetir(chat, 'adivinhe', carregar('adivinhe'), rng)
    const jogo = { item, dicas: 1, expira: agora + TEMPO_ADIVINHE, erros: {} }
    adivinhes.set(chat, jogo)
    return { ok: true, jogo }
}

const textoAdivinhe = (jogo) =>
    `🕵️ *ADIVINHE QUEM SOU EU* (${jogo.item.categoria})\n\n` +
    jogo.item.dicas.slice(0, jogo.dicas).map((d, i) => `💡 Dica ${i + 1}: ${d}`).join('\n') +
    `\n\n✍️ Responda com *chute sua resposta* · ➕ *dica* para mais uma pista`

function pedirDica(chat, agora = Date.now()) {
    const jogo = adivinhes.get(chat)
    if (!jogo || agora >= jogo.expira) { adivinhes.delete(chat); return { ok: false, erro: 'Não há rodada aberta. Use *adivinhequem*.' } }
    if (jogo.dicas >= jogo.item.dicas.length) return { ok: false, erro: 'Todas as dicas já foram reveladas!', jogo }
    jogo.dicas++
    return { ok: true, jogo }
}

function chutar(chat, id, texto, agora = Date.now()) {
    const jogo = adivinhes.get(chat)
    if (!jogo || agora >= jogo.expira) { adivinhes.delete(chat); return { ok: false, erro: 'Não há rodada aberta. Use *adivinhequem*.' } }
    const t = normalizar(texto)
    if (!t) return { ok: false, erro: 'Escreva o seu palpite. Ex.: *chute elefante*' }
    if ((jogo.erros[id] || 0) >= 3) return { ok: false, erro: 'Você já gastou seus 3 palpites desta rodada.' }
    const certas = [jogo.item.resposta, ...(jogo.item.aceitas || [])].map(normalizar)
    if (certas.includes(t)) {
        adivinhes.delete(chat)             // encerra antes de premiar
        return { ok: true, certa: true, resposta: jogo.item.resposta }
    }
    jogo.erros[id] = (jogo.erros[id] || 0) + 1
    return { ok: true, certa: false, restantes: 3 - jogo.erros[id] }
}

// Encerra a rodada sem vencedor (admin) — devolve a resposta
function revelarAdivinhe(chat) {
    const jogo = adivinhes.get(chat)
    if (!jogo) return null
    adivinhes.delete(chat)
    return jogo.item.resposta
}

function _resetar() { quizzes.clear(); adivinhes.clear(); ultimos.clear() }

module.exports = {
    sortearSemRepetir, iniciarQuiz, textoQuiz, responderQuiz,
    iniciarAdivinhe, textoAdivinhe, pedirDica, chutar, revelarAdivinhe, _resetar,
    TEMPO_QUIZ, TEMPO_ADIVINHE
}
