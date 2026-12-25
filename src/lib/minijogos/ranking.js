// ============================================================
// 🏆 RANKING DOS MINIJOGOS — liga o fim de partida ao perfil do jogador
// ------------------------------------------------------------
// Recebe o mapa { idDoJogador: 'v' | 'd' | 'e' } devolvido pelos jogos.
// O id "BOT" (e qualquer id que não seja número) é ignorado pelo perfil.
// ============================================================
const perfil = require('../perfil')

// Nome interno do jogo → chave salva no perfil (o 21 usa 'vinteum')
function registrarSala(jogo, res) {
    if (!res) return 0
    let n = 0
    for (const [id, r] of Object.entries(res)) if (perfil.registrarJogo(id, jogo, r)) n++
    return n
}

module.exports = { registrarSala }
