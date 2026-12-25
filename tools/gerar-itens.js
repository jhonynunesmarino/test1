// ============================================================
// 🛠️ GERADOR DO CATÁLOGO DE ITENS  —  node tools/gerar-itens.js
// ------------------------------------------------------------
// Lê src/data/itens.json, MANTÉM todos os itens existentes (mesmos ids, preços
// e atributos de base) e acrescenta/atualiza o catálogo expandido:
// poções, equipamentos por classe, acessórios, materiais, pergaminhos e especiais.
// É idempotente: rodar de novo só reescreve o que ele mesmo gera.
// Para balancear, mexa nas tabelas abaixo e rode de novo (ou edite o JSON direto).
// ============================================================
const fs = require('fs'), path = require('path')
const ARQ = path.join(__dirname, '..', 'src', 'data', 'itens.json')
const itens = JSON.parse(fs.readFileSync(ARQ, 'utf8'))

const put = (id, it) => { itens[id] = { ...(itens[id] || {}), ...it } }
const R = ['comum', 'incomum', 'raro', 'epico', 'lendario']

// ---------------------------------------------------------------- TIERS
// t: id do tier · nv: nível mínimo · atk/def: base · preco: arma · raridade
const T = {
    2: { nv: 6, atk: 10, def: 6, preco: 150, r: 0 },
    3: { nv: 12, atk: 20, def: 12, preco: 600, r: 1 },
    4: { nv: 20, atk: 34, def: 20, preco: 2000, r: 2 },
    5: { nv: 30, atk: 52, def: 30, preco: 6000, r: 3 },
    6: { nv: 40, atk: 74, def: 42, preco: 16000, r: 3 },
    7: { nv: 48, atk: 100, def: 56, preco: 40000, r: 4, chefes: 10 }
}
const CLASSES = ['guerreiro', 'mago', 'arqueiro', 'ladino']

