// ============================================================
// 👤 PERFIL — identidade compartilhada entre RPG, minijogos e brincadeiras
// ------------------------------------------------------------
// Arquivo: dados/perfis.json → { perfis: { "<senderId>": {...} } }
// O RPG tem a própria ficha (dados/rpg.json), mas o NOME e as
// estatísticas de jogos moram aqui, para o #perfil mostrar tudo junto.
// Chave sempre = senderId (só dígitos), como pede o GUIA-PARA-IA.
// ============================================================
const { criarStore } = require('./store')

const db = criarStore('perfis', { perfis: {} })

const JOGOS_VALIDOS = ['forca', 'adivinha', 'ligue4', 'vinteum', 'batalha', 'ppt', 'duelo-ppt']

const novo = (nome) => ({
    nome: String(nome || 'Jogador').slice(0, 20),
    criadoEm: Date.now(),
    jogos: {},                 // { forca: { v, d, e } }
    brincadeiras: { quiz: 0, adivinhe: 0 },
    dados: { rolagens: 0, maiorD20: 0 }
})

const idValido = (id) => /^\d{5,20}$/.test(String(id || ''))

// Pega (e cria, se preciso) o perfil. `nome` opcional atualiza o nome exibido.
function obter(id, nome) {
    if (!idValido(id)) return null
    let p = db.data.perfis[id]
    if (!p) {
        p = db.data.perfis[id] = novo(nome)
        db.salvar()
    } else if (nome && p.nome !== String(nome).slice(0, 20) && !p.nomeFixo) {
        p.nome = String(nome).slice(0, 20)
        db.salvar()
    }
    p.jogos ||= {}
    p.brincadeiras ||= { quiz: 0, adivinhe: 0 }
    p.dados ||= { rolagens: 0, maiorD20: 0 }
    return p
}

const existe = (id) => Boolean(db.data.perfis[id])

// Resultado de uma partida: 'v' (vitória), 'd' (derrota) ou 'e' (empate)
function registrarJogo(id, jogo, resultado) {
    if (!['v', 'd', 'e'].includes(resultado)) return false
    const p = obter(id)
    if (!p) return false                   // ignora o "BOT"
    const s = (p.jogos[jogo] ||= { v: 0, d: 0, e: 0 })
    s[resultado]++
    p.historico = [{ jogo, r: resultado, em: Date.now() }, ...(p.historico || [])].slice(0, 20)
    db.salvar()
    return true
}

function incrementar(id, grupo, campo, qtd = 1) {
    const p = obter(id)
    if (!p) return false
    p[grupo][campo] = (p[grupo][campo] || 0) + qtd
    db.salvar()
    return true
}

// Pontos do ranking de jogos: vitória 3, empate 1
const pontos = (s) => s.v * 3 + s.e

// Ranking geral de minijogos ou de um jogo específico
function rankingJogos(jogo = null, limite = 10) {
    const linhas = []
    for (const [id, p] of Object.entries(db.data.perfis)) {
        const tot = { v: 0, d: 0, e: 0 }
        for (const [j, s] of Object.entries(p.jogos || {})) {
            if (jogo && j !== jogo) continue
            tot.v += s.v; tot.d += s.d; tot.e += s.e
        }
        if (tot.v + tot.d + tot.e === 0) continue
        linhas.push({ id, nome: p.nome, ...tot, pontos: pontos(tot) })
    }
    return linhas.sort((a, b) => b.pontos - a.pontos || b.v - a.v).slice(0, limite)
}

module.exports = { db, obter, existe, registrarJogo, incrementar, rankingJogos, JOGOS_VALIDOS, idValido }
