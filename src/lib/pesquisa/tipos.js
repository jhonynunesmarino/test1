// ============================================================
// 🧠 Entende o que a pessoa quer: tipo de conteúdo + termos da busca
// ============================================================
const BLOQUEIO = require('../../data/pesquisa-bloqueio.json')
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const REGRAS = [
    ['video', /\b(videos?|clipes?|trailers?|tutorial|tutoriais|gameplay|assistir)\b/],
    ['imagem', /\b(imagens|imagem|fotos?|fotografias?|wallpapers?|papel de parede|desenhos?)\b/],
    ['noticia', /\b(noticias?|manchetes?|ultimas|aconteceu)\b/],
    ['codigo', /\b(github|repositorios?|codigo[- ]fonte|open source)\b/],
    ['site', /\b(sites?|links?|pagina oficial)\b/],
    ['info', /^(o que|quem|quando|onde|como|por ?que|qual|quais|quanto|significado|definicao|historia)\b|\?$/]
]

// Palavras que só dizem o tipo ("vídeo de gato" → busca "gato")
const MOLDURA = /^\s*(?:(?:me )?(?:mostra|mostre|procura|procure|busca|busque|pesquisa|pesquise|quero|manda)\s+)?(?:(?:um|uma|uns|umas|os|as)\s+)?(?:v[ií]deos?|clipes?|imagem|imagens|fotos?|fotografias?|not[ií]cias?|sites?|links?|reposit[óo]rios?)\s+(?:(?:de|do|da|dos|das|sobre|para|com)\s+)?/i

const limparConsulta = (t) => String(t || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)

function detectarTipo(texto) {
    const t = semAcento(limparConsulta(texto))
    return (REGRAS.find(([, re]) => re.test(t)) || ['geral'])[0]
}

// tipo "tutorial/trailer" fica na busca; só a moldura genérica sai
function interpretar(texto) {
    const original = limparConsulta(texto)
    const tipo = detectarTipo(original)
    const sem = original.replace(MOLDURA, '').trim()
    return { tipo, consulta: sem.length >= 2 ? sem : original }
}

function consultaBloqueada(texto) {
    const t = ` ${semAcento(texto).replace(/[^a-z0-9]+/g, ' ')} `
    return BLOQUEIO.termos.some((x) => t.includes(` ${x} `) || t.includes(` ${x}s `))
}

module.exports = { detectarTipo, interpretar, consultaBloqueada, limparConsulta }