// ---------------------------------------------------------------- ARMAS (linha principal)
const LINHAS = {
    guerreiro: { pre: 'espada', emoji: '⚔️', nomes: { 6: 'Espada do Titã', 7: 'Lâmina do Apocalipse' }, bonus: {} },
    mago: { pre: 'cajado', emoji: '🪄', nomes: { 6: 'Cajado do Cosmos', 7: 'Cajado da Eternidade' }, bonus: { 3: { mana: 10 }, 4: { mana: 20 }, 5: { mana: 35 }, 6: { mana: 55 }, 7: { mana: 80 } } },
    arqueiro: { pre: 'arco', emoji: '🏹', nomes: { 6: 'Arco Tempestade', 7: 'Arco do Último Horizonte' }, bonus: { 3: { crit: 0.01 }, 4: { crit: 0.02 }, 5: { crit: 0.03 }, 6: { crit: 0.04 }, 7: { crit: 0.06 } } },
    // ladino: armas EXCLUSIVAS com crítico e esquiva (identidade da classe)
    ladino: { pre: 'adaga', emoji: '🗡️', nomes: { 6: 'Adaga Eclipse', 7: 'Lâmina Sem Nome' }, bonus: { 3: { esquiva: 0.01 }, 4: { crit: 0.02, esquiva: 0.02 }, 5: { crit: 0.03, esquiva: 0.03 }, 6: { crit: 0.04, esquiva: 0.04 }, 7: { crit: 0.06, esquiva: 0.06 } } }
}
for (const c of CLASSES) {
    const L = LINHAS[c]
    for (const t of [2, 3, 4, 5, 6, 7]) {
        const id = `${L.pre}-t${t}`, X = T[t]
        const base = itens[id] || {}
        put(id, {
            nome: base.nome || L.nomes[t], emoji: L.emoji, tipo: 'arma', slot: 'arma', categoria: 'armas', classes: [c],
            nivelMin: X.nv, atk: X.atk, preco: X.preco, venda: Math.round(X.preco / 2), loja: true, raridade: R[X.r],
            ...(L.bonus[t] || {}), ...(X.chefes ? { reqChefes: X.chefes } : {})
        })
    }
}
// ---------------------------------------------------------------- ARMAS (linhas alternativas por classe, tiers 3 a 6)
const ALT = {
    guerreiro: { pre: 'machado', emoji: '🪓', nomes: ['Machado de Batalha', 'Machado Bárbaro', 'Machado Colosso', 'Machado do Carrasco'], mult: 0.92, bonus: (k) => ({ vida: [20, 40, 70, 110][k] }), desc: 'vida extra' },
    mago: { pre: 'orbe', emoji: '🔮', nomes: ['Orbe Arcano', 'Orbe Cintilante', 'Orbe Abissal', 'Orbe Primordial'], mult: 0.88, bonus: (k) => ({ mana: [25, 50, 85, 130][k] }), desc: 'mana extra' },
    arqueiro: { pre: 'besta', emoji: '🏹', nomes: ['Besta Leve', 'Besta de Guerra', 'Besta Rúnica', 'Besta Estilhaçadora'], mult: 0.97, bonus: (k) => ({ crit: [0.03, 0.04, 0.05, 0.07][k] }), desc: 'crítico' },
    ladino: { pre: 'adagas-gemeas', emoji: '🗡️', nomes: ['Adagas Gêmeas', 'Adagas Fantasma', 'Adagas Serpentinas', 'Adagas do Crepúsculo'], mult: 0.94, bonus: (k) => ({ crit: [0.03, 0.04, 0.06, 0.08][k], esquiva: [0.02, 0.03, 0.04, 0.05][k] }), desc: 'crítico e esquiva' }
}
for (const c of CLASSES) {
    const A = ALT[c]
    ;[3, 4, 5, 6].forEach((t, k) => {
        const X = T[t]
        put(`${A.pre}-t${t}`, {
            nome: A.nomes[k], emoji: A.emoji, tipo: 'arma', slot: 'arma', categoria: 'armas', classes: [c], nivelMin: X.nv,
            atk: Math.round(X.atk * A.mult), preco: Math.round(X.preco * 1.1), venda: Math.round(X.preco * 0.55), loja: true,
            raridade: R[Math.min(4, X.r + (k === 3 ? 0 : 0))], ...A.bonus(k)
        })
    })
}

