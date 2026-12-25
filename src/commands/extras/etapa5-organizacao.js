// ETAPA 5 — 100 comandos: listas pessoais, finanças, hábitos e administração de grupo
const { criar, falha, fmt, dinheiro, num, inteiro, um } = require('./_base')
const { criarStore } = require('../../lib/store')
const { alvoDaMensagem, textoCitado } = require('../../lib/util')

const { canonico } = require('../../lib/identidade')

const db = criarStore('extras-organizacao', { listas: {}, caixa: {}, habitos: {}, contadores: {}, perfil: {}, advertencias: {} })
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const brData = (d) => d.split('-').reverse().join('/')
const meu = (mapa, ctx, vazio) => (db.data[mapa][ctx.senderId] ||= vazio)
const limpo = (s, n = 200) => s.replace(/\s+/g, ' ').trim().slice(0, n) || falha('Texto vazio.')

// ---- listas pessoais: adicionar, ver, apagar item, limpar e sortear ----
const LISTAS = [
    ['tarefa', 'tarefas', '📋', 'Lavar a louça'], ['compra', 'compras', '🛒', 'Arroz 5kg'], ['nota', 'notas', '🗒️', 'Senha do portão trocou'], ['ideia', 'ideias', '💡', 'Vender brownie'], ['vfilme', 'filmes', '🎬', 'Matrix'],
    ['livro', 'livros', '📚', 'Dom Casmurro'], ['desejo', 'desejos', '🌠', 'Uma bicicleta'], ['gratidao', 'gratidões', '🙏', 'Dia tranquilo'], ['musicafav', 'músicas favoritas', '🎵', 'Aquarela'], ['presente', 'presentes a dar', '🎁', 'Caneca para a mãe'],
]
const lista = (ctx, k) => ((meu('listas', ctx, {}))[k] ||= [])
const desenha = (l, titulo, e) => l.length ? `${e} *Suas ${titulo}*\n${l.map((x, i) => `${i + 1}. ${x.feito ? '✅ ' : ''}${x.t}`).join('\n')}` : `${e} Sua lista de ${titulo} está vazia.`
const deListas = LISTAS.flatMap(([k, titulo, e, ex]) => [
    [`add${k}`, `Adiciona à lista de ${titulo}`, ex, (s, ctx) => { const l = lista(ctx, k); if (l.length >= 50) falha('Lista cheia (50). Apague algo antes.'); l.push({ t: limpo(s), feito: false }); db.salvar(); return `${e} Adicionado (#${l.length}).` }],
    [`ver${k}`, `Mostra sua lista de ${titulo}`, '', (s, ctx) => desenha(lista(ctx, k), titulo, e)],
    [`del${k}`, `Apaga um item de ${titulo} pelo número`, '1', (s, ctx) => { const l = lista(ctx, k); if (!l.length) falha('A lista está vazia.'); const [x] = l.splice(inteiro(num(s), 1, l.length) - 1, 1); db.salvar(); return `🗑️ Removido: ${x.t}` }],
    [`limpar${k}`, `Apaga toda a lista de ${titulo}`, '', (s, ctx) => { lista(ctx, k).length = 0; db.salvar(); return `🧹 Lista de ${titulo} limpa.` }],
    [`sortear${k}`, `Sorteia um item de ${titulo}`, '', (s, ctx) => { const l = lista(ctx, k).filter((x) => !x.feito); return l.length ? `🎲 ${um(l).t}` : 'Nada para sortear.' }],
])

// ---- caderno de caixa pessoal ----
const caixa = (ctx) => meu('caixa', ctx, [])
const lanca = (tipo) => (s, ctx) => {
    const [v, ...d] = s.split(/\s+/); const valor = num(v)
    if (!(valor > 0 && valor <= 1e9)) falha('Valor inválido.')
    const c = caixa(ctx); if (c.length >= 500) falha('Caderno cheio. Use #zerarcaixa.')
    c.push({ tipo, valor, desc: d.join(' ').slice(0, 80) || tipo, dia: hoje() }); db.salvar()
    return `${tipo === 'entrada' ? '🟢' : '🔴'} ${tipo}: ${dinheiro(valor)} anotada.`
}
const total = (l, t) => l.filter((x) => x.tipo === t).reduce((a, x) => a + x.valor, 0)
const resumo = (l, titulo) => `📊 *${titulo}*\nEntradas: ${dinheiro(total(l, 'entrada'))}\nSaídas: ${dinheiro(total(l, 'saída'))}\nSaldo: ${dinheiro(total(l, 'entrada') - total(l, 'saída'))}`
const linhas = (l) => l.map((x) => `${brData(x.dia)} ${x.tipo === 'entrada' ? '+' : '-'}${dinheiro(x.valor)} ${x.desc}`).join('\n') || 'Nenhum lançamento.'

