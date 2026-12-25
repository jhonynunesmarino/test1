// ============================================================
// 🧙 PERSONAGEM — regras puras: criação, atributos, XP, regeneração
// ------------------------------------------------------------
// Nada aqui toca em disco ou WhatsApp: recebe o objeto `j` do jogador e o
// altera. Quem persiste (db.salvar) é o comando/jogador.js — assim os testes
// rodam sem arquivos.
// Fórmulas (todas em statsDe):
//   vida máx = 30 + 8·vit + 4·nível      mana máx = 15 + 5·int + 2·nível
//   ataque   = 4 + 2·atributo principal + arma      defesa = 1 + vit/2 + for/4 + armadura
//   crítico  = 5% + 0,5%·destreza        esquiva = 0,3%·destreza (máx 30%)
// ============================================================
const { CLASSES, ITENS, PETS, RACAS, SLOTS, NIVEL_MAX, PONTOS_POR_NIVEL, ATRIBUTOS } = require('./conteudo-rpg')
const F = require('./formulas')

// Versão do esquema da ficha: fichas antigas (menor que isto) são migradas ao serem lidas.
const VERSAO = 3
const EQUIP_VAZIO = () => Object.fromEntries(Object.keys(SLOTS).map((s) => [s, null]))
const MAX_MELHORIA = 10
const NIVEL_MAX_PET = 10

const xpParaProximo = (nivel) => 100 * nivel

const classeValida = (c) => Object.prototype.hasOwnProperty.call(CLASSES, c)
const racaValida = (r) => Object.prototype.hasOwnProperty.call(RACAS, r)

// Procura o nome de uma classe no texto (aceita sem acento/maiúsculas)
function acharClasse(texto) {
    const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    return Object.keys(CLASSES).find((c) => c === t) || null
}

const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s_]+/g, '-')

// Procura uma raça no texto (aceita sem acento; "elfo negro" ou "elfo-negro")
function acharRaca(texto) {
    const t = semAcento(texto)
    return Object.keys(RACAS).find((r) => r === t) || null
}

// Lê "classe [raça] [nome...]" em qualquer ordem. Aceita nomes compostos com espaço
// ("cavaleiro arcano", "elfo negro", "morto vivo", "meio fera") e o apelido "cavaleiro".
const APELIDOS_CLASSE = { cavaleiro: 'cavaleiro-arcano', arcano: 'cavaleiro-arcano', 'cavaleiro-arcano': 'cavaleiro-arcano' }
function lerEscolhas(texto) {
    const palavras = String(texto || '').split(/\s+/).filter(Boolean)
    let classe = null, raca = null
    const usadas = new Set()
    for (let i = 0; i < palavras.length; i++) {
        if (usadas.has(i)) continue
        const dois = i + 1 < palavras.length && !usadas.has(i + 1) ? `${palavras[i]} ${palavras[i + 1]}` : null
        for (const [cand, n] of [[dois, 2], [palavras[i], 1]]) {
            if (!cand) continue
            const k = semAcento(cand)
            const cl = !classe && (acharClasse(k) || APELIDOS_CLASSE[k])
            const ra = !raca && acharRaca(k)
            if (cl || ra) { if (cl) classe = cl; else raca = ra; for (let x = 0; x < n; x++) usadas.add(i + x); break }
        }
    }
    return { classe, raca, resto: palavras.filter((_, i) => !usadas.has(i)).join(' ') }
}

