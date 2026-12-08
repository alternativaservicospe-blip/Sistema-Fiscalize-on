# Fiscalize ON — especificação do produto (aditivo do usuário, 03/12/2026)

Referência para o desenvolvimento. Complementa o que já foi pedido (fiscal, gestão ao vivo, cadastro da empresa, gestor / gerente / autônomo). A análise do que já existe e o plano por fases estão em [PLANO-PRODUTO.md](PLANO-PRODUTO.md).

## 1. Objetivo
Plataforma universal de fiscalização: pública e municipal, ambiental, sanitária, obras e engenharia, estabelecimentos comerciais, contratos e serviços, inspeções patrimoniais, auditorias internas, segurança, controle de qualidade, vistorias técnicas, profissionais autônomos.
Núcleo compartilhado; cada organização configura os próprios processos, formulários, critérios, documentos e fluxos.

## 2. Perfis
- **Fiscal** — vê fiscalizações atribuídas e ordens de serviço, informações do local; aceita/inicia; preenche formulários e checklists; registra observações, irregularidades, fotos, vídeos, documentos, localização (quando autorizado); cria ocorrências; histórico autorizado; rascunho; envia para análise; acompanha devoluções e correções; agenda.
- **Gestor** — gerencia fiscais e usuários, departamentos e equipes; distribui fiscalizações; cria ordens de serviço; cadastra locais; cria modelos e checklists; prioridades e prazos; acompanha; aprova ou devolve; ocorrências e reincidências; relatórios e indicadores; documentos; mapa operacional; permissões dentro da organização. Só acessa organizações autorizadas.
- **Autônomo** — clientes, locais, serviços; cria fiscalizações e modelos próprios; agenda; evidências; relatórios e compartilhamento por link seguro; histórico; receitas, despesas e pagamentos; perfil profissional. Ambiente independente do organizacional.
- **Superadministrador** — organizações, usuários globais, planos e assinaturas (quando houver), módulos, limites, métricas gerais, configurações globais, logs e auditoria, suporte, suspender/reativar organizações. Não se confunde com o gestor.