// ---- hábitos e contadores ----
const habitos = (ctx) => meu('habitos', ctx, {})
const nomeH = (s) => { const k = limpo(s, 30).toLowerCase(); return ['__proto__', 'constructor', 'prototype'].includes(k) ? falha('Nome não permitido.') : k }
const achaH = (ctx, s) => { const k = nomeH(s); return Object.hasOwn(habitos(ctx), k) ? k : falha(`Hábito "${k}" não existe.`) }
const sequencia = (dias) => { let n = 0; const d = new Date(`${hoje()}T12:00:00Z`); if (!dias.includes(hoje())) d.setUTCDate(d.getUTCDate() - 1); while (dias.includes(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1) } return n }
const cont = (ctx) => (db.data.contadores[ctx.from] ||= {})
const mexe = (delta) => (s, ctx) => { const k = nomeH(s), c = cont(ctx); c[k] = (Object.hasOwn(c, k) ? c[k] : 0) + delta; db.salvar(); return `🔢 ${k}: ${c[k]}` }

// ---- campos do perfil ----
const campo = (nome, k, rotulo, ex) => [nome, `Salva ${rotulo} no seu perfil`, ex, (s, ctx) => { meu('perfil', ctx, {})[k] = limpo(s, 100); db.salvar(); return `✅ ${rotulo} salvo.` }]

// ---- grupo ----
const G = { groupOnly: true }
const A = { groupOnly: true, adminOnly: true }
const AB = { groupOnly: true, adminOnly: true, botAdmin: true }
const tag = (j) => '@' + String(j).split('@')[0].split(':')[0]
const alvo = (msg) => alvoDaMensagem(msg) || falha('Marque a pessoa (@) ou responda a mensagem dela.')
const ehAdmin = (ctx, j) => ctx.participants.some((p) => [p.id, p.lid].includes(j) && p.admin)
const marca = (sock, ctx, text, mentions) => sock.sendMessage(ctx.from, { text, mentions })
const acaoMembro = (acao, frase) => async (s, ctx, { sock, msg }) => {
    const j = alvo(msg)
    if (acao === 'remove' && ehAdmin(ctx, j)) falha('Não removo administradores.')
    if (j.split('@')[0] === String(sock.user?.id || '').split(/[:@]/)[0]) falha('Não posso fazer isso comigo.')
    await sock.groupParticipantsUpdate(ctx.from, [j], acao)
    await marca(sock, ctx, `${frase} ${tag(j)}`, [j])
}
const ajuste = (valor, frase) => async (s, ctx, { sock }) => { await sock.groupSettingUpdate(ctx.from, valor); return frase }
const temporarias = (seg, frase) => async (s, ctx, { sock }) => { await sock.groupToggleEphemeral(ctx.from, seg); return frase }
const adv = (ctx, j) => `${ctx.from}|${j}`

