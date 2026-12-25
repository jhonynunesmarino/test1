// ETAPA 2 — 100 comandos de matemática e conversões
const { criar, falha, fmt, num, nums, inteiro } = require('./_base')

const n1 = (s) => nums(s)[0]
const n2 = (s) => nums(s, 2)
const n3 = (s) => nums(s, 3)
const pos = (x) => x > 0 ? x : falha('O valor precisa ser maior que zero.')
const nneg = (x) => x >= 0 ? x : falha('O valor não pode ser negativo.')
const div = (a, b) => b !== 0 ? a / b : falha('Não dá para dividir por zero.')
const soma = (l) => l.reduce((a, b) => a + b, 0)
const media = (l) => soma(l) / l.length
const ord = (l) => [...l].sort((a, b) => a - b)
const mediana = (l) => { const o = ord(l), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2 }
const variancia = (l) => media(l.map((x) => (x - media(l)) ** 2))
const mdc = (a, b) => b ? mdc(b, a % b) : Math.abs(a)
const int = (s, max = 1e12, min = 1) => inteiro(n1(s), min, max)
const primo = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }
const divisores = (n) => { const l = []; for (let i = 1; i * i <= n; i++) if (n % i === 0) { l.push(i); if (i !== n / i) l.push(n / i) } return ord(l) }
const fatores = (n) => { const l = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { l.push(p); n /= p } if (n > 1) l.push(n); return l }
const ROM = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
const romano = (n) => ROM.reduce((r, [v, s]) => { while (n >= v) { r += s; n -= v } return r }, '')
const base = (s, de, para) => { const t = s.trim().toLowerCase(); const dig = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, de); if (!t || t.length > 40 || [...t].some((c) => !dig.includes(c))) falha(`Número inválido na base ${de}.`); return [...t].reduce((a, c) => a * BigInt(de) + BigInt(dig.indexOf(c)), 0n).toString(para).toUpperCase() }

const M = (n, d, ex, f) => [n, d, ex, f]
// conversão de unidade: valor × fator (+ deslocamento)
const C = (nome, de, para, f, ex = '10') => [nome, `Converte ${de} para ${para}`, ex, (s) => `${fmt(n1(s))} ${de} = *${fmt(f(n1(s)), 6)} ${para}*`]

