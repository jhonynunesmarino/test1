// Aluguel, identidade única (número + @lid), figurinha e mídia.
const path = require('path'), fs = require('fs')
const { execFileSync } = require('child_process')

module.exports = async (handler, RAIZ, { tmp }) => {
    const H = require('./_helpers')
    const { teste, secao, criarSock, msgDe, admins, GRUPO } = H
    const req = (m) => require(path.join(RAIZ, m))
    const A = req('src/lib/aluguel'), limite = req('src/lib/limite'), J = req('src/lib/jogador'), I = req('src/lib/identidade'), motor = req('src/lib/minijogos/motor')
    const DONO = req('configurações/configurações.json').numerodono[0]
    const USER = '5588100000001', ADM = '5588100000002'
    const enviar = async (texto, de, { grupo = true, chave = {}, limpar = true } = {}) => {
        if (limpar) limite._limpar()
        handler._resetar()
        const s = criarSock(admins(ADM))
        s.groupFetchAllParticipating = async () => ({ [GRUPO]: { id: GRUPO, subject: 'Teste' } })
        const m = msgDe(texto, { grupo, de })
        Object.assign(m.key, chave)
        await handler(s, m)
        return s.enviados.map((e) => e.text || e.caption || '').join('\n')
    }
    A.definir('ativo', false); A.bloquear(GRUPO)

    secao('Aluguel')
    teste('desligado, tudo funciona como antes', !/não está ativo/.test(await enviar('#dado', USER)))
    teste('só o dono liga', /Este grupo/.test(await enviar('#aluguel ligar', ADM)) && A.db.data.ativo === false)
    teste('a chave Pix da configuração já aparece', /\+5544999773960/.test(A.comoPagar('#')))
    await enviar('#aluguel ligar', DONO)
    await enviar('#aluguel pix chave@exemplo.com', DONO)
    const aviso = await enviar('#dado', USER)
    teste('grupo sem aluguel recebe o aviso com o Pix', /não está ativo/.test(aviso) && /chave@exemplo\.com/.test(aviso), aviso)
    teste('o aviso não repete em seguida', (await enviar('#dado', USER, { limpar: false })) === '')
    teste('conversa normal é ignorada', (await enviar('oi', USER)) === '')
    teste('#aluguel continua respondendo', /sem aluguel/.test(await enviar('#aluguel', USER)))
    teste('o admin do grupo não se libera', (await enviar('#aluguel liberar ilimitado', ADM), !A.vigente(GRUPO)))
    teste('o dono usa mesmo sem aluguel', !/não está ativo/.test(await enviar('#dado', DONO)))
    teste('no privado não há aluguel', !/não está ativo/.test(await enviar('#dado', USER, { grupo: false })))
    await enviar('#aluguel liberar 30', DONO)
    teste('liberado por 30 dias', A.vigente(GRUPO) && A.vigente(GRUPO, Date.now() + 29 * A.DIA) && !A.vigente(GRUPO, Date.now() + 31 * A.DIA))
    await enviar('#aluguel liberar 10', DONO)
    teste('renovar soma ao que resta', A.vigente(GRUPO, Date.now() + 39 * A.DIA))
    teste('data inválida ou passada é recusada', A.calcularPrazo('31/02/2099') === null && A.calcularPrazo('01/01/2020') === null && A.calcularPrazo('abc') === null)
    await enviar('#aluguel liberar 31/01/2099', DONO)
    teste('liberar até uma data', A.data(A.registro(GRUPO).ate) === '31/01/2099')
    await enviar('#aluguel liberar ilimitado', DONO)
    teste('uso ilimitado', A.registro(GRUPO).ate === null && !/não está ativo/.test(await enviar('#dado', USER)))
    await enviar('#aluguel bloquear', DONO)
    teste('bloquear tira o acesso', /não está ativo/.test(await enviar('#dado', USER)))
    await enviar('#aluguel em 1 liberar 5', DONO, { grupo: false })
    teste('liberar pelo privado', A.vigente(GRUPO))
    const t0 = Date.now()
    A.bloquear(GRUPO)
    A.liberar(GRUPO, '1', 'Teste', t0)
    teste('avisa na véspera e no vencimento, uma vez cada', A.varrer(t0 + 1000).length === 1 && A.varrer(t0 + 2000).length === 0 && A.varrer(t0 + 2 * A.DIA).length === 1 && A.varrer(t0 + 3 * A.DIA).length === 0)
    A.db.salvarAgora()
    const saida = execFileSync(process.execPath, ['-e', `const A=require(${JSON.stringify(path.join(RAIZ, 'src/lib/aluguel'))});process.stdout.write('|'+A.db.data.ativo+Boolean(A.registro('${GRUPO}')))`], { cwd: tmp }).toString()
    teste('aluguel sobrevive a reinício', saida.endsWith('|truetrue'), saida)
    A.definir('ativo', false); A.bloquear(GRUPO)

    secao('Uma pessoa, um personagem')
    const num = '5588200000001', lid = '770000000000001'
    const saidaCriar = await enviar('#criar guerreiro humano', lid, { chave: { participant: `${lid}@lid` } })
    teste('criou como @lid', !!J.pegar(lid), saidaCriar)
    const ficha = await enviar('#ficha', num, { grupo: false, chave: { remoteJid: `${lid}@lid`, remoteJidAlt: `${num}@s.whatsapp.net` } })
    teste('no privado é o mesmo personagem', I.canonico(num) === lid && !/não tem personagem/.test(ficha), ficha)
    await enviar('#ficha', num, { grupo: false })
    await enviar('#criar mago elfo', num, { grupo: false })
    teste('não cria um segundo com o número', !J.pegar(num))
    const n2 = '5588200000002', l2 = '770000000000002'
    J.criar(n2, 'Fraco'); J.criar(l2, 'Forte'); J.pegar(l2).nivel = 9
    I.unificar(n2, l2)
    teste('com dois já criados, vale o de maior nível e o outro fica guardado', I.canonico(n2) === l2 && !!J.db.data.jogadores[n2])

    secao('Menus completos')
    const menus = req('src/lib/menus'), commands = req('src/commands')
    const citados = new Set(menus.comandosCitados().map((c) => commands[c]?.name))
    const soltos = commands[Symbol.for('garcom.lista')].filter((c) => !c.oculto && !citados.has(c.name) && !['rpg', 'menuperfil', 'menurank', 'ajuda', 'brincadeiras', 'd6', 'playaudio', 'playvideo'].includes(c.name)).map((c) => c.name)
    teste('todo comando aparece em algum menu', !soltos.length, soltos.join(', '))
    teste('menu do dono fechado para os outros', /exclusivo do dono/.test(await enviar('#menu dono', USER)) && /MENU DO DONO/.test(await enviar('#menu dono', DONO)))

    secao('Figurinha')
    const S = req('src/commands/utilidades/sticker')
    teste('sem mídia: explica como usar', /foto ou vídeo/.test(await enviar('#s', USER)))
    const dir = fs.mkdtempSync(path.join(tmp, 'fig-'))
    try {
        execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10:duration=2', path.join(dir, 'v.mp4')])
        for (const [anim, nome] of [[false, 'parada'], [true, 'animada']]) {
            const ok = await S.converter(path.join(dir, 'v.mp4'), path.join(dir, 'o.webp'), anim)
            const b = fs.readFileSync(path.join(dir, 'o.webp'))
            teste(`figurinha ${nome} em webp`, ok && b.subarray(8, 12).toString() === 'WEBP' && b.includes('ANIM') === anim)
        }
    } catch (e) { teste('ffmpeg disponível para o teste de figurinha', false, e.message) }
}
