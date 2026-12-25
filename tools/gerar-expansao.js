// ============================================================
// 🛠️ GERADOR DA EXPANSÃO  —  rodar DEPOIS de tools/gerar-itens.js
//   node tools/gerar-itens.js && node tools/gerar-expansao.js
// Acrescenta ao src/data/itens.json: armas e armaduras das 8 novas classes, espadas grandes, lanças,
// escudos/mão secundária, capas, poções novas (sorte, crítico, destreza, XP, proteção...), anéis/amuletos
// com os novos atributos e relíquias exclusivas (raridade mítica). Idempotente.
// Escala: mesma curva de tiers do gerar-itens.js (t2 comum … t7 mítico).
// ============================================================
const fs = require('fs'), path = require('path')
const ARQ = path.join(__dirname, '..', 'src', 'data', 'itens.json')
const itens = JSON.parse(fs.readFileSync(ARQ, 'utf8'))
const meus = new Set()
const put = (id, it) => { meus.add(id); itens[id] = { ...(itens[id] || {}), ...it } }

const RAR = { 2: 'comum', 3: 'incomum', 4: 'raro', 5: 'epico', 6: 'lendario', 7: 'mitico' }
const T = { 2: { nv: 6, atk: 10, def: 6, preco: 150 }, 3: { nv: 12, atk: 20, def: 12, preco: 600 }, 4: { nv: 20, atk: 34, def: 20, preco: 2000 },
    5: { nv: 30, atk: 52, def: 30, preco: 6000 }, 6: { nv: 40, atk: 74, def: 42, preco: 16000 }, 7: { nv: 48, atk: 100, def: 56, preco: 40000, chefes: 10 } }
const pct = (v) => +v.toFixed(3)
// tabela de escala por tier para bônus percentuais (índice = tier-2)
const esc = (base) => (t) => pct(base * (t - 1) / 3)