// ---------------------------------------------------------------- ARMADURAS (4 peças por classe)
const CONJ = {
    guerreiro: { nome: 'Placas', emoji: '🛡️', f: { armadura: 1.15, capacete: 1.1, luvas: 1.0, botas: 1.0 }, extra: (p, t) => ({ vida: Math.round({ armadura: 1, capacete: 0.5, luvas: 0.3, botas: 0.3 }[p] * (8 + t * 6)) }) },
    mago: { nome: 'Tecido Arcano', emoji: '🧙', f: { armadura: 0.6, capacete: 0.6, luvas: 0.6, botas: 0.6 }, extra: (p, t) => ({ mana: Math.round({ armadura: 1, capacete: 0.6, luvas: 0.4, botas: 0.4 }[p] * (8 + t * 7)) }) },
    arqueiro: { nome: 'Couro Élfico', emoji: '🏹', f: { armadura: 0.85, capacete: 0.85, luvas: 0.85, botas: 0.85 }, extra: (p, t) => ({ ...(p === 'luvas' || p === 'capacete' ? { crit: +(0.004 * t + 0.004).toFixed(3) } : {}), ...(p === 'botas' ? { esquiva: +(0.004 * t + 0.004).toFixed(3) } : {}) }) },
    ladino: { nome: 'Sombras', emoji: '🥷', f: { armadura: 0.8, capacete: 0.8, luvas: 0.8, botas: 0.8 }, extra: (p, t) => ({ esquiva: +(0.005 * t + (p === 'botas' ? 0.01 : 0.002)).toFixed(3), ...(p === 'luvas' ? { crit: +(0.006 * t).toFixed(3) } : {}) }) }
}
const PECA = { armadura: { n: 'Armadura', k: 1, p: 0.8, e: '🥋' }, capacete: { n: 'Capacete', k: 0.4, p: 0.35, e: '⛑️' }, luvas: { n: 'Luvas', k: 0.25, p: 0.3, e: '🧤' }, botas: { n: 'Botas', k: 0.25, p: 0.3, e: '🥾' } }
const NOMEPEC = { guerreiro: { armadura: 'Armadura', capacete: 'Elmo', luvas: 'Manoplas', botas: 'Grevas' }, mago: { armadura: 'Manto', capacete: 'Capelo', luvas: 'Luvas', botas: 'Sandálias' }, arqueiro: { armadura: 'Gibão', capacete: 'Capuz', luvas: 'Braçadeiras', botas: 'Botas' }, ladino: { armadura: 'Manto', capacete: 'Máscara', luvas: 'Luvas', botas: 'Botas' } }
const MATERIAL_T = { 2: 'Ferro', 3: 'Aço', 4: 'Runas', 5: 'Dragão', 6: 'Titã', 7: 'Eras' }
for (const c of CLASSES) {
    const K = CONJ[c]
    for (const t of [2, 3, 4, 5, 6, 7]) {
        const X = T[t]
        for (const [p, P] of Object.entries(PECA)) {
            put(`${c}-${p}-t${t}`, {
                nome: `${NOMEPEC[c][p]} de ${MATERIAL_T[t]} (${K.nome})`, emoji: P.e, tipo: p, slot: p, categoria: 'armaduras', classes: [c], nivelMin: X.nv,
                def: Math.max(1, Math.round(X.def * P.k * K.f[p])), preco: Math.round(X.preco * P.p), venda: Math.round(X.preco * P.p * 0.5), loja: true,
                raridade: R[X.r], ...K.extra(p, t), ...(X.chefes ? { reqChefes: Math.ceil(X.chefes / 2) } : {})
            })
        }
    }
}
// Armaduras genéricas (já existiam): só ganham slot/categoria/raridade
for (const id of ['armadura-t2', 'armadura-t3', 'armadura-t4', 'armadura-t5']) put(id, { categoria: 'armaduras', raridade: R[T[id.slice(-1)].r] })
put('roupas-simples', { categoria: 'armaduras', raridade: 'comum' })

