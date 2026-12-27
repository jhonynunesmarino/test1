# Changelog — Painel Free Fire

## 1.0 — MVP inicial
- Painel em arquivo único HTML/CSS/JavaScript.
- Tema escuro, layout responsivo, controles de sensibilidade, DPI, presets e HUD.
- Checklist de treino, registro de partidas e persistência local.

## 2.0 — Painel de desempenho
- Dashboard com partidas, kills médias, dano médio e Top 10.
- Histórico editável de partidas e gráfico de evolução de kills.
- Metas semanais, cronômetro e backup JSON.

## 3.0 — Personalização e análise por modo
- Tema claro/escuro, favoritos, metas diárias e lembrete.
- Busca e filtros por modo, resultado e datas.
- Estatísticas por modo e melhorias de acessibilidade.
- Migração compatível com `painelFreeFire_v2`.

## 3.1 — Confiabilidade e análise
- Validação de importação com relatório de conflitos e registros ignorados.
- Filtros por intervalo de kills/dano e ordenação do histórico.
- Comparação semanal e mensal.
- Exportação CSV e autotestes de migração, estatísticas e filtros.

## 3.2 — Experiência de treino
- Rotinas editáveis com aplicação ao checklist.
- Histórico de sessões do cronômetro com duração e observações.
- Lembretes por dias da semana e adiamento de aviso.
- Gráficos de dano, kills médias e Top 10 por período.
- Melhorias de navegação por teclado e suporte a leitores de tela.

## 3.3 — Portabilidade e backup local
- Backup automático versionado no próprio navegador, com retenção das 5 cópias mais recentes e data/hora.
- Criação manual de backup local e listagem das versões disponíveis.
- Restauração assistida de qualquer versão guardada, com validação, relatório comparando partidas, rotinas, sessões e tamanho antes da substituição.
- Salvamento automático da versão atual antes de restaurar outra cópia.
- Alertas quando os dados locais ultrapassarem 750 KB ou quando não houver backup JSON exportado / o último tiver 30 dias ou mais.
- Registro da data da última exportação JSON e atalho para exportar uma cópia externa.
- Preparação PWA no HTML único: metadados mobile, cor de tema, ícone SVG embutido e manifesto de dados.
- Instruções na interface para adicionar à tela inicial em Android, iOS e desktop.
- Mantida a chave `painelFreeFire_v2`, os campos da versão 3.2 e a importação/exportação JSON; backups locais ficam em chaves separadas no armazenamento do navegador.
- Sincronização externa deliberadamente fora do escopo; nenhum dado é enviado a serviços externos.
- Limitação PWA: instalação/offline confiável exige HTTPS, manifesto como arquivo servível e service worker em arquivo separado.
