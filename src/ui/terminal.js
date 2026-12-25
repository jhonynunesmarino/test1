// ============================================================
// 🎬 TERMINAL — apresentação visual da inicialização e da conexão
// ------------------------------------------------------------
// Sem dependências. No Termux em retrato a tela tem ~40-60 colunas, por isso
// tudo se ajusta à largura. A animação só roda em terminal de verdade (TTY);
// em log/arquivo, ou com "animacao": false, sai texto simples.
// Só usa caracteres de 1 coluna DENTRO das caixas (emoji quebraria a borda).
// ============================================================
const pkg = require('../../package.json')
const config = require('../../configurações/configurações.json')

const cor = () => Boolean(process.stdout.isTTY) && !process.env.NO_COLOR
const pintar = (codigo) => (t) => (cor() ? `\x1b[${codigo}m${t}\x1b[0m` : t)
const roxo = pintar('95'), ciano = pintar('96'), verde = pintar('92'), amarelo = pintar('93'), vermelho = pintar('91'), fraco = pintar('2'), forte = pintar('1')

const animar = () => config.animacao !== false && Boolean(process.stdout.isTTY)
const colunas = () => process.stdout.columns || 60
const largura = () => Math.max(28, Math.min(44, colunas() - 2))
const espera = (ms) => (animar() ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())
const escrever = (t = '') => process.stdout.write(t + '\n')

const cortar = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t)
const centro = (t, n) => { t = cortar(t, n); const e = Math.floor((n - t.length) / 2); return ' '.repeat(e) + t + ' '.repeat(n - t.length - e) }
const esquerda = (t, n) => cortar(t, n).padEnd(n)

function caixa(blocos, pintarBorda = roxo) {
    const w = largura() - 2
    const linhas = [pintarBorda('╔' + '═'.repeat(w) + '╗')]
    blocos.forEach((bloco, i) => {
        if (i) linhas.push(pintarBorda('╠' + '═'.repeat(w) + '╣'))
        for (const l of bloco) {
            const [texto, estilo = (x) => x, centralizar = false] = Array.isArray(l) ? l : [l]
            linhas.push(pintarBorda('║') + estilo(centralizar ? centro(texto, w) : esquerda(' ' + texto, w)) + pintarBorda('║'))
        }
    })
    linhas.push(pintarBorda('╚' + '═'.repeat(w) + '╝'))
    return linhas.join('\n')
}

const NOME = 'BOT DIVERSÃO'

async function banner() {
    const w = largura()
    escrever()
    const linhas = [
        roxo(centro('✦  ·  ✧  ·  ✦  ·  ✧  ·  ✦', w)),
        ciano(centro('┏┓ ┏━┓╺┳╸', w)),
        ciano(centro('┣┻┓┃ ┃ ┃ ', w)),
        ciano(centro('┗━┛┗━┛ ╹ ', w)),
        roxo(centro('╺┳┓╻╻ ╻┏━╸┏━┓┏━┓┏━┓┏━┓', w)),
        roxo(centro(' ┃┃┃┃┏┛┣╸ ┣┳┛┗━┓┣━┫┃ ┃', w)),
        roxo(centro('╺┻┛╹┗┛ ┗━╸╹┗╸┗━┛╹ ╹┗━┛', w))
    ]
    for (const l of linhas) { escrever(l); await espera(60) }
    escrever(forte(centro(`<<  ${NOME}  >>`, w)))
    escrever(fraco(centro(`RPG · Jogos · Diversão  |  v${pkg.version}`, w)))
    escrever()
}

// Barra de progresso de uma etapa. A etapa roda DE VERDADE: ✓ ou ✗ conforme o resultado.
async function etapa(rotulo, fn) {
    if (animar()) {
        for (let i = 0; i <= 8; i++) {
            process.stdout.write(`\r ${ciano('▰'.repeat(i) + '▱'.repeat(8 - i))} ${cortar(rotulo, colunas() - 12)}`)
            await espera(18)
        }
        process.stdout.write('\r\x1b[2K')
    }
    try {
        const valor = await fn()
        escrever(` ${verde('✓')} ${rotulo}`)
        return { rotulo, ok: true, valor }
    } catch (e) {
        escrever(` ${vermelho('✗')} ${rotulo}`)
        escrever(vermelho(`   ${e.message}`))
        return { rotulo, ok: false, erro: e }
    }
}

// Indicador girando enquanto espera o WhatsApp. parar() limpa a linha.
let giro = null
function aguardar(texto) {
    parar()
    if (!animar()) return escrever(` … ${texto}`)
    const quadros = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
    let i = 0
    giro = setInterval(() => process.stdout.write(`\r ${amarelo(quadros[i++ % quadros.length])} ${cortar(texto, colunas() - 6)}`), 100)
    giro.unref?.()
}
function parar() {
    if (!giro) return
    clearInterval(giro)
    giro = null
    process.stdout.write('\r\x1b[2K')
}

const hora = (d = new Date()) => d.toLocaleString('pt-BR', { timeZone: config.bot?.timezone || 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(',', '')

function resumo({ modulos, comandos, nomes, funcionalidades, inicio }) {
    const falhas = modulos.filter((m) => !m.ok).length
    escrever()
    escrever(caixa([
        [['SISTEMAS PRONTOS', forte, true]],
        [
            `Versão ........... ${pkg.version}`,
            `Módulos .......... ${modulos.length - falhas}/${modulos.length} ok`,
            `Comandos ......... ${comandos}`,
            `Com apelidos ..... ${nomes}`,
            `Funcionalidades .. ${funcionalidades}`,
            `Iniciado em ...... ${hora(inicio)}`
        ],
        [['WhatsApp: AGUARDANDO CONEXÃO', amarelo, true]]
    ]))
    escrever()
}

// Só é chamado pelo connect.js quando o WhatsApp confirma (connection === 'open')
function conectado({ numero, inicio }) {
    parar()
    escrever()
    escrever(caixa([
        [['★  SISTEMA ONLINE  ★', (x) => forte(verde(x)), true]],
        [
            'WhatsApp ......... CONECTADO',
            ...(numero ? [`Número ........... …${String(numero).slice(-4)}`] : []),
            `Conectado em ..... ${hora()}`,
            `Levou ............ ${((Date.now() - inicio) / 1000).toFixed(1)}s`
        ],
        [['Conexão concluída. Divirta-se!', verde, true], [`Envie ${config.prefix}menu no WhatsApp`, fraco, true]]
    ], verde))
    escrever()
}

const aviso = (t) => { parar(); escrever(` ${amarelo('!')} ${t}`) }
const erro = (t) => { parar(); escrever(` ${vermelho('✗')} ${t}`) }
const ok = (t) => { parar(); escrever(` ${verde('✓')} ${t}`) }
function codigoPareamento(codigo) {
    parar()
    escrever()
    escrever(caixa([[['CÓDIGO DE PAREAMENTO', forte, true]], [[codigo, (x) => forte(amarelo(x)), true]], ['WhatsApp > Aparelhos conectados', '> Conectar com número']], ciano))
    escrever()
}

module.exports = { banner, etapa, aguardar, parar, resumo, conectado, aviso, erro, ok, codigoPareamento, caixa }