// ---------------------------------------------------------------- ACESSÓRIOS
const AC = (id, nome, emoji, slot, nv, preco, stats, r, extra = {}) => put(id, { nome, emoji, tipo: 'acessorio', slot, categoria: 'acessorios', nivelMin: nv, preco, venda: Math.round(preco / 2), loja: true, raridade: r, ...stats, ...extra })
// existentes: aneis vão para o slot "anel"; amuletos para "amuleto"
for (const id of ['anel-bronze', 'anel-prata', 'anel-draconico']) put(id, { slot: 'anel', categoria: 'acessorios', raridade: id === 'anel-draconico' ? 'epico' : id === 'anel-prata' ? 'raro' : 'comum' })
for (const id of ['amuleto-sorte', 'colar-sabio', 'amuleto-vida']) put(id, { slot: 'amuleto', categoria: 'acessorios', raridade: id === 'amuleto-vida' ? 'raro' : 'incomum' })
AC('anel-esmeralda', 'Anel de Esmeralda', '💚', 'anel', 14, 1500, { def: 5, vida: 30 }, 'raro')
AC('anel-rubi', 'Anel de Rubi', '❤️‍🔥', 'anel', 18, 2200, { atk: 10, crit: 0.02 }, 'raro')
AC('anel-titan', 'Anel do Titã', '💪', 'anel', 22, 3200, { vida: 120, def: 6 }, 'raro', { classes: ['guerreiro'] })
AC('anel-arcano', 'Anel Arcano', '🔷', 'anel', 16, 2400, { mana: 60, atk: 5 }, 'raro', { classes: ['mago'] })
AC('anel-vento', 'Anel do Vento', '🌪️', 'anel', 16, 2400, { crit: 0.05, esquiva: 0.03 }, 'raro', { classes: ['arqueiro'] })
AC('anel-sombras', 'Anel das Sombras', '🌑', 'anel', 16, 2600, { crit: 0.04, esquiva: 0.04, atk: 4 }, 'raro', { classes: ['ladino'] })
AC('anel-vazio', 'Anel do Vazio', '🕳️', 'anel', 45, 30000, { atk: 30, crit: 0.08, esquiva: 0.05 }, 'lendario', { reqChefes: 8 })
AC('amuleto-guardiao', 'Amuleto do Guardião', '🛡️', 'amuleto', 18, 2600, { def: 8, vida: 80 }, 'raro')
AC('amuleto-sabio-2', 'Amuleto do Arquimago', '📿', 'amuleto', 22, 3000, { mana: 90, atk: 6 }, 'raro')
AC('amuleto-predador', 'Amuleto do Predador', '🐺', 'amuleto', 26, 5000, { crit: 0.08, atk: 8 }, 'epico')
AC('amuleto-fenix', 'Amuleto da Fênix', '🔥', 'amuleto', 32, 9000, { vida: 200, mana: 60 }, 'epico')
AC('amuleto-eclipse', 'Amuleto do Eclipse', '🌘', 'amuleto', 46, 35000, { vida: 300, mana: 100, crit: 0.06, def: 10 }, 'lendario', { reqChefes: 8 })
AC('reliquia-coragem', 'Relíquia da Coragem', '🏵️', 'acessorio', 20, 3500, { atk: 8, def: 4 }, 'epico')
AC('reliquia-vitalidade', 'Relíquia da Vitalidade', '🌿', 'acessorio', 20, 3500, { vida: 150 }, 'epico')
AC('reliquia-arcana', 'Relíquia Arcana', '✴️', 'acessorio', 20, 3500, { mana: 100, atk: 4 }, 'epico', { classes: ['mago'] })
AC('reliquia-sombras', 'Capa das Sombras', '🧣', 'acessorio', 20, 4000, { esquiva: 0.06, crit: 0.04 }, 'epico', { classes: ['ladino'] })
AC('reliquia-lendaria', 'Relíquia dos Antigos', '👁️', 'acessorio', 45, 45000, { atk: 25, def: 12, vida: 200, mana: 80, crit: 0.05 }, 'lendario', { reqChefes: 10 })

