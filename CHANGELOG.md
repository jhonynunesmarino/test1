# CHANGELOG — FF TIGER PANEL

## 4.0.0 — Redesign completo
- Nova identidade visual **FF TIGER PANEL**: tema preto/vermelho/branco, efeitos neon discretos, cards, navegação lateral e layout responsivo.
- Logotipo de tigre em SVG embutido, sem dependências de imagens externas.
- Dashboard reorganizado com estatísticas históricas e telemetria real disponível no navegador.
- Monitoramento de FPS da própria interface via `requestAnimationFrame` (não representa FPS do Free Fire).
- Exibição de núcleos lógicos, memória física estimada quando exposta, bateria quando suportada, resolução e plataforma.
- RAM livre exata e temperatura física são identificadas como indisponíveis; nenhuma métrica é simulada.
- Editor visual demonstrativo de HUD com arrastar/soltar, seleção de 2/3/4 dedos e persistência local das posições.
- Novo módulo de treino de mira com alvos, precisão e tempo médio de reação.
- Exercício de reflexo com medição local e simulador básico de movimentação em canvas, com teclado e controles.
- Diagnóstico de otimização com recomendações seguras, sem promessas de FPS ou encerramento de apps.
- Efeitos sonoros opcionais gerados localmente por WebAudio.
- Sensibilidade agora também permite salvar e aplicar até 20 perfis nomeados localmente; mantidos os presets e anotações de HUD, favoritos, metas, rotinas, checklist, cronômetro, lembretes, sessões, partidas, filtros, estatísticas, CSV, importação/exportação JSON e backups locais.
- Compatibilidade de armazenamento mantida com a chave `painelFreeFire_v2` e schema de dados legado (versão 5); novos campos de HUD são aditivos.
- Backup local versionado e restauração assistida da 3.3 permanecem disponíveis.
- Nenhuma conexão externa, modificação do Free Fire, injeção, bypass, aimbot ou manipulação de partidas.

## 3.3.0
- Backup local versionado, restauração assistida, alertas de integridade e preparação PWA no HTML único.

## 3.2.0
- Rotinas editáveis, histórico de sessões, lembretes por dia da semana, gráficos por período e melhorias de acessibilidade.

## 3.1.0
- Validação detalhada de importação, filtros avançados, ordenação, comparação de períodos, CSV e autotestes.

## 3.0.0
- Dashboard, sensibilidade, HUD, favoritos, metas, checklist, cronômetro, lembrete, partidas, filtros, estatísticas, tema e importação/exportação JSON.

## 2.0 / 1.0
- Versões iniciais do painel e estrutura de organização/treino.


## 4.1 — 27/12/2026
- Editor HUD: grade com snap, alinhamento, bloqueio individual, restauração e até 12 layouts nomeados.
- Mira e reflexo: quatro níveis de dificuldade; tamanho do alvo e janela de espera ajustados por nível.
- Histórico local: precisão por sessão, reação média, melhor precisão, média geral e melhor tempo de reflexo.
- Android: alvos de toque maiores, touch-action apropriado, layout responsivo e Pointer Events.
- Diagnóstico: separação entre medições reais da interface, estimativas do navegador e recursos não expostos (temperatura/RAM livre). FPS do jogo não é inferido.
- Compatibilidade: chave painelFreeFire_v2 e schema principal v5 mantidos; campos novos são aditivos.
- Segurança: painel independente, sem integração invasiva com o jogo.


## 5.0.0 — Premium coach & PWA
- Onboarding por aparelho, dedos, estilo e nível com recomendação inicial.
- Gerador heurístico de sensibilidade, explicação por parâmetro, aplicar, copiar e salvar perfil.
- Coach semanal baseado em registros reais, com recomendações e progresso local.
- Insights de tendências, pontos de atenção e comparações somente com amostra suficiente.
- Presets HUD 2–5 dedos e preservação do editor 4.1.
- Programas guiados integrados às tarefas e checklist existentes.
- PWA com manifest.webmanifest, service-worker.js e ícones SVG externos; requer HTTPS.
- Área Premium com benchmark do proprietário, sem alegações independentes de superioridade.
- Compatibilidade: chave painelFreeFire_v2 mantida; schema v6 aditivo e funções 4.1 preservadas.
- Segurança: sem modificação, injeção, bypass, aimbot, wallhack, capa automática ou anti-ban.
