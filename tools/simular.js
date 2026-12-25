// Simulador de balanceamento: node tools/simular.js
// Cria personagens de cada classe em vários níveis, com equipamento "do tier certo",
// e mede vitória e desgaste médio contra monstros comuns e chefes.
const P = require('../src/lib/rpg/personagem')
const C = require('../src/lib/rpg/combate')
const E = require('../src/lib/rpg/economia')
const { CLASSES, MONSTROS, ITENS, AREAS } = require('../src/lib/rpg/conteudo-rpg')
const { rngDeterministico } = require('../src/lib/aleatorio')

const TIERS = [1, 6, 12, 20, 30]
const tierDe = (n) => TIERS.filter((t) => n >= t).length   // 1..5
const ARMA = { guerreiro: 'espada', mago: 'cajado', arqueiro: 'arco', ladino: 'adaga' }

function montar(classe, nivel) {
    const j = P.novoPersonagem('Sim', classe, 0)
    while (j.nivel < nivel) P.subirNivel(j)
    // pontos livres: metade principal, metade vitalidade
    const prin = CLASSES[classe].principal
    while (j.pontos > 0) { P.distribuir(j, j.pontos % 2 ? prin : 'vitalidade', 1) }
    const t = tierDe(nivel)
    j.equip.arma = t === 1 ? `${ARMA[classe]}-simples` : `${ARMA[classe]}-t${t}`
    j.equip.armadura = t === 1 ? 'roupas-simples' : `armadura-t${t}`
    j.inventario = { 'pocao-vida-m': 3, 'pocao-vida-g': 3, 'pocao-mana-m': 3 }
    const s = P.statsDe(j); j.vida = s.maxVida; j.mana = s.maxMana
    return j
}

function lutar(j, monstroId, rng) {
    const s0 = P.statsDe(j); j.vida = s0.maxVida; j.mana = s0.maxMana
    const pocoes = { 'pocao-vida-m': 3, 'pocao-vida-g': 3 }
    j.inventario = { ...pocoes, 'pocao-mana-m': 2 }
    C.iniciar(j, monstroId); let turnos = 0, usouPocao = 0
    while (j.combate && turnos++ < 80) {
        const s = P.statsDe(j)
        let acao = { tipo: 'atacar' }
        const hs = C.habilidadesDe(j).filter((h) => h.tipo === 'dano' && j.mana >= h.custo).sort((a, b) => b.mult - a.mult)
        if (hs.length) acao = { tipo: 'habilidade', habilidade: hs[0] }
        if (j.vida < s.maxVida * 0.4) {
            const p = ['pocao-vida-g', 'pocao-vida-m'].find((id) => E.qtdDe(j, id) > 0)
            if (p) { acao = { tipo: 'item', item: p }; usouPocao++ }
        }
        const cura = C.habilidadesDe(j).find((h) => h.tipo === 'cura' && j.mana >= h.custo)
        if (cura && j.vida < s.maxVida * 0.4 && acao.tipo !== 'item') acao = { tipo: 'habilidade', habilidade: cura }
        const r = C.turno(j, acao, { rng })
        if (r.fim === 'vitoria') return { vitoria: true, perda: 1 - Math.max(0, j.vida) / s.maxVida, pocoes: usouPocao }
        if (r.fim === 'derrota') return { vitoria: false, perda: 1, pocoes: usouPocao }
    }
    return { vitoria: false, perda: 1, pocoes: usouPocao }
}

function tabelaChefes(N) {
    console.log('\nCHEFES (jogador no nível do chefe -2, com 3+3 poções): classe  nivel  vit%  desgaste%')
    for (const [area, def] of Object.entries(AREAS)) {
        const chefe = def.chefe, nv = Math.max(1, MONSTROS[chefe].nivel - 2)
        for (const classe of Object.keys(CLASSES)) {
            const j = montar(classe, nv); let v = 0, d = 0
            for (let i = 0; i < N; i++) { const r = lutar(j, chefe, rng); v += r.vitoria; d += r.perda }
            console.log(`  ${chefe.padEnd(13)} ${classe.padEnd(9)} nv${String(nv).padStart(2)}  ${(100 * v / N).toFixed(0).padStart(4)}%  ${(100 * d / N).toFixed(0).padStart(4)}%`)
        }
    }
}
const N = Number(process.argv[2] || 150)
const rng = rngDeterministico(42)
console.log('classe    nivel | comum: vit%  desgaste% pocoes | chefe: vit%  desgaste%')
for (const nivel of [1, 3, 5, 8, 10, 15, 20, 25, 30, 40]) {
    for (const classe of Object.keys(CLASSES)) {
        const j = montar(classe, nivel)
        const comuns = Object.keys(MONSTROS).filter((id) => !MONSTROS[id].chefe && MONSTROS[id].nivel <= nivel + 1 && MONSTROS[id].nivel >= nivel - 4)
        const area = Object.keys(AREAS).filter((a) => AREAS[a].nivelMin <= nivel).pop()
        const chefe = AREAS[area].chefe
        if (!comuns.length) continue
        let v = 0, d = 0, pc = 0
        for (let i = 0; i < N; i++) { const r = lutar(j, comuns[i % comuns.length], rng); v += r.vitoria; d += r.perda; pc += r.pocoes }
        if (process.argv[3] === 'chefes') continue
        let vc = 0, dc = 0
        const M = Math.max(30, N / 3 | 0)
        for (let i = 0; i < M; i++) { const r = lutar(j, chefe, rng); vc += r.vitoria; dc += r.perda }
        console.log(`${classe.padEnd(9)} ${String(nivel).padStart(3)}   | ${(100 * v / N).toFixed(0).padStart(4)}%  ${(100 * d / N).toFixed(0).padStart(6)}%  ${(pc / N).toFixed(1).padStart(5)}  | ${(100 * vc / M).toFixed(0).padStart(4)}%  ${(100 * dc / M).toFixed(0).padStart(6)}%  (${chefe} nv${MONSTROS[chefe].nivel})`)
    }
}

if (process.argv[3] === 'chefes') tabelaChefes(Math.max(40, N))
