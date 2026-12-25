// Parte 2: restrições e permissões por grupo (vários grupos, dono, autorizado, admin, comum).
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

module.exports = async (handler, RAIZ, { tmp }) => {
    const H = require('./_helpers')
    const { teste, secao, criarSock, msgDe, admins } = H
    const req = (m) => require(path.join(RAIZ, m))
    const G = req('src/lib/grupos'), J = req('src/lib/jogador'), limite = req('src/lib/limite'), commands = req('src/commands')
    const DONO = req('configurações/configurações.json').numerodono[0]
    const ADM = '5577300000001', USER = '5577300000002', AUT = '5577300000003'
    const G1 = '120363111@g.us', G2 = '120363222@g.us', COM = '120363999@g.us'
    const meta = { [COM]: { id: COM, subject: 'Comunidade', isCommunity: true }, [G1]: { id: G1, subject: 'Avisos', linkedParent: COM }, [G2]: { id: G2, subject: 'Dungeons', linkedParent: COM } }

    const enviar = async (texto, de, grupo = G1, { mencoes = [], chave = {}, mensagem } = {}) => {
        limite._limpar(); handler._resetar()
        const s = criarSock(admins(ADM))
        s.groupMetadata = async (id) => ({ ...meta[id], participants: admins(ADM) })
        s.groupFetchAllParticipating = async () => meta
        const m = msgDe(texto, { grupo: !!grupo, de, mencoes })
        if (grupo) m.key.remoteJid = grupo
        Object.assign(m.key, chave)
        if (mensagem) m.message = mensagem
        await handler(s, m)
        return s.enviados.map((e) => e.text || '').join('\n')
    }
    const bloqueado = (t) => /não está liberado/.test(t)
    J.criar(USER, 'Zé'); J.criar(ADM, 'Adm')

    secao('Parte 2 — todo comando tem categoria')
    const sem = commands[Symbol.for('garcom.lista')].map((c) => c.name).filter((n) => !G.CATEGORIA_DE.has(n) && !G.SEMPRE.has(n))
    teste('nenhum comando fica de fora', !sem.length, sem.join(', '))
    const fantasmas = [...G.CATEGORIA_DE.keys()].filter((n) => !commands[n])
    teste('nenhuma categoria cita comando inexistente', !fantasmas.length, fantasmas.join(', '))

    secao('Parte 2 — permissões')
    teste('sem configuração tudo funciona', !bloqueado(await enviar('#dado', USER)))
    teste('usuário comum não configura', /exclusivo do dono/.test(await enviar('#grupo restringir tudo', USER)) && !G.configurado(G1))
    teste('admin do grupo também não', /exclusivo do dono/.test(await enviar('#grupo restringir tudo', ADM)) && !G.configurado(G1))
    teste('admin não liga o antilink', /exclusivo do dono/.test(await enviar('#antilink on', ADM)))
    teste('o dono liga o antilink', /ATIVADO|já está/.test(await enviar('#antilink on', DONO)))
    await enviar('#antilink off', DONO)
    await enviar('#grupo restringir minijogos #transferir', DONO)
    teste('dono restringe categoria e comando', !G.permitido(G1, 'forca') && !G.permitido(G1, 'transferir') && G.permitido(G1, 'loja'))
    teste('o bloqueio avisa o usuário', bloqueado(await enviar('#forca', USER)))
    teste('o alias também é bloqueado', bloqueado(await enviar('#pix @x 10', USER)))
    teste('botão antigo também é bloqueado', bloqueado(await enviar('', USER, G1, { mensagem: { buttonsResponseMessage: { selectedButtonId: '#forca' } } })))
    teste('o dono passa', !bloqueado(await enviar('#forca fechar', DONO)))
    teste('outro grupo não é afetado', !bloqueado(await enviar('#dado', USER, G2)) && G.permitido(G2, 'forca'))
    teste('no privado não há restrição', !bloqueado(await enviar('#dado', USER, null)))
    teste('"rank jogos" não fura o bloqueio', /não estão liberados/.test(await enviar('#rank jogos', USER)))
    await enviar('#grupo liberar #forca', DONO)
    teste('libera um comando de categoria bloqueada', G.permitido(G1, 'forca') && !G.permitido(G1, 'ligue4'))
    await enviar('#grupo restringir minijogos', DONO)
    teste('restringir a categoria desfaz a exceção', !G.permitido(G1, 'forca'))
    const antes = JSON.stringify(G.obter(G1))
    teste('alvo desconhecido não altera nada', /Nada foi alterado/.test(await enviar('#grupo restringir dados xyz', DONO)) && JSON.stringify(G.obter(G1)) === antes)
    teste('administração não pode ser trancada', /não podem ser restringidos/.test(await enviar('#grupo restringir #grupo', DONO)))

    secao('Parte 2 — modos, perfis e restauração')
    await enviar('#grupo configurar perfil avisos', DONO)
    teste('perfil Avisos bloqueia tudo', ['menu', 'dado', 'ficha', 'play'].every((c) => !G.permitido(G1, c)) && G.permitido(G1, 'grupo'))
    teste('e o admin ainda consegue consultar', /Modo: \*lista/.test(await enviar('#grupo info', DONO)))
    await enviar('#grupo configurar perfil dungeons', DONO, G2)
    teste('perfil Dungeons permite jogar a masmorra inteira', ['masmorra', 'atacar', 'habilidade', 'usar', 'fugir', 'descansar', 'ficha'].every((c) => G.permitido(G2, c)) && !G.permitido(G2, 'loja') && !G.permitido(G2, 'dado'))
    await enviar('#grupo desativar', DONO)
    teste('desativar libera sem apagar', G.permitido(G1, 'dado') && G.configurado(G1))
    await enviar('#grupo ativar', DONO)
    teste('ativar volta a valer', !G.permitido(G1, 'dado'))
    await enviar('#grupo configurar aviso off', DONO)
    teste('sem aviso fica em silêncio', (await enviar('#dado', USER)) === '')
    await enviar('#grupo padrao', DONO)
    teste('padrão apaga a configuração', !G.configurado(G1) && G.permitido(G1, 'dado'))

    secao('Parte 2 — comunidade e privado')
    teste('admin não lista os outros grupos', /exclusivo do dono/.test(await enviar('#grupo listar', ADM)))
    const lista = await enviar('#grupo listar', DONO, null)
    teste('dono lista os grupos por comunidade, no privado', /Comunidade/.test(lista) && /1\. Avisos/.test(lista) && /2\. Dungeons/.test(lista), lista)
    await enviar('#grupo em 2 restringir dados', DONO, null)
    teste('dono configura outro grupo pelo privado', !G.permitido(G2, 'dado') && G.permitido(G1, 'dado'))
    await enviar('#grupo restringir minijogos', DONO)
    const menu = await enviar('#menu', USER)
    teste('o menu esconde o que o grupo bloqueou', /RPG/.test(menu) && !/Minijogos —/.test(menu), menu)
    G.restaurar(G1)

    secao('Parte 2 — minijogo em andamento e persistência')
    const motor = req('src/lib/minijogos/motor')
    motor._resetar()
    await enviar('#forca', USER, G1); await enviar('#forca iniciar', USER, G1)
    teste('partida aberta antes do bloqueio', /FORCA|Tem|Não tem|já foi/.test(await enviar('a', USER, G1)))
    G.tudo(G1, 'restringir')
    teste('bloqueado, jogada sem prefixo é ignorada', (await enviar('e', USER, G1)) === '')
    await enviar('#grupo liberar #forca', DONO)
    teste('liberando só a forca, a jogada volta a valer', (await enviar('i', USER, G1)) !== '')
    await enviar('#grupo liberar #quiz', DONO)
    teste('liberar o quiz libera a resposta', G.permitido(G1, 'resp') && G.permitido(G1, 'desistir'))
    G.tudo(G1, 'restringir')
    motor._resetar()
    G.db.salvarAgora()
    const n = execFileSync(process.execPath, ['-e', `const G=require(${JSON.stringify(path.join(RAIZ, 'src/lib/grupos'))});process.stdout.write('|'+G.permitido('${G1}','dado')+G.permitido('${G2}','dado'))`], { cwd: tmp }).toString()
    teste('configuração sobrevive a reinício', n.endsWith('|falsefalse'), n)
    G.restaurar(G1); G.restaurar(G2)
}