// ---------------------------------------------------------------- POÇÕES
const PO = (id, nome, emoji, nv, preco, efeito, r, desc, extra = {}) => put(id, { nome, emoji, tipo: 'pocao', categoria: 'pocoes', nivelMin: nv, preco, venda: Math.round(preco / 2), loja: true, raridade: r, efeito, desc, ...extra })
PO('pocao-vida-p', 'Poção de Vida Pequena', '🧪', 1, 30, { vida: 60 }, 'comum', 'Restaura 60 de vida.')
PO('pocao-vida-m', 'Poção de Vida Média', '🧪', 1, 90, { vida: 180 }, 'comum', 'Restaura 180 de vida.')
PO('pocao-vida-g', 'Poção de Vida Grande', '🧪', 1, 250, { vida: 450 }, 'incomum', 'Restaura 450 de vida.')
PO('pocao-vida-s', 'Poção de Vida Superior', '🧪', 20, 600, { vida: 1000 }, 'raro', 'Restaura 1000 de vida.')
PO('pocao-vida-h', 'Poção de Vida Suprema', '🧪', 38, 1500, { vida: 2400 }, 'epico', 'Restaura 2400 de vida.')
PO('pocao-vital', 'Poção Vital', '💖', 15, 420, { vidaPct: 0.5 }, 'raro', 'Restaura 50% da vida máxima.')
PO('pocao-mana-p', 'Poção de Mana Pequena', '💧', 1, 40, { mana: 30 }, 'comum', 'Restaura 30 de mana.')
PO('pocao-mana-m', 'Poção de Mana Média', '💧', 1, 110, { mana: 90 }, 'comum', 'Restaura 90 de mana.')
PO('pocao-mana-g', 'Poção de Mana Grande', '💧', 12, 260, { mana: 220 }, 'incomum', 'Restaura 220 de mana.')
PO('pocao-mana-s', 'Poção de Mana Superior', '💧', 25, 650, { mana: 500 }, 'raro', 'Restaura 500 de mana.')
PO('pocao-mana-pct', 'Essência de Mana', '🔹', 18, 450, { manaPct: 0.5 }, 'raro', 'Restaura 50% da mana máxima.')
PO('elixir-vida', 'Elixir de Vida Total', '❤️', 10, 450, { vida: 99999 }, 'raro', 'Recupera 100% da vida.')
PO('elixir-mana', 'Elixir de Mana Total', '💙', 10, 500, { mana: 99999 }, 'raro', 'Recupera 100% da mana.')
PO('elixir', 'Elixir Completo', '🏺', 1, 700, { vida: 9999, mana: 9999 }, 'epico', 'Recupera 100% de vida e mana.', { nivelMin: 10 })
// poções especiais (efeito temporário, em minutos, vale em combate e fora)
const BF = (id, nome, emoji, nv, preco, buff, r, desc, extra = {}) => PO(id, nome, emoji, nv, preco, { buff }, r, desc, extra)
BF('pocao-forca', 'Poção de Força', '💪', 8, 180, { nome: 'Força', atkPct: 0.2, min: 15 }, 'incomum', '+20% de ataque por 15 min.')
BF('pocao-defesa', 'Poção de Resistência', '🛡️', 8, 180, { nome: 'Resistência', defPct: 0.25, min: 15 }, 'incomum', '+25% de defesa por 15 min.')
BF('pocao-critico', 'Poção de Precisão', '🎯', 10, 220, { nome: 'Precisão', crit: 0.1, min: 15 }, 'incomum', '+10% de crítico por 15 min.')
BF('pocao-agilidade', 'Poção de Agilidade', '💨', 10, 220, { nome: 'Agilidade', esquiva: 0.1, min: 15 }, 'incomum', '+10% de esquiva por 15 min.')
BF('pocao-regeneracao', 'Poção de Regeneração', '🌱', 14, 350, { nome: 'Regeneração', regenPct: 0.05, min: 10 }, 'raro', 'Regenera 5% da vida por turno de combate durante 10 min.')
BF('pocao-sombra', 'Poção da Sombra', '🌑', 12, 400, { nome: 'Sombra', esquiva: 0.15, crit: 0.08, min: 15 }, 'raro', 'Exclusiva do Ladino: +15% esquiva e +8% crítico por 15 min.', { classes: ['ladino'] })
BF('pocao-berserker', 'Poção Berserker', '😡', 25, 900, { nome: 'Berserker', atkPct: 0.45, defPct: -0.2, min: 10 }, 'epico', '+45% de ataque, -20% de defesa por 10 min.', { estoqueDia: 5 })
BF('pocao-lendaria', 'Poção dos Heróis', '🌟', 40, 3500, { nome: 'Heróis', atkPct: 0.35, defPct: 0.35, crit: 0.1, min: 20 }, 'lendario', '+35% ataque/defesa e +10% crítico por 20 min.', { estoqueDia: 2, reqChefes: 6 })

// ---------------------------------------------------------------- PERGAMINHOS
const PG = (id, nome, emoji, nv, preco, efeito, r, desc, extra = {}) => put(id, { nome, emoji, tipo: 'pergaminho', categoria: 'pergaminhos', nivelMin: nv, preco, venda: Math.round(preco / 3), loja: true, raridade: r, efeito, desc, ...extra })
PG('pergaminho-fuga', 'Pergaminho de Fuga', '📜', 3, 120, { fuga: true }, 'comum', 'Em combate: foge com 100% de chance (não funciona contra chefes).')
PG('pergaminho-protecao', 'Pergaminho de Proteção', '🔰', 10, 600, { buff: { nome: 'Proteção', defPct: 0.5, min: 5 } }, 'raro', '+50% de defesa por 5 min.')
PG('pergaminho-xp-p', 'Pergaminho de Sabedoria', '📘', 5, 400, { xp: 150 }, 'incomum', 'Concede 150 XP.', { estoqueDia: 3 })
PG('pergaminho-xp-m', 'Grande Pergaminho de Sabedoria', '📗', 15, 1500, { xp: 600 }, 'raro', 'Concede 600 XP.', { estoqueDia: 2 })
PG('pergaminho-xp-g', 'Pergaminho da Iluminação', '📙', 30, 6000, { xp: 2500 }, 'epico', 'Concede 2500 XP.', { estoqueDia: 1 })
PG('pergaminho-resetar', 'Pergaminho do Recomeço', '🔄', 10, 2000, { resetar: true }, 'raro', 'Devolve todos os pontos de atributo gastos para redistribuir.', { estoqueDia: 1 })
PG('pergaminho-pontos', 'Pergaminho do Poder', '✨', 20, 5000, { pontos: 1 }, 'epico', 'Concede +1 ponto de atributo livre.', { estoqueDia: 1 })

