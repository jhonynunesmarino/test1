// ============================================================
// 💰 ECONOMIA E INVENTÁRIO — regras puras
// ------------------------------------------------------------
// Princípio de integridade: toda função VALIDA antes de mexer e altera o
// objeto de forma síncrona (sem await no meio). Assim dois comandos do
// mesmo jogador nunca "intercalam" e ninguém consegue moedas negativas
// nem duplicar itens/recompensas.
// ============================================================
const { ITENS, TRABALHOS } = require('./conteudo-rpg')
const { statsDe, ganharXp, faltaPara, iniciarCooldown } = require('./personagem')
const { normalizar } = require('../util')
const missoes = require('./missoes')
const { rng: rngPadrao } = require('../aleatorio')

const MAX_MOEDAS = 1_000_000_000          // teto de segurança contra estouro numérico
const MAX_STACK = 999
const MAX_TRANSFERENCIA = 1_000_000
const TAXA_TRANSFERENCIA = 0.05
const HORA = 3600 * 1000

const inteiroPositivo = (n) => Number.isSafeInteger(n) && n > 0

// ---------------------------------------------------------------- moedas
function ganharMoedas(j, q) {
    if (!inteiroPositivo(q)) return 0
    const antes = j.moedas
    j.moedas = Math.min(MAX_MOEDAS, j.moedas + q)
    const ganho = j.moedas - antes
    j.stats.moedasGanhas += ganho
    missoes.registrarProgresso(j, 'ganhar', ganho)
    return ganho
}

function gastarMoedas(j, q) {
    if (!inteiroPositivo(q) || q > j.moedas) return false
    j.moedas -= q
    return true
}

// ---------------------------------------------------------------- itens
const qtdDe = (j, id) => j.inventario[id] || 0

function addItem(j, id, q = 1) {
    if (!ITENS[id] || !inteiroPositivo(q)) return 0
    const antes = qtdDe(j, id)
    j.inventario[id] = Math.min(MAX_STACK, antes + q)
    return j.inventario[id] - antes
}

function removerItem(j, id, q = 1) {
    if (!inteiroPositivo(q) || qtdDe(j, id) < q) return false
    j.inventario[id] -= q
    if (j.inventario[id] <= 0) delete j.inventario[id]
    return true
}

// Acha um item por id ou pelo nome (parcial, sem acento) entre os `ids` dados
function resolverItem(texto, ids) {
    const t = normalizar(texto).replace(/\s+/g, '-')
    const tn = normalizar(texto)
    if (!tn) return null
    const exato = ids.find((id) => id === t || normalizar(ITENS[id].nome) === tn)
    if (exato) return exato
    const parciais = ids.filter((id) => normalizar(ITENS[id].nome).includes(tn) || id.includes(t))
    return parciais.length === 1 ? parciais[0] : parciais.length > 1 ? parciais.sort((a, b) => ITENS[a].nome.length - ITENS[b].nome.length)[0] : null
}

// ---------------------------------------------------------------- loja
// nome digitável → campo "categoria" dos itens (src/data/itens.json)
const CATEGORIAS_LOJA = {
    armas: 'armas', armaduras: 'armaduras', acessorios: 'acessorios', pocoes: 'pocoes', exclusivos: 'exclusivos',
    materiais: 'materiais', pergaminhos: 'pergaminhos', especiais: 'especiais'
}
const ehEquipamento = (it) => !!(it && it.slot)
const DIA_LOJA_FUSO = 'America/Sao_Paulo'
const diaLoja = (agora = Date.now()) => new Date(agora).toLocaleDateString('en-CA', { timeZone: DIA_LOJA_FUSO })

// Itens da loja. `categoria` (nome digitável) e `classe` filtram; por padrão só aparecem
// itens utilizáveis pela classe do jogador. Ordenados por nível e preço (progressão).
function itensDaLoja(j, categoria = null, { classe = null, todasClasses = false, raridade = null, slot = null } = {}) {
    const cat = categoria ? CATEGORIAS_LOJA[normalizar(categoria)] : null
    const alvo = classe || (j && j.classe)
    return Object.keys(ITENS).filter((id) => {
        const it = ITENS[id]
        if (!it.loja) return false
        if (cat && it.categoria !== cat) return false
        if (raridade && it.raridade !== raridade) return false
        if (slot && it.slot !== slot) return false
        if (!todasClasses && it.classes && alvo && !it.classes.includes(alvo)) return false
        return true
    }).sort((a, b) => ITENS[a].nivelMin - ITENS[b].nivelMin || ITENS[a].preco - ITENS[b].preco)
}

// Estoque diário por jogador: itens com `estoqueDia` têm limite de compras por dia
function estoqueRestante(j, id, agora = Date.now()) {
    const lim = ITENS[id]?.estoqueDia
    if (!lim) return Infinity
    const ld = j.lojaDia && j.lojaDia.dia === diaLoja(agora) ? j.lojaDia : { dia: diaLoja(agora), compras: {} }
    return Math.max(0, lim - (ld.compras[id] || 0))
}