function novoPersonagem(nome, classe, agora = Date.now(), raca = 'humano') {
    if (!classeValida(classe)) throw new Error('classe inválida')
    if (!racaValida(raca)) throw new Error('raça inválida')
    const c = CLASSES[classe]
    const j = {
        nome: String(nome || 'Aventureiro').trim().slice(0, 20) || 'Aventureiro',
        classe,
        raca,
        racaEscolhida: true,
        nivel: 1,
        xp: 0,
        pontos: 0,
        atributos: { ...c.atributos },
        moedas: 100,
        vida: 1,
        mana: 1,
        ultimaRegen: agora,
        inventario: { 'pocao-vida-p': 2 },
        equip: { ...EQUIP_VAZIO(), arma: c.armaInicial, armadura: 'roupas-simples' },
        buffs: [],
        melhorias: {},
        pets: {},
        petAtivo: null,
        profissoes: { ferreiro: { xp: 0, nivel: 1 }, alquimista: { xp: 0, nivel: 1 } },
        lojaDia: { dia: '', compras: {} },
        combate: null,
        cooldowns: {},
        diario: { ultimo: 0, sequencia: 0 },
        missoes: { dia: '', lista: [] },
        stats: { monstros: 0, chefes: 0, mortes: 0, duelosV: 0, duelosD: 0, trabalhos: 0, moedasGanhas: 0, diarios: 0, masmorras: 0, fugas: 0 },
        conquistas: {},
        guilda: null,
        criadoEm: agora,
        _v: VERSAO
    }
    const s = statsDe(j)
    j.vida = s.maxVida
    j.mana = s.maxMana
    return j
}

// Completa campos que fichas antigas (da base original ou de versões anteriores) não têm.
// Usa número de versão: assim, ao evoluir o esquema, fichas já migradas também são atualizadas.
function migrar(j) {
    if (!j || j._v === VERSAO) return j
    if (!classeValida(j.classe)) j.classe = 'guerreiro'
    // v3: raças. Fichas antigas viram Humano e podem escolher a raça UMA vez, de graça (#raca)
    if (!racaValida(j.raca)) { j.raca = 'humano'; j.racaEscolhida = false }
    j.racaEscolhida ??= true
    j.pontos ||= 0
    j.atributos ||= { ...CLASSES[j.classe].atributos }
    j.mana ??= 0
    j.ultimaRegen ||= Date.now()
    j.inventario ||= {}
    j.equip = { ...EQUIP_VAZIO(), arma: CLASSES[j.classe].armaInicial, armadura: 'roupas-simples', ...(j.equip || {}) }
    // itens equipados no slot antigo "acessorio" vão para o slot certo (anel/amuleto) quando ele estiver livre
    for (const [slot, id] of Object.entries({ ...j.equip })) {
        const it = id && ITENS[id]
        if (it && it.slot && it.slot !== slot) {
            if (!j.equip[it.slot]) { j.equip[it.slot] = id; j.equip[slot] = null } else { j.inventario[id] = (j.inventario[id] || 0) + 1; j.equip[slot] = null }
        }
    }
    j.buffs ||= []
    j.melhorias ||= {}
    j.pets ||= {}
    j.petAtivo ??= null
    j.profissoes = { ferreiro: { xp: 0, nivel: 1 }, alquimista: { xp: 0, nivel: 1 }, ...(j.profissoes || {}) }
    j.lojaDia ||= { dia: '', compras: {} }
    j.combate ??= null
    j.cooldowns ||= {}
    j.diario ||= { ultimo: 0, sequencia: 0 }
    j.missoes ||= { dia: '', lista: [] }
    j.stats = { monstros: 0, chefes: 0, mortes: 0, duelosV: 0, duelosD: 0, trabalhos: 0, moedasGanhas: 0, diarios: 0, masmorras: 0, fugas: 0, ...(j.stats || {}) }
    j.conquistas ||= {}
    j.guilda ??= null
    j._v = VERSAO
    j._migrado = true
    const s = statsDe(j)
    j.vida = Math.min(Math.max(1, j.vida || s.maxVida), s.maxVida)
    j.mana = Math.min(j.mana || s.maxMana, s.maxMana)
    return j
}

// Bônus do nível de aprimoramento (+8% por nível sobre atk/def do item)
const fatorMelhoria = (j, id) => 1 + 0.08 * Math.min(MAX_MELHORIA, (j.melhorias && j.melhorias[id]) || 0)