// ---------------------------------------------------------------- ARMAS por classe nova
// linha principal (t2..t7) e linha alternativa (t3..t6). `b` = bônus por tier (função de t).
const ARMAS = {
    paladino: [
        { pre: 'maca', emoji: '🔨', nomes: ['Maça de Ferro', 'Maça Consagrada', 'Maça Radiante', 'Maça do Juramento', 'Maça do Sol Nascente', 'Martelo do Último Amanhecer'], mult: 1, b: (t) => ({ vida: 8 * t }) },
        { pre: 'martelo-sagrado', emoji: '⚒️', alt: true, nomes: ['Martelo Sagrado', 'Martelo da Fé', 'Martelo da Aurora', 'Martelo Celestial'], mult: 0.92, b: (t) => ({ regenPct: pct(0.001 * t), defPct: pct(0.004 * t) }) }
    ],
    assassino: [
        { pre: 'punhal', emoji: '🗡️', nomes: ['Punhal Simples', 'Punhal Envenenado', 'Punhal Letal', 'Punhal do Silêncio', 'Punhal Eclipse', 'Punhal do Fim'], mult: 1, b: (t) => ({ crit: pct(0.006 * t), critDano: pct(0.015 * t) }) },
        { pre: 'katana', emoji: '⚔️', alt: true, nomes: ['Katana Fantasma', 'Katana Carmesim', 'Katana Sombria', 'Katana do Vazio'], mult: 0.97, b: (t) => ({ precisao: pct(0.006 * t), crit: pct(0.004 * t) }) }
    ],
    berserker: [
        { pre: 'machado-grande', emoji: '🪓', duasMaos: true, nomes: ['Machado Grande', 'Machado Sanguinário', 'Machado Dilacerador', 'Machado da Fúria', 'Machado do Ragnarok', 'Machado do Fim dos Tempos'], mult: 1.1, b: (t) => ({ critDano: pct(0.01 * t) }) },
        { pre: 'martelo-guerra', emoji: '🔨', duasMaos: true, alt: true, nomes: ['Martelo de Guerra', 'Martelo Esmaga-Crânios', 'Martelo Trovejante', 'Martelo Titânico'], mult: 1.05, b: (t) => ({ atkPct: pct(0.008 * t) }) }
    ],
    necromante: [
        { pre: 'cetro', emoji: '🪦', nomes: ['Cetro Ósseo', 'Cetro Sepulcral', 'Cetro Espectral', 'Cetro do Ceifador', 'Cetro da Cripta Eterna', 'Cetro do Rei Morto'], mult: 1, b: (t) => ({ mana: 8 * t, resElem: pct(0.005 * t) }) },
        { pre: 'foice', emoji: '⚰️', alt: true, nomes: ['Foice Sombria', 'Foice Fúnebre', 'Foice Espectral', 'Foice da Ceifa'], mult: 0.95, b: (t) => ({ crit: pct(0.005 * t), mana: 5 * t }) }
    ],
    invocador: [
        { pre: 'totem', emoji: '🗿', nomes: ['Totem Entalhado', 'Totem Ancestral', 'Totem Rúnico', 'Totem dos Espíritos', 'Totem Primordial', 'Totem do Pacto Eterno'], mult: 0.9, b: (t) => ({ mana: 10 * t, controle: pct(0.006 * t) }) },
        { pre: 'grimorio', emoji: '📕', alt: true, nomes: ['Grimório Antigo', 'Grimório Proibido', 'Grimório Abissal', 'Grimório dos Pactos'], mult: 0.9, b: (t) => ({ mana: 12 * t, controle: pct(0.005 * t) }) }
    ],
    'cavaleiro-arcano': [
        { pre: 'espada-runica', emoji: '🗡️', nomes: ['Espada Rúnica', 'Espada Encantada', 'Espada Arcana', 'Espada Astral', 'Espada do Crepúsculo', 'Espada do Fim da Magia'], mult: 0.98, b: (t) => ({ mana: 6 * t, vida: 4 * t }) },
        { pre: 'lanca-arcana', emoji: '🔱', alt: true, nomes: ['Lança Arcana', 'Lança Cintilante', 'Lança Estelar', 'Lança Cósmica'], mult: 0.95, b: (t) => ({ precisao: pct(0.005 * t), mana: 5 * t }) }
    ],
    monge: [
        { pre: 'manoplas', emoji: '🥊', nomes: ['Faixas de Treino', 'Manoplas de Ferro', 'Manoplas do Vento', 'Punhos do Dragão', 'Punhos da Iluminação', 'Punhos do Céu Quebrado'], mult: 0.98, b: (t) => ({ velocidade: pct(0.005 * t), esquiva: pct(0.003 * t) }) },
        { pre: 'bastao', emoji: '🥢', alt: true, nomes: ['Bastão de Bambu', 'Bastão de Ferro', 'Bastão Zen', 'Bastão do Mestre'], mult: 0.94, b: (t) => ({ mana: 5 * t, esquiva: pct(0.004 * t) }) }
    ],
    druida: [
        { pre: 'cajado-druida', emoji: '🌿', nomes: ['Cajado de Carvalho', 'Cajado Selvagem', 'Cajado das Raízes', 'Cajado da Lua', 'Cajado do Bosque Ancestral', 'Cajado de Yggdrasil'], mult: 0.95, b: (t) => ({ regenPct: pct(0.0012 * t), mana: 6 * t }) },
        { pre: 'garras', emoji: '🐾', alt: true, nomes: ['Garras de Lobo', 'Garras de Urso', 'Garras de Fera Alfa', 'Garras do Espírito Selvagem'], mult: 0.97, b: (t) => ({ crit: pct(0.004 * t), velocidade: pct(0.003 * t) }) }
    ]
}
for (const [classe, linhas] of Object.entries(ARMAS)) {
    for (const L of linhas) {
        const tiers = L.alt ? [3, 4, 5, 6] : [2, 3, 4, 5, 6, 7]
        tiers.forEach((t) => {
            const X = T[t], k = L.alt ? t - 3 : t - 2
            put(`${L.pre}-t${t}`, {
                nome: L.nomes[k], emoji: L.emoji, tipo: 'arma', slot: 'arma', categoria: 'armas', classes: [classe], nivelMin: X.nv,
                atk: Math.round(X.atk * L.mult), preco: Math.round(X.preco * (L.alt ? 1.1 : 1)), venda: Math.round(X.preco * (L.alt ? 0.55 : 0.5)),
                loja: true, raridade: RAR[t], ...(L.duasMaos ? { duasMaos: true } : {}), ...(t < 4 ? {} : L.b(t - 2)), ...(X.chefes && !L.alt ? { reqChefes: X.chefes } : {})
            })
        })
    }
}

