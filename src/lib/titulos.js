// ============================================================
// 🎖️ TÍTULOS — calculados das estatísticas (nada é apagado ou pago)
// ============================================================
function estatisticas(p, j) {
    const t = { v: 0, e: 0, d: 0 }
    for (const s of Object.values(p?.jogos || {})) { t.v += s.v; t.e += s.e; t.d += s.d }
    const b = p?.brincadeiras || {}
    return { ...t, partidas: t.v + t.e + t.d, quiz: b.quiz || 0, adivinhe: b.adivinhe || 0, detetive: b.detetive || 0, nivel: j?.nivel || 0, chefes: j?.stats?.chefes || 0, entregas: j?.stats?.entregas || 0, sociais: p?.interacoes || 0 }
}

const TITULOS = [
    ['novato', 'Novato', 'jogue 1 partida', 'partidas', 1],
    ['competidor', 'Competidor', 'vença 10 partidas', 'v', 10],
    ['campeao', 'Campeão', 'vença 50 partidas', 'v', 50],
    ['lenda', 'Lenda dos Jogos', 'vença 200 partidas', 'v', 200],
    ['sabio', 'Sábio', 'acerte 20 perguntas no quiz', 'quiz', 20],
    ['detetive', 'Detetive', 'resolva 5 casos', 'detetive', 5],
    ['heroi', 'Herói', 'chegue ao nível 10 no RPG', 'nivel', 10],
    ['mito', 'Mito', 'chegue ao nível 50 no RPG', 'nivel', 50],
    ['cacachefes', 'Caça-Chefes', 'derrote 10 chefes', 'chefes', 10],
    ['mensageiro', 'Mensageiro', 'faça 10 entregas a NPCs', 'entregas', 10],
    ['querido', 'Querido do Grupo', 'receba 10 interações', 'sociais', 10]
].map(([id, nome, desc, campo, meta]) => ({ id, nome, desc, campo, meta }))

const liberado = (t, p, j) => estatisticas(p, j)[t.campo] >= t.meta
// título escolhido; sem escolha, o mais avançado já liberado
const ativo = (p, j) => TITULOS.find((t) => t.id === p?.titulo && liberado(t, p, j)) || [...TITULOS].reverse().find((t) => liberado(t, p, j)) || null

module.exports = { TITULOS, estatisticas, liberado, ativo }
