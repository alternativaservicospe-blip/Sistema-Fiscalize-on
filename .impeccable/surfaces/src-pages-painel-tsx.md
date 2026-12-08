---
version: 1
slug: "src-pages-painel-tsx"
primary_target: "src/pages/Painel.tsx"
related_targets: []
---

# Painel (central de operação) — surface brief

Scope: app shell + Painel de hoje, e as telas de trabalho que herdam o mesmo mundo (Vistorias, Agenda, Fiscais, Locais, Ocorrências, Relatórios, Campo). Mode: Operate.

Audience and job: o gestor, na mesa do escritório, de dia, acompanha quem fez check-in onde, a que horas e o que atrasou. O fiscal, em pé no local, faz check-in e vistoria pelo celular (rota /campo).

Content: dados de demonstração até a API do sistema integrado chegar; tudo rotulado como demonstração na interface.

Critique reference (code-led build): `.impeccable/mocks/decision/assigned.png`.

Unresolved: campos reais do checklist, regras de raio/GPS, papéis e permissões, marca definitiva.

## Direction contract

THESIS: O sistema é a etiqueta que prova a vistoria: presença picotada no tempo. Recusa o painel SaaS cinza de cartões de indicador sobre um mapa de pinos.

OWN-WORLD: Trilho de navegação amarelo-etiqueta com tinta preta; fundo branco frio de papel de etiqueta; contêineres com fio preto de 1px e canto de 6px; Archivo (semi-condensada, pesada nos títulos) e Azeret Mono para horas, distâncias e códigos; a tira de 12 meses picotada (furo preto = feita, anel = pendente, célula vermelha = vencida); verde, laranja, vermelho e azul só como situação; cidade em maquete branca.

STORY: O gestor entende o dia de relance, confia no check-in porque hora e distância estão carimbadas, e abre a vistoria para agir sobre a pendência.

FIRST VIEWPORT: 1440×900. Trilho amarelo à esquerda (marca, 7 itens, ativo = pílula preta). Barra superior: busca, data, chave 2D/3D, usuário. Título "Painel de hoje". À esquerda a maquete 3D com locais e fiscais; à direita quatro números e o feed de check-ins; abaixo, em toda a largura, "Vistorias do dia" com a coluna "Últimos 12 meses". Ação primária "Nova vistoria" na barra superior.

SIGNATURE: o picote. Um check-in novo fura a célula em dois passos secos; a chave 2D/3D deita e levanta a maquete.

FORM: Etiqueta de vistoria picotada, posição 4 de 7 na lista; seed:cb0f6f3e05a63117.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
