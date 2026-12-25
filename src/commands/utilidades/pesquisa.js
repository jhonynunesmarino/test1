// ============================================================
// 🔎 #pesquisar e atalhos (#videos #imagens #noticias #sites #wiki #codigo #verificar)
// ------------------------------------------------------------
// Os botões carregam o comando inteiro ("#videos p=2 gato"), então nunca
// expiram. A busca roda por fora: o resto do bot continua respondendo.
// Nenhum link é aberto nem baixado sozinho.
// ============================================================
const P = require('../../lib/pesquisa')
const { interpretar, consultaBloqueada, limparConsulta } = require('../../lib/pesquisa/tipos')
const seguranca = require('../../lib/pesquisa/seguranca')
const { calcular, numeroBR, termosChave } = require('../../lib/pesquisa/consulta')
const { wikipediaResumo } = require('../../lib/pesquisa/fontes')
const { extrairLink } = require('../../lib/video/baixar')
const { enviarBotoes, citavel } = require('../../utils/interactive')

const POR_PAGINA = 5
const ESPERA_MS = 3000
const MAX_SIMULTANEAS = 4

const ultimo = new Map()
const ativos = new Set()
const tarefas = new Set()

const TIPOS = {
    video: { cmd: 'videos', rotulo: '🎬 Vídeos' }, imagem: { cmd: 'imagens', rotulo: '🖼️ Imagens' }, noticia: { cmd: 'noticias', rotulo: '📰 Notícias' },
    site: { cmd: 'sites', rotulo: '🌐 Sites' }, info: { cmd: 'wiki', rotulo: '📚 Informações' }, codigo: { cmd: 'codigo', rotulo: '💻 Código' }, geral: { cmd: 'pesquisar', rotulo: '🔎 Resultados' }
}

const simples = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()

const opcoesSeguranca = () => {
    try { return { chaveSafeBrowsing: require('../../../configurações/configurações.json').pesquisa?.safeBrowsingKey || null } } catch { return {} }
}

// "p=2 ver=3 termos" → { pagina, ver, texto }
function lerArgumentos(texto) {
    let t = String(texto || '').trim(), pagina = 1, ver = 0, m
    while ((m = t.match(/^(p|ver)=(\d{1,2})\s+/i))) {
        if (m[1].toLowerCase() === 'p') pagina = Number(m[2]) || 1; else ver = Number(m[2])
        t = t.slice(m[0].length)
    }
    return { pagina, ver, texto: limparConsulta(t) }
}

async function responderImagem(sock, msg, ctx, item) {
    try {
        const { buffer, mime } = await module.exports[0].baixarImagem(item.imagem)
        await sock.sendMessage(ctx.from, { image: buffer, mimetype: mime, caption: `🖼️ ${item.titulo}\n${item.fonte}: ${item.url}` }, citavel(msg) ? { quoted: msg } : {})
    } catch {
        await ctx.reply(`❌ Não consegui carregar essa imagem. Link: ${item.url}`)
    }
}

