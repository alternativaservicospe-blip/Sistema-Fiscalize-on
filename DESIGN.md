---
name: Fiscalize ON
description: Central de fiscalização em que cada vistoria é uma etiqueta picotada, tinta preta sobre amarelo.
colors:
  tag: "#ffd60a"
  tag-press: "oklch(0.83 0.172 95)"
  tag-soft: "oklch(0.955 0.075 98)"
  ink: "oklch(0.21 0.008 95)"
  ink-2: "oklch(0.41 0.01 95)"
  ink-3: "oklch(0.53 0.01 95)"
  on-ink: "#ffffff"
  ground: "oklch(0.985 0.003 250)"
  surface: "#ffffff"
  sunken: "oklch(0.962 0.004 250)"
  line: "oklch(0.875 0.008 250)"
  line-soft: "oklch(0.93 0.005 250)"
  ok: "oklch(0.5 0.14 150)"
  ok-soft: "oklch(0.95 0.045 150)"
  warn: "oklch(0.6 0.165 52)"
  warn-ink: "oklch(0.47 0.14 50)"
  warn-soft: "oklch(0.955 0.04 65)"
  bad: "oklch(0.53 0.2 27)"
  bad-soft: "oklch(0.955 0.028 25)"
  maquete-chao: "#dfe0db"
  maquete-quadra: "#ecece8"
  maquete-parque: "#e3e8de"
  maquete-predio: "#f9f9f6"
  maquete-rio: "#a9bcc8"
  maquete-arvore: "#d3d9cd"
typography:
  display:
    fontFamily: "'Archivo Variable', 'Archivo', system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.015em"
    fontVariation: "'wdth' 88"
  headline:
    fontFamily: "'Archivo Variable', 'Archivo', system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 90"
  title:
    fontFamily: "'Archivo Variable', 'Archivo', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.45
  body:
    fontFamily: "'Archivo Variable', 'Archivo', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
    fontVariation: "'wdth' 96"
  numeral:
    fontFamily: "'Archivo Variable', 'Archivo', system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 86"
  label:
    fontFamily: "'Archivo Variable', 'Archivo', system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 750
    letterSpacing: "0.03em"
    fontVariation: "'wdth' 88"
  mono:
    fontFamily: "'Azeret Mono Variable', 'Azeret Mono', ui-monospace, monospace"
    fontSize: "0.93em"
    fontWeight: 500
    letterSpacing: "-0.01em"
    fontFeature: "'tnum'"
rounded:
  inner: "4px"
  radius: "6px"
  pill: "99px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
  rail: "208px"
  top: "60px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    height: "36px"
    padding: "0 14px"
  button-hover:
    backgroundColor: "{colors.tag-soft}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.radius}"
    height: "36px"
    padding: "0 14px"
  button-tag:
    backgroundColor: "{colors.tag}"
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    height: "36px"
    padding: "0 14px"
  button-tag-hover:
    backgroundColor: "{colors.tag-press}"
  button-sm:
    height: "30px"
    padding: "0 10px"
  button-big:
    height: "56px"
    width: "100%"
  seg:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.radius}"
    padding: "2px"
  seg-item-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.tag}"
    rounded: "{rounded.inner}"
    height: "30px"
    padding: "0 12px"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    height: "36px"
    padding: "0 10px"
  nav-item:
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    height: "40px"
    padding: "0 12px"
  nav-item-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.tag}"
  pill:
    typography: "{typography.label}"
    rounded: "{rounded.inner}"
    height: "22px"
    padding: "0 9px"
  pill-concluida:
    backgroundColor: "{colors.ok}"
    textColor: "#fff"
  pill-andamento:
    backgroundColor: "{colors.tag}"
    textColor: "{colors.ink}"
  pill-atrasada:
    backgroundColor: "{colors.bad}"
    textColor: "#fff"
  pill-agendada:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
  pill-pendencia:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn-ink}"
  sheet:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.radius}"
  punch:
    backgroundColor: "{colors.tag}"
    textColor: "{colors.ink}"
    rounded: "5px"
    height: "32px"
  punch-cell-vencida:
    backgroundColor: "{colors.bad}"
    textColor: "#fff"
---

# Design System: Fiscalize ON

## Overview

**Creative North Star: "Etiqueta de Vistoria"**