// Soma dos bônus dos equipamentos vestidos (inclui aprimoramentos).
// atk/def/vida/mana são valores fixos; as demais chaves (F.CHAVES) são percentuais.
const FIXOS = ['atk', 'def', 'vida', 'mana']
function bonusEquip(j) {
    const b = { atk: 0, def: 0, vida: 0, mana: 0, ...F.vazio() }
    for (const id of Object.values(j.equip || {})) {
        const it = id && ITENS[id]
        if (!it) continue
        const f = fatorMelhoria(j, id)
        for (const k of FIXOS) b[k] += (k === 'atk' || k === 'def') ? Math.round((it[k] || 0) * f) : (it[k] || 0)
        for (const k of F.CHAVES) b[k] += it[k] || 0
    }
    return b
}

// Buffs temporários ainda válidos (remove os expirados da ficha)
function buffsAtivos(j, agora = Date.now()) {
    if (!Array.isArray(j.buffs)) j.buffs = []
    if (j.buffs.some((x) => x.ate <= agora)) j.buffs = j.buffs.filter((x) => x.ate > agora)
    return j.buffs
}

// Bônus do pet ativo (cresce com o nível do pet; algumas classes ampliam o bônus do pet)
function bonusPet(j) {
    const b = { atk: 0, def: 0, crit: 0, vida: 0, mana: 0, esquiva: 0 }
    const id = j.petAtivo
    const pet = id && j.pets && j.pets[id]
    if (!pet || !PETS[id]) return b
    const mult = 1 + ((CLASSES[j.classe].passivas || {}).petBonusPct || 0)
    for (const [k, v] of Object.entries(PETS[id].bonus)) b[k] += k === 'crit' || k === 'esquiva' ? v * pet.nivel * mult : Math.round(v * pet.nivel * mult)
    return b
}

// Bônus da raça (percentuais) e atributos extras
const modsRaca = (j) => (RACAS[j.raca] && RACAS[j.raca].mods) || {}
const attrsRaca = (j) => (RACAS[j.raca] && RACAS[j.raca].attrs) || {}

// Soma dos bônus de atributo vindos de poções (em % do atributo base, com teto)
function pctAtributoBuff(buffs, attr) {
    let t = 0
    for (const x of buffs) t += (x.attrPct && x.attrPct[attr]) || 0
    return Math.min(F.CAPS.attrPct, t)
}

// Atributos efetivos = base + raça + poções (%). Nunca negativos. A ficha (j.atributos) não é alterada.
function atributosEfetivos(j, agora = Date.now()) {
    const bf = buffsAtivos(j, agora)
    const ra = attrsRaca(j)
    const out = {}
    for (const a of ATRIBUTOS) {
        const base = (j.atributos[a] || 0) + (ra[a] || 0)
        out[a] = Math.max(0, base + Math.floor(Math.max(0, j.atributos[a] || 0) * pctAtributoBuff(bf, a)))
    }
    return out
}

// Mesma conta de atributosEfetivos, separada por origem (para as telas #atributos e #distribuir)
function composicaoAtributos(j, agora = Date.now()) {
    const total = atributosEfetivos(j, agora)
    const ra = attrsRaca(j)
    return Object.fromEntries(ATRIBUTOS.map((a) => {
        const base = j.atributos[a] || 0, raca = ra[a] || 0
        return [a, { base, raca, pocao: total[a] - base - raca, total: total[a] }]
    }))
}

