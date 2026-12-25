// ============================================================
// 🎲 ALEATORIO — sorteios para jogos (usa crypto, não Math.random)
// ------------------------------------------------------------
// Por que crypto? Math.random() é previsível para quem observar muitos
// resultados. Aqui o usuário não tem como manipular o sorteio, e
// crypto.randomInt não tem o viés de módulo de `Math.floor(Math.random()*n)`.
//
// As regras de jogo (combate, drops...) recebem um objeto `rng` com a
// mesma interface; nos testes passamos um `rng` determinístico.
// ============================================================
const crypto = require('crypto')

// Inteiro entre min e max, AMBOS incluídos
const int = (min, max) => {
    min = Math.ceil(min); max = Math.floor(max)
    if (max <= min) return min
    return crypto.randomInt(min, max + 1)
}

// Decimal em [0, 1)
const float = () => crypto.randomInt(0, 2 ** 31) / 2 ** 31

// Um item de uma lista (undefined se vazia)
const pick = (lista) => (lista.length ? lista[int(0, lista.length - 1)] : undefined)

// true com probabilidade p (0 a 1)
const chance = (p) => float() < p

// Cópia embaralhada (Fisher-Yates)
function embaralhar(lista) {
    const a = [...lista]
    for (let i = a.length - 1; i > 0; i--) {
        const j = int(0, i)
        ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

// Objeto padrão passado às regras
const rng = { int, float, pick, chance }

// Gerador determinístico (mulberry32) — só para testes reprodutíveis
function rngDeterministico(semente = 1) {
    let s = semente >>> 0
    const f = () => {
        s = (s + 0x6D2B79F5) >>> 0
        let t = s
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const i = (min, max) => (max <= min ? min : min + Math.floor(f() * (max - min + 1)))
    return { float: f, int: i, pick: (l) => (l.length ? l[i(0, l.length - 1)] : undefined), chance: (p) => f() < p }
}

module.exports = { int, float, pick, chance, embaralhar, rng, rngDeterministico }