// ---------------------------------------------------------------- MATERIAIS (à venda: fabricação e aprimoramento)
const MT = (id, nome, emoji, preco, desc, extra = {}) => put(id, { nome, emoji, tipo: 'material', categoria: 'materiais', nivelMin: 1, preco, venda: Math.max(1, Math.round(preco / 3)), loja: true, raridade: 'comum', desc, ...extra })
MT('minerio-ferro', 'Minério de Ferro', '⛏️', 25, 'Usado por ferreiros em armas e armaduras.')
MT('couro-curtido', 'Couro Curtido', '🟫', 25, 'Usado em armaduras leves e acessórios.')
MT('tecido-arcano', 'Tecido Arcano', '🧵', 30, 'Fibra encantada para vestes e cajados.')
MT('erva-curativa', 'Erva Curativa', '🌿', 10, 'Base de poções de vida.')
MT('flor-mana', 'Flor de Mana', '🌸', 14, 'Base de poções de mana.')
MT('frasco-vazio', 'Frasco Vazio', '🫙', 6, 'Necessário para fabricar qualquer poção.')
MT('cristal-bruto', 'Cristal Bruto', '💎', 90, 'Cristal para itens mágicos raros.', { raridade: 'incomum', nivelMin: 10 })
MT('pedra-aprimoramento-p', 'Pedra de Aprimoramento Pequena', '🪨', 150, 'Aprimora equipamentos de +0 a +3.', { raridade: 'incomum', aprimora: 1 })
MT('pedra-aprimoramento-m', 'Pedra de Aprimoramento Média', '🔶', 600, 'Aprimora equipamentos de +3 a +6.', { raridade: 'raro', nivelMin: 15, aprimora: 2 })
MT('pedra-aprimoramento-g', 'Pedra de Aprimoramento Grande', '🔱', 2000, 'Aprimora equipamentos de +6 a +10.', { raridade: 'epico', nivelMin: 28, aprimora: 3 })
MT('racao-pet', 'Ração de Pet', '🍖', 40, 'Alimenta seu pet e o faz evoluir.', { categoria: 'especiais' })
// materiais de drop recebem descrição/raridade (continuam fora da loja)
const MATS = { gosma: 'comum', 'pele-lobo': 'comum', 'orelha-goblin': 'comum', 'asa-morcego': 'comum', osso: 'incomum', veneno: 'incomum', lodo: 'incomum', ectoplasma: 'raro', escama: 'raro', 'areia-magica': 'raro', bandagem: 'raro', 'pedra-lava': 'epico', 'escama-dragao': 'epico', 'essencia-vazio': 'lendario', 'coroa-goblin': 'raro' }
for (const [id, r] of Object.entries(MATS)) put(id, { categoria: 'materiais', raridade: r, desc: 'Material de monstro: serve para fabricação ou pode ser vendido.' })