O sistema é a etiqueta amarela que o fiscal fura com o alicate para provar que esteve no local. Tudo deriva desse objeto: papel amarelo-etiqueta, tinta preta, furo redondo. A navegação é uma faixa inteira de etiqueta; o conteúdo é papel branco frio com contêineres contornados por um fio preto de 1px; a presença ao longo do ano aparece como uma tira de doze células picotadas. É um produto de operação: denso, tabular, lido de relance por quem acompanha o dia da mesa do escritório, e reduzido a uma mão e poucos toques no modo campo.

A hierarquia vem da tinta, não da sombra. Superfícies são planas; o que separa uma coisa da outra é o fio preto, o fio cinza interno e a inversão preto/amarelo para o que está ativo. As cores de situação (verde, laranja, vermelho) existem apenas para dizer o estado de uma vistoria, sempre acompanhadas de ícone e texto. Horas, distâncias e códigos saem em fonte monoespaçada, porque são a prova. A cidade aparece como maquete branca: quem carrega cor nela são só os locais e os fiscais.

**Key Characteristics:**
- Trilho amarelo (`tag`) com tinta preta; item ativo é uma pílula preta com texto amarelo.
- Contêiner único: fundo branco, fio preto de 1px, canto de 6px, sem sombra.
- A tira picotada de 12 meses é a assinatura e se repete em toda lista de vistorias.
- Archivo com eixo de largura (mais condensada quanto maior o texto) e Azeret Mono para dados de prova.
- Situação sempre com ícone + texto + cor; nunca só cor.
- Movimento seco e curto: o picote entra em dois passos, sem amortecimento.

## Colors

Três tintas (amarelo, preto, branco) fazem a interface inteira; verde, laranja e vermelho entram só como situação; a maquete tem uma paleta própria, quase sem croma.

### Primary
- **Amarelo Etiqueta** (`tag`): o papel da etiqueta. Trilho de navegação, cabeçalho de gaveta, de diálogo e do celular, tira picotada, pílula "em andamento", botão de check-in, seleção de texto e marcador de local na maquete. Sempre com texto ou fio em `ink`.
- **Amarelo Pressionado** (`tag-press`): hover do botão amarelo e o preenchimento progressivo do botão de segurar-para-confirmar.
- **Amarelo Lavado** (`tag-soft`): hover de botão neutro e de item de chave; linha de tabela selecionada (e, a 55% de opacidade, linha sob o cursor).

### Neutral
- **Tinta** (`ink`): texto principal, todo fio estrutural de 1px, botão primário, estado ativo (fundo preto com texto `tag`), furo feito, barras de gráfico.
- **Tinta 2** (`ink-2`): texto secundário, legendas, códigos, rótulos de eixo.
- **Tinta 3** (`ink-3`): placeholder, borda da pílula neutra, etapas inativas, pontos apagados.
- **Sobre Tinta** (`on-ink`): texto sobre fundo `ink` quando não é amarelo (botão primário, tooltip, faixa concluída da agenda).
- **Papel** (`ground`): fundo da página e da barra superior.
- **Superfície** (`surface`): fundo de contêineres, campos, botões neutros e furos vazios.
- **Rebaixado** (`sunken`): cabeçalho de tabela, cabeçalho da agenda, fundo de mini-mapas e de imagem ausente.
- **Fio** (`line`) e **Fio Suave** (`line-soft`): divisórias internas. `line` separa seções; `line-soft` separa linhas de tabela e de lista.

### Tertiary
Cores de situação. Só carregam significado.
- **Verde Conforme** (`ok`, `ok-soft`): concluída, resolvida, item conforme.
- **Laranja Pendência** (`warn`, `warn-ink`, `warn-soft`): pendência, gravidade média, ocorrência aberta. Fundo `warn-soft`, borda `warn`, texto `warn-ink`.
- **Vermelho Vencido** (`bad`, `bad-soft`): atrasada, fora do raio, gravidade alta, item não conforme, célula vencida na tira, linha do "agora" na agenda. `bad-soft` é o fundo da linha de check-in fora do raio.

### Maquete
Paleta da cidade em 3D e do mapa plano (objeto `CORES` em `src/three/city.ts`): `maquete-chao`, `maquete-quadra`, `maquete-parque`, `maquete-predio`, `maquete-rio`, `maquete-arvore`. Todas claras e quase sem croma; o rio é o único tom frio. Os marcadores de local usam amarelo, preto, verde e vermelho com os mesmos papéis da interface.

