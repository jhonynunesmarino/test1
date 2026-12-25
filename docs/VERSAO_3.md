# BOT DIVERSÃO 3.0.0 — o que mudou

## 1. Adicionado
**Inicialização:** logo ASCII, animação, versão, ✓/✗ de cada sistema, comandos, funcionalidades, horário e status do WhatsApp.
A tela "SISTEMA ONLINE" só aparece quando o WhatsApp confirma a conexão. `"animacao": false` na configuração desliga a animação.

**Menus:** 9 categorias + Ajuda, visual único, subcategorias e navegação. Depois do `#menu`, responder só o número (1–10) abre a categoria (vale 3 minutos, só para quem pediu).

## 2. Comandos novos
### Jogos de sala (`#jogo` abre · `#jogo entrar` · `#jogo iniciar` · `#jogo fechar`)
| Comando | Jogadores | Como se joga |
|---|---|---|
| `#velha` | 1–2 | digite 1 a 9. Solo é contra o bot |
| `#memoria` | 1–4 | digite duas casas: `3 11` |
| `#corrida` | 1–8 | cada um digita o corredor, 1 a 5. Sem moedas |
| `#maratona` | 1–8 | 5 perguntas, digite A–D |
| `#anagrama` | 1–8 | 5 palavras embaralhadas; `pular` troca |
| `#impostor` | 3–10 | palavra no privado; vote digitando o número do suspeito |

### Diversão
- `#pptls <pedra|papel|tesoura|lagarto|spock>` — contra o bot.
- `#detetive` abre um caso, `#pista` revela mais, `#acusar <nome>` (1 tentativa por pessoa; o caso dura 15 min).
- `#historia` começa, `#historia <trecho>` continua, `#historia fim` encerra, `#historia nova` troca. Fica salva.

### Perfil e social
`#cartao` · `#estatisticas` · `#historico` (partidas registradas a partir desta versão) · `#titulos` / `#titulo <nome>` ·
`#rankgeral` · `#abraco` `#tocaaqui` `#aplaudir` `#parabenizar` (marcando alguém).
Pontos do ranking geral: vitória 3, empate 1, acerto de quiz/adivinhe/caso 1, cada nível do RPG 5.

### RPG
- `#npcs`, `#falar <npc>`, `#entregar <npc>`: 6 NPCs com pedidos de materiais; cada um renova em 20 h.
- **Geleira Eterna** (nível 40): 4 monstros + chefe Titã do Gelo; masmorra **Fortaleza Gelada** (nível 42).
- 3 materiais e 6 equipamentos novos.
- Técnica de nível 45 para 11 classes (o Ladino ficou com as 10 que já tinha).
- 4 eventos de exploração e 4 conquistas. Entregas contam a partir de agora.

### Atalhos de menu
`#diversao`, `#admin`, `#10`.

## 3. Modificado
- `#menu 1..10` mudou de ordem: 1 Diversão, 2 Minijogos, 3 RPG, 4 Dados, 5 Rankings, 6 Perfil, 7 Mídia, 8 Administração, 9 Utilidades, 10 Ajuda. Antes o 1 era o RPG.
- `index.js` e `connect.js`: tela nova (a lógica de reconexão é a mesma).
- `#grupo` conhece os comandos novos e ganhou a categoria `perfil`.
- Quem chega ao nível 40 passa a caçar por padrão na Geleira (a área mais avançada liberada).
- O equilíbrio da Geleira e das técnicas de nível 45 não foi simulado; ajuste nos JSON se ficar fácil ou difícil demais.

## 4. Onde está cada módulo
| Sistema | Local |
|---|---|
| Terminal / conexão | `src/ui/terminal.js`, `index.js`, `connect.js` |
| Menus | `src/lib/menus.js` (conteúdo), `src/ui/whatsapp.js` (visual), `src/commands/utilidades/menu.js` |
| Jogos novos | `src/lib/minijogos/jogos-novos.js`, `src/commands/minijogos/jogos.js` |
| Detetive e história | `src/commands/brincadeiras/novas.js`, `src/data/detetive.json` |
| Perfil e social | `src/commands/perfil/social.js`, `src/lib/titulos.js` |
| NPCs | `src/commands/rpg/npcs.js`, `src/data/npcs.json` |
| Conteúdo RPG | `src/data/*.json`, gerado por `tools/expansao-v3.js` |

**Para adicionar algo:** crie o comando em `src/commands/<categoria>/`, coloque-o em um menu em `src/lib/menus.js`
e na lista de `src/lib/grupos.js`, depois rode `npm test` (ele acusa comando fora do menu).

## 5. Dependências
Nenhuma nova. Node 20 ou mais, `ffmpeg` para mídia e os pacotes do `package.json`.

## 6. Instalar e atualizar (Termux)
**Antes de tudo, faça o backup** (com o bot parado; ajuste o caminho se sua pasta tiver outro nome):
```bash
cp -r ~/bot-rpg-diversao ~/bot-backup-2.2
```

**Opção A — pelas partes (recomendada para atualizar):** não trazem sua configuração, `dados/` nem `database/`.
Instale as cinco, na ordem:
```bash
cd ~
for n in 01 02 03 04 05; do unzip -o /sdcard/Download/BOT_DIVERSAO_PARTE_$n.zip; done
cd bot-rpg-diversao && npm install && npm start
```
No meio do caminho os menus podem citar comandos que ainda não chegaram. Use o bot só depois da 05.
As partes substituem arquivos: se você editou algo em `src/`, copie sua edição do backup depois.

**Opção B — completo:** extraia em uma pasta nova e copie do backup `dados/`, `database/` e `configurações/`.
O ZIP completo traz a configuração que você enviou (com seu número e Pix): não repasse.
```bash
mkdir -p ~/novo && cd ~/novo && unzip /sdcard/Download/BOT_DIVERSAO_COMPLETO.zip
cp -r ~/bot-backup-2.2/dados ~/bot-backup-2.2/database ~/bot-backup-2.2/configurações bot-rpg-diversao/
cd bot-rpg-diversao && npm install && npm start
```

## 7. Voltar à versão anterior
```bash
cd ~ && mv bot-rpg-diversao bot-3.0 && cp -r bot-backup-2.2 bot-rpg-diversao
```
Para manter o progresso feito na 3.0, copie `bot-3.0/dados` para a pasta restaurada. Quem já estiver na Geleira
ou tiver itens novos terá conteúdo que a 2.2 não conhece; nesse caso use os `dados/` do backup.

## 8. Testes realizados
- `npm test` em Linux, Node 22, sem WhatsApp e sem internet: **1005 ok, 4 falhas**.
- As 4 falhas já aconteciam no projeto original, antes de qualquer mudança:
  - `numerodono é o placeholder`: esperado, sua configuração tem seu número real.
  - 3 testes de bloqueio de busca adulta: `src/data/pesquisa-bloqueio.json` só lista rastreadores de IP.
    **Hoje a pesquisa não recusa termos nem sites adultos.** Não alterei esse arquivo.
- Inicialização e conexão: `index.js` real com um Baileys **simulado** (cai, abre, cai, reconecta), com e sem terminal interativo.
- **Não testado:** WhatsApp de verdade, pareamento, botões no aparelho, Termux/Android. Teste isso primeiro.
- O teste de menus foi atualizado para a nova numeração.