// ---------------------------------------------------------------- ARMAS GENÉRICAS NOVAS (espada grande, lança)
const GEN = [
    { pre: 'espada-grande', emoji: '🗡️', classes: ['guerreiro', 'paladino', 'berserker'], duasMaos: true, mult: 1.12, nomes: ['Espada Grande de Ferro', 'Montante de Aço', 'Montante Rúnico', 'Espada do Colosso'], b: (t) => ({ critDano: pct(0.008 * t) }) },
    { pre: 'lanca', emoji: '🔱', classes: ['guerreiro', 'paladino', 'cavaleiro-arcano', 'monge'], mult: 1.0, nomes: ['Lança de Guarda', 'Lança de Cavalaria', 'Lança Rúnica', 'Lança do Dragão'], b: (t) => ({ precisao: pct(0.005 * t), vida: 4 * t }) }
]
for (const G of GEN) {
    ;[3, 4, 5, 6].forEach((t, k) => {
        const X = T[t]
        put(`${G.pre}-t${t}`, { nome: G.nomes[k], emoji: G.emoji, tipo: 'arma', slot: 'arma', categoria: 'armas', classes: G.classes, nivelMin: X.nv,
            atk: Math.round(X.atk * G.mult), preco: Math.round(X.preco * 1.1), venda: Math.round(X.preco * 0.55), loja: true, raridade: RAR[t], ...(G.duasMaos ? { duasMaos: true } : {}), ...(t < 4 ? {} : G.b(t - 2)) })
    })
}