function statsDe(j, agora = Date.now()) {
    const c = CLASSES[j.classe]
    const a = atributosEfetivos(j, agora)
    const b = bonusEquip(j)
    const p = bonusPet(j)
    const pas = c.passivas || {}
    const buffs = buffsAtivos(j, agora)
    // passivas da classe usam os mesmos nomes de bônus; "iniciativa" é o antigo nome de velocidade
    const passivaClasse = { ...pas, velocidade: (pas.velocidade || 0) + (pas.iniciativa || 0), esquiva: c.bonusEsquiva || 0 }
    const bonus = F.consolidar([b, passivaClasse, modsRaca(j), { crit: p.crit, esquiva: p.esquiva }, ...buffs])
    const maxVida = Math.round((30 + 8 * a.vitalidade + 4 * j.nivel + b.vida + p.vida) * (1 + bonus.maxVidaPct))
    const maxMana = Math.round((15 + 5 * a.inteligencia + 2 * j.nivel + b.mana + p.mana) * (1 + bonus.maxManaPct))
    // Fúria (Berserker): até +X% de ataque conforme a vida cai
    const furia = pas.furiaBaixaVida ? pas.furiaBaixaVida * (1 - Math.min(1, Math.max(0, j.vida) / maxVida)) : 0
    const mAtk = Math.min(F.CAPS.atkPct, Math.max(F.MINIMOS.atkPct, bonus.atkPct + furia))
    const atkDe = (attr) => Math.max(1, Math.round((4 + 2 * a[attr] + b.atk + p.atk) * (1 + mAtk)))
    const defBase = 1 + Math.floor(a.vitalidade / 2) + Math.floor(a.forca / 3) + b.def + p.def
    return {
        maxVida,
        maxMana,
        atk: atkDe(c.principal),
        atkSec: atkDe(c.secundario || c.principal),            // habilidades híbridas (Cavaleiro Arcano...) escalam por aqui
        def: Math.max(0, Math.round(defBase * (1 + bonus.defPct))),
        crit: Math.min(F.CAPS.crit, 0.05 + 0.005 * a.destreza + bonus.crit),
        critDano: 1.6 + bonus.critDano,
        esquiva: Math.max(0, Math.min(F.CAPS.esquiva, 0.003 * a.destreza + bonus.esquiva)),
        precisao: bonus.precisao,
        sorte: bonus.sorte,
        velocidade: bonus.velocidade,
        iniciativa: bonus.velocidade,
        resElem: bonus.resElem,
        reducao: bonus.reducao,
        controle: bonus.controle,
        xpPct: bonus.xpPct,
        regenPct: bonus.regenPct,
        rouboVidaBasico: pas.rouboVidaBasico || 0,
        manaPorTurno: pas.manaPorTurno || 0,
        atributos: a
    }
}

// Bônus temporários de habilidades (valem só durante o combate/duelo). Aplica com os mesmos tetos.
function aplicarTemp(s, temp) {
    if (!temp || !(temp.turnos > 0)) return s
    const r = { ...s }
    if (temp.atkPct) { r.atk = Math.max(1, Math.round(s.atk * (1 + Math.min(temp.atkPct, F.CAPS.atkPct)))); r.atkSec = Math.max(1, Math.round(s.atkSec * (1 + Math.min(temp.atkPct, F.CAPS.atkPct)))) }
    if (temp.defPct) r.def = Math.max(0, Math.round(s.def * (1 + Math.min(temp.defPct, F.CAPS.defPct))))
    if (temp.crit) r.crit = Math.min(F.CAPS.crit, s.crit + temp.crit)
    if (temp.esquiva) r.esquiva = Math.min(F.CAPS.esquiva, s.esquiva + temp.esquiva)
    if (temp.reducao) r.reducao = Math.min(F.CAPS.reducao, s.reducao + temp.reducao)
    return r
}

// Regeneração passiva: 2% da vida e 3% da mana por minuto fora de combate
function regenerar(j, agora = Date.now()) {
    if (j.combate) { j.ultimaRegen = agora; return false }
    const minutos = Math.floor((agora - (j.ultimaRegen || agora)) / 60000)
    if (minutos <= 0) return false
    const s = statsDe(j)
    const m = Math.min(minutos, 60)
    j.vida = Math.min(s.maxVida, j.vida + Math.ceil(s.maxVida * 0.02 * m))
    j.mana = Math.min(s.maxMana, j.mana + Math.ceil(s.maxMana * 0.03 * m))
    j.ultimaRegen += minutos * 60000
    return true
}

// Sobe um nível: crescimento automático da classe + pontos livres + cura total
function subirNivel(j) {
    j.nivel++
    for (const [attr, n] of Object.entries(CLASSES[j.classe].crescimento)) j.atributos[attr] += n
    j.pontos += PONTOS_POR_NIVEL
    const s = statsDe(j)
    j.vida = s.maxVida
    j.mana = s.maxMana
}

