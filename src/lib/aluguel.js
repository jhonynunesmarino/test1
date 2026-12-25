// ============================================================
// 💳 ALUGUEL — em quais grupos o bot pode ser usado, e até quando
// ------------------------------------------------------------
// Começa DESLIGADO (tudo funciona como antes). Ligado pelo dono, o bot só
// atende grupos liberados. O pagamento é conferido pelo dono (ex.: Pix), que
// libera com "#aluguel liberar". Arquivo: dados/aluguel.json
// ============================================================
const { criarStore } = require('./store')
const config = require('../../configurações/configurações.json')

const db = criarStore('aluguel', { ativo: false, preco: '', pix: '', contato: '', grupos: {} })
const DIA = 24 * 60 * 60 * 1000
const FUSO = 'America/Sao_Paulo'

const data = (ts) => new Date(ts).toLocaleDateString('pt-BR', { timeZone: FUSO })
const registro = (id) => db.data.grupos[id]
const vigente = (id, agora = Date.now()) => {
    const g = registro(id)
    return Boolean(g) && (g.ate === null || g.ate > agora)
}
const liberado = (id, agora) => !db.data.ativo || vigente(id, agora)

function situacao(id, agora = Date.now()) {
    const g = registro(id)
    if (!g) return 'sem aluguel'
    if (g.ate === null) return 'uso ilimitado'
    if (g.ate <= agora) return `vencido em ${data(g.ate)}`
    return `liberado até ${data(g.ate)} (${Math.ceil((g.ate - agora) / DIA)} dia(s))`
}

// prazo: "ilimitado" | "30" (dias, somados ao que ainda resta) | "31/01/2027" (até o fim desse dia)
function calcularPrazo(texto, atual, agora = Date.now()) {
    const t = String(texto || '').trim().toLowerCase()
    if (t === 'ilimitado' || t === 'sempre') return { ate: null }
    if (/^\d{1,4}$/.test(t) && Number(t) > 0) return { ate: Math.max(agora, atual || 0) + Number(t) * DIA }
    const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (!m) return null
    const [d, mes, a] = m.slice(1).map(Number)
    const conferida = new Date(Date.UTC(a, mes - 1, d))
    if (conferida.getUTCDate() !== d || conferida.getUTCMonth() !== mes - 1) return null
    const ate = Date.parse(`${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}T23:59:59-03:00`)
    return ate > agora ? { ate } : null
}

function liberar(id, texto, nome, agora = Date.now()) {
    const prazo = calcularPrazo(texto, registro(id)?.ate, agora)
    if (!prazo) return false
    db.data.grupos[id] = { ate: prazo.ate, nome: String(nome || registro(id)?.nome || id).slice(0, 60) }
    db.salvar()
    return true
}
function bloquear(id) { delete db.data.grupos[id]; db.salvar() }
function definir(campo, valor) { db.data[campo] = valor; db.salvar() }

const comoPagar = (prefix) => {
    const { preco, contato } = db.data
    const pix = db.data.pix || config.pix
    return [preco && `💰 Valor: ${preco}`, pix && `🔑 Pix: ${pix}`, contato && `📞 Falar com o dono: ${contato}`,
        !preco && !pix && !contato && 'Fale com o dono do bot para contratar.',
        `_Depois do pagamento o dono libera o grupo. Situação: ${prefix}aluguel_`].filter(Boolean).join('\n')
}

// Avisos de vencimento (um na véspera e um quando vence)
function varrer(agora = Date.now()) {
    const avisos = []
    if (!db.data.ativo) return avisos
    for (const [id, g] of Object.entries(db.data.grupos)) {
        if (g.ate === null) continue
        if (g.ate <= agora && !g.avisouFim) {
            g.avisouFim = true
            avisos.push([id, `⌛ O aluguel do bot neste grupo venceu.\n${comoPagar('#')}`])
        } else if (g.ate > agora && g.ate - agora <= DIA && !g.avisouVespera) {
            g.avisouVespera = true
            avisos.push([id, `⏰ O aluguel do bot vence em menos de 24 h (${data(g.ate)}).\n${comoPagar('#')}`])
        }
    }
    if (avisos.length) db.salvar()
    return avisos
}

module.exports = { db, DIA, data, registro, vigente, liberado, situacao, calcularPrazo, liberar, bloquear, definir, comoPagar, varrer }
