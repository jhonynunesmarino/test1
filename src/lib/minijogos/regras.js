// ============================================================
// 📖 REGRAS — texto de "como jogar" de cada minijogo (reconstruído)
// ------------------------------------------------------------
// regras.comando('comojogar', [nomeDoJogo], prefixo) → string
// ============================================================
const TEXTOS = {
    forca: (p) =>
        `📖 *COMO JOGAR — FORCA*\n` +
        `• A palavra secreta aparece com traços. Chute *uma letra* ou a *palavra inteira* digitando direto no chat.\n` +
        `• Você tem 6 vidas. Letra errada ou palavra errada tira uma vida.\n` +
        `• Com vários jogadores, cada um joga na sua vez (quem acerta joga de novo).\n` +
        `• Fluxo: *${p}forca* (abre) → *${p}forca entrar* → *${p}forca iniciar*.`,
    adivinha: (p) =>
        `📖 *COMO JOGAR — ADIVINHA O NÚMERO*\n` +
        `• O bot pensa num número de 1 a 100. Digite seu palpite direto no chat.\n` +
        `• A cada chute você recebe a dica "maior" ou "menor" e a faixa que sobrou.\n` +
        `• Sozinho: 8 tentativas. Em grupo: 6 por pessoa, uma de cada vez.\n` +
        `• Fluxo: *${p}adivinha* → *${p}adivinha entrar* → *${p}adivinha iniciar*.`,
    ligue4: (p) =>
        `📖 *COMO JOGAR — LIGUE 4*\n` +
        `• Tabuleiro 7 colunas x 6 linhas. Na sua vez, digite o número da coluna (1 a 7).\n` +
        `• Vence quem ligar 4 peças na horizontal, vertical ou diagonal.\n` +
        `• Sozinho, você joga contra o bot; com 2 pessoas, um contra o outro.\n` +
        `• Fluxo: *${p}ligue4* → *${p}ligue4 entrar* (opcional) → *${p}ligue4 iniciar*.`,
    '21': (p) =>
        `📖 *COMO JOGAR — 21 (BLACKJACK)*\n` +
        `• Todos jogam contra a mesa (o bot). Chegue o mais perto de 21 sem passar.\n` +
        `• Na sua vez digite *pedir* (mais uma carta) ou *parar*. Passou de 21, estourou.\n` +
        `• Ás vale 11 ou 1; J, Q e K valem 10. A mesa compra até 17.\n` +
        `• Fluxo: *${p}21* → *${p}21 entrar* (até 5) → *${p}21 iniciar*.`,
    batalha: (p) =>
        `📖 *COMO JOGAR — BATALHA NAVAL*\n` +
        `• Mar 8x8 (colunas A-H, linhas 1-8) com 5 navios para cada lado, sorteados pelo bot.\n` +
        `• Na sua vez, digite a coordenada. Ex.: *B5*.\n` +
        `• 💥 acertou, 🟥 afundou, ⬜ água. Afunde toda a frota inimiga para vencer.\n` +
        `• Sozinho, você joga contra o bot; com 2 pessoas, um contra o outro.\n` +
        `• Fluxo: *${p}batalha* → *${p}batalha entrar* (opcional) → *${p}batalha iniciar*.`
}

function comando(tipo, args = [], prefix = '#') {
    const jogo = String(args[0] || '').toLowerCase()
    const f = TEXTOS[jogo]
    return f ? f(prefix) : `📖 Use *${prefix}jogos* para ver os minijogos disponíveis.`
}

module.exports = { comando, TEXTOS }
