// ============================================================
// 🛠️ EXPANSÃO v3 — acrescenta conteúdo do RPG aos JSON (idempotente)
//   node tools/expansao-v3.js
// Só ADICIONA entradas novas; nunca altera as que já existem.
// ============================================================
const fs = require('fs'), path = require('path')
const arq = (n) => path.join(__dirname, '..', 'src', 'data', `${n}.json`)
const ler = (n) => JSON.parse(fs.readFileSync(arq(n), 'utf8'))
const gravar = (n, d) => fs.writeFileSync(arq(n), JSON.stringify(d, null, 1) + '\n')
const somar = (obj, novos) => { for (const [k, v] of Object.entries(novos)) obj[k] ??= v; return obj }
const somarLista = (lista, novos) => { for (const n of novos) if (!lista.some((x) => x.id === n.id)) lista.push(n); return lista }

// ---------------- nova área (nível 40+) e monstros
const areas = somar(ler('areas'), { geleira: { nome: 'Geleira Eterna', emoji: '🏔️', nivelMin: 40, chefe: 'titan-gelo', desc: 'Frio cortante e criaturas antigas presas no gelo.' } })
const mob = (nome, emoji, nivel, hp, atk, def, xp, moedas, elemento, drops, chefe = false) => ({ nome, emoji, nivel, area: 'geleira', chefe, hp, atk, def, xp, moedas, drops, elemento })
const d = (item, chance) => ({ item, chance })
const monstros = somar(ler('monstros'), {
    'lobo-glacial': mob('Lobo Glacial', '🐺', 40, 4300, 330, 52, 400, 300, 'gelo', [d('cristal-gelo', 0.6), d('pocao-vida-g', 0.08)]),
    'yeti': mob('Yeti Ancião', '🦍', 42, 5400, 345, 55, 430, 320, 'gelo', [d('cristal-gelo', 0.6), d('pelo-yeti', 0.35)]),
    'bruxa-gelo': mob('Bruxa do Inverno', '🧙‍♀️', 44, 4600, 390, 48, 450, 340, 'gelo', [d('cristal-gelo', 0.5), d('elixir', 0.05)]),
    'golem-gelo': mob('Golem de Gelo', '🧊', 45, 6200, 320, 70, 460, 350, 'gelo', [d('cristal-gelo', 0.7), d('pelo-yeti', 0.15)]),
    'titan-gelo': mob('Titã do Gelo', '❄️', 48, 13000, 330, 60, 1700, 1500, 'gelo', [d('coracao-gelo', 1), d('elixir', 1), d('anel-geleira', 0.15)], true)
})

// ---------------- materiais, equipamentos e itens
const mat = (nome, emoji, venda, raridade) => ({ nome, emoji, tipo: 'material', venda, preco: venda * 2, loja: false, nivelMin: 1, categoria: 'materiais', raridade, desc: 'Material da Geleira Eterna.' })
const eq = (nome, emoji, slot, categoria, nivelMin, preco, raridade, bonus, desc, tipo) => ({ nome, emoji, tipo, slot, categoria, nivelMin, preco, venda: Math.round(preco / 2), loja: true, raridade, ...bonus, desc })
const itens = somar(ler('itens'), {
    'cristal-gelo': mat('Cristal de Gelo', '🔷', 90, 'raro'),
    'pelo-yeti': mat('Pelo de Yeti', '🧶', 160, 'epico'),
    'coracao-gelo': mat('Coração de Gelo', '💠', 1200, 'lendario'),
    'capa-yeti': eq('Capa de Yeti', '🧥', 'capa', 'armaduras', 40, 14000, 'epico', { def: 20, vida: 90 }, '+20 defesa, +90 vida.', 'armadura'),
    'botas-nevasca': eq('Botas da Nevasca', '🥾', 'botas', 'armaduras', 42, 15000, 'epico', { def: 18, velocidade: 0.06, esquiva: 0.03 }, 'Velocidade e esquiva no gelo.', 'armadura'),
    'elmo-geleira': eq('Elmo da Geleira', '⛑️', 'capacete', 'armaduras', 44, 18000, 'epico', { def: 26, resElem: 0.06 }, '+26 defesa e resistência elemental.', 'armadura'),
    'luvas-inverno': eq('Luvas do Inverno', '🧤', 'luvas', 'armaduras', 40, 12000, 'epico', { atk: 14, precisao: 0.04 }, '+14 ataque e precisão.', 'armadura'),
    'amuleto-aurora': eq('Amuleto da Aurora', '📿', 'amuleto', 'acessorios', 45, 28000, 'lendario', { vida: 120, mana: 80, regenPct: 0.008 }, 'Vida, mana e regeneração.', 'acessorio'),
    'anel-geleira': eq('Anel da Geleira', '💍', 'anel', 'acessorios', 46, 32000, 'lendario', { atk: 26, critDano: 0.12 }, '+26 ataque e dano crítico.', 'acessorio')
})