// Motivo pelo qual o jogador não pode comprar (ou null)
function motivoBloqueio(j, id, qtd = 1, agora = Date.now()) {
    const it = ITENS[id]
    if (!it || !it.loja) return 'Esse item não está à venda.'
    if (it.classes && !it.classes.includes(j.classe)) return 'Esse item não é para a sua classe.'
    if (j.nivel < it.nivelMin) return `Requer nível ${it.nivelMin}.`
    if (it.reqChefes && (j.stats.chefes || 0) < it.reqChefes) return `Requer ${it.reqChefes} chefes derrotados (você derrotou ${j.stats.chefes || 0}).`
    if (ehEquipamento(it) && (qtd > 1 || qtdDe(j, id) >= 1 || Object.values(j.equip).includes(id))) return 'Você já possui esse equipamento.'
    if (qtdDe(j, id) + qtd > MAX_STACK) return `Limite de ${MAX_STACK} unidades no inventário.`
    if (qtd > estoqueRestante(j, id, agora)) return `Estoque diário esgotado para você (restam ${estoqueRestante(j, id, agora)} hoje).`
    return null
}

function comprar(j, id, qtd = 1, { agora = Date.now() } = {}) {
    const it = ITENS[id]
    if (!it || !it.loja) return { ok: false, erro: 'Esse item não está à venda.' }
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 99) return { ok: false, erro: 'Quantidade inválida (1 a 99).' }
    const bloqueio = motivoBloqueio(j, id, qtd, agora)
    if (bloqueio) return { ok: false, erro: bloqueio }
    const custo = it.preco * qtd
    if (!gastarMoedas(j, custo)) return { ok: false, erro: `Moedas insuficientes (precisa de ${custo}, você tem ${j.moedas}).` }
    addItem(j, id, qtd)
    if (it.estoqueDia) {
        if (!j.lojaDia || j.lojaDia.dia !== diaLoja(agora)) j.lojaDia = { dia: diaLoja(agora), compras: {} }
        j.lojaDia.compras[id] = (j.lojaDia.compras[id] || 0) + qtd
    }
    return { ok: true, custo, item: it, qtd }
}

function vender(j, id, qtd = 1) {
    const it = ITENS[id]
    if (!it) return { ok: false, erro: 'Item inexistente.' }
    if (!Number.isInteger(qtd) || qtd < 1) return { ok: false, erro: 'Quantidade inválida.' }
    if (qtdDe(j, id) < qtd) return { ok: false, erro: `Você só tem ${qtdDe(j, id)} desse item (equipado não pode ser vendido).` }
    const ganho = (it.venda || 0) * qtd
    if (!removerItem(j, id, qtd)) return { ok: false, erro: 'Falha ao remover o item.' }
    // Vender NÃO conta como "ganhar moedas" (conquistas/missões): soma direto, sem estatística
    j.moedas = Math.min(MAX_MOEDAS, j.moedas + ganho)
    return { ok: true, ganho, item: it, qtd }
}

// Vende todos os materiais de uma vez
function venderMateriais(j) {
    let total = 0, n = 0
    for (const [id, q] of Object.entries({ ...j.inventario })) {
        if (ITENS[id]?.tipo !== 'material' || id === 'racao-pet' || ITENS[id].aprimora) continue   // ração e pedras são úteis: não vende "tudo"
        const r = vender(j, id, q)
        if (r.ok) { total += r.ganho; n += q }
    }
    return { ok: true, ganho: total, qtd: n }
}

// ---------------------------------------------------------------- transferência
function transferir(de, para, valor) {
    if (de === para) return { ok: false, erro: 'Você não pode transferir para si mesmo.' }
    if (!Number.isInteger(valor) || valor < 1) return { ok: false, erro: 'O valor deve ser um número inteiro maior que 0.' }
    if (valor > MAX_TRANSFERENCIA) return { ok: false, erro: `Limite de ${MAX_TRANSFERENCIA.toLocaleString('pt-BR')} moedas por transferência.` }
    if (valor > de.moedas) return { ok: false, erro: `Saldo insuficiente (você tem ${de.moedas}).` }
    const taxa = Math.floor(valor * TAXA_TRANSFERENCIA)
    const recebe = valor - taxa
    if (para.moedas + recebe > MAX_MOEDAS) return { ok: false, erro: 'O destinatário não pode receber tantas moedas.' }
    de.moedas -= valor              // tudo síncrono: tira de um e põe no outro no mesmo instante
    para.moedas += recebe
    return { ok: true, valor, taxa, recebe }
}

// ---------------------------------------------------------------- equipamentos
const clamparVidaMana = (j) => {
    const s = statsDe(j)
    j.vida = Math.min(j.vida, s.maxVida)
    j.mana = Math.min(j.mana, s.maxMana)
}