async function responder(sock, msg, ctx, tipo, consulta, { pagina, ver }) {
    const r = await P.pesquisar(tipo, consulta, opcoesSeguranca())
    const cfg = TIPOS[tipo]
    if (!r.itens.length) {
        const motivo = r.falhas.length === r.total ? 'As fontes não responderam (internet ou site fora do ar). Tente de novo em instantes.' : r.removidos ? 'Só achei links que o filtro de segurança bloqueou.' : 'Não achei nada com esses termos.\n💡 Tente com menos palavras ou confira a escrita.'
        return enviarBotoes(sock, ctx.from, { text: `😕 *${consulta}*\n${motivo}`, buttons: [{ text: '🔄 Tentar de novo', id: `${cfg.cmd} ${consulta}` }, { text: '🏰 Menu', id: 'menu pesquisa' }], quoted: msg, dono: ctx.senderId })
    }
    if (ver) {
        const item = r.itens[ver - 1]
        if (!item?.imagem) return ctx.reply('❌ Esse resultado não está mais disponível. Faça a busca de novo.')
        return responderImagem(sock, msg, ctx, item)
    }
    const paginas = Math.ceil(r.itens.length / POR_PAGINA)
    const pg = Math.min(paginas, Math.max(1, pagina))
    const inicio = (pg - 1) * POR_PAGINA
    const fatia = r.itens.slice(inicio, inicio + POR_PAGINA)
    // 💡 resposta direta no topo: só quando a Wikipédia fala exatamente do que foi perguntado
    let destaque = null
    if (pg === 1 && (tipo === 'geral' || tipo === 'info')) {
        const alvo = simples(termosChave(consulta)).split(' ')
        destaque = fatia.find((x) => x.fonte === 'Wikipédia' && x.resumo && alvo.every((p) => simples(x.titulo).includes(p))) || null
    }
    const numeros = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']
    const curto = (t, max) => (t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t)
    const corpo = (destaque ? `💡 *Resposta rápida*\n${destaque.resumo}\n\n━━━━━━━━━━\n\n` : '') + fatia.map((x, i) => {
        const resumo = x === destaque ? '' : curto(x.resumo || '', 220)
        return `${numeros[inicio + i] || `*${inicio + i + 1}.*`} *${x.titulo}*\n${resumo ? resumo + '\n' : ''}🔗 ${x.url}\n_${x.fonte}${x.aviso ? ` · ⚠️ ${x.aviso}` : ''}_`
    }).join('\n\n')
    const rodape = [r.removidos && `🛡️ ${r.removidos} link(s) inseguro(s) removido(s)`, r.falhas.length && `⚠️ ${r.falhas.length} fonte(s) sem resposta`].filter(Boolean).join('\n')

    const botoes = []
    const linhas = []
    if (tipo === 'video') fatia.forEach((x, i) => { if (x.url.length < 200) linhas.push({ titulo: `⬇️ Baixar ${inicio + i + 1}`, descricao: x.titulo.slice(0, 70), id: `video ${x.url}` }) })
    if (tipo === 'imagem') fatia.forEach((x, i) => { if (x.imagem) linhas.push({ titulo: `👁️ Ver ${inicio + i + 1}`, descricao: x.titulo.slice(0, 70), id: `imagens ver=${inicio + i + 1} ${consulta}` }) })
    if (linhas.length) botoes.push({ text: tipo === 'video' ? '⬇️ Baixar vídeo' : '👁️ Ver imagem', secoes: [{ titulo: cfg.rotulo.slice(0, 24), linhas }] })
    botoes.push({ text: '🔎 Buscar em…', secoes: [{ titulo: 'Mesma busca em', linhas: Object.entries(TIPOS).filter(([k]) => k !== tipo).map(([, v]) => ({ titulo: v.rotulo, descricao: consulta.slice(0, 70), id: `${v.cmd === 'pesquisar' ? 'sites' : v.cmd} ${consulta}` })).filter((l, i, a) => a.findIndex((z) => z.id === l.id) === i) }] })
    if (paginas > 1) botoes.push({ text: pg < paginas ? '➡️ Mais' : '⏮️ Início', id: `${cfg.cmd} p=${pg < paginas ? pg + 1 : 1} ${consulta}` })

    if ((tipo === 'geral' || tipo === 'info') && botoes.length < 3) botoes.push({ text: '📖 Resumo', id: `resumo ${termosChave(consulta)}` })

    await enviarBotoes(sock, ctx.from, { text: `${cfg.rotulo}: *${consulta}* (${pg}/${paginas})\n\n${corpo}${rodape ? '\n\n' + rodape : ''}`, buttons: botoes.slice(0, 3), quoted: msg, dono: ctx.senderId })
}

async function buscar(sock, msg, ctx, tipoFixo) {
    const args = lerArgumentos(ctx.text)
    if (!args.texto) {
        return enviarBotoes(sock, ctx.from, {
            text: `🔎 *PESQUISA*\nEscreva o que procura depois do comando:\n\n*${ctx.prefix}pesquisar* quem foi Santos Dumont?\n*${ctx.prefix}videos* receita de bolo\n*${ctx.prefix}imagens* arara azul\n*${ctx.prefix}noticias* tecnologia\n*${ctx.prefix}sites* curso de inglês grátis\n*${ctx.prefix}wiki* buraco negro\n*${ctx.prefix}codigo* bot whatsapp\n*${ctx.prefix}verificar* <link>`,
            buttons: [{ text: '📰 Notícias do dia', id: 'noticias Brasil hoje' }, { text: '🏰 Menu', id: 'menu pesquisa' }], quoted: msg, dono: ctx.senderId
        })
    }
    if (extrairLink(args.texto) === args.texto) return verificar(sock, msg, ctx, args.texto)
    // conta matemática? responde na hora, sem consultar a internet
    const conta = tipoFixo ? null : calcular(args.texto)
    if (conta !== null) return ctx.reply(`🧮 *${args.texto}*\n= *${numeroBR(conta)}*`)
    const i = interpretar(args.texto)
    const tipo = tipoFixo || i.tipo
    // no atalho (#videos gato) a frase vai como está; no #pesquisar tira a "moldura" (vídeo de...)
    const consulta = tipoFixo ? args.texto : i.consulta
    if (consultaBloqueada(args.texto)) return ctx.reply('🚫 Não faço buscas de conteúdo adulto ou violento.')
    if (ativos.has(ctx.senderId)) return ctx.reply('⏳ Ainda estou fazendo sua busca anterior.')
    if (Date.now() - (ultimo.get(ctx.senderId) || 0) < ESPERA_MS) return ctx.reply('⏳ Calma, espere uns segundos entre as buscas.')
    if (ativos.size >= MAX_SIMULTANEAS) return ctx.reply('⏳ Muitas buscas ao mesmo tempo. Tente daqui a pouco.')
    ativos.add(ctx.senderId)
    ultimo.set(ctx.senderId, Date.now())
    if (ultimo.size > 2000) ultimo.clear()
    const t = responder(sock, msg, ctx, tipo, consulta, args)
        .catch((e) => { console.error('[pesquisa]', e); return ctx.reply('❌ Não consegui concluir a pesquisa.').catch(() => {}) })
        .finally(() => { ativos.delete(ctx.senderId); tarefas.delete(t) })
    tarefas.add(t)
}