// ---------------------------------------------------------------- ARMADURAS (4 peças) das 8 novas classes
const PECA = { armadura: { k: 1, p: 0.8, e: '🥋' }, capacete: { k: 0.4, p: 0.35, e: '⛑️' }, luvas: { k: 0.25, p: 0.3, e: '🧤' }, botas: { k: 0.25, p: 0.3, e: '🥾' } }
const MAT = { 2: 'Ferro', 3: 'Aço', 4: 'Runas', 5: 'Dragão', 6: 'Titã', 7: 'Eras' }
// f: fator de defesa · extra(p, t): bônus específicos da identidade da classe
const CONJ = {
    paladino: { nome: 'Luz Sagrada', f: 1.1, pecas: { armadura: 'Armadura', capacete: 'Elmo', luvas: 'Manoplas', botas: 'Grevas' }, extra: (p, t) => ({ vida: Math.round({ armadura: 1, capacete: 0.5, luvas: 0.3, botas: 0.3 }[p] * (6 + t * 5)), ...(p === 'capacete' ? { regenPct: pct(0.0008 * t) } : {}) }) },
    assassino: { nome: 'Lâmina Noturna', f: 0.75, pecas: { armadura: 'Traje', capacete: 'Máscara', luvas: 'Luvas', botas: 'Botas' }, extra: (p, t) => ({ ...(p === 'luvas' || p === 'capacete' ? { crit: pct(0.004 * t + 0.003) } : {}), ...(p === 'botas' ? { esquiva: pct(0.004 * t + 0.004) } : {}), ...(p === 'armadura' ? { critDano: pct(0.01 * t) } : {}) }) },
    berserker: { nome: 'Fúria Tribal', f: 0.95, pecas: { armadura: 'Peitoral', capacete: 'Elmo Chifrudo', luvas: 'Braçais', botas: 'Botas Pesadas' }, extra: (p, t) => ({ vida: Math.round({ armadura: 1, capacete: 0.6, luvas: 0.3, botas: 0.3 }[p] * (8 + t * 6)), ...(p === 'luvas' ? { atkPct: pct(0.004 * t) } : {}) }) },
    necromante: { nome: 'Vestes Fúnebres', f: 0.6, pecas: { armadura: 'Manto', capacete: 'Capuz', luvas: 'Luvas Ósseas', botas: 'Botas Sepulcrais' }, extra: (p, t) => ({ mana: Math.round({ armadura: 1, capacete: 0.6, luvas: 0.4, botas: 0.4 }[p] * (7 + t * 6)), resElem: pct((p === 'armadura' ? 0.006 : 0.003) * t) }) },
    invocador: { nome: 'Pacto Espiritual', f: 0.6, pecas: { armadura: 'Túnica', capacete: 'Diadema', luvas: 'Luvas', botas: 'Sandálias' }, extra: (p, t) => ({ mana: Math.round({ armadura: 1, capacete: 0.6, luvas: 0.4, botas: 0.4 }[p] * (8 + t * 6)), ...(p === 'capacete' || p === 'luvas' ? { controle: pct(0.005 * t) } : {}) }) },
    'cavaleiro-arcano': { nome: 'Aço Encantado', f: 0.9, pecas: { armadura: 'Armadura', capacete: 'Elmo', luvas: 'Manoplas', botas: 'Grevas' }, extra: (p, t) => ({ mana: Math.round({ armadura: 1, capacete: 0.5, luvas: 0.4, botas: 0.3 }[p] * (5 + t * 4)), vida: Math.round({ armadura: 1, capacete: 0.4, luvas: 0.2, botas: 0.2 }[p] * (4 + t * 4)) }) },
    monge: { nome: 'Vestes do Templo', f: 0.7, pecas: { armadura: 'Hábito', capacete: 'Faixa', luvas: 'Bandagens', botas: 'Sandálias' }, extra: (p, t) => ({ ...(p === 'botas' ? { velocidade: pct(0.005 * t + 0.004) } : {}), esquiva: pct((p === 'armadura' ? 0.004 : 0.002) * t), ...(p === 'capacete' ? { controle: pct(0.004 * t) } : {}) }) },
    druida: { nome: 'Folhas Vivas', f: 0.7, pecas: { armadura: 'Veste', capacete: 'Coroa', luvas: 'Luvas', botas: 'Botas' }, extra: (p, t) => ({ ...(p === 'armadura' ? { regenPct: pct(0.0008 * t) } : {}), resElem: pct(0.003 * t), mana: Math.round({ armadura: 1, capacete: 0.5, luvas: 0.3, botas: 0.3 }[p] * (6 + t * 5)) }) }
}
for (const [classe, K] of Object.entries(CONJ)) {
    for (const t of [2, 3, 4, 5, 6, 7]) {
        const X = T[t]
        for (const [p, P] of Object.entries(PECA)) {
            put(`${classe}-${p}-t${t}`, {
                nome: `${K.pecas[p]} de ${MAT[t]} (${K.nome})`, emoji: P.e, tipo: p, slot: p, categoria: 'armaduras', classes: [classe], nivelMin: X.nv,
                def: Math.max(1, Math.round(X.def * P.k * K.f)), preco: Math.round(X.preco * P.p), venda: Math.round(X.preco * P.p * 0.5), loja: true,
                raridade: RAR[t], ...(t < 3 ? {} : K.extra(p, t - 1)), ...(X.chefes ? { reqChefes: Math.ceil(X.chefes / 2) } : {})
            })
        }
    }
}

