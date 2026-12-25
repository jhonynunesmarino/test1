// ============================================================
// 📚 CONTEUDO — carrega os JSON de src/data/ (perguntas, monstros...)
// ------------------------------------------------------------
// Conteúdo mora em JSON para o dono expandir sem mexer em código.
// Cada arquivo é lido uma vez e fica em cache. Um JSON quebrado
// gera erro claro (com o nome do arquivo) em vez de falhar mudo.
// ============================================================
const fs = require('fs')
const path = require('path')

const PASTA = path.join(__dirname, '..', 'data')
const cache = new Map()

function carregar(nome) {
    if (cache.has(nome)) return cache.get(nome)
    const arquivo = path.join(PASTA, `${nome}.json`)
    let dados
    try {
        dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
    } catch (e) {
        throw new Error(`Conteúdo inválido em src/data/${nome}.json: ${e.message}`)
    }
    cache.set(nome, dados)
    return dados
}

const listar = () => fs.readdirSync(PASTA).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))

module.exports = { carregar, listar }