async function verificar(sock, msg, ctx, texto) {
    const url = extrairLink(texto) || (String(texto).trim().includes('.') && !/\s/.test(String(texto).trim()) ? String(texto).trim() : null)
    if (!url) return ctx.reply(`🛡️ Use: *${ctx.prefix}verificar <link>*`)
    const [r] = await seguranca.verificarLinks([url], opcoesSeguranca())
    const titulo = r.nivel === 'bloqueado' ? '⛔ *NÃO ABRA*' : r.nivel === 'atencao' ? '⚠️ *CUIDADO*' : r.conferido ? '✅ *Nenhum problema encontrado*' : '❔ *Não consegui conferir por completo*'
    await ctx.reply(`${titulo}\n${r.motivos.map((m) => '• ' + m).join('\n')}${r.motivos.length ? '\n' : ''}\n_A checagem não abre o link e não é uma garantia: não informe senhas nem instale arquivos vindos de desconhecidos._`)
}

async function resumo(sock, msg, ctx) {
    const assunto = limparConsulta(ctx.text)
    if (!assunto) return ctx.reply(`📖 Use: *${ctx.prefix}resumo <assunto>*`)
    if (consultaBloqueada(assunto)) return ctx.reply('🚫 Não faço buscas de conteúdo adulto ou violento.')
    if (Date.now() - (ultimo.get(ctx.senderId) || 0) < ESPERA_MS) return ctx.reply('⏳ Calma, espere uns segundos entre as buscas.')
    ultimo.set(ctx.senderId, Date.now())
    const t = wikipediaResumo(assunto)
        .then((r) => {
            if (!r) return ctx.reply(`😕 Não achei um artigo sobre *${assunto}*. Tente *${ctx.prefix}pesquisar ${assunto}*`)
            const texto = r.texto.length > 1800 ? r.texto.slice(0, 1800).replace(/\s+\S*$/, '') + '…' : r.texto
            return enviarBotoes(sock, ctx.from, { text: `📖 *${r.titulo}*\n\n${texto}\n\n🔗 ${r.url}\n_Wikipédia_`, buttons: [{ text: '🌐 Ver sites', id: `sites ${r.titulo}` }, { text: '🖼️ Imagens', id: `imagens ${r.titulo}` }], quoted: msg, dono: ctx.senderId })
        })
        .catch(() => ctx.reply('❌ A Wikipédia não respondeu. Tente de novo em instantes.').catch(() => {}))
        .finally(() => tarefas.delete(t))
    tarefas.add(t)
}

const comando = (name, aliases, tipo, description) => ({ name, aliases, description, run: (sock, msg, ctx) => buscar(sock, msg, ctx, tipo) })

module.exports = [
    {
        ...comando('pesquisar', ['buscar', 'pesquisa', 'procurar', 'google'], null, 'Pesquisa na internet e escolhe o tipo sozinho: #pesquisar <o que você quer>'),
        baixarImagem: seguranca.baixarImagem, _tarefas: tarefas, _lerArgumentos: lerArgumentos,
        _resetar: () => { ultimo.clear(); ativos.clear() }
    },
    comando('videos', ['ytb', 'youtube'], 'video', 'Pesquisa vídeos: #videos <termos>'),
    comando('imagens', ['imagem', 'foto', 'fotos'], 'imagem', 'Pesquisa imagens: #imagens <termos>'),
    comando('noticias', ['noticia', 'notícias', 'news'], 'noticia', 'Pesquisa notícias: #noticias <assunto>'),
    comando('sites', ['site', 'web'], 'site', 'Pesquisa sites: #sites <termos>'),
    comando('wiki', ['wikipedia', 'oque'], 'info', 'Informações sobre um assunto: #wiki <assunto>'),
    comando('codigo', ['github', 'repo'], 'codigo', 'Pesquisa repositórios de código: #codigo <termos>'),
    { name: 'resumo', aliases: ['resumir'], description: 'Resumo completo de um assunto: #resumo <assunto>', run: resumo },
    { name: 'verificar', aliases: ['checarlink', 'linkseguro'], description: 'Confere se um link parece seguro (sem abrir): #verificar <link>', run: (sock, msg, ctx) => verificar(sock, msg, ctx, extrairLink(ctx.text) || ctx.text) }
]