### Named Rules
**A Regra da Tinta.** Estrutura se desenha com `ink` a 1px. Cinza (`line`, `line-soft`) é só para divisória dentro de um contêiner; a borda externa é sempre preta.

**A Regra da Inversão.** O que está ativo ou selecionado vira preto com texto amarelo: item do trilho, opção da chave, mês corrente na tira, avatar, contador. Sobre um fundo já preto ativo, o contador inverte de novo (amarelo com texto preto).

**A Regra da Situação.** Verde, laranja e vermelho aparecem apenas onde há um estado a comunicar, e sempre com ícone e rótulo escrito.

## Typography

**Display Font:** Archivo Variable (com Archivo, system-ui, sans-serif)
**Body Font:** Archivo Variable, mesma família
**Label/Mono Font:** Azeret Mono Variable (com Azeret Mono, ui-monospace, monospace)

**Character:** Uma única grotesca de largura variável, que fica mais estreita e mais pesada conforme cresce, como o texto impresso de uma etiqueta; ao lado dela, uma monoespaçada com algarismos tabulares para tudo o que é carimbo: hora, distância, código.

### Hierarchy
- **Display** (800, 30px, 1.1, `wdth` 88, -0.015em): título da página, um por tela. 25px abaixo de 880px.
- **Headline** (750, 19px, 1.2, `wdth` 90, -0.01em): título de seção e de contêiner. Sobe para 21px no cabeçalho da gaveta e 24px dentro do celular do modo campo.
- **Title** (700, 14px): subtítulo dentro de gaveta e de cartão.
- **Body** (400, 14px, 1.45, `wdth` 96): texto corrente e células de tabela (13.5px na tabela). Parágrafos de apoio limitados a 68ch. Ênfase em 650.
- **Numeral** (800, 28px, 1.05, `wdth` 86, -0.02em): os quatro números do painel.
- **Label** (750, 11.5px, 0.03em, `wdth` 88, caixa alta): exclusivo da pílula de situação, o carimbo. Os meses da tira usam a mesma voz, ainda mais condensada (9.5px, `wdth` 78).
- **Mono** (500, 0.93em, -0.01em, algarismos tabulares): horas, distâncias, códigos de local e de vistoria, valores de eixo e de gráfico. 600 quando é o dado principal da linha.

### Named Rules
**A Regra do Carimbo.** Hora, distância e código são sempre Azeret Mono com algarismos tabulares. Nome, título e frase nunca são.

**A Regra da Largura.** Quanto maior o texto, mais estreito o eixo `wdth` (corpo 96, navegação 92, título de seção 90, título de página 88, número 86, marca 84). Peso e largura fazem a hierarquia; não há troca de família.

## Layout

Casca em duas colunas: trilho fixo de 208px (`rail`) e área principal fluida. A barra superior é fixa, com 60px (`top`), e leva busca, data, chave 2D/3D (só no painel) e a ação primária "Nova vistoria". O conteúdo tem largura máxima de 1560px e margem de 24px.

O painel organiza maquete e coluna lateral em proporção 1.55 : 1 (lateral com mínimo de 320px), com a tabela do dia em largura total logo abaixo. A coluna lateral empilha os quatro números (uma única folha dividida por fios verticais, não quatro cartões) e o feed de check-ins. Listas com detalhe usam tabela + gaveta lateral de 440px.

A escala de espaço vai de 4 a 48px (`s1` a `s7`); o intervalo entre contêineres é 16px, entre seções 24px. A densidade é de ferramenta de trabalho: linha de tabela com 9px de respiro vertical, controles de 36px.

**Responsivo.**
- Abaixo de 1240px: painel e gráficos em uma coluna; a gaveta passa a sobrepor o conteúdo, presa à direita, com até 460px.
- Abaixo de 880px: o trilho vira barra inferior fixa com ícone sobre rótulo (itens de 50px de altura, mínimo de 66px de largura), a marca e a nota de demonstração somem, os quatro números passam a 2×2, a legenda e as etiquetas não selecionadas do mapa são ocultadas, colunas secundárias de tabela saem, a página ganha 96px de respiro inferior.

## Elevation & Depth

