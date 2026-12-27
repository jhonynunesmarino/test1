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

## 3.1 — Confiabilidade e análise
- Validação de backups JSON antes da substituição dos dados, com relatório de erros, conflitos, avisos, partidas aceitas e registros ignorados.
- Detecção de registros inválidos, datas e métricas não numéricas, IDs duplicados e IDs já presentes no histórico local; normalização de valores fora dos limites.
- Filtros de histórico por intervalo mínimo/máximo de kills e dano, mantendo busca, modo, resultado e datas.
- Ordenação por data, kills, dano e resultado.
- Comparação da semana atual com a anterior e do mês atual com o anterior, exibindo diferenças absolutas e percentuais para partidas, kills médias, dano médio e Top 10.
- Exportação CSV do histórico filtrado e ordenado, com cabeçalho UTF-8 e separador compatível com planilhas em português.
- Autotestes acessíveis pela interface para migração de partidas antigas, estatísticas, filtros por intervalo e ordenação; resultado passa/falha exibido na tela.
- Versão interna de dados atualizada para 4, preservando a chave `painelFreeFire_v2` e a migração dos registros legados.

## 3.2 — Experiência de treino
- Modelos de rotina editáveis: criar, editar, excluir e aplicar sequências de exercícios ao checklist diário.
- Histórico de sessões do cronômetro com data, duração e observações; registro automático ao concluir ou registro manual de uma sessão parcial.
- Lembretes configuráveis por dia da semana, com opção de adiar o aviso por 15 minutos.
- Gráficos por período para dano médio, kills médias e percentual de Top 10, além da evolução de kills e comparações semanais/mensais existentes.
- Navegação da barra lateral por teclado (setas, Home e End), link para pular ao conteúdo, indicação da página atual e regiões de anúncio para leitores de tela.
- Mantida a compatibilidade com `painelFreeFire_v2`; os dados existentes da 3.1 são migrados e os novos campos de rotina/sessões são adicionados sem apagar partidas, metas ou configurações.
- Versão interna do esquema de dados atualizada para 5; exportação/importação JSON passa a transportar rotinas e sessões.
