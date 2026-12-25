// ============================================================
// 🛡️ SEGURANÇA DE LINKS
// ------------------------------------------------------------
// 1) Análise do endereço.
// 2) DNS Cloudflare para malware e ameaças.
// 3) Google Safe Browsing opcional.
// Conteúdo adulto não é filtrado.
// ============================================================

const net = require('net')
const http = require('http')
const https = require('https')
const dns = require('dns')
const { ipPublico } = require('../video/rede')
const BLOQUEIO = require('../../data/pesquisa-bloqueio.json')

const EXT_PERIGOSAS = /\.(apk|apks|xapk|exe|msi|bat|cmd|scr|pif|vbs|js|jse|wsf|hta|jar|dmg|pkg|deb|rpm|sh|ps1|lnk|reg|iso|img|docm|xlsm|pptm)$/i
const EXT_COMPACTADAS = /\.(zip|rar|7z|tar|gz)$/i

const doDominio = (host, lista = []) =>
    lista.some((d) => host === d || host.endsWith('.' + d))

function analisarLink(texto) {
    const fora = (m) => ({ nivel: 'bloqueado', motivos: [m] })

    let u

    try {
        u = new URL(String(texto))
    } catch {
        return fora('endereço inválido')
    }

    if (!['http:', 'https:'].includes(u.protocol))
        return fora('não é um link de site (http/https)')

    if (String(texto).length > 2000)
        return fora('endereço longo demais')

    if (u.username || u.password)
        return fora('tem usuário/senha embutidos')

    const host = u.hostname.toLowerCase()
        .replace(/^\[|\]$/g, '')
        .replace(/\.$/, '')

    if (net.isIP(host))
        return fora('aponta para um número de IP')

    if (!host.includes('.') ||
        /\.(local|lan|internal|localhost)$/.test(host))
        return fora('endereço de rede interna')

    // Lista local somente de ameaças.
    if (doDominio(host, BLOQUEIO.dominios))
        return fora('site na lista de bloqueio')

    let caminho = u.pathname

    try {
        caminho = decodeURIComponent(caminho)
    } catch {}

    if (EXT_PERIGOSAS.test(caminho))
        return fora('arquivo potencialmente perigoso')

    const motivos = []

    if (u.protocol === 'http:')
        motivos.push('conexão sem HTTPS')

    if (host.split('.').some((p) => p.startsWith('xn--')))
        motivos.push('nome com letras especiais')

    if (doDominio(host, BLOQUEIO.encurtadores))
        motivos.push('link encurtado')

    if (EXT_COMPACTADAS.test(caminho))
        motivos.push('arquivo compactado')

    if ([...u.searchParams.values()].some((v) => EXT_PERIGOSAS.test(v)))
        motivos.push('pode baixar arquivo executável')

    if (host.split('.').length > 5)
        motivos.push('muitos subdomínios')

    return {
        nivel: motivos.length ? 'atencao' : 'ok',
        motivos
    }
}

// ============================================================
// DNS DE SEGURANÇA
// ============================================================

// Cloudflare DNS padrão: não utiliza filtro familiar.
const resolvedor = new dns.promises.Resolver({
    timeout: 2500,
    tries: 1
})

resolvedor.setServers(['1.1.1.1', '1.0.0.1'])

const cacheDns = new Map()

async function dnsFamilia(host) {
    if (cacheDns.has(host))
        return cacheDns.get(host)

    let resultado = null

    try {
        const ips = await resolvedor.resolve4(host)

        resultado = ips.includes('0.0.0.0')
    } catch {
        resultado = null
    }

    if (resultado !== null) {
        if (cacheDns.size > 500)
            cacheDns.clear()

        cacheDns.set(host, resultado)
    }

    return resultado
}

// ============================================================
// GOOGLE SAFE BROWSING
// ============================================================