// ---------------------------------------------------------------- ESPECIAIS (ovos de pet, caixas)
const ES = (id, nome, emoji, nv, preco, efeito, r, desc, extra = {}) => put(id, { nome, emoji, tipo: 'especial', categoria: 'especiais', nivelMin: nv, preco, venda: Math.round(preco / 4), loja: true, raridade: r, efeito, desc, ...extra })
ES('ovo-comum', 'Ovo Comum', '🥚', 5, 800, { ovo: 'comum' }, 'incomum', 'Choca um pet comum (use #usar ovo).', { estoqueDia: 2 })
ES('ovo-raro', 'Ovo Raro', '🥚', 15, 4000, { ovo: 'raro' }, 'raro', 'Choca um pet raro.', { estoqueDia: 1 })
ES('ovo-epico', 'Ovo Épico', '🥚', 30, 16000, { ovo: 'epico' }, 'epico', 'Choca um pet épico.', { estoqueDia: 1 })
ES('caixa-comum', 'Caixa Misteriosa', '🎁', 3, 300, { caixa: 'comum' }, 'incomum', 'Contém poções, materiais ou moedas.', { estoqueDia: 5 })
ES('caixa-rara', 'Baú do Aventureiro', '🧰', 15, 1500, { caixa: 'rara' }, 'raro', 'Contém poções melhores, pedras de aprimoramento ou moedas.', { estoqueDia: 3 })

// ---------------------------------------------------------------- FABRICÁVEIS (não vendidos: só por receita)
const FB = (id, nome, emoji, slot, nv, stats, r, classe) => put(id, { nome, emoji, tipo: slot === 'arma' ? 'arma' : slot, slot, categoria: slot === 'arma' ? 'armas' : 'armaduras', nivelMin: nv, preco: 0, venda: Math.round(nv * 90), loja: false, raridade: r, fabricavel: true, ...(classe ? { classes: [classe] } : {}), ...stats })
FB('adaga-viperina', 'Adaga da Víbora', '🐍', 'arma', 16, { atk: 28, crit: 0.05, esquiva: 0.02 }, 'raro', 'ladino')
FB('cajado-magma', 'Cajado de Magma', '🌋', 'arma', 22, { atk: 40, mana: 60 }, 'epico', 'mago')
FB('arco-escamas', 'Arco de Escamas', '🐍', 'arma', 20, { atk: 36, crit: 0.06 }, 'epico', 'arqueiro')
FB('espada-magma', 'Espada de Magma', '🔥', 'arma', 22, { atk: 40, vida: 60 }, 'epico', 'guerreiro')
FB('couraca-dragao', 'Couraça de Escamas de Dragão', '🐲', 'armadura', 34, { def: 46, vida: 120 }, 'epico')

// ---------------------------------------------------------------- finalização: descrições automáticas e categoria
const rot = { atk: '⚔️ATK', def: '🛡️DEF', vida: '❤️VIDA', mana: '💧MANA' }
for (const [id, it] of Object.entries(itens)) {
    if (!it.categoria) it.categoria = it.tipo === 'arma' ? 'armas' : ['armadura', 'capacete', 'luvas', 'botas'].includes(it.tipo) ? 'armaduras' : it.tipo === 'acessorio' ? 'acessorios' : it.tipo === 'pocao' ? 'pocoes' : it.tipo === 'material' ? 'materiais' : 'especiais'
    if (!it.raridade) it.raridade = 'comum'
    if (!it.desc) {
        const partes = [it.atk && `+${it.atk} ataque`, it.def && `+${it.def} defesa`, it.vida && `+${it.vida} vida`, it.mana && `+${it.mana} mana`, it.crit && `+${Math.round(it.crit * 1000) / 10}% crítico`, it.esquiva && `+${Math.round(it.esquiva * 1000) / 10}% esquiva`].filter(Boolean)
        it.desc = (partes.join(', ') || 'Item.') + (it.classes ? ` · Exclusivo: ${it.classes.join(', ')}.` : '.')
    }
    // potions antigas e novas com id existente já definidas acima; garante preço mínimo consistente
    if (it.loja && !(it.preco > 0)) throw new Error(`item de loja sem preço: ${id}`)
}
fs.writeFileSync(ARQ, JSON.stringify(itens, null, 1) + '\n')
console.log(`✅ ${Object.keys(itens).length} itens gravados em src/data/itens.json`)