function equipar(j, id) {
    const it = ITENS[id]
    if (!it || !it.slot || !(it.slot in j.equip)) return { ok: false, erro: 'Esse item não pode ser equipado.' }
    if (j.combate) return { ok: false, erro: 'Não dá para trocar de equipamento em combate.' }
    if (qtdDe(j, id) < 1) return { ok: false, erro: 'Você não tem esse item no inventário.' }
    if (j.nivel < it.nivelMin) return { ok: false, erro: `Requer nível ${it.nivelMin}.` }
    if (it.classes && !it.classes.includes(j.classe)) return { ok: false, erro: 'Esse item não é para a sua classe.' }
    // armas de duas mãos ocupam a mão secundária; escudo/foco não combina com arma de duas mãos
    if (it.slot === 'secundaria' && ITENS[j.equip.arma]?.duasMaos) return { ok: false, erro: `${ITENS[j.equip.arma].nome} usa as duas mãos: desequipe a arma para usar item secundário.` }
    const antigo = j.equip[it.slot]
    removerItem(j, id, 1)
    if (antigo) addItem(j, antigo, 1)
    j.equip[it.slot] = id
    let guardou = null
    if (it.slot === 'arma' && it.duasMaos && j.equip.secundaria) { guardou = j.equip.secundaria; addItem(j, guardou, 1); j.equip.secundaria = null }
    clamparVidaMana(j)            // vida/mana atuais nunca passam do novo máximo
    return { ok: true, item: it, trocou: antigo ? ITENS[antigo] : null, guardou: guardou ? ITENS[guardou] : null }
}

function desequipar(j, slot) {
    if (!(slot in j.equip)) return { ok: false, erro: `Slot inválido. Use: ${Object.keys(j.equip).join(', ')}.` }
    if (j.combate) return { ok: false, erro: 'Não dá para trocar de equipamento em combate.' }
    const id = j.equip[slot]
    if (!id) return { ok: false, erro: 'Não há nada equipado nesse slot.' }
    j.equip[slot] = null
    addItem(j, id, 1)
    clamparVidaMana(j)
    return { ok: true, item: ITENS[id], id }
}

// Usa item fora de combate (em combate, o turno é gasto por combate.js). Delegado a uso.js
function aplicarPocao(j, id, opts) {
    return require('./uso').usar(j, id, opts)
}

// ---------------------------------------------------------------- trabalhar / diário
function trabalhar(j, { rng = rngPadrao, agora = Date.now(), multMoedas = 1, multXp = 1 } = {}) {
    const falta = faltaPara(j, 'trabalhar', agora)
    if (falta) return { ok: false, falta }
    // Cooldown gravado ANTES de pagar: o jogador não consegue "trabalhar 2x" por concorrência
    iniciarCooldown(j, 'trabalhar', HORA, agora)
    const disponiveis = TRABALHOS.filter((t) => j.nivel >= t.nivelMin)
    const trabalho = disponiveis[rng.int(0, disponiveis.length - 1)]
    const moedas = Math.max(1, Math.round((rng.int(20, 60) + j.nivel * 6) * multMoedas))
    const xp = Math.max(1, Math.round((rng.int(15, 25) + j.nivel * 2) * multXp))
    ganharMoedas(j, moedas)
    j.stats.trabalhos++
    const subiu = ganharXp(j, xp)
    return { ok: true, trabalho, moedas, xp, subiu }
}

const DIA_MS = 24 * HORA
function diario(j, { agora = Date.now(), multMoedas = 1 } = {}) {
    const falta = Math.max(0, j.diario.ultimo + DIA_MS - agora)
    if (falta) return { ok: false, falta }
    // sequência continua se voltou em até 48h; senão recomeça
    const seguiu = j.diario.ultimo > 0 && agora - j.diario.ultimo < 2 * DIA_MS
    j.diario.sequencia = seguiu ? j.diario.sequencia + 1 : 1
    j.diario.ultimo = agora           // grava o resgate ANTES de pagar
    const bonusSeq = Math.min(j.diario.sequencia, 7)
    const moedas = Math.round((100 + 25 * bonusSeq + j.nivel * 10) * multMoedas)
    const xp = 40 + j.nivel * 5
    ganharMoedas(j, moedas)
    j.stats.diarios++
    addItem(j, 'pocao-vida-p', 1)
    const subiu = ganharXp(j, xp)
    return { ok: true, moedas, xp, sequencia: j.diario.sequencia, subiu }
}

module.exports = {
    MAX_MOEDAS, MAX_STACK, MAX_TRANSFERENCIA, TAXA_TRANSFERENCIA, CATEGORIAS_LOJA,
    ganharMoedas, gastarMoedas, qtdDe, addItem, removerItem, resolverItem, itensDaLoja,
    ehEquipamento, estoqueRestante, motivoBloqueio, diaLoja,
    comprar, vender, venderMateriais, transferir, equipar, desequipar, aplicarPocao, trabalhar, diario
}