async function safeBrowsing(urls, chave) {
    const axios = require('../http')

    const { data } = await axios.post(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(chave)}`,
        {
            client: {
                clientId: 'global-bot',
                clientVersion: '1'
            },
            threatInfo: {
                threatTypes: [
                    'MALWARE',
                    'SOCIAL_ENGINEERING',
                    'UNWANTED_SOFTWARE',
                    'POTENTIALLY_HARMFUL_APPLICATION'
                ],
                platformTypes: ['ANY_PLATFORM'],
                threatEntryTypes: ['URL'],
                threatEntries: urls.map((url) => ({ url }))
            }
        },
        { timeout: 5000 }
    )

    return new Set(
        (data.matches || []).map((m) => m.threat.url)
    )
}

const servicos = {
    dnsFamilia,
    safeBrowsing
}

// ============================================================
// VERIFICAÇÃO DOS LINKS
// ============================================================

async function verificarLinks(
    urls,
    { chaveSafeBrowsing = null } = {}
) {
    const res = urls.map(analisarLink)

    await Promise.all(res.map(async (r, i) => {
        if (r.nivel === 'bloqueado') return

        const host = new URL(urls[i]).hostname

        const bloqueado = await servicos
            .dnsFamilia(host)
            .catch(() => null)

        if (bloqueado === true) {
            r.nivel = 'bloqueado'
            r.motivos = ['bloqueado pelo filtro de ameaças']
        }

        r.conferido = bloqueado !== null
    }))

    const sobram = urls.filter(
        (_, i) => res[i].nivel !== 'bloqueado'
    )

    if (chaveSafeBrowsing && sobram.length) {
        const ruins = await servicos
            .safeBrowsing(sobram, chaveSafeBrowsing)
            .catch(() => null)

        if (ruins) {
            urls.forEach((u, i) => {
                if (ruins.has(u)) {
                    res[i] = {
                        nivel: 'bloqueado',
                        motivos: [
                            'marcado como perigoso pelo Google Safe Browsing'
                        ],
                        conferido: true
                    }
                }
            })
        }
    }

    return res
}

// ============================================================
// DOWNLOAD SEGURO DE IMAGENS
// ============================================================

const TIPO_IMAGEM = (b) =>
    b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
        ? 'image/jpeg'
        : b.subarray(0, 8).equals(
            Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
        )
            ? 'image/png'
            : null

function baixarImagem(
    url,
    {
        permitir = ipPublico,
        max = 5 * 1024 * 1024,
        saltos = 3
    } = {}
) {
    return new Promise((resolve, reject) => {
        let u

        try {
            u = new URL(url)
        } catch {
            return reject(new Error('URL inválida'))
        }

        if (!['http:', 'https:'].includes(u.protocol))
            return reject(new Error('protocolo inválido'))

        const host = u.hostname.replace(/^\[|\]$/g, '')

        if (net.isIP(host) && !permitir(host))
            return reject(new Error('endereço interno'))

        const lookup = (nome, opcoes, cb) =>
            dns.lookup(nome, { all: true }, (e, ips) => {
                if (e) return cb(e)

                if (!ips.length || !ips.every(
                    (x) => permitir(x.address)
                )) {
                    return cb(new Error('endereço interno'))
                }

                if (opcoes.all)
                    return cb(null, ips)

                cb(null, ips[0].address, ips[0].family)
            })

        const cliente = u.protocol === 'https:' ? https : http

        const req = cliente.get(u, {
            lookup,
            headers: {
                'User-Agent': 'global-bot/1.0'
            }
        }, (r) => {
            r.on('error', reject)

            if (
                r.statusCode >= 300 &&
                r.statusCode < 400 &&
                r.headers.location
            ) {
                r.resume()

                if (!saltos)
                    return reject(new Error('redirecionamentos demais'))

                return resolve(
                    baixarImagem(
                        new URL(r.headers.location, u).href,
                        { permitir, max, saltos: saltos - 1 }
                    )
                )
            }

            if (r.statusCode !== 200) {
                r.resume()
                return reject(new Error('HTTP ' + r.statusCode))
            }

            const partes = []
            let total = 0

            r.on('data', (d) => {
                total += d.length

                if (total > max) {
                    reject(new Error('imagem grande demais'))
                    return req.destroy()
                }

                partes.push(d)
            })

            r.on('end', () => {
                const buffer = Buffer.concat(partes)
                const mime = TIPO_IMAGEM(buffer)

                if (mime)
                    resolve({ buffer, mime })
                else
                    reject(new Error('não é uma imagem'))
            })
        })

        const prazo = setTimeout(() => {
            reject(new Error('tempo esgotado'))
            req.destroy()
        }, 15000)

        req.on('close', () => clearTimeout(prazo))
        req.on('error', reject)
    })
}

module.exports = {
    analisarLink,
    verificarLinks,
    baixarImagem,
    servicos,
    BLOQUEIO
}