## 3. Módulos
1. **Dashboard** por perfil (fiscal, gestor, autônomo, superadmin), com dados reais.
2. **Organizações** — nome, nome de exibição, CNPJ, segmento, endereço, telefone, e-mail, responsável, status, configurações. Vários departamentos, gestores, fiscais e equipes.
3. **Usuários, equipes e departamentos** — cadastro, edição, ativação, recuperação de senha, perfil, permissões, vínculos, histórico. **RBAC** por módulo, funcionalidade e operação.
4. **Locais** — estabelecimento, obra, empresa, propriedade, imóvel, equipamento, instalação, área pública, unidade. Campos: nome, categoria, responsável, documento, endereço completo, cidade, UF, CEP, coordenadas, fotos, observações, status. Histórico de fiscalizações, ocorrências, documentos e reincidências.
5. **Ordens de serviço** — número, solicitante, organização, local, tipo, descrição, prioridade, abertura, prazo, responsável, equipe, status, fiscalizações relacionadas (uma OS gera uma ou várias).
6. **Fiscalizações** — id, número, tipo, modelo, organização, local, OS, fiscal, equipe, prioridade, datas (criação, prevista, execução), prazo, status, observações, histórico. Criação manual ou a partir de OS.
7. **Construtor de modelos** (diferencial) — nome, descrição, categoria, etapas, perguntas, campos personalizados e obrigatórios, tipos de resposta, checklists, critérios de aprovação/reprovação, gravidade, exigir foto/documento/assinatura/observação, responsáveis pela análise, regras de conclusão. Campos: texto curto, texto longo, número, data, horário, sim/não, seleção única, múltipla, lista suspensa, monetário, endereço, upload, fotografia, assinatura, checklist, localização. **Versionamento**: fiscalizações antigas preservam a versão usada.
8. **Execução em campo** — identificação, local, responsável, procedimentos, formulários, checklists, evidências, ocorrências, observações, resultado, finalização e envio. Rascunho e salvamento automático.
9. **Evidências** — id, tipo, nome original, caminho, autor, data de envio e de captura, descrição, coordenadas, fiscalização e ocorrência relacionadas, hash. Fotos, vídeos, PDFs, documentos. Nada sobrescrito em silêncio; substituições preservam histórico.
10. **Ocorrências** — número, fiscalização, local, categoria, descrição, gravidade, responsável, registro, prazo, evidências, providências, status (aberta, em análise, aguardando providências, em correção, resolvida, reaberta, cancelada), histórico. Ciclo de vida próprio: encerrar a fiscalização não encerra a ocorrência.
11. **Reincidências** — por estabelecimento, endereço, equipamento, obra, cliente, organização, categoria: quantidade, pendentes, resolvidas, histórico, evolução. Não classificar automaticamente como reincidência jurídica (depende de regra configurada pela organização).
12. **Relatórios** — fiscalização, ocorrência, individual, equipe, período, categoria, gerencial, produtividade, reincidências. PDF, Excel, impressão, cabeçalho personalizado, fotos, documentos, numeração, fiscal, data/hora, assinaturas, versões. Dados reais.
13. **Agenda** — dia, semana, mês; agendar, reagendar, prazos, recorrência (mensal, trimestral, semestral, anual) sem duplicar ou alterar histórico; alertas; filtros por fiscal, equipe, organização; atrasadas.
14. **Planejamento e distribuição** — manual ou por equipe, considerando disponibilidade, especialidade, carga, prioridade, região, prazo. Recomendação automática fica para depois.
15. **Mapa operacional** — locais, fiscalizações, ocorrências, filtros por região e fiscal, endereços, proximidade; preparar integração com mapas e rotas. **Não inventar coordenadas.**
16. **Notificações e comentários** — atribuição, alteração, prazo próximo, atraso, enviada para análise, aprovada, devolvida, nova ocorrência, ocorrência atualizada, correção solicitada. Comentários com histórico.
17. **Ambiente do autônomo** — clientes, locais, serviços, agenda, fiscalizações, formulários, evidências, relatórios, documentos, financeiro (receitas, despesas, pagamentos), histórico; links seguros com validade e controle de acesso.
18. **IA** (módulo independente) — rascunho de relatórios, resumo de ocorrências, sugestão de categorias, informações ausentes, organizar documentos, tendências, consulta autorizada, sugestão de distribuição, padrões. Só assistência: não aplica penalidade, não aprova, não decide. O sistema funciona sem ela.

## 4. Regras de negócio obrigatórias
1. Identidade única por usuário. 2. Acesso por perfil e permissão. 3. Fiscal só acessa o autorizado. 4. Gestor só administra organizações autorizadas. 5. Isolamento entre organizações no backend e no banco. 6. Autônomo com ambiente individual. 7. Toda fiscalização com id único. 8. Concluídas não mudam em silêncio. 9. Alterações importantes geram auditoria. 10. Evidências ligadas à origem. 11. Campos obrigatórios validados. 12. Em análise não se edita livremente. 13. Devolução exige justificativa. 14. Aprovação registra usuário, data e hora. 15. Encerrar ocorrência registra a resolução. 16. Exclusões respeitam dependências e retenção. 17. Ações críticas exigem permissão específica. 18. Relatórios preservam versões. 19. Reabertura exige justificativa e gera histórico. 20. Cancelamento exige justificativa e autorização. 21. Fusos horários respeitados. 22. Localização só quando necessária e autorizada. 23. Fotos e coordenadas são evidência complementar, não prova absoluta.

## 5. Fluxos
- **Fiscalização:** gestor cria → modelo → local → prioridade e prazo → atribui fiscal/equipe → fiscal recebe → aceita → inicia → formulários → evidências → ocorrências → envia para análise → gestor aprova ou devolve com justificativa → resultado e histórico.
- **Ocorrência:** fiscal identifica → registra → categoria e gravidade → descrição e evidências → gestor analisa → providências → prazo → nova vistoria ou comprovação → resolvida ou pendente.
- **Autônomo:** cliente → local → serviço → agenda → vistoria → formulário → evidências → relatório → compartilha com o cliente → histórico.

