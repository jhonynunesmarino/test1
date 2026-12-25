// ============================================================
// 🎨 TEMA DO WHATSAPP — o mesmo desenho em todos os menus
// ------------------------------------------------------------
// Só borda esquerda: a fonte do WhatsApp não tem largura fixa, então uma
// borda direita ficaria torta em muitos aparelhos.
// ============================================================
const BARRA = '━━━━━━━━━━━━━━━━━━'

const topo = (titulo) => `╭━━━〔 *${titulo}* 〕━━━╮`
const separador = () => `┣${BARRA}`
const linha = (t = '') => (t ? `┃ ${t}` : '┃')
const base = () => `╰${BARRA}╯`

// secoes = [{ titulo?, linhas: [] }]
function painel(titulo, secoes) {
    const out = [topo(titulo)]
    secoes.filter((s) => s && s.linhas.length).forEach((s, i) => {
        if (i) out.push(separador())
        else out.push(linha())
        if (s.titulo) out.push(linha(`◆ *${s.titulo}*`))
        for (const l of s.linhas) for (const parte of String(l).split('\n')) out.push(linha(parte))
    })
    out.push(base())
    return out.join('\n')
}

module.exports = { painel, topo, separador, linha, base }
