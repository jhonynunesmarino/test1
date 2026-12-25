// ETAPA 1 — 100 comandos de texto
const { criar, falha, fmt, inteiro, num, itens, mistura, um, rnd } = require('./_base')

const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const letras = (s) => [...s]
const palavras = (s) => s.match(/[\p{L}\p{N}]+/gu) || []
const linhas = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean)
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
const chave = (w) => sem(w).toLowerCase()
const juntaL = (s, f) => linhas(s).map(f).join('\n')
// troca cada letra usando um alfabeto de 26 símbolos
const alfabeto = (s, min, mai = min) => letras(sem(s)).map((c) => {
    const i = c.charCodeAt(0)
    if (i >= 97 && i <= 122) return [...min][i - 97]
    if (i >= 65 && i <= 90) return [...mai][i - 65]
    return c
}).join('')
const faixa = (base) => Array.from({ length: 26 }, (_, i) => String.fromCodePoint(base + i)).join('')
const cesar = (s, n) => s.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + n + 26) % 26 + b) })
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' }
const DESMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
const NATO = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey Xray Yankee Zulu'.split(' ')
const contar = (l) => l.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())
const ranking = (m, n = 10) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k}: ${v}`).join('\n') || falha('Nada para contar.')
const hex = (s) => [...Buffer.from(s, 'utf8')].map((b) => b.toString(16).padStart(2, '0')).join(' ')
const zalgo = (s, m) => letras(s).map((c) => c === ' ' ? c : c + m).join('')
const F = 'como vai voce'

const T = (n, d, f, ex = 'O rato roeu a roupa do rei') => [n, d, ex, f]

module.exports = criar('etapa1', [
    T('maiusculo', 'TUDO EM MAIÚSCULAS', (s) => s.toUpperCase()),
    T('minusculo', 'tudo em minúsculas', (s) => s.toLowerCase()),
    T('capitalizar', 'Primeira letra de cada palavra maiúscula', (s) => s.replace(/\p{L}+/gu, cap)),
    T('frasear', 'Maiúscula só no início das frases', (s) => s.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_, a, b) => a + b.toUpperCase())),
    T('inverter', 'Texto de trás para frente', (s) => letras(s).reverse().join('')),
    T('inverterpalavras', 'Inverte a ordem das palavras', (s) => s.split(/\s+/).reverse().join(' ')),
    T('inverterletras', 'Inverte as letras de cada palavra', (s) => s.replace(/\p{L}+/gu, (w) => letras(w).reverse().join(''))),
    T('invertercaixa', 'Troca maiúsculas por minúsculas', (s) => letras(s).map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('')),
    T('alternado', 'aLtErNa maiúsculas', (s) => letras(s).map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join('')),
    T('aleatoriocaixa', 'Maiúsculas aleatórias', (s) => letras(s).map((c) => rnd(0, 1) ? c.toUpperCase() : c.toLowerCase()).join('')),
    T('semacento', 'Remove acentos', sem, 'ação e coração'),
    T('sempontuacao', 'Remove pontuação', (s) => s.replace(/\p{P}/gu, ''), 'Oi, tudo bem?!'),
    T('semespacos', 'Remove todos os espaços', (s) => s.replace(/\s+/g, '')),
    T('limparespacos', 'Remove espaços sobrando', (s) => s.replace(/[ \t]+/g, ' ').trim(), 'muito     espaço    aqui'),
    T('semvogais', 'Remove as vogais', (s) => s.replace(/[aeiouáéíóúâêôãõà]/gi, '')),
    T('semconsoantes', 'Deixa só vogais', (s) => s.replace(/[bcdfghjklmnpqrstvwxyzç]/gi, '')),
    T('semnumeros', 'Remove os números', (s) => s.replace(/\d/g, ''), 'casa 123 rua 45'),
    T('sonumeros', 'Extrai só os números', (s) => (s.match(/\d+/g) || falha('Sem números.')).join(' '), 'casa 123 rua 45'),
    T('soletras', 'Deixa só letras e espaços', (s) => s.replace(/[^\p{L}\s]/gu, ''), 'abc123 def!'),
    T('semrepetidas', 'Remove palavras repetidas', (s) => { const v = new Set(); return s.split(/\s+/).filter((w) => !v.has(chave(w)) && v.add(chave(w))).join(' ') }, 'sim sim não sim'),
    T('contar', 'Conta caracteres, palavras e linhas', (s) => `Caracteres: ${letras(s).length}\nPalavras: ${palavras(s).length}\nLinhas: ${s.split('\n').length}`),
    T('contarvogais', 'Conta as vogais', (s) => `Vogais: ${(sem(s).match(/[aeiou]/gi) || []).length}`),
    T('contarconsoantes', 'Conta as consoantes', (s) => `Consoantes: ${(sem(s).match(/[b-df-hj-np-tv-z]/gi) || []).length}`),
    T('contarpalavra', 'Conta quantas vezes a palavra aparece: palavra | texto', (s) => { const [p, ...t] = s.split('|'); if (!t.length) falha('Separe com |'); return `"${p.trim()}" aparece ${palavras(t.join('|')).filter((w) => chave(w) === chave(p.trim())).length} vez(es).` }, 'rei | o rei viu outro rei'),
    T('frequencia', 'Palavras mais usadas', (s) => ranking(contar(palavras(s).map((w) => w.toLowerCase()))), 'a casa e a rua e a praça'),
    T('frequencialetras', 'Letras mais usadas', (s) => ranking(contar(letras(chave(s).replace(/[^a-z]/g, ''))))),
    T('maiorpalavra', 'Mostra a maior palavra', (s) => palavras(s).sort((a, b) => b.length - a.length)[0] || falha('Sem palavras.')),
    T('menorpalavra', 'Mostra a menor palavra', (s) => palavras(s).sort((a, b) => a.length - b.length)[0] || falha('Sem palavras.')),
    T('tempoleitura', 'Estima o tempo de leitura', (s) => `Leitura: cerca de ${fmt(Math.max(1, palavras(s).length / 200 * 60), 0)} segundo(s).`),
    T('palindromo', 'Verifica se é palíndromo', (s) => { const k = chave(s).replace(/[^a-z0-9]/g, ''); return k && k === [...k].reverse().join('') ? '✅ É palíndromo!' : '❌ Não é palíndromo.' }, 'Ame a ema'),
    T('anagramas', 'Verifica se duas palavras são anagramas', (s) => { const [a, b] = itens(s, 2).map((x) => [...chave(x).replace(/[^a-z]/g, '')].sort().join('')); return a === b ? '✅ São anagramas.' : '❌ Não são anagramas.' }, 'roma, amor'),
    T('pangrama', 'Verifica se usa todas as letras', (s) => { const falta = [...'abcdefghijklmnopqrstuvwxyz'].filter((c) => !chave(s).includes(c)); return falta.length ? `Faltam: ${falta.join(' ')}` : '✅ É um pangrama!' }),
    T('embaralharletras', 'Embaralha as letras de cada palavra', (s) => s.replace(/\p{L}+/gu, (w) => mistura(letras(w)).join(''))),
    T('embaralharpalavras', 'Embaralha a ordem das palavras', (s) => mistura(s.split(/\s+/)).join(' ')),
    T('ordenarpalavras', 'Ordena as palavras', (s) => s.split(/\s+/).sort((a, b) => a.localeCompare(b, 'pt-BR')).join(' ')),
    T('ordenarletras', 'Ordena as letras', (s) => letras(s.replace(/\s/g, '')).sort((a, b) => a.localeCompare(b, 'pt-BR')).join('')),
    T('ordenarlinhas', 'Ordena as linhas (ou itens) de A a Z', (s) => itens(s, 2).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })).join('\n'), 'uva, banana, maçã'),
    T('ordenarreverso', 'Ordena itens de Z a A', (s) => itens(s, 2).sort((a, b) => b.localeCompare(a, 'pt-BR', { numeric: true })).join('\n'), 'uva, banana, maçã'),
    T('numerar', 'Numera os itens', (s) => itens(s).map((x, i) => `${i + 1}. ${x}`).join('\n'), 'pão, leite, café'),
    T('marcadores', 'Coloca marcadores nos itens', (s) => itens(s).map((x) => `• ${x}`).join('\n'), 'pão, leite, café'),
    T('checklist', 'Transforma em checklist', (s) => itens(s).map((x) => `⬜ ${x}`).join('\n'), 'pão, leite, café'),
    T('unirlinhas', 'Junta as linhas em uma só', (s) => linhas(s).join(' '), 'linha um\nlinha dois'),
    T('quebrarpalavras', 'Uma palavra por linha', (s) => s.split(/\s+/).join('\n')),
    T('unicos', 'Remove itens repetidos da lista', (s) => [...new Set(itens(s))].join('\n'), 'a, b, a, c'),
    T('repetidos', 'Mostra só os itens repetidos', (s) => [...contar(itens(s))].filter(([, n]) => n > 1).map(([k, n]) => `${k} (${n}x)`).join('\n') || 'Nenhum repetido.', 'a, b, a, c'),
    T('repetir', 'Repete o texto: vezes texto', (s) => { const [n, ...r] = s.split(' '); return Array(inteiro(num(n), 1, 20)).fill(r.join(' ').slice(0, 150) || falha('Falta o texto.')).join('\n') }, '3 bom dia'),
    T('cortar', 'Corta o texto em N caracteres: N texto', (s) => { const [n, ...r] = s.split(' '); return letras(r.join(' ')).slice(0, inteiro(num(n), 1, 3000)).join('') || falha('Falta o texto.') }, '5 abacaxi'),
    T('centralizar', 'Centraliza as linhas (fonte fixa)', (s) => { const l = linhas(s), m = Math.max(...l.map((x) => x.length)); return '```' + l.map((x) => ' '.repeat((m - x.length) >> 1) + x).join('\n') + '```' }, 'oi\nbom dia a todos'),
    T('substituir', 'Troca trechos: velho | novo | texto', (s) => { const [a, b, ...t] = s.split('|').map((x) => x.trim()); if (!a || !t.length) falha('Use: velho | novo | texto'); return t.join('|').split(a).join(b) }, 'gato | cão | o gato mia'),
    T('remover', 'Remove uma palavra: palavra | texto', (s) => { const [a, ...t] = s.split('|'); if (!t.length) falha('Separe com |'); return t.join('|').split(/\s+/).filter((w) => chave(w) !== chave(a.trim())).join(' ').trim() }, 'muito | é muito muito bom'),
    T('comparar2', 'Compara dois textos: a | b', (s) => { const [a, b] = s.split('|').map((x) => x.trim()); if (b === undefined) falha('Separe com |'); if (a === b) return '✅ Idênticos.'; let i = 0; while (a[i] === b[i]) i++; return `❌ Diferentes a partir do caractere ${i + 1}.` }, 'casa | casca'),
    T('sigla', 'Cria sigla com as iniciais', (s) => palavras(s).map((w) => w[0].toUpperCase()).join(''), 'Banco Nacional de Desenvolvimento'),
    T('iniciais', 'Iniciais com pontos', (s) => palavras(s).filter((w) => !/^(de|da|do|das|dos|e)$/i.test(w)).map((w) => w[0].toUpperCase() + '.').join(' '), 'João da Silva Santos'),
    T('acrostico', 'Monta um acróstico com a palavra', (s) => { const p = { a: 'Amizade', b: 'Bondade', c: 'Coragem', d: 'Dedicação', e: 'Esperança', f: 'Força', g: 'Gratidão', h: 'Harmonia', i: 'Inspiração', j: 'Justiça', k: 'Kindness', l: 'Lealdade', m: 'Motivação', n: 'Nobreza', o: 'Otimismo', p: 'Paz', q: 'Querer', r: 'Respeito', s: 'Sabedoria', t: 'Ternura', u: 'União', v: 'Vitória', w: 'Web', x: 'Xodó', y: 'Yin', z: 'Zelo' }; return letras(chave(s).replace(/[^a-z]/g, '')).slice(0, 20).map((c) => `*${c.toUpperCase()}* — ${p[c]}`).join('\n') }, 'MARIA'),
    T('soletrar', 'Soletra letra por letra', (s) => letras(s.toUpperCase()).join('-').replace(/- -/g, ' / '), 'paralelepípedo'),
    T('nato', 'Alfabeto fonético (Alfa, Bravo...)', (s) => letras(chave(s)).map((c) => c >= 'a' && c <= 'z' ? NATO[c.charCodeAt(0) - 97] : c).join(' '), 'brasil'),
    T('silabasep', 'Separa as vogais e consoantes', (s) => `Vogais: ${(s.match(/[aeiouáéíóúâêôãõà]/gi) || []).join(' ')}\nConsoantes: ${(s.match(/[bcdfghjklmnpqrstvwxyzç]/gi) || []).join(' ')}`, 'brasil'),
    T('pig', 'Língua do P', (s) => s.replace(/[aeiouáéíóúâêôãõ]+/gi, (v) => `${v}p${sem(v)}`), F),
    T('miguxes', 'Escrita "miguxa"', (s) => s.replace(/s\b/g, 'x').replace(/o\b/g, 'u').replace(/que/g, 'ki') + ' ^^', 'que dia lindos'),
    T('gago', 'Versão gaguejada', (s) => s.split(/\s+/).map((w) => `${w[0]}-${w}`).join(' '), F),
    T('uwu', 'Versão uwu', (s) => s.replace(/[rl]/g, 'w').replace(/[RL]/g, 'W') + ' uwu', 'quero almoçar'),
    T('morse', 'Texto para código Morse', (s) => chave(s).split(/\s+/).map((w) => letras(w).map((c) => MORSE[c]).filter(Boolean).join(' ')).join(' / '), 'sos ajuda'),
    T('demorse', 'Código Morse para texto', (s) => s.trim().split(/\s*\/\s*/).map((w) => w.split(/\s+/).map((c) => DESMORSE[c] || '?').join('')).join(' '), '... --- ...'),
    T('binario', 'Texto para binário', (s) => [...Buffer.from(s, 'utf8')].map((b) => b.toString(2).padStart(8, '0')).join(' '), 'oi'),
    T('debinario', 'Binário para texto', (s) => { const p = s.trim().split(/\s+/); if (!p.every((x) => /^[01]{1,8}$/.test(x))) falha('Só 0 e 1 em grupos de 8.'); return Buffer.from(p.map((x) => parseInt(x, 2))).toString('utf8') }, '01101111 01101001'),
    T('hexa', 'Texto para hexadecimal', hex, 'oi'),
    T('dehexa', 'Hexadecimal para texto', (s) => { const h = s.replace(/\s/g, ''); if (!/^([0-9a-f]{2})+$/i.test(h)) falha('Hexadecimal inválido.'); return Buffer.from(h, 'hex').toString('utf8') }, '6f 69'),
    T('base64', 'Codifica em Base64', (s) => Buffer.from(s).toString('base64'), 'bom dia'),
    T('debase64', 'Decodifica Base64', (s) => /^[A-Za-z0-9+/\s]+=*$/.test(s) ? Buffer.from(s, 'base64').toString('utf8') : falha('Base64 inválido.'), 'Ym9tIGRpYQ=='),
    T('urlcod', 'Codifica texto para URL', encodeURIComponent, 'café com pão'),
    T('urldec', 'Decodifica texto de URL', (s) => { try { return decodeURIComponent(s) } catch { falha('Texto de URL inválido.') } }, 'caf%C3%A9'),
    T('asciicod', 'Mostra os códigos dos caracteres', (s) => letras(s).map((c) => c.codePointAt(0)).join(' '), 'ABC'),
    T('deascii', 'Códigos para texto', (s) => s.trim().split(/[\s,]+/).map((n) => String.fromCodePoint(inteiro(num(n), 32, 0x10ffff))).join(''), '65 66 67'),
    T('rot13', 'Cifra ROT13', (s) => cesar(s, 13), 'segredo'),
    T('cesar', 'Cifra de César: passos texto', (s) => { const [n, ...r] = s.split(' '); return cesar(r.join(' ') || falha('Falta o texto.'), inteiro(num(n), 1, 25)) }, '3 segredo'),
    T('decesar', 'Decifra César: passos texto', (s) => { const [n, ...r] = s.split(' '); return cesar(r.join(' ') || falha('Falta o texto.'), -inteiro(num(n), 1, 25)) }, '3 vhjuhgr'),
    T('atbash', 'Cifra Atbash (A↔Z)', (s) => s.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(b + 25 - (c.charCodeAt(0) - b)) }), 'segredo'),
    T('leet', 'Escrita l33t', (s) => sem(s).replace(/[aeiost]/gi, (c) => ({ a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' })[c.toLowerCase()])),
    T('circulos', 'Letras em círculos', (s) => alfabeto(s, faixa(0x24d0), faixa(0x24b6))),
    T('quadrados', 'Letras em quadrados', (s) => alfabeto(s, faixa(0x1f130))),
    T('negativo', 'Letras em quadrados preenchidos', (s) => alfabeto(s, faixa(0x1f170))),
    T('largo', 'Letras largas (fullwidth)', (s) => alfabeto(s, faixa(0xff41), faixa(0xff21))),
    T('negrito2', 'Letras em negrito Unicode', (s) => alfabeto(s, faixa(0x1d41a), faixa(0x1d400))),
    T('gotico', 'Letras góticas', (s) => alfabeto(s, faixa(0x1d586), faixa(0x1d56c))),
    T('cursiva', 'Letras cursivas', (s) => alfabeto(s, faixa(0x1d4ea), faixa(0x1d4d0))),
    T('monoespaco', 'Letras monoespaçadas', (s) => alfabeto(s, faixa(0x1d68a), faixa(0x1d670))),
    T('espacado', 'T e x t o  espaçado', (s) => letras(s).join(' ')),
    T('invertido', 'Texto de cabeça para baixo', (s) => letras(sem(s).toLowerCase()).map((c) => ({ a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', m: 'ɯ', n: 'u', p: 'd', q: 'b', r: 'ɹ', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', y: 'ʎ', '?': '¿', '!': '¡', '.': '˙' })[c] || c).reverse().join('')),
    T('riscado', 'Texto riscado', (s) => zalgo(s, '\u0336')),
    T('sublinhado', 'Texto sublinhado', (s) => zalgo(s, '\u0332')),
    T('citacaotexto', 'Formata como citação do WhatsApp', (s) => juntaL(s, (l) => `> ${l}`), 'penso, logo existo'),
    T('emoletras', 'Letras em emoji', (s) => letras(chave(s)).map((c) => c >= 'a' && c <= 'z' ? String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 97) + '\u200b' : c === ' ' ? '   ' : c).join(''), 'oi gente'),
    T('palmas', 'Palmas 👏 entre as palavras', (s) => s.toUpperCase().split(/\s+/).join(' 👏 ')),
    T('titulo2', 'Formata como título em negrito', (s) => `📌 *${s.toUpperCase()}*`, 'aviso importante'),
    T('caixaalerta', 'Destaca o texto numa caixa', (s) => `╔${'═'.repeat(18)}╗\n${s}\n╚${'═'.repeat(18)}╝`, 'reunião hoje'),
    T('hashtag', 'Transforma palavras em hashtags', (s) => palavras(s).map((w) => '#' + cap(w)).join(' '), 'praia sol verão'),
    T('camelcase', 'Formato camelCase', (s) => palavras(sem(s)).map((w, i) => i ? cap(w) : w.toLowerCase()).join('') || falha('Sem palavras.'), 'meu nome de variavel'),
    T('snakecase', 'Formato snake_case', (s) => palavras(sem(s)).join('_').toLowerCase(), 'meu nome de variavel'),
    T('slug', 'Cria slug para link', (s) => palavras(sem(s)).join('-').toLowerCase(), 'Minha Página de Vendas'),
    T('extrairemails', 'Extrai e-mails de um texto', (s) => (s.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || falha('Nenhum e-mail encontrado.')).join('\n'), 'fale com ana@exemplo.com hoje'),
])