// ---------------------------------------------------------------- MÃO SECUNDÁRIA (escudos e focos) e CAPAS
const SEC = [
    { pre: 'escudo', emoji: '🛡️', nome: ['Escudo de Madeira', 'Escudo de Aço', 'Escudo Reforçado', 'Escudo da Muralha', 'Escudo do Guardião', 'Égide Eterna'], classes: ['guerreiro', 'paladino', 'cavaleiro-arcano'], def: 0.7, b: (t) => ({ reducao: pct(0.004 * t), vida: 6 * t }) },
    { pre: 'tomo', emoji: '📖', nome: ['Tomo Simples', 'Tomo de Estudos', 'Tomo Arcano', 'Tomo Profundo', 'Tomo do Mestre', 'Tomo Cósmico'], classes: ['mago', 'necromante', 'invocador', 'druida'], def: 0.2, b: (t) => ({ mana: 9 * t, controle: pct(0.004 * t) }) },
    { pre: 'aljava', emoji: '🏹', nome: ['Aljava de Couro', 'Aljava Reforçada', 'Aljava Élfica', 'Aljava do Caçador', 'Aljava Celeste', 'Aljava do Infinito'], classes: ['arqueiro'], def: 0.2, b: (t) => ({ precisao: pct(0.006 * t), crit: pct(0.003 * t) }) },
    { pre: 'adaga-mao', emoji: '🔪', nome: ['Adaga de Mão', 'Adaga Afiada', 'Adaga Sorrateira', 'Adaga Rubra', 'Adaga Espectral', 'Presa do Vazio'], classes: ['ladino', 'assassino'], def: 0.2, b: (t) => ({ crit: pct(0.004 * t), esquiva: pct(0.003 * t) }) },
    { pre: 'talisma', emoji: '🧿', nome: ['Talismã de Papel', 'Talismã de Jade', 'Talismã do Vento', 'Talismã do Lótus', 'Talismã Dracônico', 'Talismã Celestial'], classes: ['monge', 'berserker'], def: 0.3, b: (t) => ({ velocidade: pct(0.004 * t), vida: 5 * t }) }
]
for (const S of SEC) {
    for (const t of [2, 3, 4, 5, 6, 7]) {
        const X = T[t]
        put(`${S.pre}-t${t}`, { nome: S.nome[t - 2], emoji: S.emoji, tipo: 'secundaria', slot: 'secundaria', categoria: 'armaduras', classes: S.classes, nivelMin: X.nv,
            def: Math.max(1, Math.round(X.def * S.def * 0.6)), preco: Math.round(X.preco * 0.6), venda: Math.round(X.preco * 0.3), loja: true, raridade: RAR[t], ...(t < 3 ? {} : S.b(t - 1)), ...(X.chefes ? { reqChefes: 5 } : {}) })
    }
}
const CAPAS = [
    { pre: 'capa-guerra', emoji: '🧥', nome: 'Capa de Guerra', classes: ['guerreiro', 'paladino', 'berserker', 'cavaleiro-arcano'], b: (t) => ({ vida: 8 * t, defPct: pct(0.004 * t) }) },
    { pre: 'capa-arcana', emoji: '🧣', nome: 'Capa Arcana', classes: ['mago', 'necromante', 'invocador', 'druida'], b: (t) => ({ mana: 10 * t, controle: pct(0.004 * t) }) },
    { pre: 'capa-sombria', emoji: '🥷', nome: 'Capa Sombria', classes: ['ladino', 'assassino', 'arqueiro', 'monge'], b: (t) => ({ esquiva: pct(0.005 * t), velocidade: pct(0.003 * t) }) }
]
for (const C of CAPAS) {
    for (const t of [3, 4, 5, 6, 7]) {
        const X = T[t]
        put(`${C.pre}-t${t}`, { nome: `${C.nome} ${['I', 'II', 'III', 'IV', 'V'][t - 3]}`, emoji: C.emoji, tipo: 'capa', slot: 'capa', categoria: 'armaduras', classes: C.classes, nivelMin: X.nv,
            def: Math.max(1, Math.round(X.def * 0.15)), preco: Math.round(X.preco * 0.45), venda: Math.round(X.preco * 0.22), loja: true, raridade: RAR[t], ...C.b(t - 1), ...(X.chefes ? { reqChefes: 5 } : {}) })
    }
}