O sistema é plano. Profundidade é fio preto, tom rebaixado (`sunken`) e inversão de cor. Sombra só existe para o que realmente flutua sobre a página.

### Shadow Vocabulary
- **Pop** (`--shadow-pop`: `0 10px 30px -12px` de `ink` a 35% mais `0 2px 6px -2px` de `ink` a 20%): diálogo, gaveta quando sobreposta (abaixo de 1240px) e a moldura do celular no modo campo em desktop.

O fundo do diálogo é `ink` a 45%.

### Named Rules
**A Regra do Papel Plano.** Contêiner em repouso não tem sombra. Se está no fluxo da página, é o fio de 1px que o delimita.

## Shapes

Cantos discretos e furos redondos. O contêiner e os controles usam 6px (`radius`); o que vive dentro de um controle ou é pequeno (pílula de situação, opção da chave, faixa da agenda, etiqueta do mapa, miniatura de foto, tooltip) usa 4px. Círculo completo é reservado ao que representa furo, ponto ou pessoa: furo da tira, ponto de situação, parada do fiscal, avatar, contador.

Borda é sempre sólida de 1px em `ink`. Tracejado ou pontilhado significa "ainda não aconteceu": vistoria agendada, mês futuro, fiscal offline, imagem ausente, barra parcial. Grupos de valores (os quatro números, a prova de check-in, a tira) são uma única forma dividida por fios internos, nunca caixas separadas com espaço entre elas.

## Components

### Buttons
Firmes e planos, com fio preto.
- **Shape:** canto de 6px, fio de 1px em `ink`, 36px de altura, 14px de respiro lateral, peso 650.
- **Neutro:** fundo `surface`; hover `tag-soft`.
- **Primário:** fundo `ink`, texto `on-ink`. Uma ação primária por tela ("Nova vistoria", "Aprovar").
- **Etiqueta:** fundo `tag`; hover `tag-press`. É o botão do ato de campo (check-in).
- **Tamanhos:** pequeno (30px, 13px de texto) e grande (56px, largura total, 17px/750) para o modo campo.
- **Estados:** pressionado desce 1px; desabilitado a 45% de opacidade; foco com contorno de 2px em `ink` afastado 2px. Transição de fundo em 120ms.
- **Segurar para confirmar:** o botão grande de check-in preenche da esquerda para a direita em `tag-press` enquanto é pressionado.
- **Botão de ícone:** 30×30px, mesmo fio e canto.

### Chave segmentada
Contêiner com fio preto e 2px de respiro; opções de 30px com canto de 4px, peso 700. Selecionada: fundo `ink`, texto `tag`. Usada para 2D/3D e para filtros de situação, estes com contagem em mono.

### Pílula de situação
- **Style:** 22px de altura, canto de 4px, voz Label em caixa alta, com ícone de 12px à esquerda.
- **Variantes:** concluída/resolvida (fundo `ok`, texto branco); em andamento/tratativa (fundo `tag`, fio `ink`); atrasada/fora do raio/alta (fundo `bad`, texto branco); agendada/baixa/neutra (fundo `surface`, borda `ink-3`, texto `ink-2`); pendência/média/aberta (fundo `warn-soft`, borda `warn`, texto `warn-ink`).
- **Notas ao lado:** ressalvas como "fora do raio" ou "2 pendências" vão em texto de 12.5px ao lado da pílula, em `bad` ou `warn-ink`.

### Cards / Containers
- **Folha:** fundo `surface`, fio de 1px em `ink`, canto de 6px, sem sombra. Cabeçalho opcional com fio preto inferior.
- **Cabeçalho de destaque:** gaveta, diálogo e celular do modo campo abrem com uma faixa `tag` sobre fio preto.
- **Internal Padding:** 16px; linhas de lista com 9px × 16px.
- **Divisórias internas:** `line` entre seções, `line-soft` entre linhas, tracejado `line` entre itens de checklist.

### Tabela de dados
Cabeçalho fixo em `sunken` com fio preto inferior, 12.5px/700. Linhas de 13.5px separadas por `line-soft`; hover em `tag-soft` translúcido; selecionada em `tag-soft` cheio. O nome do local em 650 com o código em mono logo abaixo.

