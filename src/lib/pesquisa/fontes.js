// ============================================================
// 🌐 FONTES — cada uma devolve [{ titulo, url, resumo, fonte, imagem? }]
// Nenhuma exige chave. Se um site mudar o formato, só a fonte dele falha
// (as outras continuam). Teste as fontes com: node tools/testar-pesquisa.js
// ============================================================
const { spawn } = require('child_process')
const http = require('../http')
const { termosChave } = require('./consulta')

const UA = 'bot-rpg-diversao/2.2 (bot de WhatsApp; uso pessoal)'
const opcoes = { timeout: 8000, maxContentLength: 3 * 1024 * 1024, headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9' } }

const rede = {
    texto: async (url, extra = {}) => String((await http.get(url, { ...opcoes, ...extra, headers: { ...opcoes.headers, ...extra.headers }, responseType: 'text', transformResponse: (x) => x })).data),
    json: async (url, extra = {}) => JSON.parse(await rede.texto(url, extra)),
    ytdlp: (args) => new Promise((resolve, reject) => {
        const p = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'ignore'] })
        let out = ''
        const prazo = setTimeout(() => p.kill('SIGKILL'), 25000)
        p.stdout.on('data', (d) => { if (out.length < 2e6) out += d })
        p.on('error', (e) => { clearTimeout(prazo); reject(e) })
        p.on('close', (c) => { clearTimeout(prazo); c === 0 ? resolve(out) : reject(new Error('yt-dlp falhou')) })
    })
}

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decodificar = (t) => String(t || '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return ENTIDADES[e.toLowerCase()] ?? m
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
})
// tira marcação e caracteres que bagunçam a formatação do WhatsApp
const limpo = (t, max = 160) => {
    const s = decodificar(decodificar(String(t || '').replace(/<!\[CDATA\[|\]\]>/g, '')).replace(/<[^>]*>/g, ' ')).replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim()
    return s.length > max ? s.slice(0, max - 1) + '…' : s
}
const q = encodeURIComponent

const itensRss = (xml) => [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const campo = (n) => (m[1].match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`)) || [])[1] || ''
    return { titulo: campo('title'), link: decodificar(campo('link')).trim(), desc: campo('description'), data: campo('pubDate'), fonte: campo('source') }
})

async function duckduckgo(consulta) {
    const html = await rede.texto(`https://html.duckduckgo.com/html/?q=${q(consulta)}&kl=br-pt&kp=1`)
    const out = []
    for (const bloco of html.split(/class="result__a"/).slice(1)) {
        let url = decodificar((bloco.match(/href="([^"]+)"/) || [])[1] || '')
        const uddg = url.match(/[?&]uddg=([^&]+)/)
        if (uddg) { try { url = decodeURIComponent(uddg[1]) } catch { continue } }
        if (!/^https?:\/\//.test(url) || /duckduckgo\.com\/y\.js/.test(url)) continue      // anúncios ficam de fora
        const titulo = limpo((bloco.match(/>([\s\S]*?)<\/a>/) || [])[1], 100)
        const resumo = limpo((bloco.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/) || [])[1])
        if (titulo) out.push({ titulo, url, resumo, fonte: 'DuckDuckGo' })
    }
    return out
}

async function bing(consulta) {
    const xml = await rede.texto(`https://www.bing.com/search?format=rss&q=${q(consulta)}&setlang=pt-BR&cc=BR&adlt=strict`)
    return itensRss(xml).filter((i) => i.link).map((i) => ({ titulo: limpo(i.titulo, 100), url: i.link, resumo: limpo(i.desc), fonte: 'Bing' }))
}

async function googleNoticias(consulta) {
    const xml = await rede.texto(`https://news.google.com/rss/search?q=${q(consulta)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`)
    return itensRss(xml).filter((i) => i.link).map((i) => {
        const d = new Date(i.data)
        return { titulo: limpo(i.titulo, 110), url: i.link, resumo: [limpo(i.fonte, 40), isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })].filter(Boolean).join(' · '), fonte: 'Google Notícias', data: isNaN(d) ? 0 : d.getTime() }
    }).sort((a, b) => b.data - a.data)
}

async function bingNoticias(consulta) {
    const xml = await rede.texto(`https://www.bing.com/news/search?q=${q(consulta)}&format=rss&setlang=pt-BR&cc=BR`)
    return itensRss(xml).filter((i) => i.link).map((i) => {
        // o Bing embrulha o link: o endereço real vem no parâmetro url=
        let url = i.link
        try { url = new URL(i.link).searchParams.get('url') || i.link } catch { /* mantém */ }
        return { titulo: limpo(i.titulo, 110), url, resumo: limpo(i.desc), fonte: 'Bing Notícias' }
    })
}

