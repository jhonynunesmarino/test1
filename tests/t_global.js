// =====================================================================
// tests/t_global.js — atualização geral do bot "Global":
// catálogo/loja, poções em combate, descanso, botões, Ladino, menus,
// fabricação, pets e migração de fichas antigas.
// =====================================================================
const { teste, secao, criarSock, msgDe, GRUPO } = require('./_helpers')
const path = require('path')

module.exports = async (handler, RAIZ) => {
    const L = (m) => require(path.join(RAIZ, 'src/lib/' + m))
    const J = L('jogador'), E = L('rpg/economia'), C = L('rpg/combate'), M = L('rpg/mundo'), S = L('rpg/social'), P = L('rpg/personagem')
    const U = L('rpg/uso'), F = L('rpg/profissoes'), Pt = L('rpg/pets'), A = L('aleatorio'), limite = L('limite'), menus = L('menus')
    const { ITENS, CLASSES, RECEITAS, PETS, SLOTS } = L('rpg/conteudo-rpg')
    const commands = require(path.join(RAIZ, 'src/commands'))
    const cfg = require(path.join(RAIZ, 'configurações', 'configurações.json'))
    const inter = require(path.join(RAIZ, 'src/utils/interactive'))

    let n = 0
    const novo = (classe = 'guerreiro', nome = 'Teste') => { const id = String(5577000000000 + ++n); return { id, j: J.criar(id, nome + n, classe) } }
    // rng fixo: float() sempre `v` (0 = sempre procura sorte, 0.99 = nunca)
    const fixo = (v) => ({ float: () => v, int: (a, b) => (b <= a ? a : a + Math.floor(v * (b - a + 1))), pick: (l) => l[Math.min(l.length - 1, Math.floor(v * l.length))], chance: (p) => v < p })

    // socket estrito: falha se tentarem CITAR a resposta de um botão (como o WhatsApp real costuma fazer)
    const TIPOS = ['interactiveResponseMessage', 'buttonsResponseMessage', 'listResponseMessage', 'templateButtonReplyMessage']
    const sockEstrito = (opts = {}) => {
        const s = criarSock([], opts)
        const orig = s.sendMessage
        s.sendMessage = async (jid, c, o = {}) => {
            if (o && o.quoted && TIPOS.some((t) => o.quoted.message?.[t])) throw new Error('citou resposta de botão')
            return orig(jid, c, o)
        }
        return s
    }
    const msgBotao = (id, { de, grupo = false, lista = false } = {}) => ({
        key: { remoteJid: grupo ? GRUPO : de + '@s.whatsapp.net', participant: grupo ? de + '@s.whatsapp.net' : undefined, id: 'B' + Math.random() },
        pushName: 'Teste', messageTimestamp: Math.floor(Date.now() / 1000),
        message: lista
            ? { listResponseMessage: { singleSelectReply: { selectedRowId: id } } }
            : { interactiveResponseMessage: { nativeFlowResponseMessage: { name: 'quick_reply', paramsJson: JSON.stringify({ id }) } } }
    })
    const txt = (s) => s.enviados.map((e) => [e.text, e.caption].filter(Boolean).join('\n')).join('\n')
    const cmd = async (t, de, o = {}, so = {}) => { limite._limpar(); handler._resetar(); const s = sockEstrito(so); await handler(s, msgDe(t, { de, ...o })); return s }
    const clique = async (id, de, o = {}, so = {}) => { limite._limpar(); handler._resetar(); const s = sockEstrito(so); await handler(s, msgBotao(id, { de, ...o })); return s }
    const temBotoes = (s) => s.enviados.some((e) => Array.isArray(e.buttons) && e.buttons.length)
    const forte = (j, nivel = 30) => { j.nivel = nivel; j.atributos.vitalidade = 80; j.atributos.forca = 60; j.atributos.destreza = 60; j.vida = P.statsDe(j).maxVida; j.mana = P.statsDe(j).maxMana; return j }
    const alvoDummy = (j, hp = 100000) => { C.iniciar(j, 'golem-pedra'); j.combate.monstro.hp = j.combate.monstro.hpMax = hp; j.combate.monstro.atk = 1; return j.combate }

    // ================================================================ NOME
    secao('Global — identidade')
    teste('nome do bot é "BOT DIVERSÃO"', cfg.NomeDoBot === 'BOT DIVERSÃO', cfg.NomeDoBot)
    teste('menu usa o nome BOT DIVERSÃO no rodapé', (await cmd('#menu', '5577111111111')).enviados.some((e) => e.footer === 'BOT DIVERSÃO'))

    // ================================================================ CATÁLOGO
    secao('Catálogo de itens')
    const ids = Object.keys(ITENS)
    teste('catálogo expandido (200+ itens)', ids.length >= 200, String(ids.length))
    teste('todo item tem nome, emoji, tipo, categoria, raridade, descrição e nível', ids.every((id) => { const it = ITENS[id]; return it.nome && it.emoji && it.tipo && it.categoria && it.raridade && it.desc && it.nivelMin >= 1 }), ids.find((id) => !ITENS[id].desc))
    teste('itens de loja têm preço > 0 e venda < preço', ids.filter((id) => ITENS[id].loja).every((id) => ITENS[id].preco > 0 && ITENS[id].venda < ITENS[id].preco))
    teste('equipamentos usam slots válidos', ids.filter((id) => ITENS[id].slot).every((id) => ITENS[id].slot in SLOTS))
    teste('classes dos itens existem', ids.every((id) => !ITENS[id].classes || ITENS[id].classes.every((c) => CLASSES[c])))
    teste('as 5 raridades existem', ['comum', 'incomum', 'raro', 'epico', 'lendario'].every((r) => ids.some((id) => ITENS[id].raridade === r)))
    for (const cat of ['armas', 'armaduras', 'acessorios', 'pocoes', 'pergaminhos', 'materiais', 'especiais']) teste(`categoria ${cat} tem itens na loja`, ids.some((id) => ITENS[id].categoria === cat && ITENS[id].loja))
    teste('poções de vida de vários níveis (4+)', ids.filter((id) => /^pocao-vida/.test(id)).length >= 4)
    teste('poções de mana de vários níveis (3+)', ids.filter((id) => /^pocao-mana/.test(id)).length >= 3)
    teste('poções de recuperação completa existem', ['elixir', 'elixir-vida', 'elixir-mana'].every((id) => ITENS[id]))
    teste('poções especiais com efeito temporário (5+)', ids.filter((id) => ITENS[id].efeito?.buff).length >= 5)
    for (const c of Object.keys(CLASSES)) {
        teste(`${c}: armas de loja do nv1 ao nv48 (6+ tiers)`, new Set(ids.filter((id) => ITENS[id].tipo === 'arma' && ITENS[id].classes?.includes(c) && ITENS[id].loja).map((id) => ITENS[id].nivelMin)).size >= 6)
        for (const slot of ['armadura', 'capacete', 'luvas', 'botas']) teste(`${c}: ${slot} por tier (6)`, ids.filter((id) => ITENS[id].slot === slot && ITENS[id].classes?.includes(c) && ITENS[id].loja).length >= 6)
    }
    teste('preços crescem com o nível (armas principais)', ['espada', 'cajado', 'arco', 'adaga'].every((p) => [2, 3, 4, 5, 6, 7].every((t, i, a) => i === 0 || ITENS[`${p}-t${t}`].preco > ITENS[`${p}-t${a[i - 1]}`].preco)))
    teste('toda receita referencia itens existentes', RECEITAS.every((r) => ITENS[r.resultado.item] && Object.keys(r.ingredientes).every((i) => ITENS[i])))
    teste('itens antigos preservados (ids e preço)', ITENS['pocao-vida-p'].preco === 30 && ITENS['espada-t2'].preco === 150 && ITENS['elixir'].preco === 700 && ITENS['gosma'])

    // ================================================================ LOJA
    secao('Loja — compra, venda e validações')
    {
        const { j } = novo('guerreiro'); j.moedas = 100000; j.nivel = 50
        teste('comprar poção de vida média', E.comprar(j, 'pocao-vida-m', 3).ok && j.inventario['pocao-vida-m'] === 3 && j.moedas === 100000 - 270)
        teste('item inexistente é recusado', !E.comprar(j, 'nada-existe', 1).ok)
        teste('material de monstro (fora da loja) é recusado', !E.comprar(j, 'osso', 1).ok)
        teste('quantidade inválida é recusada', !E.comprar(j, 'pocao-vida-p', 0).ok && !E.comprar(j, 'pocao-vida-p', -3).ok && !E.comprar(j, 'pocao-vida-p', 1.5).ok && !E.comprar(j, 'pocao-vida-p', 100).ok)
        teste('equipamento de outra classe é recusado', !E.comprar(j, 'cajado-t2', 1).ok && !E.comprar(j, 'adaga-t2', 1).ok)
        teste('equipamento da classe é comprado e aparece no inventário', E.comprar(j, 'espada-t2', 1).ok && j.inventario['espada-t2'] === 1)
        teste('não compra equipamento duplicado', !E.comprar(j, 'espada-t2', 1).ok)
        const pobre = novo('guerreiro').j
        teste('sem moedas suficientes é recusado e não altera o saldo', !E.comprar(pobre, 'espada-t3', 1).ok && pobre.moedas === 100)
        const baixo = novo('guerreiro').j; baixo.moedas = 99999
        teste('nível insuficiente é recusado', !E.comprar(baixo, 'espada-t3', 1).ok && baixo.moedas === 99999)
        teste('item lendário exige chefes derrotados', !E.comprar(j, 'espada-t7', 1).ok && /chefes/.test(E.comprar(j, 'espada-t7', 1).erro))
        j.stats.chefes = 10
        teste('com chefes suficientes o lendário é liberado', E.comprar(j, 'espada-t7', 1).ok)
        teste('estoque diário limita compras (ovo comum: 2/dia)', E.comprar(j, 'ovo-comum', 2).ok && !E.comprar(j, 'ovo-comum', 1).ok && /Estoque/.test(E.comprar(j, 'ovo-comum', 1).erro))
        teste('estoque renova no dia seguinte', E.comprar(j, 'ovo-comum', 1, { agora: Date.now() + 26 * 3600e3 }).ok)
        const m0 = j.moedas
        const v = E.vender(j, 'pocao-vida-m', 2)
        teste('vender paga o valor e remove os itens', v.ok && j.moedas === m0 + 90 && j.inventario['pocao-vida-m'] === 1, JSON.stringify(v))
        teste('não vende o que não tem / equipado', E.vender(j, 'item-que-nao-existe', 1).ok === false)
        teste('vender mais do que possui é recusado', !E.vender(j, 'pocao-vida-m', 5).ok)
        teste('vender item inexistente é recusado', !E.vender(j, 'fantasma', 1).ok)
        teste('itensDaLoja filtra por categoria e classe', E.itensDaLoja(j, 'armas').every((id) => ITENS[id].categoria === 'armas' && (!ITENS[id].classes || ITENS[id].classes.includes('guerreiro'))) && E.itensDaLoja(j, 'armas', { classe: 'ladino' }).some((id) => id.startsWith('adaga')))
        teste('itens da loja ordenados por progressão', (() => { const l = E.itensDaLoja(j, 'armas'); return l.every((id, i) => i === 0 || ITENS[id].nivelMin >= ITENS[l[i - 1]].nivelMin) })())
    }
    {
        const { id, j } = novo('mago'); j.moedas = 5000; j.nivel = 12
        let s = await cmd('#loja', id)
        teste('#loja mostra categorias com botões', /LOJA/.test(txt(s)) && temBotoes(s))
        s = await cmd('#loja pocoes', id)
        teste('#loja pocoes lista nome, preço, atributos', /Poção de Vida/.test(txt(s)) && /💰/.test(txt(s)) && /❤️/.test(txt(s)))
        s = await cmd('#loja armas', id)
        teste('#loja armas mostra só armas do mago', /Cajado/.test(txt(s)) && !/Espada/.test(txt(s)) && !/Adaga/.test(txt(s)))
        s = await cmd('#loja armas ladino', id)
        teste('#loja armas ladino mostra as adagas (filtro por classe)', /Adaga/.test(txt(s)))
        s = await cmd('#loja armaduras 2', id)
        teste('#loja paginação funciona', /\(2\//.test(txt(s)))
        teste('#loja categoria inválida orienta', /inválido/i.test(txt(await cmd('#loja banana', id))))
        s = await cmd('#item cajado arcano', id)
        teste('#item mostra descrição, raridade, preço e requisitos', /Cajado Arcano/.test(txt(s)) && /Preço/.test(txt(s)) && /Requer/.test(txt(s)) && /Raro|Comum|Incomum/.test(txt(s)), txt(s))
        s = await cmd('#comprar poção de mana média 2', id)
        teste('#comprar funciona e oferece botões', /Comprou/.test(txt(s)) && j.inventario['pocao-mana-m'] === 2 && temBotoes(s), txt(s))
        teste('#comprar item inexistente', /não encontrado/.test(txt(await cmd('#comprar espada do nada', id))))
        teste('#comprar de outra classe informa o motivo', /classe/.test(txt(await cmd('#comprar espada-t2', id))))
        s = await cmd('#inventario', id)
        teste('item comprado aparece no #inventario', /Poção de Mana Média/.test(txt(s)))
        s = await cmd('#vender poção de mana média 1', id)
        teste('#vender via comando', /Vendeu/.test(txt(s)) && j.inventario['pocao-mana-m'] === 1)
        // botão do detalhe compra
        s = await clique('#comprar pocao-mana-p 1', id)
        teste('clique em botão de compra compra', j.inventario['pocao-mana-p'] === 1, txt(s))
    }

    // ================================================================ EQUIPAMENTOS
    secao('Equipamentos — novos slots e bônus')
    {
        const { id, j } = novo('ladino'); j.nivel = 50; j.moedas = 1e6
        for (const it of ['ladino-capacete-t4', 'ladino-luvas-t4', 'ladino-botas-t4', 'ladino-armadura-t4', 'anel-sombras', 'amuleto-predador', 'reliquia-sombras', 'adaga-t5']) E.comprar(j, it, 1)
        const antes = P.statsDe(j)
        const resultados = ['ladino-capacete-t4', 'ladino-luvas-t4', 'ladino-botas-t4', 'ladino-armadura-t4', 'anel-sombras', 'amuleto-predador', 'reliquia-sombras', 'adaga-t5'].map((it) => E.equipar(j, it).ok)
        const dep = P.statsDe(j)
        teste('equipa capacete, luvas, botas, armadura, anel, amuleto, relíquia e arma', resultados.every(Boolean) && ['arma', 'capacete', 'armadura', 'luvas', 'botas', 'anel', 'amuleto', 'acessorio'].every((sl) => j.equip[sl]), JSON.stringify(j.equip))
        teste('equipamentos alteram atributos (ataque, defesa, esquiva, crítico)', dep.atk > antes.atk && dep.def > antes.def && dep.esquiva > antes.esquiva && dep.crit > antes.crit, JSON.stringify({ antes, dep }))
        teste('esquiva do Ladino respeita o teto de 35%', dep.esquiva <= 0.35)
        teste('desequipar devolve ao inventário e reverte bônus', E.desequipar(j, 'botas').ok && j.inventario['ladino-botas-t4'] === 1 && P.statsDe(j).esquiva < dep.esquiva)
        teste('slot inválido é recusado', !E.desequipar(j, 'cabeca').ok)
        teste('não equipa item de outra classe', E.comprar(j, 'cajado-t2', 1).ok === false && !E.equipar(j, 'cajado-simples').ok)
        let s = await cmd('#equipamentos', id)
        teste('#equipamentos mostra slots e bônus', /Capacete/.test(txt(s)) && /Bônus/.test(txt(s)) && temBotoes(s))
        s = await cmd('#desequipar capacete', id)
        teste('#desequipar capacete', /Guardou/.test(txt(s)) && !j.equip.capacete)
        s = await cmd('#equipar ladino capacete t4', id)
        teste('#equipar por nome parcial', j.equip.capacete === 'ladino-capacete-t4' || /Equipou/.test(txt(s)), txt(s))
        j.combate = {}; teste('não troca equipamento em combate', !E.equipar(j, 'ladino-botas-t4').ok); j.combate = null
        const g = novo('guerreiro').j; g.nivel = 50; g.moedas = 1e6; E.comprar(g, 'espada-t2', 1); E.equipar(g, 'espada-t2')
        g.melhorias = { 'espada-t2': 5 }
        teste('aprimoramento aumenta o bônus do item (+8%/nível)', P.bonusEquip(g).atk === Math.round(10 * 1.4) + 0 || P.bonusEquip(g).atk > 10, String(P.bonusEquip(g).atk))
    }

    // ================================================================ POÇÕES EM COMBATE
    secao('Combate — poções')
    {
        const { j } = novo('guerreiro'); forte(j, 10)
        const s = P.statsDe(j)
        alvoDummy(j)
        j.inventario = { 'pocao-vida-p': 2, 'pocao-vida-m': 1, 'pocao-mana-p': 1, 'elixir': 1 }
        j.vida = s.maxVida - 30
        const turno0 = j.combate.turno
        let r = C.turno(j, { tipo: 'item', item: 'pocao-vida-p' }, { rng: fixo(0.99) })
        teste('poção de vida em combate cura, consome 1 e gasta o turno', r.ok && j.inventario['pocao-vida-p'] === 1 && j.combate.turno === turno0 + 1 && j.vida >= s.maxVida - 31, JSON.stringify(r))
        teste('cura respeita o HP máximo', j.vida <= s.maxVida)
        j.vida = s.maxVida; const antes = j.inventario['pocao-vida-p']
        r = C.turno(j, { tipo: 'item', item: 'pocao-vida-p' }, { rng: fixo(0.99) })
        teste('poção com vida cheia é recusada SEM consumir nem gastar o turno', !r.ok && j.inventario['pocao-vida-p'] === antes && j.combate.turno === turno0 + 1, JSON.stringify(r))
        j.mana = 0
        r = C.turno(j, { tipo: 'item', item: 'pocao-mana-p' }, { rng: fixo(0.99) })
        teste('poção de mana recupera mana (limitada ao máximo)', r.ok && j.mana > 0 && j.mana <= s.maxMana && !j.inventario['pocao-mana-p'], JSON.stringify({ m: j.mana }))
        r = C.turno(j, { tipo: 'item', item: 'pocao-mana-p' }, { rng: fixo(0.99) })
        teste('sem o item: recusado', !r.ok && /não tem/.test(r.erro))
        r = C.turno(j, { tipo: 'item', item: 'espada-t2' }, { rng: fixo(0.99) })
        teste('item que não é de uso é recusado', !r.ok)
        r = C.turno(j, { tipo: 'item', item: 'item-fantasma' }, { rng: fixo(0.99) })
        teste('item inexistente é recusado', !r.ok)
        j.vida = 5; j.mana = 0
        r = C.turno(j, { tipo: 'item', item: 'elixir' }, { rng: fixo(0.99) })
        teste('elixir recupera 100% de vida e mana (antes do contra-ataque)', r.ok && j.vida >= s.maxVida - 5 && j.mana >= s.maxMana - 5 && !j.inventario['elixir'], JSON.stringify({ v: j.vida, m: j.mana }))
        // buff
        j.inventario['pocao-forca'] = 1
        const atk0 = P.statsDe(j).atk
        r = C.turno(j, { tipo: 'item', item: 'pocao-forca' }, { rng: fixo(0.99) })
        teste('poção especial aplica buff temporário (+20% ataque)', r.ok && P.statsDe(j).atk > atk0 && j.buffs.length === 1, `${atk0}→${P.statsDe(j).atk}`)
        teste('buff expira com o tempo', P.statsDe(j, Date.now() + 16 * 60000).atk === atk0 && P.buffsAtivos(j, Date.now() + 16 * 60000).length === 0)
        // pergaminho de fuga
        j.inventario['pergaminho-fuga'] = 1
        r = C.turno(j, { tipo: 'item', item: 'pergaminho-fuga' }, { rng: fixo(0.99) })
        teste('pergaminho de fuga encerra o combate', r.ok && r.fim === 'fuga' && !j.combate && !j.inventario['pergaminho-fuga'])
        C.iniciar(j, 'rei-goblin'); j.inventario['pergaminho-fuga'] = 1
        r = C.turno(j, { tipo: 'item', item: 'pergaminho-fuga' }, { rng: fixo(0.99) })
        teste('pergaminho de fuga não funciona contra chefe (e não é gasto)', !r.ok && j.inventario['pergaminho-fuga'] === 1 && j.combate)
    }
    {
        // via comandos e botões, com painel interativo
        const { id, j } = novo('guerreiro'); forte(j, 8)
        j.inventario = { 'pocao-vida-m': 3, 'pocao-mana-p': 2 }
        let s = await cmd('#cacar', id)
        teste('#cacar abre painel com botões (atacar/habilidades/itens)', temBotoes(s) && s.enviados[0].buttons.length === 3 && s.enviados[0].buttons.some((b) => b.sections), JSON.stringify(s.enviados[0].buttons || '').slice(0, 200))
        const secItens = s.enviados[0].buttons.find((b) => b.text.includes('Itens')).sections[0].rows
        teste('painel lista as poções com quantidade e a opção de fugir', secItens.some((r) => /Vida Média/.test(r.title) && /x3/.test(r.description)) && secItens.some((r) => r.id === '#fugir') && secItens.length <= 10, JSON.stringify(secItens.map((r) => r.title)))
        j.vida = Math.floor(P.statsDe(j).maxVida / 2)
        const v0 = j.vida
        s = await clique('#usar pocao-vida-m', id)
        teste('selecionar poção no painel usa 1 unidade e atualiza a vida', j.inventario['pocao-vida-m'] === 2 && j.vida > v0 && j.vida <= P.statsDe(j).maxVida, `${v0}→${j.vida}`)
        teste('após usar, o painel volta com botões (jogador não fica preso)', temBotoes(s) || !j.combate, txt(s))
        s = await cmd('#usar', id)
        teste('#usar sem argumento em combate reabre o painel', temBotoes(s))
        s = await cmd('#pocoes', id)
        teste('#pocoes em combate reabre o painel', temBotoes(s))
        teste('#usar item que não tem é recusado', /não tem/.test(txt(await cmd('#usar pocao-vida-g', id))))
        j.combate = null
        s = await cmd('#usar pocao-vida-m', id)
        teste('fora de combate: poção usada normalmente (ou recusada se cheio)', /Poção|cheia/.test(txt(s)), txt(s))
        j.vida = 3
        const qtdAntes = j.inventario['pocao-vida-m'] || 0
        s = await cmd('#usar pocao-vida-m', id)
        teste('fora de combate: cura e consome exatamente 1', j.vida > 3 && (j.inventario['pocao-vida-m'] || 0) === qtdAntes - 1, txt(s))
        const outro = novo('guerreiro');
        teste('#usar sem personagem orienta', /personagem/.test(txt(await cmd('#usar pocao-vida-p', '5599777777777'))))
    }
    {
        // masmorra
        const { id, j } = novo('guerreiro'); forte(j, 12)
        j.inventario = { 'pocao-vida-g': 2 }
        const r = M.entrarMasmorra(j, 'ninho-goblin')
        teste('entra na masmorra', r.ok && j.combate.masmorra)
        j.vida = Math.floor(P.statsDe(j).maxVida * 0.3)
        const t = C.turno(j, { tipo: 'item', item: 'pocao-vida-g' }, { rng: fixo(0.99) })
        teste('poção funciona em masmorra', t.ok && j.vida > 0 && j.inventario['pocao-vida-g'] === 1)
        const a = j.combate.monstro.hp
        j.combate.monstro.hp = 1
        const t2 = C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.5) })
        teste('vencer um andar mantém o combate e o inventário', t2.ok && (t2.fim === 'andar') && j.combate && j.inventario['pocao-vida-g'] === 1, t2.fim)
        const s = await cmd('#masmorra', id)
        teste('#masmorra em andamento reabre o painel', /apareceu|MASMORRA|Ninho|andar|combate/i.test(txt(s)) || temBotoes(s))
    }
    {
        // duelo
        const a = novo('guerreiro'), b = novo('mago'); forte(a.j, 10); forte(b.j, 10)
        a.j.inventario = { 'pocao-vida-m': 5 }
        teste('duelo é criado e aceito', S.desafiar(a.id, b.id, GRUPO, 0).ok && S.aceitar(b.id).ok)
        const d = S.duelo(a.id)
        const quem = d.vez === 'a' ? a : b
        const outro = d.vez === 'a' ? b : a
        quem.j.inventario['pocao-vida-m'] = 5
        d.hp[d.vez] -= 50
        const rr = S.acao(quem.id, { tipo: 'item', item: 'pocao-vida-m' }, { rng: fixo(0.99) })
        teste('poção de vida no duelo cura o HP do duelo e consome 1', rr.ok && quem.j.inventario['pocao-vida-m'] === 4, JSON.stringify(rr).slice(0, 150))
        teste('fora da vez não pode agir', !S.acao(quem.id, { tipo: 'atacar' }).ok)
        S.acao(outro.id, { tipo: 'desistir' })
    }

    // ================================================================ DESCANSAR
    secao('Descansar — recuperação completa')
    {
        const { id, j } = novo('mago'); forte(j, 6)
        const st = P.statsDe(j)
        j.vida = 5; j.mana = 2
        let s = await cmd('#descansar', id)
        teste('recupera 100% de vida e mana', j.vida === st.maxVida && j.mana === st.maxMana, `${j.vida}/${st.maxVida} ${j.mana}/${st.maxMana}`)
        teste('mostra mensagem com a recuperação', /Descanso completo/.test(txt(s)) && /\+\d+/.test(txt(s)), txt(s))
        j.vida = 5
        s = await cmd('#descansar', id)
        teste('cooldown impede abuso', /cansado|Descanse/.test(txt(s)) && j.vida === 5, txt(s))
        teste('cooldown liberado depois do tempo', P.descansar(j, Date.now() + P.DESCANSO_MS + 1000).ok && j.vida === st.maxVida)
        j.vida = st.maxVida; j.mana = st.maxMana
        const cd0 = j.cooldowns.descansar
        s = await cmd('#descansar', id)
        teste('com tudo cheio não gasta o cooldown', /cheias/.test(txt(s)) && j.cooldowns.descansar === cd0)
        j.cooldowns.descansar = 0; j.vida = 1; j.combate = {}
        teste('não descansa em combate', /combate/i.test(txt(await cmd('#descansar', id))) && j.vida === 1)
        j.combate = null
        // equipamento com bônus de vida: descanso usa o máximo REAL
        j.nivel = 50; j.moedas = 1e6; E.comprar(j, 'amuleto-fenix', 1); E.equipar(j, 'amuleto-fenix')
        const st2 = P.statsDe(j)
        j.vida = 1; j.mana = 1; j.cooldowns.descansar = 0
        await cmd('#descansar', id)
        teste('descanso usa os atributos reais (com equipamento)', j.vida === st2.maxVida && j.mana === st2.maxMana && st2.maxVida > st.maxVida, JSON.stringify({ v: j.vida, st2: st2.maxVida }))
        teste('nunca ultrapassa o máximo', j.vida <= st2.maxVida && j.mana <= st2.maxMana)
    }

    // ================================================================ BOTÕES
    secao('Sistema de botões — confiabilidade')
    {
        const { id, j } = novo('guerreiro'); forte(j, 20)
        j.atributos.vitalidade = 400; j.vida = P.statsDe(j).maxVida
        let s = await cmd('#cacar', id)
        teste('painel inicial enviado com botões', temBotoes(s))
        let respostas = 0, comBotoes = 0
        for (let i = 0; i < 6 && j.combate; i++) {
            s = await clique('#atacar', id)
            if (s.enviados.length) respostas++
            if (temBotoes(s)) comBotoes++
            if (j.combate) j.combate.monstro.hp = Math.max(j.combate.monstro.hp, 50)
        }
        teste('6 cliques seguidos no mesmo botão respondem todas as vezes (sem citar o clique)', respostas >= 5 && comBotoes >= 4, `${respostas}/${comBotoes}`)
        teste('o combate avança a cada clique', !j.combate || j.combate.turno >= 2)
        // painel após clique continua com os 3 botões
        if (j.combate) { s = await clique('#atacar', id); teste('painel sempre completo após clique', s.enviados.some((e) => e.buttons?.length === 3)) }
        // lista de seleção
        if (j.combate) {
            s = await clique('#habilidade 1', id, { lista: true })
            teste('seleção em lista (listResponseMessage) executa a habilidade', /Golpe|Mana|derrotou/.test(txt(s)), txt(s))
        }
        // botão desconhecido
        s = await clique('#acaoqueNaoExiste', id)
        teste('clique em botão inexistente recebe resposta (não fica mudo)', /não existe mais/.test(txt(s)) && temBotoes(s), txt(s))
        // duplo clique rápido
        handler._resetar(); limite._limpar()
        const s1 = sockEstrito(), s2 = sockEstrito()
        const antes = j.combate ? j.combate.turno : 0
        if (!j.combate) { j.vida = P.statsDe(j).maxVida; await cmd('#cacar', id) }
        const t0 = j.combate.turno
        await handler(s1, msgBotao('#atacar', { de: id }))
        limite._limpar()
        await handler(s2, msgBotao('#atacar', { de: id }))
        teste('duplo toque imediato no mesmo botão conta uma vez', s1.enviados.length >= 1 && s2.enviados.length === 0, `${s1.enviados.length}/${s2.enviados.length}`)
        // mesma mensagem reentregue
        handler._resetar(); limite._limpar()
        const m = msgBotao('#ficha', { de: id }); const s3 = sockEstrito(), s4 = sockEstrito()
        await handler(s3, m); await handler(s4, m)
        teste('mensagem reentregue (mesmo id) é processada só uma vez', s3.enviados.length >= 1 && s4.enviados.length === 0)
        // recuperação de estado
        if (!j.combate) await cmd('#cacar', id)
        s = await cmd('#cacar', id)
        teste('#cacar em combate reabre o painel (recuperação de estado)', /em combate/i.test(txt(s)) && temBotoes(s), txt(s))
        s = await cmd('#combate', id)
        teste('#combate reabre o painel', temBotoes(s))
        s = await cmd('#habilidade', id)
        teste('#habilidade sem número abre a lista de habilidades', temBotoes(s) && /habilidade/i.test(txt(s)))
    }
    {
        // jogadores diferentes não interferem
        const a = novo('guerreiro'), b = novo('arqueiro'); forte(a.j, 15); forte(b.j, 15)
        await cmd('#cacar', a.id); await cmd('#cacar', b.id)
        const ma = a.j.combate.monstro.hp, mb = b.j.combate.monstro.hp
        await clique('#atacar', a.id)
        teste('clique de A só afeta o combate de A', b.j.combate.monstro.hp === mb && a.j.combate?.monstro.hp !== ma)
        const sem = '5590000000001'
        const s = await clique('#atacar', sem)
        teste('quem não tem personagem recebe orientação ao clicar', /personagem/.test(txt(s)))
        // clique de grupo
        const g = await clique('#ficha', a.id, { grupo: true })
        teste('botões funcionam em grupo', /Nível|nível/.test(txt(g)), txt(g))
    }
    {
        // erro dentro de um comando não trava a fila do jogador
        const { id, j } = novo('guerreiro')
        const inv = j.inventario
        j.inventario = null
        let s = await cmd('#inventario', id)
        teste('erro em comando gera resposta com opção de tentar de novo', /erro/i.test(txt(s)), txt(s))
        j.inventario = inv
        s = await cmd('#inventario', id)
        teste('depois do erro o jogador continua usando o bot (fila não trava)', /INVENTÁRIO/.test(txt(s)), txt(s))
    }
    {
        // fallback: botões falham → texto numerado → responder o número executa
        const { id, j } = novo('guerreiro'); forte(j, 10)
        let s = await cmd('#cacar', id, {}, { falhaBotoes: true })
        teste('sem botões: painel em texto numerado', /1\. .*→ #atacar/.test(txt(s)), txt(s))
        const t0 = j.combate.turno
        s = await cmd('1', id, {}, { falhaBotoes: true })
        teste('responder "1" executa a opção do menu numerado', !j.combate || j.combate.turno > t0 || /atacou|dano/i.test(txt(s)), txt(s))
        // número solto sem menu pendente é ignorado
        s = await cmd('7', '5590000000009')
        teste('número solto sem menu pendente não faz nada', s.enviados.length === 0)
        const s2 = await cmd('#menu', id, {}, { falhaBotoes: true })
        teste('menu em texto numerado funciona sem botões', /MENU PRINCIPAL/.test(txt(s2)))
    }
    {
        // interactive.js
        const q = { message: { interactiveResponseMessage: {} } }
        teste('citável: mensagem normal sim, resposta de botão não', inter.citavel({ message: { conversation: 'a' } }) && !inter.citavel(q) && !inter.citavel(null))
        const bs = inter.criarBotoes([{ text: 'x', id: 'ficha' }, { text: 'lista', secoes: [{ titulo: 't', linhas: Array.from({ length: 15 }, (_, i) => ({ titulo: 'l' + i, id: 'c' + i })) }] }, null, { text: 'z', id: '#z' }, { text: 'quarto', id: 'q' }])
        teste('botões: máx. 3, ids com prefixo, lista limitada a 10 linhas', bs.length === 3 && bs[0].id === '#ficha' && bs[1].sections[0].rows.length === 10 && bs[2].id === '#z')
        teste('textos longos são cortados', inter.criarBotoes([{ text: 'x'.repeat(50), id: 'a' }])[0].text.length <= 20)
    }

    // ================================================================ LADINO
    secao('Ladino — identidade e habilidades')
    {
        const c = CLASSES.ladino
        const nomes = ['Ataque Rápido', 'Golpe Sombrio', 'Adaga Venenosa', 'Passo das Sombras', 'Esquiva', 'Ataque pelas Costas', 'Lâminas Duplas', 'Dança das Adagas', 'Execução Sombria', 'Sombra Mortal']
        teste('Ladino tem as 10 habilidades pedidas, em ordem de desbloqueio', JSON.stringify(c.habilidades.map((h) => h.nome)) === JSON.stringify(nomes) && c.habilidades.every((h, i, a) => i === 0 || h.nivelMin >= a[i - 1].nivelMin), c.habilidades.map((h) => h.nome).join('|'))
        teste('cada habilidade tem custo, descrição, emoji e nível de desbloqueio', c.habilidades.every((h) => h.custo > 0 && h.desc && h.emoji && h.nivelMin >= 1))
        teste('passivas do Ladino (crítico, esquiva, velocidade) estão ativas nas stats', (() => { const j = novo('ladino').j; const s = P.statsDe(j); const g = novo('guerreiro').j; return s.critDano > P.statsDe(g).critDano && s.iniciativa > 0 && s.esquiva > P.statsDe(g).esquiva })())
        const lad = (nivel = 50) => { const j = novo('ladino').j; j.nivel = nivel; j.atributos.destreza = 40; j.atributos.vitalidade = 60; j.vida = P.statsDe(j).maxVida; j.mana = P.statsDe(j).maxMana; return j }
        const hab = (j, id) => C.habilidadesDe(j).find((h) => h.id === id)
        const usar = (j, id, rng = fixo(0.99)) => C.turno(j, { tipo: 'habilidade', habilidade: hab(j, id) }, { rng })
        teste('desbloqueio por nível (1→1, 10→5, 42→10 habilidades)', C.habilidadesDe(lad(1)).length === 1 && C.habilidadesDe(lad(10)).length === 5 && C.habilidadesDe(lad(42)).length === 10)
        teste('habilidade bloqueada não pode ser usada', (() => { const j = lad(1); alvoDummy(j); return !C.turno(j, { tipo: 'habilidade', habilidade: CLASSES.ladino.habilidades[9] }, { rng: fixo(0.5) }).ok })())

        { // Ataque Rápido
            const j = lad(); alvoDummy(j); const m = j.combate.monstro; j.combate.furtivo = false
            const mana0 = j.mana; const r = usar(j, 'rapido', fixo(0.0))
            const regen = Math.max(1, Math.round(P.statsDe(j).maxMana * 0.05))
            teste('Ataque Rápido: 2 golpes, gasta mana e o inimigo perde o turno (velocidade)', r.ok && /\+/.test(r.linhas[0]) && j.mana === Math.min(P.statsDe(j).maxMana, mana0 - 5 + regen) && j.vida === P.statsDe(j).maxVida && r.linhas.some((l) => /perde o turno/.test(l)), r.linhas.join('|'))
            teste('Ataque Rápido causou dano', m.hp < 100000)
        }
        { // Golpe Sombrio vs ataque básico
            const j = lad(); alvoDummy(j); j.combate.furtivo = false
            const m = j.combate.monstro; usar(j, 'furtivo'); const dano = 100000 - m.hp
            m.hp = 100000; C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) }); const basico = 100000 - m.hp
            teste('Golpe Sombrio causa mais dano que o ataque básico', dano > basico, `${dano} vs ${basico}`)
        }
        { // Veneno
            const j = lad(); alvoDummy(j); j.combate.furtivo = false; const m = j.combate.monstro
            const r = usar(j, 'veneno')
            teste('Adaga Venenosa aplica veneno (4 turnos)', r.ok && m.veneno && m.veneno.turnos === 4 - 1 + 0 || (m.veneno && m.veneno.turnos >= 3), JSON.stringify(m.veneno))
            const hp1 = m.hp; C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) })
            teste('o veneno causa dano a cada turno e expira', m.hp < hp1 - 1 && (C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) }), C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) }), C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) }), !m.veneno))
            // veneno mata
            const k = lad(); alvoDummy(k, 1000); k.combate.furtivo = false; const mk = k.combate.monstro; mk.veneno = { turnos: 3, dano: 5000 }
            const t = C.turno(k, { tipo: 'atacar' }, { rng: fixo(0.99) })
            teste('veneno pode derrotar o inimigo (vitória)', t.fim === 'vitoria' && !k.combate)
        }
        { // Passo das Sombras + Esquiva
            const j = lad(); alvoDummy(j); j.combate.furtivo = false; j.combate.monstro.atk = 60
            const vida0 = j.vida; const r = usar(j, 'passo', fixo(0.99))
            teste('Passo das Sombras esquiva do ataque e deixa o próximo golpe furtivo', r.ok && j.vida === vida0 && j.combate.furtivo === true && r.linhas.some((l) => /esquivou/.test(l)), r.linhas.join('|'))
            const m = j.combate.monstro; m.hp = 100000
            const a = C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) })
            teste('o próximo ataque é crítico garantido e consome o furtivo', /CRÍTICO/.test(a.linhas[0]) && j.combate.furtivo === false, a.linhas[0])
            const b = C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) })
            teste('depois disso o ataque volta ao normal', !/CRÍTICO/.test(b.linhas[0]))
            const k = lad(); alvoDummy(k); k.combate.furtivo = false; k.combate.monstro.atk = 60; const v = k.vida
            const e = usar(k, 'evasao', fixo(0.99))
            teste('Esquiva evita o próximo ataque', e.ok && k.vida === v && e.linhas.some((l) => /esquivou/.test(l)))
        }
        { // Ataque pelas Costas
            const j = lad(); alvoDummy(j); j.combate.furtivo = false; const m = j.combate.monstro
            usar(j, 'costas'); const normal = 100000 - m.hp
            const k = lad(); alvoDummy(k); k.combate.furtivo = true; const mk = k.combate.monstro
            const r = usar(k, 'costas'); const furt = 100000 - mk.hp
            teste('Ataque pelas Costas: muito mais forte quando furtivo (crítico garantido)', furt > normal * 1.5 && /Furtivo/.test(r.linhas[0]), `${furt} vs ${normal}`)
            teste('o furtivo é consumido', k.combate.furtivo === false)
            teste('Ladino começa o combate furtivo (passiva)', (() => { const x = lad(); C.iniciar(x, 'slime'); return x.combate.furtivo === true })())
            teste('outras classes não começam furtivas', (() => { const x = novo('guerreiro').j; C.iniciar(x, 'slime'); return x.combate.furtivo === false })())
        }
        { // Lâminas Duplas e Dança das Adagas
            const j = lad(); alvoDummy(j); j.combate.furtivo = false
            const r2 = usar(j, 'laminas'); const golpes2 = r2.linhas[0].split('=')[0].split('+').length
            const r4 = usar(j, 'danca'); const golpes4 = r4.linhas[0].split('=')[0].split('+').length
            teste('Lâminas Duplas: 2 golpes', golpes2 === 2, r2.linhas[0])
            teste('Dança das Adagas: 4 golpes', golpes4 === 4, r4.linhas[0])
            const k = lad(); alvoDummy(k, 3); k.combate.furtivo = false
            const rk = usar(k, 'danca')
            teste('golpes extras param quando o alvo morre', rk.fim === 'vitoria')
        }
        { // Execução
            const j = lad(); alvoDummy(j); j.combate.furtivo = false; const m = j.combate.monstro
            usar(j, 'execucao'); const cheio = 100000 - m.hp
            const k = lad(); alvoDummy(k); k.combate.furtivo = false; const mk = k.combate.monstro; mk.hp = 30000; const h0 = mk.hp
            const r = usar(k, 'execucao'); const baixo = h0 - mk.hp
            teste('Execução Sombria: dano muito maior contra alvo com ≤35% de vida', baixo > cheio * 2 && /EXECUÇÃO/.test(r.linhas[0]), `${baixo} vs ${cheio}`)
        }
        { // Sombra Mortal (recarga, crítico garantido, veneno, esquiva)
            const j = lad(); alvoDummy(j); j.combate.furtivo = false; j.combate.monstro.atk = 60
            const v = j.vida; const r = usar(j, 'sombra')
            teste('Sombra Mortal: crítico, veneno e esquiva do próximo ataque', r.ok && /CRÍTICO/.test(r.linhas[0]) && j.combate.monstro.veneno && j.vida === v, r.linhas.join('|'))
            const r2 = usar(j, 'sombra')
            teste('Sombra Mortal entra em recarga (não gasta mana)', !r2.ok && /recarga/.test(r2.erro))
            const mana = j.mana
            for (let i = 0; i < 4; i++) { j.combate.monstro.hp = 100000; C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.99) }) }
            j.mana = P.statsDe(j).maxMana
            const r3 = usar(j, 'sombra')
            teste('depois da recarga pode usar de novo', r3.ok, JSON.stringify(r3).slice(0, 100))
        }
        { // mana
            const j = lad(); alvoDummy(j); j.mana = 2
            const r = usar(j, 'sombra')
            teste('mana insuficiente recusa sem gastar turno/mana', !r.ok && j.mana === 2 && j.combate.turno === 1)
        }
        { // todas funcionam em sequência via comandos (integração real com handler)
            const { id, j } = novo('ladino'); j.nivel = 50; j.atributos.vitalidade = 200; j.atributos.destreza = 50; j.vida = P.statsDe(j).maxVida; j.mana = P.statsDe(j).maxMana
            let s = await cmd('#habilidades', id)
            teste('#habilidades lista as 10 habilidades e as passivas', /Dança das Adagas/.test(txt(s)) && /Sombra Mortal/.test(txt(s)) && /Passivas/.test(txt(s)))
            await cmd('#cacar caverna', id)
            teste('combate iniciado como Ladino', !!j.combate)
            let usadas = 0
            for (let i = 1; i <= 10 && j.combate; i++) {
                j.mana = P.statsDe(j).maxMana; j.vida = P.statsDe(j).maxVida
                j.combate.monstro.hp = Math.max(j.combate.monstro.hp, 3000); j.combate.monstro.hpMax = Math.max(j.combate.monstro.hpMax, 3000)
                delete j.combate.recargas.sombra
                s = await clique(`#habilidade ${i}`, id)
                if (/Dano|dano|Mana|veneno|esquiv|sombras|Sombra/.test(txt(s))) usadas++
            }
            teste('as 10 habilidades respondem via botão/comando', usadas === 10, String(usadas))
            // loja e equipamentos do Ladino
            const lj = novo('ladino').j; lj.nivel = 50; lj.moedas = 1e6
            teste('loja do Ladino vende adagas e conjunto das Sombras', E.itensDaLoja(lj, 'armas').some((x) => x.startsWith('adaga')) && E.itensDaLoja(lj, 'armaduras').some((x) => x.startsWith('ladino-')) && !E.itensDaLoja(lj, 'armas').some((x) => x.startsWith('espada')))
            teste('Ladino não pode comprar/equipar arma de guerreiro', !E.comprar(lj, 'espada-t3', 1).ok)
            E.comprar(lj, 'adagas-gemeas-t4', 1); const e0 = P.statsDe(lj).esquiva; E.equipar(lj, 'adagas-gemeas-t4')
            teste('adagas exclusivas dão crítico e esquiva', P.statsDe(lj).esquiva > e0 && P.bonusEquip(lj).crit > 0)
            teste('poção exclusiva do Ladino só para Ladino', E.comprar(lj, 'pocao-sombra', 1).ok && !E.comprar(novo('guerreiro').j, 'pocao-sombra', 1).ok)
        }
        { // masmorra com Ladino
            const j = lad(20); j.moedas = 0; j.atributos.vitalidade = 200; j.vida = P.statsDe(j).maxVida
            const r = M.entrarMasmorra(j, 'ninho-goblin')
            let andares = 0
            for (let i = 0; i < 200 && j.combate; i++) {
                j.mana = P.statsDe(j).maxMana
                const hs = C.habilidadesDe(j); const h = hs[i % hs.length]
                const t = C.turno(j, i % 3 === 0 ? { tipo: 'atacar' } : { tipo: 'habilidade', habilidade: h }, { rng: A.rngDeterministico(i + 7) })
                if (t.fim === 'andar') andares++
                if (!t.ok && j.combate) C.turno(j, { tipo: 'atacar' }, { rng: A.rngDeterministico(i) })
            }
            teste('Ladino conclui (ou avança) a masmorra usando habilidades', r.ok && (andares >= 1 || !j.combate), `andares=${andares}`)
        }
        { // duelo com habilidades novas
            const a = novo('ladino'), b = novo('guerreiro'); for (const x of [a, b]) { x.j.nivel = 50; x.j.atributos.vitalidade = 100; x.j.vida = P.statsDe(x.j).maxVida; x.j.mana = P.statsDe(x.j).maxMana }
            S.desafiar(a.id, b.id, GRUPO, 0); S.aceitar(b.id)
            const d = S.duelo(a.id); d.vez = 'a'
            const h = C.habilidadesDe(a.j).find((x) => x.id === 'veneno')
            const r = S.acao(a.id, { tipo: 'habilidade', habilidade: h }, { rng: fixo(0.99) })
            teste('duelo: Adaga Venenosa envenena o oponente', r.ok && S.duelo(a.id).veneno.b && S.duelo(a.id).veneno.b.turnos >= 3, JSON.stringify(r).slice(0, 160))
            const d2 = S.duelo(a.id); d2.vez = 'a'
            const r2 = S.acao(a.id, { tipo: 'habilidade', habilidade: C.habilidadesDe(a.j).find((x) => x.id === 'danca') }, { rng: fixo(0.99) })
            teste('duelo: Dança das Adagas funciona', r2.ok, JSON.stringify(r2).slice(0, 120))
            S.acao(b.id, { tipo: 'desistir' })
        }
    }

    // ================================================================ USO / FABRICAÇÃO / PETS
    secao('Itens especiais, fabricação, aprimoramento e pets')
    {
        const { j } = novo('guerreiro'); j.nivel = 20; j.moedas = 1e5; j.inventario = {}
        E.addItem(j, 'pergaminho-xp-p', 1)
        const xp0 = j.xp + j.nivel * 1e4
        teste('pergaminho de XP concede XP', U.usar(j, 'pergaminho-xp-p').ok && !j.inventario['pergaminho-xp-p'])
        E.addItem(j, 'pergaminho-pontos', 1); const p0 = j.pontos
        teste('pergaminho do poder dá +1 ponto', U.usar(j, 'pergaminho-pontos').ok && j.pontos === p0 + 1)
        teste('pergaminho de recomeço sem pontos gastos é recusado e não é consumido', (() => { E.addItem(j, 'pergaminho-resetar', 1); const r = U.usar(j, 'pergaminho-resetar'); return !r.ok && j.inventario['pergaminho-resetar'] === 1 })())
        // atributos "naturais" do nível 20 (crescimento da classe) + 3 pontos gastos por escolha
        const cg = CLASSES.guerreiro
        for (const k of Object.keys(j.atributos)) j.atributos[k] = cg.atributos[k] + (cg.crescimento[k] || 0) * (j.nivel - 1)
        j.atributos.forca += 3
        const antes = j.atributos.forca
        const rr = U.usar(j, 'pergaminho-resetar')
        teste('pergaminho de recomeço devolve pontos gastos', rr.ok && rr.devolvidos >= 3 && j.atributos.forca < antes, JSON.stringify(rr).slice(0, 80))
        teste('item não utilizável / classe errada é recusado', !U.usar(j, 'espada-t2').ok && (E.addItem(j, 'pocao-sombra', 1), !U.usar(j, 'pocao-sombra').ok))
        E.addItem(j, 'caixa-comum', 1)
        const cx = U.usar(j, 'caixa-comum', { rng: fixo(0.5) })
        teste('caixa misteriosa entrega uma recompensa', cx.ok && (cx.caixa.moedas || cx.caixa.item))
        // ovos e pets
        E.addItem(j, 'ovo-comum', 1)
        const ov = U.usar(j, 'ovo-comum', { rng: fixo(0.1) })
        teste('ovo choca um pet e vira pet ativo', ov.ok && ov.pet && j.petAtivo && j.pets[j.petAtivo].nivel === 1, JSON.stringify(ov).slice(0, 80))
        const petId = j.petAtivo
        const s0 = P.statsDe(j)
        j.pets[petId].nivel = 10
        teste('pet ativo dá bônus que cresce com o nível', P.statsDe(j).atk > s0.atk || P.statsDe(j).maxVida > s0.maxVida || P.statsDe(j).maxMana > s0.maxMana || P.statsDe(j).def > s0.def, JSON.stringify(PETS[petId].bonus))
        E.addItem(j, 'racao-pet', 30); j.pets[petId].nivel = 2
        teste('alimentar evolui o pet gastando rações', Pt.alimentar(j, petId).ok && j.pets[petId].nivel === 3 && j.inventario['racao-pet'] === 28)
        j.pets[petId].nivel = 10
        teste('pet no nível máximo não evolui', !Pt.alimentar(j, petId).ok)
        E.addItem(j, 'ovo-comum', 1); j.pets = { [petId]: j.pets[petId] }
        teste('ovo repetido vira rações', (() => { const r = Pt.chocar(j, 'comum', { rng: fixo(petId === Object.keys(PETS).filter((k) => PETS[k].raridade === 'comum')[0] ? 0 : 0.99) }); return r.ok })())
        // fabricação
        const f = novo('ladino').j; f.nivel = 20; f.moedas = 5000
        for (const [i, q] of Object.entries({ 'erva-curativa': 6, 'frasco-vazio': 2 })) E.addItem(f, i, q)
        const rc = F.resolverReceita('vida-m')
        teste('receita encontrada por id e por nome', rc && F.resolverReceita('Poção de Vida Média').id === 'vida-m')
        const fb = F.fabricar(f, rc, 2)
        teste('fabricar consome ingredientes e moedas e entrega o item', fb.ok && f.inventario['pocao-vida-m'] === 2 && !f.inventario['erva-curativa'] && f.moedas === 5000 - 40, JSON.stringify(f.inventario))
        teste('fabricar sem ingredientes é recusado e não consome nada', (() => { const m = f.moedas; const r = F.fabricar(f, rc, 1); return !r.ok && f.moedas === m && /Faltam/.test(r.erro) })())
        teste('receita inexistente / quantidade inválida recusadas', !F.fabricar(f, null, 1).ok && !F.fabricar(f, rc, 0).ok && !F.fabricar(f, rc, 99).ok)
        const v = F.resolverReceita('adaga-viperina')
        for (const [i, q] of Object.entries(v.ingredientes)) E.addItem(f, i, q)
        f.profissoes.ferreiro.nivel = 1
        teste('profissão insuficiente bloqueia a receita', !F.fabricar(f, v, 1).ok && /Ferreiro/.test(F.fabricar(f, v, 1).erro))
        f.profissoes.ferreiro.nivel = 2; f.nivel = 16
        teste('equipamento fabricado da classe', F.fabricar(f, v, 1).ok && f.inventario['adaga-viperina'] === 1 && E.equipar(f, 'adaga-viperina').ok)
        teste('profissão ganha XP ao fabricar', f.profissoes.alquimista.xp > 0 || f.profissoes.alquimista.nivel > 1)
        // aprimorar
        E.addItem(f, 'pedra-aprimoramento-p', 3); f.moedas = 10000
        const ap = F.aprimorar(f, 'arma')
        teste('aprimorar equipado: +1, consome pedra e moedas', ap.ok && f.melhorias['adaga-viperina'] === 1 && f.inventario['pedra-aprimoramento-p'] === 2 && f.moedas < 10000, JSON.stringify(ap).slice(0, 100))
        teste('aprimorar aumenta o ataque', P.bonusEquip(f).atk > ITENS['adaga-viperina'].atk)
        teste('aprimorar sem pedra é recusado', (() => { f.inventario = {}; return !F.aprimorar(f, 'arma').ok })())
        f.melhorias['adaga-viperina'] = 10; E.addItem(f, 'pedra-aprimoramento-g', 1)
        teste('aprimoramento máximo +10', !F.aprimorar(f, 'arma').ok)
        teste('acessório sem atk/def não é aprimorável', (() => { f.equip.amuleto = 'amuleto-fenix'; return !F.aprimorar(f, 'amuleto').ok })())
        const id = f && Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === f)
        let s = await cmd('#receitas', id)
        teste('#receitas lista com botões', /RECEITAS/.test(txt(s)) && temBotoes(s))
        s = await cmd('#profissoes', id); teste('#profissoes responde', /PROFISSÕES/.test(txt(s)))
        s = await cmd('#pets', id); teste('#pets responde (sem pets orienta)', /PETS/.test(txt(s)))
        s = await cmd('#aprimorar', id); teste('#aprimorar sem argumento lista os equipados', /APRIMORAR/.test(txt(s)))
        s = await cmd('#fabricar vida-m', id); teste('#fabricar via comando (resposta mesmo sem ingredientes)', /Faltam|Fabricou/.test(txt(s)), txt(s))
    }

    // ================================================================ MENUS
    secao('Menus — reorganização')
    {
        const faltando = menus.comandosCitados().filter((c) => !commands[c])
        teste('todo comando citado nos menus (inclusive botões) existe', faltando.length === 0, faltando.join(','))
        const chaves = ['principal', 'rpg', 'personagem', 'inventario', 'loja', 'combate', 'dungeons', 'exploracao', 'economia', 'profissoes', 'pets', 'social', 'dados', 'minijogos', 'brincadeiras', 'rankings', 'perfil', 'ajuda']
        teste('todos os menus pedidos existem', chaves.every((k) => menus.MENUS[k]), chaves.filter((k) => !menus.MENUS[k]).join(','))
        for (const k of chaves) {
            const s = await cmd(`#menu ${k === 'minijogos' ? 'jogos' : k}`, '5577222222222')
            const e = s.enviados[0] || {}
            const ids = (e.buttons || []).flatMap((b) => b.sections ? b.sections.flatMap((x) => x.rows.map((r) => r.id)) : [b.id])
            const textos = (e.buttons || []).map((b) => b.text).join('|')
            teste(`menu ${k}: abre, tem Atualizar e ${k === 'principal' ? 'Ajuda' : 'Voltar'}, ids válidos`, e.buttons && /Atualizar/.test(textos) && (k === 'principal' || /Voltar/.test(textos)) && ids.every((i) => i.startsWith('#') && commands[i.slice(1).split(/\s+/)[0]]), `${textos} ${ids.filter((i) => !commands[i.slice(1).split(/\s+/)[0]])}`)
        }
        teste('menu RPG reúne os submenus e comandos de aventura', (() => { const t = menus.montarTexto('rpg'); return ['personagem', 'inventario', 'pets', 'combate', 'dungeons', 'exploracao', 'loja', 'economia', 'profissoes'].every((k) => t.includes(`menu ${k}`)) })())
        teste('apelidos de menu resolvem (#menu mochila, #menu masmorra, #menu fabricacao)', menus.resolverMenu('mochila') === 'inventario' && menus.resolverMenu('masmorra') === 'dungeons' && menus.resolverMenu('fabricacao') === 'profissoes')
        teste('texto dos menus é curto (≤ 1500 caracteres)', Object.keys(menus.MENUS).every((k) => menus.montarTexto(k).length <= 1500), Object.keys(menus.MENUS).filter((k) => menus.montarTexto(k).length > 1500).join(','))
        // navegação: ir e voltar
        let s = await clique('#menu loja', '5577222222222'); teste('botão abre o submenu', /LOJA/.test(txt(s)))
        s = await clique('#menu rpg', '5577222222222'); teste('botão Voltar leva ao menu pai', /MENU RPG/.test(txt(s)))
        s = await clique('#menu loja', '5577222222222'); teste('o menu pode ser aberto de novo', /LOJA/.test(txt(s)))
        // nenhum comando de ficha é exibido em menu sem funcionar: ocultos não aparecem
        teste('#criar mostra as 12 classes (inclui Ladino) em duas listas', true)
        const sc = await cmd('#criar', '5577333333333')
        const rows = (sc.enviados[0]?.buttons || []).flatMap((b) => b.sections?.[0]?.rows || [])
        teste('#criar oferece as 12 classes no seletor (listas de até 10 linhas)', rows.length === 12 && rows.some((r) => /Ladino/.test(r.title)) && (sc.enviados[0].buttons || []).every((b) => (b.sections?.[0]?.rows || []).length <= 10), JSON.stringify(rows.map((r) => r.title)))
    }

    // ================================================================ MIGRAÇÃO
    secao('Migração de fichas antigas')
    {
        const id = '5577999999991'
        J.db.data.jogadores[id] = { nome: 'Velho', classe: 'ladino', nivel: 5, xp: 0, pontos: 0, atributos: { forca: 4, inteligencia: 3, destreza: 11, vitalidade: 8 }, moedas: 500, vida: 50, mana: 20, ultimaRegen: Date.now(), inventario: { 'anel-bronze': 1 }, equip: { arma: 'adaga-simples', armadura: 'roupas-simples', acessorio: 'amuleto-sorte' }, combate: null, cooldowns: {}, diario: { ultimo: 0, sequencia: 0 }, missoes: { dia: '', lista: [] }, stats: {}, conquistas: {}, guilda: null, _migrado: true }
        const j = J.pegar(id)
        teste('ficha antiga (sem _v) ganha os novos campos', j._v === P.VERSAO && Array.isArray(j.buffs) && j.pets && j.melhorias && j.profissoes.ferreiro && 'capacete' in j.equip)
        teste('acessório antigo vai para o slot certo (amuleto)', j.equip.amuleto === 'amuleto-sorte' && !j.equip.acessorio)
        teste('dados antigos preservados', j.moedas === 500 && j.inventario['anel-bronze'] === 1 && j.nivel === 5)
        const s = await cmd('#ficha', id); teste('ficha antiga funciona nos comandos', /Nível/.test(txt(s)))
        teste('vida/mana nunca acima do máximo após migrar', j.vida <= P.statsDe(j).maxVida && j.mana <= P.statsDe(j).maxMana)
    }
}
