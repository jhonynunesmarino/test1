// ============================================================
// 💾 STORE — pequeno banco JSON (um arquivo por assunto)
// ------------------------------------------------------------
// Uso:
//   const { criarStore } = require('../lib/store')
//   const db = criarStore('meu-arquivo', { itens: [] })
//   db.data.itens.push('x')   // altera em memória
//   db.salvar()               // grava no disco (com atraso de 300ms, em lote)
//
// Os arquivos ficam em ./dados/<nome>.json.
// A gravação é atômica (escreve .tmp e renomeia), então uma queda de
// energia/Termux fechado no meio não corrompe o arquivo.
// ============================================================
const fs = require('fs')
const path = require('path')

const PASTA = path.join(process.cwd(), 'dados')
const cache = new Map() // nome -> store (cada arquivo só é carregado uma vez)

function criarStore(nome, padrao = {}) {
    if (cache.has(nome)) return cache.get(nome)

    fs.mkdirSync(PASTA, { recursive: true })
    const arquivo = path.join(PASTA, `${nome}.json`)

    // Arquivo ilegível NUNCA é sobrescrito: é guardado à parte e tentamos a cópia .bak
    const reserva = `${arquivo}.bak`
    const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
    let data
    try {
        data = ler(arquivo)
    } catch (e) {
        if (e.code && e.code !== 'ENOENT') throw e
        if (e.code !== 'ENOENT') {
            const guardado = `${arquivo}.corrompido-${Date.now()}`
            fs.renameSync(arquivo, guardado)
            console.log(`⚠️ ${nome}.json está corrompido. Original guardado em ${guardado}`)
        }
        try {
            data = ler(reserva)
            console.log(`♻️ ${nome}.json recuperado da cópia de segurança.`)
        } catch { data = JSON.parse(JSON.stringify(padrao)) }
    }
    let ultimaReserva = 0
    const fazerReserva = () => {
        if (Date.now() - ultimaReserva < 10 * 60 * 1000 || !fs.existsSync(arquivo)) return
        fs.copyFileSync(arquivo, reserva)
        ultimaReserva = Date.now()
    }

    // garante que chaves novas do padrão existam em arquivos antigos
    for (const [k, v] of Object.entries(padrao)) {
        if (data[k] === undefined) data[k] = JSON.parse(JSON.stringify(v))
    }

    let timer = null

    const store = {
        data,
        arquivo,
        salvarAgora() {
            clearTimeout(timer)
            timer = null
            try {
                const tmp = `${arquivo}.tmp`
                fazerReserva()           // cópia da versão anterior, no máximo a cada 10 min
                fs.writeFileSync(tmp, JSON.stringify(store.data, null, 2))
                fs.renameSync(tmp, arquivo)
            } catch (e) {
                console.log(`⚠️ Erro ao salvar ${nome}.json:`, e.message)
            }
        },
        salvar() {
            if (timer) return
            timer = setTimeout(() => store.salvarAgora(), 300)
            timer.unref?.()
        }
    }

    cache.set(nome, store)
    return store
}

// Ao encerrar o processo, grava o que ainda estiver pendente.
function salvarTudo() {
    for (const s of cache.values()) s.salvarAgora()
}
process.on('exit', salvarTudo)
// Ctrl+C, "kill" e fechar o Termux não disparam 'exit' sozinhos: sem isto a última gravação se perdia
for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sinal, () => process.exit(0))

// Só para testes: descarta os stores sem gravar nada
function _esquecerTudo() {
    for (const s of cache.values()) { s.salvarAgora = () => {}; s.salvar = () => {} }
    cache.clear()
}

module.exports = { criarStore, salvarTudo, _esquecerTudo }
