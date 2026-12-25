> **Nota (versão RPG & Diversão):** este guia descreve a infraestrutura da base original e continua válido.
> O RPG e os minijogos já estão implementados: regras em `src/lib/rpg/` e `src/lib/minijogos/`, comandos finos em
> `src/commands/<área>/`, conteúdo em `src/data/*.json`. Leia `README.md`, `COMANDOS.md` e `RELATORIO.md`.
> O jogador é sempre identificado por `ctx.senderId`. Rode `npm test` antes de entregar qualquer mudança.

# GUIA PARA IA — como esta base funciona e como estendê-la

Você (IA) vai criar um bot de **RPG para WhatsApp** a partir desta base. Leia tudo
antes de escrever código. A base já foi testada; **não reescreva a infraestrutura**,
apenas adicione comandos, libs e dados.

## 1. Ambiente (restrições reais)

- Roda no **Termux (Android)** com `npm start`. **Sem PM2, sem Docker, sem banco externo.**
- Node >= 20, CommonJS (`require`), sem TypeScript, sem build.
- **Não use módulos nativos** (sharp, canvas, sqlite3, better-sqlite3…): não compilam bem no Termux.
  Use JSON (`src/lib/store.js`). Para imagem/áudio/vídeo use `ffmpeg` via `child_process.spawn`
  (já instalado com `pkg install ffmpeg`).
- O npm novo **bloqueia scripts de instalação** (postinstall). Evite dependências que dependam deles.
- Baileys: use o pacote `@itsliaaa/baileys` (fork; exporta `makeWASocket`, `downloadMediaMessage`…).
  **Nunca** importe `@whiskeysockets/baileys`.
- Fuso: `America/Sao_Paulo`. Idioma de tudo que o usuário lê: **português do Brasil**.
- O bot **ignora mensagens enviadas por ele mesmo** (`fromMe`). Para testar, mande de outro número.

## 2. Fluxo de uma mensagem

```
WhatsApp → connect.js (messages.upsert) → handler.js → src/commands/index.js (acha o comando)
                                                   → comando.run(sock, msg, ctx)
```

`handler.js` faz, nesta ordem: ignora `fromMe`/status → extrai o texto (inclui legenda e
clique de botão) → separa `command`/`args` pelo prefixo → busca dados do grupo **só se
houver comando** (cache de 5 s) → calcula `isDono/isAdmin/isBotAdmin` → AntiLink →
executa o comando dentro de try/catch (erro vira "❌ Ocorreu um erro…", o bot não cai).

## 3. Formato de um comando

Um arquivo `.js` em `src/commands/<categoria>/` exporta **um objeto ou uma LISTA de objetos**.
A pasta vira a categoria (aparece em `#menu`). Arquivos que começam com `_` ou `.` são ignorados.

```js
module.exports = {
    name: 'atacar',                 // obrigatório (minúsculo, sem espaço)
    aliases: ['atk'],               // opcional
    description: 'Ataca um monstro',// aparece no menu
    // travas opcionais, conferidas ANTES de run():
    // ownerOnly: true  adminOnly: true  groupOnly: true  botAdmin: true
    run: async (sock, msg, ctx) => { /* obrigatório */ }
}
```

Nomes/aliases repetidos: o carregador imprime `⚠️ Conflito` e o `npm test` falha. Escolha nomes únicos.

### O `ctx` que todo comando recebe

| Campo | Significado |
|---|---|
| `reply(texto)` | responde citando a mensagem |
| `args` / `text` | argumentos (array) / argumentos juntos em uma string |
| `command`, `prefix`, `body` | comando digitado, prefixo (`#`), texto completo |
| `from` | JID do chat (grupo ou privado) — use em `sock.sendMessage(from, …)` |
| `sender` | JID completo de quem enviou (use em `mentions`) |
| **`senderId`** | **só dígitos do remetente — USE ISTO COMO CHAVE DE JOGADOR** |
| `pushname` | nome do WhatsApp da pessoa |
| `isGroup`, `isAdmin`, `isDono`, `isDonoOuAdmin`, `isBotAdmin` | permissões |
| `participants`, `groupMetadata` | dados do grupo (vazios no privado) |
| `msg`, `sock` | mensagem crua e socket do Baileys |

## 4. Enviar mensagens (Baileys)

```js
await reply('texto')
await sock.sendMessage(from, { text: '@' + senderId, mentions: [sender] })
await sock.sendMessage(from, { image: { url: 'https://…' } , caption: 'legenda' }, { quoted: msg })
await sock.sendMessage(from, { image: bufferOuArquivo, caption: '…' })
await sock.sendMessage(from, { sticker: bufferWebp })
await sock.sendMessage(from, { audio: buffer, mimetype: 'audio/ogg; codecs=opus', ptt: true })
await sock.sendMessage(from, { delete: msg.key })                    // apagar (bot precisa ser admin)
await sock.groupParticipantsUpdate(from, [sender], 'remove')         // remover do grupo
```