// Soma XP e sobe quantos níveis couber. Retorna níveis ganhos.
function ganharXp(j, quantidade) {
    if (!Number.isFinite(quantidade) || quantidade <= 0) return 0
    quantidade = Math.floor(quantidade)
    if (j.nivel >= NIVEL_MAX) return 0
    j.xp += quantidade
    let subiu = 0
    while (j.nivel < NIVEL_MAX && j.xp >= xpParaProximo(j.nivel)) {
        j.xp -= xpParaProximo(j.nivel)
        subirNivel(j)
        subiu++
    }
    if (j.nivel >= NIVEL_MAX) j.xp = 0
    return subiu
}

// Gasta pontos livres. Valida atributo e quantidade (inteiro positivo, sem passar do que tem)
function distribuir(j, atributo, qtd) {
    const attr = String(atributo || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    const apelidos = { for: 'forca', int: 'inteligencia', des: 'destreza', vit: 'vitalidade', força: 'forca' }
    const chave = apelidos[attr] || attr
    if (!ATRIBUTOS.includes(chave)) return { ok: false, erro: 'Atributo inválido. Use: força, inteligência, destreza ou vitalidade.' }
    if (!Number.isInteger(qtd) || qtd < 1) return { ok: false, erro: 'A quantidade deve ser um número inteiro maior que 0.' }
    if (qtd > j.pontos) return { ok: false, erro: `Você só tem ${j.pontos} ponto(s) livre(s).` }
    j.pontos -= qtd
    j.atributos[chave] += qtd
    return { ok: true, atributo: chave, qtd }
}

// Cooldown: ms que faltam (0 = liberado) e início do cooldown
const faltaPara = (j, acao, agora = Date.now()) => Math.max(0, (j.cooldowns[acao] || 0) - agora)
const iniciarCooldown = (j, acao, ms, agora = Date.now()) => { j.cooldowns[acao] = agora + ms }

// 😴 Descanso: recupera 100% da vida e da mana. Cooldown curto contra abuso, mas só é gasto
// se o jogador realmente recuperou algo (descansar com tudo cheio não custa nada).
const DESCANSO_MS = 10 * 60 * 1000
function descansar(j, agora = Date.now()) {
    if (j.combate) return { ok: false, erro: 'Você está em combate!' }
    const s = statsDe(j, agora)
    if (j.vida >= s.maxVida && j.mana >= s.maxMana) return { ok: false, cheio: true, erro: 'Sua vida e mana já estão cheias.' }
    const falta = faltaPara(j, 'descansar', agora)
    if (falta) return { ok: false, falta }
    iniciarCooldown(j, 'descansar', DESCANSO_MS, agora)      // grava antes de curar (anti-duplicação)
    const dv = Math.max(0, s.maxVida - j.vida), dm = Math.max(0, s.maxMana - j.mana)
    j.vida = s.maxVida
    j.mana = s.maxMana
    j.ultimaRegen = agora
    return { ok: true, vida: dv, mana: dm, maxVida: s.maxVida, maxMana: s.maxMana }
}

// ▰▰▰▱▱ — barra de progresso para fichas e combate
function barra(atual, max, n = 8) {
    const cheio = max > 0 ? Math.round((Math.max(0, atual) / max) * n) : 0
    return '▰'.repeat(Math.min(n, cheio)) + '▱'.repeat(Math.max(0, n - cheio))
}

module.exports = {
    VERSAO, racaValida, acharRaca, atributosEfetivos, composicaoAtributos, aplicarTemp, modsRaca, DESCANSO_MS, MAX_MELHORIA, NIVEL_MAX_PET, EQUIP_VAZIO, buffsAtivos, bonusPet, descansar,
    xpParaProximo, classeValida, acharClasse, lerEscolhas, novoPersonagem, migrar, bonusEquip, statsDe, regenerar,
    subirNivel, ganharXp, distribuir, faltaPara, iniciarCooldown, barra
}
