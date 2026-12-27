# Changelog — Painel Free Fire

## 1.0 — MVP inicial
- Painel em arquivo único HTML/CSS/JavaScript.
- Tema escuro com identidade visual laranja e layout responsivo.
- Controles de sensibilidade: geral, Red Dot, 2x, 4x, AWM e olhadinha.
- Campo de DPI e presets baixa, média e alta.
- Cópia da configuração de sensibilidade.
- Registro de HUD: tamanho/posição do botão de tiro, estilo de jogo e anotações.
- Checklist de treino diário.
- Registro de partidas com kills médias e percentual de Top 10.
- Persistência local usando `localStorage`.

## 2.0 — Painel de desempenho
- Dashboard com indicadores de partidas, kills médias, dano médio e Top 10.
- Histórico de partidas com cadastro, edição e exclusão.
- Registro de dano individual por partida.
- Gráfico simples de evolução de kills.
- Metas semanais de kills, partidas, dano e Top 10.
- Cronômetro de treino com iniciar, pausar e reiniciar.
- Exportação e importação de backup em JSON.
- Organização do JavaScript por responsabilidades dentro do mesmo HTML.
- Mantida a persistência local.

## 3.0 — Personalização e análise por modo
- Tema claro/escuro com preferência persistida.
- Área de personagem e pet favoritos, ambos com anotações.
- Metas diárias além das metas semanais.
- Lembrete de treino com horário configurável e aviso dentro do painel.
- Busca textual e filtros por modo, resultado e período no histórico.
- Registro de modo por partida: BR, Contra Squad e Lone Wolf.
- Estatísticas separadas por modo de jogo.
- Melhorias de acessibilidade: foco visível, contraste reforçado, rótulos associados e alvos de toque maiores.
- Migração compatível com dados 2.0: a chave `painelFreeFire_v2` e os campos existentes são preservados; partidas antigas sem modo são classificadas como BR.
- Backup JSON passa a incluir os novos campos da versão 3.0.