**Botões** (máx. 3): `src/utils/interactive.js` → `enviarBotoes(sock, from, { text, footer, buttons:[{text,id}], quoted: msg })`.
O `id` do botão vira um comando (`id:'ficha'` → o bot recebe `#ficha`). Se o botão falhar, cai
automaticamente para texto numerado. Veja `src/commands/testebotao.js`.

## 5. Guardar dados (banco JSON)

```js
const { criarStore } = require('../../lib/store')
const db = criarStore('meu-arquivo', { itens: {} })  // cria/carrega dados/meu-arquivo.json
db.data.itens[senderId] = { ... }                    // altera em memória
db.salvar()                                          // grava em até 300 ms, em lote
```

- Gravação **atômica** (escreve `.tmp` e renomeia) e também grava ao encerrar o processo.
- Chaves novas do `padrao` são adicionadas a arquivos antigos (migração simples ao evoluir o esquema).
- Exemplo completo: `src/lib/jogador.js` + `src/commands/rpg/basico.js`.

### Armadilhas que já causaram bug

1. **Chave do jogador = `senderId`**, nunca `sender`: o mesmo usuário pode chegar como
   `5544…@s.whatsapp.net` ou `1234…@lid`.
2. **Concorrência:** o Node é single-thread, mas dois comandos do mesmo jogador podem
   intercalar em cada `await`. Faça **verificar + alterar + salvar de forma síncrona**, antes
   de qualquer `await` (ex.: checar cooldown e já gravar o novo cooldown, depois responder).
3. **Nunca** confie no texto do usuário para executar código (`eval`, `Function`). Valide números
   (`Number.isInteger`, limites) antes de mexer em moedas/itens. Impeça valores negativos.
4. Comandos que dependem de grupo devem usar `groupOnly: true`; de admin, `adminOnly: true`.
5. Evite mensagens em massa: o WhatsApp pode banir o número. Para mensagens automáticas use
   `src/lib/rate-limit.js` (`RateLimiter`).
6. Rotinas por horário (eventos, regeneração de energia) vão em `src/services/boot.js`,
   lembrando que `aoConectar` roda de novo a cada reconexão (limpe timers em `aoDesconectar`).

## 6. Utilidades prontas (`src/lib/`)

- `util.js`: `sortear(lista)`, `embaralhar(lista)`, `normalizar(texto)` (sem acento, para comparar),
  `soDigitos`, `numeroDe`, `alvoDaMensagem(msg)` (quem foi marcado/respondido), `textoCitado`,
  `parseDuracao("10m")`, `formatarDuracao(ms)`.
- `tempo.js`: helpers de horário. `http.js`: axios com timeout de 15 s. `rate-limit.js`: `RateLimiter`.

## 7. Como organizar o RPG (recomendado, não obrigatório)

- **Comandos finos, regras em libs puras.** Comando só lê `ctx`, chama uma função de `src/lib/rpg-*.js`
  e responde. Regras (dano, xp, drop) em funções sem `sock`/`msg` ⇒ fáceis de testar.
- **Conteúdo em JSON** (`src/data/monstros.json`, `itens.json`, `classes.json`, `missoes.json`):
  balanceamento sem mexer em código.
- **Estado de combate/missão no banco**, nunca em variáveis soltas (o bot reinicia).
- Uma pasta por área: `src/commands/rpg/` (personagem), `combate/`, `economia/`, `inventario/`, `admin-rpg/`.
- Comandos de dono para manutenção: dar item/moedas, resetar jogador, backup (`ownerOnly: true`).

## 8. Regras de entrega (como você deve responder)

1. **Código completo e executável**, arquivo por arquivo, com caminho. **Sem** "..." nem trechos faltando.
2. **Comentários em português explicando o porquê** (o dono aprende lendo os comentários).
3. Construa **em etapas progressivas**, mas entregue sempre o projeto **unificado e funcionando**.
4. **Não altere** `connect.js`, `handler.js`, `store.js` sem necessidade; se alterar, explique o motivo.
5. Para cada recurso novo, **adicione testes em `tests/`** (registre a suíte em `tests/run.js`) e
   garanta `npm test` com **0 falhas** antes de entregar.
6. Atualize `README.md` (lista de comandos) e `package.json` (só se realmente precisar de dependência;
   justifique, e prefira JS puro).
7. Entregue o projeto como `.zip` (sem `node_modules`, sem `database/`, sem `dados/*.json`).
8. Nunca coloque chaves, tokens ou números pessoais no código. O dono fica em `configurações/configurações.json`.

## 9. Checklist antes de entregar

- [ ] `npm test` → `0 falhas`
- [ ] nenhum nome/alias de comando repetido
- [ ] nada de módulo nativo novo; nada de `@whiskeysockets/baileys`
- [ ] chaves de jogador usam `senderId`; valores validados; cooldowns gravados antes de qualquer `await`
- [ ] `#menu` mostra os comandos novos (automático pela pasta/`description`)
- [ ] README atualizado