// ---------------------------------------------------------------- ACESSÓRIOS COM OS NOVOS ATRIBUTOS
const AC = (id, nome, emoji, slot, nv, preco, stats, r, extra = {}) => put(id, { nome, emoji, tipo: 'acessorio', slot, categoria: 'acessorios', nivelMin: nv, preco, venda: Math.round(preco / 2), loja: true, raridade: r, ...stats, ...extra })
AC('anel-trevo', 'Anel do Trevo', '🍀', 'anel', 10, 1200, { sorte: 0.03 }, 'incomum')
AC('anel-foco', 'Anel do Foco', '🎯', 'anel', 14, 1800, { precisao: 0.03, crit: 0.01 }, 'incomum')
AC('anel-velocista', 'Anel do Velocista', '⚡', 'anel', 18, 2400, { velocidade: 0.03, esquiva: 0.01 }, 'raro')
AC('anel-pureza', 'Anel da Pureza', '✨', 'anel', 24, 4200, { resElem: 0.06, reducao: 0.01 }, 'epico')
AC('anel-fortuna', 'Anel da Fortuna', '💰', 'anel', 32, 9000, { sorte: 0.06, xpPct: 0.03 }, 'epico')
AC('amuleto-vigia', 'Amuleto do Vigia', '👁️', 'amuleto', 12, 1600, { precisao: 0.03, resElem: 0.03 }, 'incomum')
AC('amuleto-mente', 'Amuleto da Mente Clara', '🧠', 'amuleto', 20, 3200, { controle: 0.05, mana: 40 }, 'raro')
AC('amuleto-sorte-2', 'Amuleto da Boa Fortuna', '🎲', 'amuleto', 28, 7000, { sorte: 0.06, crit: 0.02 }, 'epico')
AC('amuleto-bastiao', 'Amuleto do Bastião', '🏰', 'amuleto', 36, 14000, { reducao: 0.03, defPct: 0.03, vida: 150 }, 'lendario')
AC('amuleto-cosmos', 'Amuleto do Cosmos', '🌌', 'amuleto', 48, 42000, { sorte: 0.06, resElem: 0.1, crit: 0.04, regenPct: 0.003 }, 'mitico', { reqChefes: 10 })
AC('anel-eternidade', 'Anel da Eternidade', '♾️', 'anel', 48, 42000, { atkPct: 0.05, critDano: 0.1, velocidade: 0.03 }, 'mitico', { reqChefes: 10 })

// relíquias exclusivas por classe (categoria "exclusivos"; uma por classe nova e antiga)
const REL = {
    guerreiro: ['Brasão do Campeão', '🏅', { defPct: 0.05, vida: 200, atk: 12 }], mago: ['Esfera do Arquimago', '🔮', { mana: 220, controle: 0.06, atk: 12 }],
    arqueiro: ['Olho do Falcão', '🦅', { precisao: 0.06, crit: 0.05, atk: 12 }], ladino: ['Moeda do Ladrão Rei', '🪙', { crit: 0.05, esquiva: 0.05, sorte: 0.03 }],
    paladino: ['Selo da Aurora', '☀️', { regenPct: 0.003, defPct: 0.05, vida: 160 }], assassino: ['Coração de Sombra', '🖤', { critDano: 0.15, crit: 0.04, velocidade: 0.03 }],
    berserker: ['Dente do Fenrir', '🐺', { atkPct: 0.06, critDano: 0.1, vida: 150 }], necromante: ['Filactério Rachado', '💀', { mana: 180, resElem: 0.08, atkPct: 0.03 }],
    invocador: ['Pacto do Eterno', '📿', { mana: 200, controle: 0.08 }], 'cavaleiro-arcano': ['Sigilo Duplo', '⚜️', { mana: 120, vida: 120, defPct: 0.03, atk: 8 }],
    monge: ['Terço do Despertar', '☸️', { velocidade: 0.05, esquiva: 0.04, controle: 0.04 }], druida: ['Semente do Mundo', '🌱', { regenPct: 0.004, resElem: 0.07, mana: 140 }]
}
for (const [c, [nome, emoji, st]] of Object.entries(REL)) put(`relicario-${c}`, { nome: `${nome}`, emoji, tipo: 'acessorio', slot: 'acessorio', categoria: 'exclusivos', classes: [c], nivelMin: 40, preco: 30000, venda: 15000, loja: true, raridade: 'lendario', reqChefes: 6, ...st })

