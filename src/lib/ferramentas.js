// ============================================================
// 🧰 FERRAMENTAS — conversor, senha, clima, cotação, CEP e tradutor
// Os serviços usados são gratuitos e não pedem chave.
// ============================================================
const crypto = require('crypto')
const { rede } = require('./pesquisa/fontes')

const q = encodeURIComponent
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

// ------------------------------------------------------------ unidades
// cada grupo converte para uma unidade base
const UNIDADES = {
    comprimento: { mm: 0.001, cm: 0.01, m: 1, km: 1000, pol: 0.0254, pe: 0.3048, jarda: 0.9144, mi: 1609.344 },
    peso: { mg: 0.000001, g: 0.001, kg: 1, t: 1000, lb: 0.45359237, oz: 0.028349523125, arroba: 15 },
    volume: { ml: 0.001, l: 1, galao: 3.785411784 },
    dados: { kb: 1 / 1024, mb: 1, gb: 1024, tb: 1024 * 1024 },
    tempo: { s: 1, min: 60, h: 3600, dia: 86400, semana: 604800 }
}
const NOMES = { metro: 'm', metros: 'm', quilometro: 'km', quilometros: 'km', milha: 'mi', milhas: 'mi', polegada: 'pol', polegadas: 'pol', pes: 'pe', jardas: 'jarda', quilo: 'kg', quilos: 'kg', grama: 'g', gramas: 'g', libra: 'lb', libras: 'lb', litro: 'l', litros: 'l', galoes: 'galao', segundos: 's', minuto: 'min', minutos: 'min', hora: 'h', horas: 'h', dias: 'dia', semanas: 'semana', arrobas: 'arroba', celsius: 'c', fahrenheit: 'f', kelvin: 'k' }
const unidade = (u) => { const t = semAcento(u).replace('°', ''); return NOMES[t] || t }

function converter(valor, de, para) {
    const n = Number(String(valor).replace(',', '.'))
    const a = unidade(de), b = unidade(para)
    if (!Number.isFinite(n)) return null
    const temp = { c: [(x) => x, (x) => x], f: [(x) => (x - 32) / 1.8, (x) => x * 1.8 + 32], k: [(x) => x - 273.15, (x) => x + 273.15] }
    if (Object.hasOwn(temp, a) && Object.hasOwn(temp, b)) return { valor: n, de: a, para: b, resultado: Number(temp[b][1](temp[a][0](n)).toPrecision(10)) }
    for (const g of Object.values(UNIDADES)) {
        if (Object.hasOwn(g, a) && Object.hasOwn(g, b)) return { valor: n, de: a, para: b, resultado: Number((n * g[a] / g[b]).toPrecision(10)) }
    }
    return null
}

// ------------------------------------------------------------ senha
function gerarSenha(tamanho = 14) {
    const t = Math.min(40, Math.max(8, Math.floor(tamanho) || 14))
    const grupos = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%&?-+=']
    const todos = grupos.join('')
    const um = (s) => s[crypto.randomInt(s.length)]
    const letras = grupos.map(um)                 // garante um de cada tipo
    while (letras.length < t) letras.push(um(todos))
    for (let i = letras.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [letras[i], letras[j]] = [letras[j], letras[i]] }
    return letras.join('')
}

// ------------------------------------------------------------ clima (open-meteo)
const CEU = [[0, '☀️ céu limpo'], [2, '🌤️ poucas nuvens'], [3, '☁️ nublado'], [48, '🌫️ neblina'], [57, '🌦️ garoa'], [67, '🌧️ chuva'], [77, '❄️ neve'], [82, '🌧️ pancadas de chuva'], [86, '❄️ neve'], [99, '⛈️ tempestade']]
const ceu = (c) => (CEU.find(([max]) => c <= max) || [0, '—'])[1]