async function wikipedia(consulta) {
    const d = await rede.json(`https://pt.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${q(termosChave(consulta))}&gsrlimit=3&prop=extracts%7Cinfo&exintro=1&explaintext=1&exsentences=3&exlimit=3&inprop=url`)
    return Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index)
        .map((p) => ({ titulo: limpo(p.title, 100), url: p.fullurl, resumo: limpo(p.extract, 450), fonte: 'Wikipédia' })).filter((r) => r.url)
}

// introdução completa de UM artigo (usada pelo #resumo)
async function wikipediaResumo(assunto) {
    const d = await rede.json(`https://pt.wikipedia.org/w/api.php?action=query&format=json&redirects=1&generator=search&gsrsearch=${q(termosChave(assunto))}&gsrlimit=1&prop=extracts%7Cinfo&exintro=1&explaintext=1&inprop=url`)
    const p = Object.values(d.query?.pages || {})[0]
    if (!p?.extract) return null
    return { titulo: limpo(p.title, 100), url: p.fullurl, texto: String(p.extract).replace(/[*_~`]/g, '').replace(/\n{2,}/g, '\n').replace(/\n/g, '\n\n').trim() }
}

async function youtube(consulta) {
    const d = JSON.parse(await rede.ytdlp(['--ignore-config', '--flat-playlist', '-J', '--no-warnings', '--', `ytsearch12:${consulta}`]))
    const tempo = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '')
    return (d.entries || []).filter((e) => /^[\w-]{11}$/.test(e.id)).map((e) => ({
        titulo: limpo(e.title, 100), url: `https://www.youtube.com/watch?v=${e.id}`,
        resumo: [limpo(e.channel || e.uploader, 40), tempo(e.duration)].filter(Boolean).join(' · '), fonte: 'YouTube'
    }))
}

async function dailymotion(consulta) {
    const d = await rede.json(`https://api.dailymotion.com/videos?search=${q(consulta)}&fields=title,url,duration&limit=5&family_filter=true`)
    return (d.list || []).map((v) => ({ titulo: limpo(v.title, 100), url: v.url, resumo: v.duration ? `${Math.ceil(v.duration / 60)} min` : '', fonte: 'Dailymotion' }))
}

async function openverse(consulta) {
    const d = await rede.json(`https://api.openverse.org/v1/images/?q=${q(consulta)}&page_size=10&mature=false`)
    return (d.results || []).map((r) => ({ titulo: limpo(r.title || 'Imagem', 80), url: r.foreign_landing_url || r.url, imagem: r.url, resumo: limpo(r.creator ? `por ${r.creator}` : '', 50), fonte: 'Openverse' }))
}

async function commons(consulta) {
    const d = await rede.json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${q('filetype:bitmap ' + consulta)}&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url&iiurlwidth=1280`)
    return Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => {
        const i = p.imageinfo?.[0] || {}
        return { titulo: limpo(p.title.replace(/^[^:]+:/, '').replace(/\.\w+$/, ''), 80), url: i.descriptionurl, imagem: i.thumburl || i.url, resumo: '', fonte: 'Wikimedia' }
    }).filter((r) => r.url)
}

async function github(consulta) {
    const d = await rede.json(`https://api.github.com/search/repositories?q=${q(consulta)}&per_page=8`, { headers: { Accept: 'application/vnd.github+json' } })
    return (d.items || []).map((r) => ({ titulo: limpo(r.full_name, 80), url: r.html_url, resumo: limpo(`⭐ ${r.stargazers_count} · ${r.description || ''}`, 140), fonte: 'GitHub' }))
}

// quais fontes cada tipo consulta (todas em paralelo)
const POR_TIPO = {
    geral: ['wikipedia', 'duckduckgo', 'bing'],
    info: ['wikipedia', 'duckduckgo', 'bing'],
    site: ['duckduckgo', 'bing'],
    video: ['youtube', 'dailymotion'],
    imagem: ['openverse', 'commons'],
    noticia: ['googleNoticias', 'bingNoticias'],
    codigo: ['github']
}
const FONTES = { duckduckgo, bing, googleNoticias, bingNoticias, wikipedia, youtube, dailymotion, openverse, commons, github }

module.exports = { FONTES, POR_TIPO, rede, limpo, itensRss, wikipediaResumo }
