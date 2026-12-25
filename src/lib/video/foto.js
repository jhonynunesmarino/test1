// ============================================================
// 🖼️ LINK → FOTO  (para postagens que não têm vídeo)
// ------------------------------------------------------------
// 1) link direto de imagem;
// 2) yt-dlp: pega as imagens da postagem (inclusive várias, se o site entregar);
// 3) a imagem de prévia da página (og:image), a mesma que o WhatsApp mostra.
// Só conteúdo público: nada de login. Os downloads recusam a rede interna.
// ============================================================
const http = require('http')
const https = require('https')
const net = require('net')
const dns = require('dns')
const { ipPublico } = require('./rede')
const { baixarImagem } = require('../pesquisa/seguranca')
const { infoMidia } = require('./baixar')

const MAX_FOTOS = 5
const MAX_BYTES = 10 * 1024 * 1024

// lê o HTML de uma página (só o começo), conferindo cada redirecionamento
function baixarPagina(url, saltos = 4) {
    return new Promise((resolve, reject) => {
        const u = new URL(url)
        const host = u.hostname.replace(/^\[|\]$/g, '')
        if (!['http:', 'https:'].includes(u.protocol) || (net.isIP(host) && !ipPublico(host))) return reject(new Error('endereço não permitido'))
        const lookup = (nome, opcoes, cb) => dns.lookup(nome, { all: true }, (e, ips) => {
            if (e) return cb(e)
            if (!ips.length || !ips.every((x) => ipPublico(x.address))) return cb(new Error('endereço interno'))
            return opcoes.all ? cb(null, ips) : cb(null, ips[0].address, ips[0].family)
        })
        const req = (u.protocol === 'https:' ? https : http).get(u, { lookup, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bot-rpg-diversao; link preview)', 'Accept-Language': 'pt-BR,pt;q=0.9' } }, (r) => {
            if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
                r.resume()
                return saltos ? resolve(baixarPagina(new URL(r.headers.location, u).href, saltos - 1)) : reject(new Error('redirecionamentos demais'))
            }
            if (r.statusCode !== 200) { r.resume(); return reject(new Error('HTTP ' + r.statusCode)) }
            let html = ''
            r.setEncoding('utf8')
            r.on('data', (d) => { html += d; if (html.length > 1500000) { resolve(html); req.destroy() } })
            r.on('end', () => resolve(html))
            r.on('error', reject)
        })
        const prazo = setTimeout(() => { reject(new Error('tempo esgotado')); req.destroy() }, 15000)
        req.on('close', () => clearTimeout(prazo))
        req.on('error', reject)
    })
}

// <meta property="og:image" content="..."> (em qualquer ordem)
function lerMeta(html) {
    const meta = {}
    for (const [tag] of String(html).matchAll(/<meta\s[^>]*>/gi)) {
        const chave = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase()
        const valor = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
        if (chave && valor && !(chave in meta)) meta[chave] = (valor[1] ?? valor[2]).replace(/&amp;/g, '&').replace(/&#x2F;/gi, '/')
    }
    return meta
}

// imagens da postagem segundo o yt-dlp (a maior de cada item)
function imagensDoInfo(info) {
    const itens = info?.entries?.length ? info.entries : [info]
    return itens.map((e) => e?.thumbnail || e?.thumbnails?.at(-1)?.url).filter((u) => /^https?:\/\//.test(u || ''))
}

// os testes trocam estas três peças
const servicos = { info: infoMidia, pagina: baixarPagina, imagem: (url) => baixarImagem(url, { max: MAX_BYTES }) }

async function baixarTodas(urls) {
    const r = await Promise.allSettled([...new Set(urls)].slice(0, MAX_FOTOS).map((u) => servicos.imagem(u)))
    return r.filter((x) => x.status === 'fulfilled').map((x) => x.value)
}

const EH_IMAGEM = /\.(jpe?g|png|webp|gif)(\?|$)/i
const PARECE_VIDEO = /(youtube\.com|youtu\.be|tiktok\.com|\/reels?\/|\/videos?\/|\/watch\b|\/shorts\/)/i

// Devolve { fotos: [{ buffer, mime }], soCapa } — fotos vazio se não achou nada.
// soCapa = o link é de vídeo, então a imagem é apenas a capa dele.
async function baixarFotos(url) {
    if (EH_IMAGEM.test(url)) {
        const fotos = await baixarTodas([url])
        if (fotos.length) return { fotos, soCapa: false }
    }
    let soCapa = PARECE_VIDEO.test(url)
    let fotos = await baixarTodas(imagensDoInfo(await servicos.info(url).catch(() => null)))
    if (!fotos.length) {
        const meta = lerMeta(await servicos.pagina(url).catch(() => ''))
        if (meta['og:video'] || /^video/.test(meta['og:type'] || '')) soCapa = true
        const imagem = meta['og:image:secure_url'] || meta['og:image'] || meta['twitter:image']
        // o logotipo do próprio site (tela de login) não é a foto da postagem
        if (imagem && !/\/rsrc\.php\/|\/static\/images\//.test(imagem)) fotos = await baixarTodas([new URL(imagem, url).href])
    }
    return { fotos, soCapa }
}

module.exports = { baixarFotos, lerMeta, imagensDoInfo, servicos, EH_IMAGEM }