### Inputs / Fields
- **Style:** 36px de altura, fio de 1px em `ink`, canto de 6px, fundo `surface`. Rótulo acima em 13px/650.
- **Focus:** o contorno global de 2px em `ink`.
- **Busca:** mesmo campo, com ícone de 16px à esquerda, até 520px de largura.

### Navigation
Trilho `tag` com fio preto à direita. Marca no topo (ícone de etiqueta com furo e visto, nome em 21px/850, `wdth` 84). Itens de 40px, ícone de 20px + rótulo de 15px/650; hover escurece o amarelo com `ink` a 10%; ativo é pílula `ink` com texto `tag`. Contador em pílula preta com mono. No rodapé, o atalho "Modo campo" em caixa com fio preto e a nota de demonstração. Em telas estreitas, vira barra inferior (ver Layout).

### A tira picotada (assinatura)
Doze meses numa etiqueta amarela com fio preto, um ilhós à esquerda e uma célula de 26px por mês: sigla do mês em cima, furo de 9px embaixo.
- **Feita:** furo preenchido em `ink`.
- **Pendente:** anel preto com miolo `surface`.
- **Futura:** anel pontilhado, sem miolo.
- **Vencida:** a célula inteira vira `bad`, com anel branco.
- **Mês corrente:** a sigla inverte para `ink` com texto `tag`.
- **Compacta:** células de 15px, só os furos (7px), sem siglas.
- **O picote:** quando um check-in fura o mês corrente, o furo entra de 2.6× para 1× em 220ms, em dois passos secos (`steps(2)`), sem amortecimento. O mesmo gesto fecha o modo campo com um furo de 54px.
- Carrega um resumo textual ("9 de 12 meses vistoriados; vencido em MAI") para leitores de tela.

### Prova de check-in
Três valores (hora, distância, precisão) numa única caixa dividida por fios pretos: rótulo de 11.5px em `ink-2`, valor em mono 16px/600. O valor fora do limite fica em `bad`.

### Maquete e mapa
A cidade é branca e opaca, iluminada de cima, sobre chão cinza claro. Locais vistoriados ganham um bloco `tag` com anel na cor da situação; fiscais são pontos pretos com rota tracejada em `ink`. Rótulos são etiquetas brancas com fio preto (vermelho quando atrasada ou fora do raio; amarela quando selecionada). A chave 2D/3D deita e levanta os prédios; o mapa plano em SVG mostra a mesma geometria e é a visão sem 3D. Com movimento reduzido, a transição não é animada.

### Movimento
Curva única (`--ease-out`). Estados em 100 a 120ms; gaveta entra em 260ms deslizando 16px; diálogo sobe 12px em 220ms; um check-in novo no feed pisca de `tag` para o fundo em 600ms. Com `prefers-reduced-motion`, tudo cai para 1ms.

## Do's and Don'ts

### Do:
- **Do** delimitar todo contêiner com fio de 1px em `ink` e canto de 6px, sobre fundo `surface`.
- **Do** marcar o estado ativo pela inversão: fundo `ink`, texto `tag`.
- **Do** escrever hora, distância e código em Azeret Mono com algarismos tabulares.
- **Do** acompanhar toda cor de situação com ícone e rótulo escrito.
- **Do** usar a tira picotada sempre que uma lista mostrar o histórico de um local; a versão compacta quando faltar largura.
- **Do** agrupar valores relacionados em uma forma única dividida por fios, como os quatro números do painel.
- **Do** usar tracejado ou pontilhado para o que ainda não aconteceu.
- **Do** manter o texto sobre amarelo sempre em `ink`.
- **Do** oferecer a mesma informação sem 3D: o mapa plano e a tabela bastam para trabalhar.

### Don't:
- **Don't** dar sombra a contêiner que está no fluxo da página; `--shadow-pop` é só para o que flutua.
- **Don't** usar verde, laranja ou vermelho como decoração ou destaque; eles só dizem situação.
- **Don't** contornar contêiner com cinza; `line` e `line-soft` são divisórias internas.
- **Don't** colorir a cidade da maquete; só locais e fiscais carregam cor.
- **Don't** usar caixa alta com espaçamento fora da pílula de situação e das siglas da tira.
- **Don't** suavizar o picote com curva ou amortecimento; ele entra em dois passos.
- **Don't** trocar de família para criar hierarquia; use peso e o eixo de largura da Archivo.