module.exports = criar('etapa2', [
    M('somar', 'Soma vários números', '2 3 4,5', (s) => `Soma: ${fmt(soma(nums(s, 2)))}`),
    M('subtrair', 'Subtrai do primeiro os demais', '10 3 2', (s) => { const [a, ...r] = n2(s); return `Resultado: ${fmt(a - soma(r))}` }),
    M('multiplicar', 'Multiplica vários números', '2 3 4', (s) => `Produto: ${fmt(n2(s).reduce((a, b) => a * b))}`),
    M('dividir', 'Divide o primeiro pelo segundo', '10 4', (s) => { const [a, b] = n2(s); return `Resultado: ${fmt(div(a, b))}` }),
    M('resto', 'Resto da divisão', '17 5', (s) => { const [a, b] = n2(s); div(a, b); return `Resto: ${fmt(a % b)}` }),
    M('quociente', 'Quociente inteiro e resto', '17 5', (s) => { const [a, b] = n2(s); return `Quociente ${fmt(Math.trunc(div(a, b)))}, resto ${fmt(a % b)}` }),
    M('potencia', 'Base elevada ao expoente', '2 10', (s) => { const [a, b] = n2(s); return `${fmt(a)}^${fmt(b)} = ${fmt(a ** b)}` }),
    M('quadrado', 'Número ao quadrado', '12', (s) => `Quadrado: ${fmt(n1(s) ** 2)}`),
    M('cubo', 'Número ao cubo', '3', (s) => `Cubo: ${fmt(n1(s) ** 3)}`),
    M('raiz', 'Raiz quadrada', '144', (s) => `Raiz: ${fmt(Math.sqrt(nneg(n1(s))), 8)}`),
    M('raizcubica', 'Raiz cúbica', '27', (s) => `Raiz cúbica: ${fmt(Math.cbrt(n1(s)), 8)}`),
    M('raizn', 'Raiz de índice n: valor n', '32 5', (s) => { const [a, n] = n2(s); return `Raiz: ${fmt(nneg(a) ** (1 / pos(n)), 8)}` }),
    M('logaritmo', 'Logaritmo: valor base', '8 2', (s) => { const [a, b] = n2(s); if (b === 1) falha('Base não pode ser 1.'); return `log = ${fmt(Math.log(pos(a)) / Math.log(pos(b)), 8)}` }),
    M('lognatural', 'Logaritmo natural', '10', (s) => `ln = ${fmt(Math.log(pos(n1(s))), 8)}`),
    M('log10', 'Logaritmo base 10', '1000', (s) => `log10 = ${fmt(Math.log10(pos(n1(s))), 8)}`),
    M('exponencial', 'e elevado a x', '1', (s) => `e^x = ${fmt(Math.exp(n1(s)), 8)}`),
    M('absoluto', 'Valor absoluto', '-7', (s) => `|x| = ${fmt(Math.abs(n1(s)))}`),
    M('inversomult', 'Inverso (1/x)', '8', (s) => `1/x = ${fmt(div(1, n1(s)), 8)}`),
    M('arredondar', 'Arredonda: número casas', '3,14159 2', (s) => { const [a, c] = n2(s); return `≈ ${a.toFixed(inteiro(c, 0, 10)).replace('.', ',')}` }),
    M('teto', 'Arredonda para cima', '4,2', (s) => `Teto: ${fmt(Math.ceil(n1(s)))}`),
    M('piso', 'Arredonda para baixo', '4,8', (s) => `Piso: ${fmt(Math.floor(n1(s)))}`),
    M('media', 'Média aritmética', '7 8 9', (s) => `Média: ${fmt(media(nums(s)))}`),
    M('mediana', 'Mediana', '1 9 3 7', (s) => `Mediana: ${fmt(mediana(nums(s)))}`),
    M('moda', 'Valor que mais se repete', '1 2 2 3', (s) => { const m = new Map(); for (const x of nums(s)) m.set(x, (m.get(x) || 0) + 1); const t = Math.max(...m.values()); return t < 2 ? 'Não há moda.' : `Moda: ${[...m].filter(([, v]) => v === t).map(([k]) => fmt(k)).join(', ')} (${t}x)` }),
    M('variancia', 'Variância populacional', '2 4 4 6', (s) => `Variância: ${fmt(variancia(nums(s, 2)))}`),
    M('desviopadrao', 'Desvio padrão populacional', '2 4 4 6', (s) => `Desvio padrão: ${fmt(Math.sqrt(variancia(nums(s, 2))))}`),
    M('mediaponderada', 'Pares nota peso', '8 2 6 1', (s) => { const l = n2(s); if (l.length % 2) falha('Use pares: nota peso.'); let a = 0, p = 0; for (let i = 0; i < l.length; i += 2) { a += l[i] * l[i + 1]; p += l[i + 1] } return `Média ponderada: ${fmt(div(a, p))}` }),
    M('mediageometrica', 'Média geométrica', '2 8', (s) => `Média geométrica: ${fmt(nums(s, 2).map(pos).reduce((a, b) => a * b) ** (1 / nums(s).length))}`),
    M('mediaharmonica', 'Média harmônica', '60 40', (s) => { const l = nums(s, 2).map(pos); return `Média harmônica: ${fmt(l.length / soma(l.map((x) => 1 / x)))}` }),
    M('maximo', 'Maior número', '4 9 2', (s) => `Maior: ${fmt(Math.max(...nums(s)))}`),
    M('minimo', 'Menor número', '4 9 2', (s) => `Menor: ${fmt(Math.min(...nums(s)))}`),
    M('amplitude', 'Diferença entre maior e menor', '4 9 2', (s) => { const l = nums(s, 2); return `Amplitude: ${fmt(Math.max(...l) - Math.min(...l))}` }),
    M('crescente', 'Ordena números', '5 1 3', (s) => ord(nums(s, 2)).map((x) => fmt(x)).join(' < ')),
    M('decrescente', 'Ordena do maior ao menor', '5 1 3', (s) => ord(nums(s, 2)).reverse().map((x) => fmt(x)).join(' > ')),
    M('porcento', 'Quanto é X% de Y', '15 200', (s) => { const [p, v] = n2(s); return `${fmt(p)}% de ${fmt(v)} = ${fmt(v * p / 100)}` }),
    M('quantoporcento', 'X é quantos % de Y', '30 200', (s) => { const [a, b] = n2(s); return `${fmt(div(a * 100, b))}%` }),
    M('aumentar', 'Aplica aumento: valor %', '200 10', (s) => { const [v, p] = n2(s); return `Novo valor: ${fmt(v * (1 + p / 100))}` }),
    M('reduzir', 'Aplica redução: valor %', '200 10', (s) => { const [v, p] = n2(s); return `Novo valor: ${fmt(v * (1 - p / 100))}` }),
    M('variacao', 'Variação % entre dois valores', '80 100', (s) => { const [a, b] = n2(s); return `Variação: ${fmt(div((b - a) * 100, Math.abs(a)), 2)}%` }),
    M('regra3', 'Regra de três: A está p/ B assim como C p/ X', '2 10 6', (s) => { const [a, b, c] = n3(s); return `X = ${fmt(div(b * c, a))}` }),
    M('regra3inv', 'Regra de três inversa', '4 6 8', (s) => { const [a, b, c] = n3(s); return `X = ${fmt(div(a * b, c))}` }),
    M('fatorial', 'Fatorial (até 500)', '10', (s) => { let r = 1n; for (let i = 2; i <= int(s, 500, 0); i++) r *= BigInt(i); return `${int(s, 500, 0)}! = ${r}` }),
    M('fibonacci', 'N primeiros de Fibonacci (até 80)', '10', (s) => { let a = 0n, b = 1n; const l = []; for (let i = int(s, 80); i > 0; i--) { l.push(a); [a, b] = [b, a + b] } return l.join(', ') }),
    M('primo', 'É número primo?', '97', (s) => primo(int(s)) ? '✅ É primo.' : '❌ Não é primo.'),
    M('primos', 'Primos até N (máx. 2000)', '50', (s) => { const l = []; for (let i = 2; i <= int(s, 2000, 2); i++) if (primo(i)) l.push(i); return l.join(', ') }),
    M('proximoprimo', 'Próximo primo depois de N', '100', (s) => { let n = int(s) + 1; while (!primo(n)) n++; return `Próximo primo: ${n}` }),
    M('fatorar', 'Fatores primos', '360', (s) => `Fatores: ${fatores(int(s, 1e12, 2)).join(' × ')}`),
    M('divisores', 'Lista os divisores', '36', (s) => divisores(int(s)).join(', ')),
    M('perfeito', 'É número perfeito?', '28', (s) => { const n = int(s); return soma(divisores(n)) === 2 * n ? '✅ É perfeito.' : '❌ Não é perfeito.' }),
    M('mdc', 'Máximo divisor comum', '48 18', (s) => `MDC: ${n2(s).map((x) => inteiro(x, 1, 1e9)).reduce(mdc)}`),
    M('mmc', 'Mínimo múltiplo comum', '4 6', (s) => `MMC: ${fmt(n2(s).map((x) => inteiro(x, 1, 1e6)).reduce((a, b) => a / mdc(a, b) * b))}`),
    M('simplificar', 'Simplifica fração: num den', '18 24', (s) => { const [a, b] = n2(s).map((x) => inteiro(x, -1e9, 1e9)); if (!b) falha('Denominador zero.'); const d = mdc(a, b) * Math.sign(b); return `${a}/${b} = ${a / d}/${b / d}` }),
    M('tabuada', 'Tabuada de um número', '7', (s) => { const n = n1(s); return Array.from({ length: 10 }, (_, i) => `${fmt(n)} × ${i + 1} = ${fmt(n * (i + 1))}`).join('\n') }),
    M('sequencia', 'Progressão aritmética: início razão termos', '2 3 8', (s) => { const [a, r, n] = n3(s); return Array.from({ length: inteiro(n, 1, 100) }, (_, i) => fmt(a + r * i)).join(', ') }),
    M('pg', 'Progressão geométrica: início razão termos', '1 2 8', (s) => { const [a, r, n] = n3(s); return Array.from({ length: inteiro(n, 1, 50) }, (_, i) => fmt(a * r ** i)).join(', ') }),
    M('equacao1', 'Resolve ax + b = 0: a b', '2 -8', (s) => { const [a, b] = n2(s); return `x = ${fmt(div(-b, a))}` }),
    M('bhaskara', 'Resolve ax² + bx + c = 0: a b c', '1 -5 6', (s) => { const [a, b, c] = n3(s); if (!a) falha('"a" não pode ser zero.'); const d = b * b - 4 * a * c; if (d < 0) return `Δ = ${fmt(d)}: sem raízes reais.`; return `Δ = ${fmt(d)}\nx1 = ${fmt((-b + Math.sqrt(d)) / (2 * a))}\nx2 = ${fmt((-b - Math.sqrt(d)) / (2 * a))}` }),
    M('hipotenusa', 'Hipotenusa dos catetos', '3 4', (s) => `Hipotenusa: ${fmt(Math.hypot(...n2(s).slice(0, 2).map(pos)))}`),
    M('areacirculo', 'Área do círculo pelo raio', '5', (s) => `Área: ${fmt(Math.PI * pos(n1(s)) ** 2)}`),
    M('circunferencia', 'Comprimento pelo raio', '5', (s) => `Comprimento: ${fmt(2 * Math.PI * pos(n1(s)))}`),
    M('arearetangulo', 'Área: base altura', '4 6', (s) => { const [a, b] = n2(s).map(pos); return `Área: ${fmt(a * b)} | Perímetro: ${fmt(2 * (a + b))}` }),
    M('areatriangulo', 'Área: base altura', '4 6', (s) => { const [a, b] = n2(s).map(pos); return `Área: ${fmt(a * b / 2)}` }),
    M('heron', 'Área do triângulo pelos 3 lados', '3 4 5', (s) => { const [a, b, c] = n3(s).map(pos); const p = (a + b + c) / 2, q = p * (p - a) * (p - b) * (p - c); return q > 0 ? `Área: ${fmt(Math.sqrt(q))}` : falha('Esses lados não formam um triângulo.') }),
    M('areatrapezio', 'Área: base maior, menor, altura', '8 4 5', (s) => { const [a, b, h] = n3(s).map(pos); return `Área: ${fmt((a + b) * h / 2)}` }),
    M('volumecubo', 'Volume do cubo pela aresta', '3', (s) => `Volume: ${fmt(pos(n1(s)) ** 3)}`),
    M('volumeesfera', 'Volume da esfera pelo raio', '3', (s) => `Volume: ${fmt(4 / 3 * Math.PI * pos(n1(s)) ** 3)}`),
    M('volumecilindro', 'Volume: raio altura', '2 10', (s) => { const [r, h] = n2(s).map(pos); return `Volume: ${fmt(Math.PI * r * r * h)}` }),
    M('volumecaixa', 'Volume em cm → litros: c l a', '50 30 40', (s) => { const [a, b, c] = n3(s).map(pos); return `Volume: ${fmt(a * b * c)} cm³ = ${fmt(a * b * c / 1000)} L` }),
    M('distancia', 'Distância entre pontos: x1 y1 x2 y2', '0 0 3 4', (s) => { const [a, b, c, d] = nums(s, 4); return `Distância: ${fmt(Math.hypot(c - a, d - b))}` }),
    M('seno', 'Seno (graus)', '30', (s) => `sen = ${fmt(Math.sin(n1(s) * Math.PI / 180), 6)}`),
    M('cosseno', 'Cosseno (graus)', '60', (s) => `cos = ${fmt(Math.cos(n1(s) * Math.PI / 180), 6)}`),
    M('tangente', 'Tangente (graus)', '45', (s) => { const g = n1(s); if (Math.abs(g % 180) === 90) falha('Tangente indefinida.'); return `tg = ${fmt(Math.tan(g * Math.PI / 180), 6)}` }),
    M('romano', 'Número para romano (1 a 3999)', '2026', (s) => romano(int(s, 3999))),
    M('deromano', 'Romano para número', 'MMXXVI', (s) => { let r = s.trim().toUpperCase(), n = 0; for (const [v, x] of ROM) while (r.startsWith(x)) { n += v; r = r.slice(x.length) } return r || !n || romano(n) !== s.trim().toUpperCase() ? falha('Número romano inválido.') : `${n}` }),
    M('decbin', 'Decimal para binário', '42', (s) => base(s, 10, 2)),
    M('bindec', 'Binário para decimal', '101010', (s) => base(s, 2, 10)),
    M('dechex', 'Decimal para hexadecimal', '255', (s) => base(s, 10, 16)),
    M('hexdec', 'Hexadecimal para decimal', 'FF', (s) => base(s, 16, 10)),
    M('decoct', 'Decimal para octal', '64', (s) => base(s, 10, 8)),
    C('kmmi', 'km', 'milhas', (x) => x / 1.609344),
    C('mikm', 'milhas', 'km', (x) => x * 1.609344),
    C('mpes', 'metros', 'pés', (x) => x / 0.3048),
    C('pesm', 'pés', 'metros', (x) => x * 0.3048),
    C('cmpol', 'cm', 'polegadas', (x) => x / 2.54),
    C('polcm', 'polegadas', 'cm', (x) => x * 2.54),
    C('kglb', 'kg', 'libras', (x) => x / 0.45359237),
    C('lbkg', 'libras', 'kg', (x) => x * 0.45359237),
    C('goz', 'gramas', 'onças', (x) => x / 28.349523125),
    C('ltgal', 'litros', 'galões (EUA)', (x) => x / 3.785411784),
    C('cf', '°C', '°F', (x) => x * 9 / 5 + 32),
    C('fahrenheit', '°F', '°C', (x) => (x - 32) * 5 / 9),
    C('ck', '°C', 'K', (x) => x + 273.15),
    C('kmhms', 'km/h', 'm/s', (x) => x / 3.6),
    C('mskmh', 'm/s', 'km/h', (x) => x * 3.6),
    C('knkmh', 'nós', 'km/h', (x) => x * 1.852),
    C('hectare', 'hectares', 'm²', (x) => x * 10000),
    C('alqueire', 'alqueires paulistas', 'hectares', (x) => x * 2.42),
    C('gbmb', 'GB', 'MB', (x) => x * 1024),
    M('octdec', 'Octal para decimal', '100', (s) => base(s, 8, 10)),
    M('somadigitos', 'Soma os dígitos de um número', '98765', (s) => /^\d{1,100}$/.test(s.trim()) ? `Soma dos dígitos: ${[...s.trim()].reduce((a, d) => a + Number(d), 0)}` : falha('Digite só algarismos.')),
])