// ---------------- masmorra
const masmorras = somar(ler('masmorras'), { 'fortaleza-gelada': { nome: 'Fortaleza Gelada', emoji: '🏔️', nivelMin: 42, andares: ['lobo-glacial', 'yeti', 'bruxa-gelo', 'golem-gelo', 'titan-gelo'], bonus: { xp: 3500, moedas: 3000, itens: [{ item: 'elixir', qtd: 3 }, { item: 'coracao-gelo', qtd: 1 }] }, cooldownMin: 180 } })

// ---------------- 1 habilidade nova por classe (nível 45), no fim da lista (o Ladino já tem 10)
const NOVAS = {
    guerreiro: ['quebra-montanhas', 'Quebra-Montanhas', '⛰️', 4.2, 38], mago: ['nevasca', 'Nevasca Arcana', '🌨️', 5.0, 48], arqueiro: ['chuva-estelar', 'Chuva Estelar', '🌠', 4.2, 40],
    paladino: ['juizo', 'Juízo Final', '⚖️', 4.3, 42], assassino: ['eclipse', 'Lâmina Eclipse', '🌘', 4.6, 48],
    berserker: ['cataclismo', 'Cataclismo', '🌋', 5.0, 30], necromante: ['ceifa', 'Ceifa de Almas', '💀', 4.0, 46], invocador: ['furia-espiritos', 'Fúria dos Espíritos', '👻', 4.2, 44],
    'cavaleiro-arcano': ['ruptura-runica', 'Ruptura Rúnica', '🔮', 4.8, 44], monge: ['punho-celeste', 'Punho Celeste', '👊', 4.3, 42], druida: ['ira-natureza', 'Ira da Natureza', '🌳', 4.2, 42]
}
const classes = ler('classes')
for (const [c, [id, nome, emoji, mult, custo]] of Object.entries(NOVAS)) somarLista(classes[c].habilidades, [{ id, nome, emoji, tipo: 'dano', custo, nivelMin: 45, desc: `Técnica suprema: ${mult}x de dano.`, mult }])

// ---------------- eventos de exploração e conquistas
const eventos = ler('eventos')
somarLista(eventos.exploracao, [
    { id: 'mercador', peso: 6, tipo: 'moedas', texto: 'Um mercador perdido paga por sua escolta.', min: 40, max: 120 },
    { id: 'herbario', peso: 6, tipo: 'item', texto: 'Você achou um esconderijo de um antigo alquimista.', itens: ['pocao-vida-m', 'pocao-mana-p', 'pocao-sorte'] },
    { id: 'estrela', peso: 4, tipo: 'xp', texto: 'Uma estrela cadente ilumina seu caminho.', min: 40, max: 90 },
    { id: 'gelo-fino', peso: 4, tipo: 'dano', texto: 'O chão cedeu sob seus pés!', pct: 0.1 }
])
const conquistas = somarLista(ler('conquistas'), [
    { id: 'mensageiro', nome: 'Mensageiro', emoji: '📦', desc: 'Faça 10 entregas a NPCs', campo: 'entregas', meta: 10, moedas: 600 },
    { id: 'lenda-viva', nome: 'Lenda Viva', emoji: '🌟', desc: 'Derrote 2000 monstros', campo: 'monstros', meta: 2000, moedas: 10000 },
    { id: 'rei-masmorras', nome: 'Senhor das Masmorras', emoji: '🗝️', desc: 'Complete 25 masmorras', campo: 'masmorras', meta: 25, moedas: 3000 },
    { id: 'duelista-mestre', nome: 'Mestre Duelista', emoji: '🤺', desc: 'Vença 50 duelos', campo: 'duelosV', meta: 50, moedas: 3000 }
])

for (const [n, v] of Object.entries({ areas, monstros, itens, masmorras, classes, eventos, conquistas })) gravar(n, v)
console.log('Expansão v3 aplicada.')