// ---------------------------------------------------------------- POÇÕES NOVAS
// efeito.buff: { nome, grupo, min, ...bônus }. `grupo` igual = substitui (não acumula); grupos diferentes somam até os tetos de formulas.js
const PO = (id, nome, emoji, nv, preco, buff, r, desc, extra = {}) => put(id, { nome, emoji, tipo: 'pocao', categoria: 'pocoes', nivelMin: nv, preco, venda: Math.round(preco / 2), loja: true, raridade: r, efeito: { buff }, desc, ...extra })
// nomes antigos recebem grupo (mantendo ids, preços e efeitos)
const GR = { 'pocao-forca': 'forca', 'pocao-defesa': 'defesa', 'pocao-critico': 'critico', 'pocao-agilidade': 'destreza', 'pocao-regeneracao': 'regen', 'pocao-sombra': 'destreza', 'pocao-berserker': 'forca', 'pocao-lendaria': 'heroi' }
for (const [id, g] of Object.entries(GR)) if (itens[id]) itens[id].efeito.buff.grupo = g
// sorte
PO('pocao-sorte', 'Poção da Sorte', '🍀', 5, 200, { nome: 'Sorte', grupo: 'sorte', sorte: 0.08, min: 20 }, 'incomum', '+8% de sorte (drops e moedas) por 20 min.')
PO('pocao-fortuna', 'Poção da Fortuna', '💰', 14, 600, { nome: 'Fortuna', grupo: 'sorte', sorte: 0.14, min: 20 }, 'raro', '+14% de sorte por 20 min.')
PO('elixir-boa-sorte', 'Elixir da Boa Sorte', '🌈', 26, 2200, { nome: 'Boa Sorte', grupo: 'sorte', sorte: 0.2, crit: 0.02, min: 20 }, 'epico', '+20% de sorte e +2% crítico por 20 min.')
PO('elixir-fortuna-suprema', 'Elixir da Fortuna Suprema', '👑', 40, 6500, { nome: 'Fortuna Suprema', grupo: 'sorte', sorte: 0.28, crit: 0.03, min: 25 }, 'lendario', '+28% de sorte e +3% crítico por 25 min.', { estoqueDia: 3 })
// crítico (os antigos continuam: pocao-critico)
PO('elixir-precisao-mortal', 'Elixir de Precisão Mortal', '🎯', 24, 1500, { nome: 'Precisão Mortal', grupo: 'critico', crit: 0.14, precisao: 0.05, min: 15 }, 'epico', '+14% de crítico e +5% de precisão por 15 min.')
PO('elixir-golpe-critico', 'Elixir de Golpe Crítico', '💥', 36, 4200, { nome: 'Golpe Crítico', grupo: 'critico', crit: 0.16, critDano: 0.25, min: 15 }, 'lendario', '+16% de crítico e +25% de dano crítico por 15 min.', { estoqueDia: 4 })
// destreza
PO('pocao-destreza', 'Poção de Destreza', '🏃', 6, 220, { nome: 'Destreza', grupo: 'destreza', attrPct: { destreza: 0.15 }, esquiva: 0.03, min: 15 }, 'incomum', '+15% de destreza e +3% de esquiva por 15 min.')
PO('elixir-agilidade', 'Elixir de Agilidade', '🌬️', 18, 900, { nome: 'Agilidade', grupo: 'destreza', attrPct: { destreza: 0.2 }, velocidade: 0.06, min: 15 }, 'raro', '+20% de destreza e +6% de velocidade por 15 min.')
PO('elixir-reflexos', 'Elixir de Reflexos', '⚡', 30, 2800, { nome: 'Reflexos', grupo: 'destreza', attrPct: { destreza: 0.25 }, velocidade: 0.1, esquiva: 0.06, min: 15 }, 'epico', '+25% de destreza, +10% de velocidade e +6% de esquiva por 15 min.')
// outras
PO('pocao-resistencia', 'Poção de Vigor', '🧱', 12, 350, { nome: 'Vigor', grupo: 'reducao', reducao: 0.08, min: 15 }, 'raro', '-8% de dano recebido por 15 min.')
PO('pocao-experiencia', 'Poção de Experiência', '📈', 10, 800, { nome: 'Experiência', grupo: 'xp', xpPct: 0.2, min: 30 }, 'raro', '+20% de XP de combate por 30 min.', { estoqueDia: 4 })
PO('elixir-experiencia', 'Elixir do Sábio', '🎓', 30, 3000, { nome: 'Sábio', grupo: 'xp', xpPct: 0.35, min: 30 }, 'epico', '+35% de XP de combate por 30 min.', { estoqueDia: 2 })
PO('pocao-protecao', 'Poção de Proteção', '🔰', 8, 260, { nome: 'Proteção', grupo: 'defesa', defPct: 0.15, reducao: 0.03, min: 15 }, 'incomum', '+15% de defesa e -3% de dano recebido por 15 min.')
PO('pocao-resistencia-elemental', 'Poção de Resistência Elemental', '🌀', 16, 550, { nome: 'Res. Elemental', grupo: 'elemental', resElem: 0.2, min: 15 }, 'raro', '-20% de dano de monstros elementais por 15 min.')
PO('elixir-resistencia-elemental', 'Elixir da Resistência Suprema', '🔮', 34, 3200, { nome: 'Res. Suprema', grupo: 'elemental', resElem: 0.35, min: 20 }, 'epico', '-35% de dano de monstros elementais por 20 min.')
// Sem raridade mítica em poção: o topo é lendário. Mítico fica para equipamento de fim de jogo.

