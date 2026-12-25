// ============================================================
// 📜 CONTEÚDO DO RPG — atalhos para os JSON de src/data/
// ------------------------------------------------------------
// Balanceamento mora nos JSON (classes, itens, monstros...), não no código.
// ============================================================
const { carregar } = require('../conteudo')

const CLASSES = carregar('classes')
const ITENS = carregar('itens')
const MONSTROS = carregar('monstros')
const AREAS = carregar('areas')
const MASMORRAS = carregar('masmorras')
const MISSOES = carregar('missoes')
const EVENTOS = carregar('eventos')
const CONQUISTAS = carregar('conquistas')
const TRABALHOS = carregar('trabalhos')
const RECEITAS = carregar('receitas')
const PETS = carregar('pets')
const RACAS = carregar('racas')

// Slots de equipamento (ordem de exibição). "acessorio" = relíquia/equipamento especial.
const SLOTS = {
    arma: '⚔️ Arma', secundaria: '🛡️ Mão secundária', capacete: '⛑️ Capacete', armadura: '🥋 Armadura', luvas: '🧤 Luvas',
    botas: '🥾 Botas', capa: '🧣 Capa', anel: '💍 Anel', amuleto: '📿 Amuleto', acessorio: '🏵️ Relíquia'
}
const RARIDADES = { comum: '⚪ Comum', incomum: '🟢 Incomum', raro: '🔵 Raro', epico: '🟣 Épico', lendario: '🟠 Lendário', mitico: '🔴 Mítico' }
const NIVEL_MAX = 50
const PONTOS_POR_NIVEL = 2
const ATRIBUTOS = ['forca', 'inteligencia', 'destreza', 'vitalidade']
const ROTULO_ATRIBUTO = { forca: '💪 Força', inteligencia: '🧠 Inteligência', destreza: '🎯 Destreza', vitalidade: '❤️ Vitalidade' }

module.exports = {
    CLASSES, ITENS, MONSTROS, AREAS, MASMORRAS, MISSOES, EVENTOS, CONQUISTAS, TRABALHOS, RECEITAS, PETS, RACAS,
    SLOTS, RARIDADES, NIVEL_MAX, PONTOS_POR_NIVEL, ATRIBUTOS, ROTULO_ATRIBUTO
}
