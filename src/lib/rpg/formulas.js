// ============================================================
// 📐 FÓRMULAS E LIMITES DO RPG — ponto único de balanceamento
// ------------------------------------------------------------
// TODO bônus (raça, classe, equipamento, pet, poção, habilidade) é somado aqui e
// passa pelos MESMOS tetos (CAPS). Assim nenhuma combinação consegue valores
// absurdos, não importa quantas fontes se acumulem.
//
//   dano     = ataque·mult·(0,9..1,1) − defesa efetiva·0,6   (mín. 1)   [combate.calcularDano]
//   defesa efetiva = defesa·(1 − ignoraDef − precisão)
//   crítico  = 5% + 0,5%·destreza + bônus            (teto 50%)   dano crítico 1,6x + bônus (teto 2,6x)
//   esquiva  = 0,3%·destreza + bônus                 (teto 35%)
//   velocidade = chance de o inimigo perder o turno  (teto 25%)
//   resistência elemental: reduz o dano de monstros elementais (teto 50%; pode ser negativa até −20%)
//   redução geral (resistência): reduz todo dano recebido (teto 40%)
//   sorte: aumenta chance de drops (+% relativo) e moedas (+metade disso) (teto 35%)
//   controle mágico: reduz o custo de mana das habilidades (teto 30%)
// ============================================================

const CAPS = {
    atkPct: 0.6, defPct: 0.6, maxVidaPct: 0.3, maxManaPct: 0.3,
    crit: 0.5, critDano: 1.0,            // critDano = bônus sobre o 1,6x base (teto total 2,6x)
    esquiva: 0.35, precisao: 0.25, sorte: 0.35, velocidade: 0.25,
    resElem: 0.5, reducao: 0.4, regenPct: 0.06, xpPct: 0.5, controle: 0.3,
    attrPct: 0.25                        // poções de atributo: no máx. +25% sobre o atributo base
}
const MINIMOS = { atkPct: -0.5, defPct: -0.5, maxVidaPct: -0.3, maxManaPct: -0.3, resElem: -0.2, xpPct: -0.5 }

// chaves de bônus "em %" que todas as fontes podem trazer
const CHAVES = ['atkPct', 'defPct', 'maxVidaPct', 'maxManaPct', 'crit', 'critDano', 'esquiva', 'precisao', 'sorte', 'velocidade',
    'resElem', 'reducao', 'regenPct', 'xpPct', 'controle']

const lim = (v, min, max) => Math.min(max, Math.max(min, v))
const vazio = () => Object.fromEntries(CHAVES.map((k) => [k, 0]))

// Soma várias fontes (objetos com algumas das CHAVES) e aplica os tetos
function consolidar(fontes) {
    const t = vazio()
    for (const f of fontes) if (f) for (const k of CHAVES) t[k] += Number(f[k]) || 0
    for (const k of CHAVES) t[k] = lim(t[k], MINIMOS[k] ?? 0, CAPS[k])
    return t
}

// dano mágico/físico usam a mesma fórmula; a "escala" decide qual ataque entra (ver personagem.statsDe)
const custoMana = (h, s) => Math.max(1, Math.ceil(h.custo * (1 - (s.controle || 0))))

module.exports = { CAPS, MINIMOS, CHAVES, lim, vazio, consolidar, custoMana }