// descrição automática dos itens novos (mesmos rótulos usados no jogo)
const ROT = [['atk', '+{v} ataque'], ['def', '+{v} defesa'], ['vida', '+{v} vida'], ['mana', '+{v} mana']]
const ROTP = [['atkPct', 'ataque'], ['defPct', 'defesa'], ['crit', 'crítico'], ['critDano', 'dano crítico'], ['esquiva', 'esquiva'], ['precisao', 'precisão'], ['sorte', 'sorte'], ['velocidade', 'velocidade'],
    ['resElem', 'res. elemental'], ['reducao', 'redução de dano'], ['regenPct', 'regeneração/turno'], ['xpPct', 'XP'], ['controle', 'controle mágico']]
for (const id of meus) {
    const it = itens[id]
    if (it.tipo === 'pocao' || it.desc) continue
    const partes = ROT.filter(([k]) => it[k]).map(([k, f]) => f.replace('{v}', it[k]))
    for (const [k, n] of ROTP) if (it[k]) partes.push(`+${Math.round(it[k] * 1000) / 10}% ${n}`)
    it.desc = (partes.join(', ') || 'Item.') + (it.duasMaos ? ' · Duas mãos.' : '') + (it.classes ? ` · Exclusivo: ${it.classes.join(', ')}.` : '.')
}
fs.writeFileSync(ARQ, JSON.stringify(itens, null, 1) + '\n')
console.log(`✅ expansão aplicada: ${Object.keys(itens).length} itens`)