## 6. Status das fiscalizações (máquina de estados)
Rascunho, Pendente, Atribuída, Aceita, Em andamento, Aguardando análise, Em correção, Aprovada, Reprovada, Concluída, Cancelada. Transições validadas por perfil, permissão e condições.

## 7. Banco de dados (entidades iniciais)
organizations, users, user_profiles, roles, permissions, departments, teams, team_members, inspectors, clients, locations, inspection_types, inspection_templates, template_fields, work_orders, inspections, inspection_assignments, inspection_responses, occurrences, evidence_files, reports, report_versions, schedules, notifications, comments, audit_logs, service_catalog, financial_transactions.
UUIDs, integridade referencial, índices, migrações, autenticação separada do perfil, isolamento por organização, arquivos fora das tabelas, versionamento de formulários, histórico de alterações.

## 8. Arquitetura sugerida
React + TypeScript; Next.js se couber; NestJS ou equivalente; PostgreSQL; Prisma; Tailwind; arquivos locais organizados; PDF e Excel; testes unitários e de integração. Monólito modular. **Não trocar a stack existente sem justificativa técnica.**

## 9. Experiência
Responsiva, simples, profissional, rápida; computador, tablet e celular. Campo: botões acessíveis, etapas, poucos campos por tela, progresso, salvamento automático, prévia de evidências, confirmação antes de concluir. Preparar PWA, offline e sincronização.

## 10. Segurança
Autenticação segura, RBAC, rotas protegidas, validação no backend, hash de senha, sessões, isolamento por organização, validação de arquivos, proteção de documentos, auditoria, tratamento de erros, backup. Toda autorização validada no backend.

## 11. Organização do código
Módulos: auth, organizations, users, inspectors, teams, locations, inspections, templates, occurrences, evidence, reports, schedules, notifications, analytics, audit, autonomous, administration. Separar componentes, páginas, serviços, regras, controladores, entidades, repositórios, validações, testes. Sem arquivos gigantes nem duplicação.

## 12. Roadmap
1. Fundação: análise, arquitetura, banco, autenticação, perfis, permissões.
2. Estrutura organizacional: organizações, usuários, fiscais, equipes, departamentos.
3. Base operacional: locais, tipos, modelos, formulários dinâmicos.
4. Fiscalizações: OS, criação, distribuição, acompanhamento.
5. Execução: campo, formulários, checklists, evidências, salvamento automático.
6. Ocorrências: registro, acompanhamento, providências, reincidências.
7. Gestão documental: relatórios, PDF, Excel, aprovações, histórico.
8. Operação: agenda, calendário, mapa, notificações.
9. Inteligência: dashboards, indicadores, produtividade, análises.
10. Autônomo: clientes, serviços, financeiro, relatórios compartilháveis.
11. Evolução: PWA, offline, sincronização, integrações, IA.

## 13. Instruções para quem desenvolve
Antes: analisar estrutura, tecnologias, funcionalidades e banco existentes; problemas estruturais; dependências; apresentar plano e arquivos afetados.
Durante: não reescrever sem necessidade; preservar o que funciona; sem dados fictícios no lugar de funcionalidade real; sem botões sem ação nem formulários ilustrativos; integrar frontend, backend e banco; validar entradas; regras no backend; testes; documentar decisões.
Ao fim de cada fase: funcionalidades, arquivos criados e modificados, mudanças no banco, regras, testes, problemas, pendências, próximos passos.

## 14. Diretriz final
Produto profissional, não um CRUD. Mesmo sistema para segmentos diferentes, cada organização configurando modelos, formulários, processos, equipes, permissões e critérios. Estabilidade, segurança, organização, escalabilidade, funcionalidade real. Executar por etapas, cada módulo integrado antes do próximo.
