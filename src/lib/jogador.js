// ============================================================
// ⚔️ JOGADOR — persistência do RPG
// ------------------------------------------------------------
// Arquivo gerado: ./dados/rpg.json → { jogadores, duelos, guildas }
//
// ⚠️ A CHAVE de cada jogador é o `senderId` (só dígitos) que o handler
// já entrega no ctx. NÃO use `sender` inteiro: o WhatsApp novo pode mandar o
// mesmo usuário como "5544...@s.whatsapp.net" OU como "1234...@lid".
//
// REAPROVEITADO da base: db, pegar, criar, ganharXp, xpParaProximo, faltaPara,
// iniciarCooldown (mesma assinatura). A matemática do RPG foi para src/lib/rpg/
// (regras puras e testáveis); este arquivo só liga as regras ao disco.
// ============================================================
const { criarStore } = require('./store')
const P = require('./rpg/personagem')

const db = criarStore('rpg', { jogadores: {}, duelos: {}, guildas: {} })

// Devolve a ficha (migrando fichas antigas) ou null
const pegar = (id) => {
    const j = db.data.jogadores[id]
    return j ? P.migrar(j) : null
}

function criar(id, nome, classe = 'guerreiro', raca = 'humano') {
    if (!/^\d{5,20}$/.test(String(id))) throw new Error('id de jogador inválido')
    const j = P.novoPersonagem(nome, classe, Date.now(), raca)
    j._migrado = true      // (compat) a versão do esquema vem de novoPersonagem()
    db.data.jogadores[id] = j
    db.salvar()          // grava no disco em até 300ms (em lote, sem travar)
    return j
}

// Compatíveis com a base original: já salvam
function ganharXp(j, quantidade) {
    const subiu = P.ganharXp(j, quantidade)
    db.salvar()
    return subiu
}
const faltaPara = (j, acao, agora) => P.faltaPara(j, acao, agora)
function iniciarCooldown(j, acao, ms, agora) {
    P.iniciarCooldown(j, acao, ms, agora)
    db.salvar()
}

const salvar = () => db.salvar()

module.exports = { db, pegar, criar, salvar, ganharXp, xpParaProximo: P.xpParaProximo, faltaPara, iniciarCooldown }