async function clima(cidade) {
    const g = await rede.json(`https://geocoding-api.open-meteo.com/v1/search?name=${q(cidade)}&count=1&language=pt`)
    const l = g.results?.[0]
    if (!l) return null
    const d = await rede.json(`https://api.open-meteo.com/v1/forecast?latitude=${Number(l.latitude)}&longitude=${Number(l.longitude)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto`)
    const c = d.current, dia = d.daily
    const nomes = ['Hoje', 'Amanhã', 'Depois']
    return [`🌎 *${l.name}*${l.admin1 ? `, ${l.admin1}` : ''}${l.country ? ` — ${l.country}` : ''}`, '',
        `${ceu(c.weather_code)}`,
        `🌡️ ${Math.round(c.temperature_2m)}°C (sensação ${Math.round(c.apparent_temperature)}°C)`,
        `💧 umidade ${c.relative_humidity_2m}% · 💨 vento ${Math.round(c.wind_speed_10m)} km/h`, '',
        ...dia.time.map((_, i) => `*${nomes[i]}:* ${Math.round(dia.temperature_2m_min[i])}° / ${Math.round(dia.temperature_2m_max[i])}° · ${ceu(dia.weather_code[i])} · chuva ${dia.precipitation_probability_max[i] ?? 0}%`),
        '', '_Fonte: Open-Meteo_'].join('\n')
}

// ------------------------------------------------------------ cotação
async function cotacao() {
    const d = await rede.json('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,GBP-BRL,ARS-BRL,BTC-BRL')
    const linha = (k, nome) => {
        const m = d[k]
        if (!m) return null
        const v = Number(m.bid), p = Number(m.pctChange)
        return `${nome}: *R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 })}* ${p >= 0 ? '🔺' : '🔻'} ${p.toLocaleString('pt-BR')}%`
    }
    const linhas = [linha('USDBRL', '💵 Dólar'), linha('EURBRL', '💶 Euro'), linha('GBPBRL', '💷 Libra'), linha('ARSBRL', '🇦🇷 Peso argentino'), linha('BTCBRL', '₿ Bitcoin')].filter(Boolean)
    return linhas.length ? `💱 *COTAÇÕES AGORA*\n\n${linhas.join('\n')}\n\n_Fonte: AwesomeAPI (valor de compra)_` : null
}

// ------------------------------------------------------------ CEP (ViaCEP)
async function cep(numero) {
    const n = String(numero).replace(/\D/g, '')
    if (n.length !== 8) return null
    const d = await rede.json(`https://viacep.com.br/ws/${n}/json/`)
    if (d.erro) return null
    return [`📮 *CEP ${d.cep}*`, '', d.logradouro && `🛣️ ${d.logradouro}`, d.bairro && `🏘️ ${d.bairro}`, `🏙️ ${d.localidade} - ${d.uf}`, d.ddd && `📞 DDD ${d.ddd}`].filter((x, i) => i === 1 || x).join('\n')
}

// ------------------------------------------------------------ tradutor (MyMemory)
const IDIOMAS = { pt: 'pt-BR', en: 'en', es: 'es', fr: 'fr', it: 'it', de: 'de', ja: 'ja', ko: 'ko', zh: 'zh-CN', ru: 'ru', ar: 'ar' }
const APELIDO_IDIOMA = { portugues: 'pt', ingles: 'en', espanhol: 'es', frances: 'fr', italiano: 'it', alemao: 'de', japones: 'ja', coreano: 'ko', chines: 'zh', russo: 'ru', arabe: 'ar' }
const idioma = (t) => { const s = semAcento(t); const k = APELIDO_IDIOMA[s] || s; return Object.hasOwn(IDIOMAS, k) ? k : null }

async function traduzir(texto, para) {
    const origem = para === 'pt' ? 'Autodetect' : 'pt-BR'
    const d = await rede.json(`https://api.mymemory.translated.net/get?q=${q(texto.slice(0, 450))}&langpair=${q(`${origem}|${IDIOMAS[para]}`)}`)
    if (Number(d.responseStatus) !== 200) return null
    return String(d.responseData?.translatedText || '').replace(/[*_~`]/g, '') || null
}

module.exports = { converter, gerarSenha, clima, cotacao, cep, traduzir, idioma, IDIOMAS }