module.exports = criar('etapa5', [
    ...deListas,

    ['entrada', 'Anota dinheiro que entrou: valor descrição', '150 freela', lanca('entrada')],
    ['saida', 'Anota um gasto: valor descrição', '32,50 mercado', lanca('saída')],
    ['saldocaixa', 'Seu saldo anotado', '', (s, ctx) => resumo(caixa(ctx), 'Caixa total')],
    ['extrato', 'Últimos 15 lançamentos', '', (s, ctx) => linhas(caixa(ctx).slice(-15))],
    ['caixahoje', 'Resumo de hoje', '', (s, ctx) => resumo(caixa(ctx).filter((x) => x.dia === hoje()), 'Hoje')],
    ['caixames', 'Resumo do mês', '', (s, ctx) => resumo(caixa(ctx).filter((x) => x.dia.startsWith(hoje().slice(0, 7))), 'Este mês')],
    ['buscargasto', 'Procura lançamentos pela descrição', 'mercado', (s, ctx) => linhas(caixa(ctx).filter((x) => x.desc.toLowerCase().includes(s.toLowerCase())).slice(-15))],
    ['maioresgastos', 'Seus 5 maiores gastos', '', (s, ctx) => linhas(caixa(ctx).filter((x) => x.tipo === 'saída').sort((a, b) => b.valor - a.valor).slice(0, 5))],
    ['desfazercaixa', 'Apaga o último lançamento', '', (s, ctx) => { const x = caixa(ctx).pop(); if (!x) return 'Nada para desfazer.'; db.salvar(); return `↩️ Apagado: ${x.desc} (${dinheiro(x.valor)})` }],
    ['zerarcaixa', 'Zera o caderno (confirme: sim)', 'sim', (s, ctx) => { if (s.toLowerCase() !== 'sim') falha('Para confirmar, escreva sim.'); db.data.caixa[ctx.senderId] = []; db.salvar(); return '🧹 Caderno zerado.' }],

    ['criarhabito', 'Cria um hábito para acompanhar', 'leitura', (s, ctx) => { const h = habitos(ctx), k = nomeH(s); if (Object.keys(h).length >= 20) falha('Máximo de 20 hábitos.'); if (!Object.hasOwn(h, k)) h[k] = []; db.salvar(); return `🌱 Hábito "${k}" criado.` }],
    ['marcarhabito', 'Marca o hábito como feito hoje', 'leitura', (s, ctx) => { const k = achaH(ctx, s), d = habitos(ctx)[k]; if (!d.includes(hoje())) d.push(hoje()); db.salvar(); return `✅ ${k} feito! Sequência: ${sequencia(d)} dia(s).` }],
    ['meushabitos', 'Lista hábitos e sequências', '', (s, ctx) => Object.entries(habitos(ctx)).map(([k, d]) => `${d.includes(hoje()) ? '✅' : '⬜'} ${k} — ${sequencia(d)} dia(s), ${d.length} no total`).join('\n') || 'Nenhum hábito ainda.'],
    ['apagarhabito', 'Apaga um hábito', 'leitura', (s, ctx) => { const k = achaH(ctx, s); delete habitos(ctx)[k]; db.salvar(); return `🗑️ Hábito "${k}" apagado.` }],
    ['somarcontador', 'Soma 1 em um contador do chat', 'atrasos', mexe(1)],
    ['diminuircontador', 'Tira 1 de um contador do chat', 'atrasos', mexe(-1)],
    ['vercontadores', 'Mostra os contadores do chat', '', (s, ctx) => Object.entries(cont(ctx)).map(([k, v]) => `🔢 ${k}: ${v}`).join('\n') || 'Nenhum contador.'],
    ['zerarcontador', 'Apaga um contador', 'atrasos', (s, ctx) => { const k = nomeH(s); delete cont(ctx)[k]; db.salvar(); return `🧹 Contador "${k}" apagado.` }],
    ['marcarfeito', 'Marca uma tarefa como concluída', '1', (s, ctx) => { const l = lista(ctx, 'tarefa'); if (!l.length) falha('Sem tarefas.'); const x = l[inteiro(num(s), 1, l.length) - 1]; x.feito = true; db.salvar(); return `✅ Concluída: ${x.t}` }],
    ['pendentes', 'Só as tarefas que faltam', '', (s, ctx) => desenha(lista(ctx, 'tarefa').filter((x) => !x.feito), 'tarefas pendentes', '⏳')],

    campo('meunome', 'nome', 'Nome', 'Jhony'), campo('minhacidade', 'cidade', 'Cidade', 'Maringá'), campo('minhabio', 'bio', 'Bio', 'Amo programar'), campo('meuhobby', 'hobby', 'Hobby', 'futebol'), campo('meustatus', 'status', 'Status', 'ocupado'),
    ['verbio', 'Mostra o perfil salvo (seu ou de @alguém)', '', (s, ctx, { msg }) => { const p = db.data.perfil[alvoDaMensagem(msg) ? canonico(alvoDaMensagem(msg).split('@')[0].split(':')[0]) : ctx.senderId]; return p ? `👤 ${Object.entries(p).map(([k, v]) => `*${k}:* ${v}`).join('\n')}` : 'Sem perfil salvo.' }],
    ['apagarbio', 'Apaga o seu perfil salvo', '', (s, ctx) => { delete db.data.perfil[ctx.senderId]; db.salvar(); return '🗑️ Perfil apagado.' }],

    ['ban', 'Remove a pessoa marcada', '', acaoMembro('remove', '🚪 Removido:'), AB],
    ['adicionar', 'Adiciona um número ao grupo', '5544999999999', async (s, ctx, { sock }) => { const n = s.replace(/\D/g, ''); if (n.length < 10 || n.length > 15) falha('Use DDI + DDD + número.'); const r = await sock.groupParticipantsUpdate(ctx.from, [`${n}@s.whatsapp.net`], 'add'); return r?.[0]?.status && r[0].status !== '200' ? '⚠️ Não foi possível adicionar (privacidade da pessoa?). Envie o link com #linkgrupo.' : '✅ Pedido de adição enviado.' }, AB],
    ['promover', 'Torna a pessoa marcada admin', '', acaoMembro('promote', '⬆️ Promovido:'), AB],
    ['rebaixar', 'Tira o admin da pessoa marcada', '', acaoMembro('demote', '⬇️ Rebaixado:'), AB],
    ['fechargrupo', 'Só admins enviam mensagens', '', ajuste('announcement', '🔒 Grupo fechado.'), AB],
    ['abrirgrupo', 'Todos podem enviar', '', ajuste('not_announcement', '🔓 Grupo aberto.'), AB],
    ['travardados', 'Só admins editam nome e foto', '', ajuste('locked', '🔒 Edição restrita a admins.'), AB],
    ['liberardados', 'Todos editam nome e foto', '', ajuste('unlocked', '🔓 Edição liberada.'), AB],
    ['linkgrupo', 'Mostra o link de convite', '', async (s, ctx, { sock }) => `🔗 https://chat.whatsapp.com/${await sock.groupInviteCode(ctx.from)}`, AB],
    ['revogarlink', 'Gera um novo link de convite', '', async (s, ctx, { sock }) => { await sock.groupRevokeInvite(ctx.from); return '♻️ Link antigo invalidado.' }, AB],
    ['mudarnome', 'Muda o nome do grupo', 'Turma da Faxina', async (s, ctx, { sock }) => { await sock.groupUpdateSubject(ctx.from, limpo(s, 100)); return '✅ Nome alterado.' }, AB],
    ['mudardesc', 'Muda a descrição do grupo', 'Grupo para combinar o futebol', async (s, ctx, { sock }) => { await sock.groupUpdateDescription(ctx.from, s.slice(0, 1000)); return '✅ Descrição alterada.' }, AB],
    ['apagarmsg', 'Apaga a mensagem respondida', '', async (s, ctx, { sock, msg }) => { const c = msg.message?.extendedTextMessage?.contextInfo; if (!c?.stanzaId) falha('Responda a mensagem que quer apagar.'); await sock.sendMessage(ctx.from, { delete: { remoteJid: ctx.from, id: c.stanzaId, participant: c.participant, fromMe: false } }) }, AB],
    ['temp24h', 'Mensagens temporárias de 24 horas', '', temporarias(86400, '⏳ Mensagens somem em 24 h.'), AB],
    ['temp7d', 'Mensagens temporárias de 7 dias', '', temporarias(604800, '⏳ Mensagens somem em 7 dias.'), AB],
    ['tempoff', 'Desliga mensagens temporárias', '', temporarias(0, '✅ Temporárias desligadas.'), AB],
    ['infogrupo', 'Informações do grupo', '', (s, ctx) => `👥 *${ctx.groupMetadata?.subject || 'Grupo'}*\nMembros: ${ctx.participants.length}\nAdmins: ${ctx.participants.filter((p) => p.admin).length}`, G],
    ['verdesc', 'Mostra a descrição do grupo', '', (s, ctx) => ctx.groupMetadata?.desc || 'O grupo não tem descrição.', G],
    ['listaadmins', 'Lista os administradores', '', async (s, ctx, { sock }) => { const a = ctx.participants.filter((p) => p.admin).map((p) => p.id); await marca(sock, ctx, `🛡️ *Admins*\n${a.map(tag).join('\n') || 'nenhum'}`, a) }, G],
    ['chamaradmins', 'Avisa os admins: motivo', 'spam no grupo', async (s, ctx, { sock }) => { const a = ctx.participants.filter((p) => p.admin).map((p) => p.id); await marca(sock, ctx, `🚨 ${s.slice(0, 200)}\n${a.map(tag).join(' ')}`, a) }, G],
    ['advertir', 'Dá advertência: @pessoa motivo', 'flood', async (s, ctx, { sock, msg }) => { const j = alvo(msg); if (ehAdmin(ctx, j)) falha('Não advirto administradores.'); const l = (db.data.advertencias[adv(ctx, j)] ||= []); l.push({ motivo: s.replace(/@\d+/g, '').trim().slice(0, 100) || 'sem motivo', dia: hoje() }); db.salvar(); await marca(sock, ctx, `⚠️ ${tag(j)} recebeu a advertência nº ${l.length}.`, [j]) }, A],
    ['advertencias', 'Mostra advertências (sua ou @)', '', async (s, ctx, { sock, msg }) => { const j = alvoDaMensagem(msg) || ctx.sender, l = db.data.advertencias[adv(ctx, j)] || []; await marca(sock, ctx, `📒 ${tag(j)}: ${l.length} advertência(s)\n${l.map((x) => `• ${brData(x.dia)} ${x.motivo}`).join('\n')}`, [j]) }, G],
    ['perdoar', 'Zera as advertências de @pessoa', '', async (s, ctx, { sock, msg }) => { const j = alvo(msg); delete db.data.advertencias[adv(ctx, j)]; db.salvar(); await marca(sock, ctx, `🤝 Advertências de ${tag(j)} zeradas.`, [j]) }, A],
])
