// ============================================================
// 🔎 PESQUISA — junta as fontes, tira repetidos, confere os links e guarda cache
// ============================================================
const { FONTES, POR_TIPO } = require('./fontes')
const seguranca = require('./seguranca')
const { termosChave, relevancia, limparUrl } = require('./consulta')

const VALIDADE = 10 * 60 * 1000
const MAX_CACHE = 100
const MAX_RESULTADOS = 15
const cache = new Map()
const emVoo = new Map()

const chaveUrl = (u) => String(u).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

// intercala as fontes (1º de cada, 2º de cada...) para variar os resultados
function intercalar(listas) {
    const out = [], vistos = new Set()
    for (let i = 0; listas.some((l) => i < l.length); i++) {
        for (const l of listas) {
            const r = l[i]
            if (r && !vistos.has(chaveUrl(r.url))) { vistos.add(chaveUrl(r.url)); out.push(r) }
        }
    }
    return out
}

// tipos em que vale reordenar por relevância (notícia e vídeo já vêm na ordem certa)
const ORDENAR = new Set(['geral', 'info', 'site'])

// no máximo 2 resultados do mesmo site nas buscas gerais (o resto vai para o fim)
function variar(itens) {
    const conta = new Map(), frente = [], resto = []
    for (const r of itens) {
        let dominio = r.url
        try { dominio = new URL(r.url).hostname.replace(/^www\./, '') } catch { /* mantém */ }
        const n = (conta.get(dominio) || 0) + 1
        conta.set(dominio, n)
        ;(n <= 2 ? frente : resto).push(r)
    }
    return [...frente, ...resto]
}

async function consultar(nomes, consulta) {
    const respostas = await Promise.allSettled(nomes.map((n) => FONTES[n](consulta)))
    return {
        falhas: nomes.filter((_, i) => respostas[i].status === 'rejected'),
        lista: intercalar(respostas.map((r) => (r.status === 'fulfilled' ? r.value : [])))
    }
}

// Plano B quando as fontes principais não trazem nada
async function reserva(tipo, consulta) {
    const web = ['duckduckgo', 'bing']
    if (tipo === 'video') {
        const r = await consultar(web, `site:youtube.com ${consulta}`)
        return { nomes: web, falhas: r.falhas, lista: r.lista.filter((x) => /^https:\/\/(www\.)?youtube\.com\/watch/.test(x.url)) }
    }
    if (tipo === 'noticia') return { nomes: web, ...(await consultar(web, `notícias ${consulta}`)) }
    const curta = termosChave(consulta)
    if (ORDENAR.has(tipo) && curta !== consulta) return { nomes: web, ...(await consultar(web, curta)) }
    return null
}

async function executar(tipo, consulta, opcoes) {
    const nomes = POR_TIPO[tipo] || POR_TIPO.geral
    let { falhas, lista } = await consultar(nomes, consulta)
    let total = nomes.length
    if (!lista.length) {
        const b = await reserva(tipo, consulta)
        if (b) {
            lista = b.lista
            falhas = falhas.concat(b.falhas)
            total += b.nomes.length
        }
    }
    lista = lista.map((c) => ({ ...c, url: limparUrl(c.url) }))
    // o mesmo link pode aparecer de novo depois de limpo; título repetido também (notícias)
    const vistos = new Set()
    lista = lista.filter((c) => {
        const chaves = [chaveUrl(c.url), ...(tipo === 'noticia' ? [c.titulo.toLowerCase().replace(/\s+-\s+[^-]+$/, '')] : [])]
        if (chaves.some((k) => vistos.has(k))) return false
        chaves.forEach((k) => vistos.add(k))
        return true
    })
    if (ORDENAR.has(tipo)) lista = variar(relevancia(lista, consulta))
    const candidatos = lista.slice(0, MAX_RESULTADOS + 5)
    const notas = await seguranca.verificarLinks(candidatos.map((c) => c.url), opcoes)
    const itens = []
    let removidos = 0
    candidatos.forEach((c, i) => {
        if (notas[i].nivel === 'bloqueado') removidos++
        else itens.push({ ...c, aviso: notas[i].motivos[0] || null })
    })
    return { tipo, consulta, itens: itens.slice(0, MAX_RESULTADOS), removidos, falhas, total }
}

function pesquisar(tipo, consulta, opcoes = {}) {
    const chave = `${tipo}|${consulta.toLowerCase()}`
    const c = cache.get(chave)
    if (c && Date.now() - c.em < VALIDADE) return Promise.resolve(c.r)
    if (emVoo.has(chave)) return emVoo.get(chave)          // duas pessoas, mesma busca: uma consulta só
    const p = executar(tipo, consulta, opcoes).then((r) => {
        if (r.itens.length) {
            cache.set(chave, { em: Date.now(), r })
            if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value)
        }
        return r
    }).finally(() => emVoo.delete(chave))
    emVoo.set(chave, p)
    return p
}

const _limpar = () => { cache.clear(); emVoo.clear() }

module.exports = { pesquisar, intercalar, _limpar }
