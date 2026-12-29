# Mesa Viva — servidor

Servidor do Mesa Viva: RPG de mesa com IA como mestre. Node.js com Express, SQLite (better-sqlite3) e WebSocket. A narração é feita por modelos acessados pelo OpenRouter.

```
server.js     Rotas HTTP, login, mesas, jogo, painel admin, WebSocket
regras.js     Motor de regras d20 (fichas, mana, inventário, evolução, testes, dano, iniciativa, turnos)
catalogo.js   Catálogo de magias (Mago e Clérigo, truques ao 5º círculo) e técnicas de combate (Guerreiro e Ladino)
mapa.js       Mapa de batalha visto de cima: grade, terreno, caminhos, linha de visão, posições e movimento dos inimigos (lógica pura)
mestre.js     Contexto da mesa, arco da história e chamadas à IA (texto e imagens)
temas.js      Os 20 temas da história, o tema "Surpresa" e as durações da aventura
nomes-temas.js Nomes do tema: como raças, classes, magias e técnicas aparecem em cada tema (só exibição)
test/         Testes automáticos (npm test), com um Mestre falso que não gasta créditos
public/       Página do jogo, painel admin e APK para download
```

## Configuração (.env)

Crie um arquivo `.env` na pasta do servidor. Ele não vai para o Git.

| Variável | Obrigatória | Para quê |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | sim | Chave da IA (narração e imagens) |
| `ADMIN_PASS` | para usar o painel | Senha do painel `/admin`. Sem ela o painel fica desligado |
| `ADMIN_USER` | não | Usuário do painel (padrão `admin`) |
| `PUBLIC_BASE_URL` | recomendada | Endereço público, ex.: `https://download.proflow.online` (usado nos links das imagens) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | para login com Google | Credenciais OAuth (tipo "Aplicativo da Web") |
| `GOOGLE_REDIRECT_URI` | não | Padrão `https://download.proflow.online/auth/google/callback` |
| `PORT` | não | Porta (padrão 3062) |
| `DB_PATH` | não | Arquivo do banco (padrão `./mesa-viva.db`) |
| `MODELO_RAPIDO`, `MODELO_CAPRICHADO` | não | Modelos do OpenRouter para cada modo do Mestre |
| `QUALIDADE_ARCO` | não | `rapido` usa o modelo rápido para criar o arco da história (padrão: o caprichado, uma chamada por aventura) |
| `IMAGENS_DE_FUNDO` | não | `0` desliga a imagem de fundo gerada a cada cena nova (economiza créditos) |
| `XP_POR_ACAO` | não | XP por ação narrada. Padrão `5`; `2` deixa a subida de nível mais lenta (recomendado em produção) |
| `XP_POR_ATO`, `XP_POR_FIM` | não | XP que todos ganham quando o ato vira (padrão `40`) e quando a história termina (padrão `60`); `0` desliga |
| `CHANCE_VISIVEL` | não | `1` mostra a chance de sucesso no texto de cada rolagem, quando a mesa mostra a dificuldade |
| `FUGA_DE_INIMIGOS` | não | `0` impede inimigos muito feridos de fugir |
| `ENCONTROS_DE_ESTRADA` | não | `0` desliga as sementes de encontro entre cenas |
| `MESTRE_VARIEDADE` | não | `0` desliga a variedade do Mestre (sorteio de inimigos sem repetir, narrações garantidas no contexto, palavras gastas) |
| `MAPA_DO_MUNDO` | não | `0` desliga o mapa do mundo (posição do grupo no contexto do Mestre, no app e na TV) |
| `REAPROVEITAR_FUNDOS` | não | `0` gera sempre uma imagem nova; `exato` só reaproveita o fundo da mesma cena (padrão: mesma cena e mesmo tipo de lugar) |
| `IMAGENS_DE_MAPA` | não | `0` desliga a imagem do mapa de batalha gerada a cada combate novo (economiza créditos; o app desenha um tabuleiro no lugar) |
| `LIMITE_IA_MAX` | não | Pedidos à IA por conta a cada 10 min (padrão 40) |
| `MINIGAMES` | não | `0` desliga os desafios opcionais antes das rolagens de Prestidigitação e Investigação |
| `VOTACAO_DO_MESTRE` | não | `0` impede o Mestre de abrir votações (os jogadores continuam podendo) |
| `COBRANCA_ATIVA` | não | `true` liga a cobrança de créditos. Só vale até alguém salvar a configuração no painel (aba Créditos), que passa a mandar |
| `CREDITOS_INICIAIS` | não | Créditos de boas-vindas por conta nova (padrão 3). Também só até salvar no painel |
| `CREDITO_USD` | não | Custo de IA, em dólares, que vale 1 crédito (padrão 0,15 ≈ 1 hora de mesa no modo Rápido). Também só até salvar no painel |
| `GOOGLE_PLAY_SERVICE_ACCOUNT` | não | Conta de serviço do Google Cloud com acesso ao app no Play Console (ver e gerenciar pedidos): caminho do arquivo JSON ou o JSON numa linha. Sem ela, o servidor não confere compras da Google Play e o painel não deixa ligar as vendas |
| `GOOGLE_PLAY_PACKAGE` | não | Pacote do app na Play Store (padrão `mesa.viva`) |
| `RITMO_EVENTOS` | não | `0` desliga o relógio do evento de mesa parada no servidor inteiro, mesmo que o painel diga "ligado" |

## Rodar

```bash
npm install
npm test        # 78 testes: regras, login, segurança, fluxo do jogo, combate, mapa de batalha, temas, arco, turno em etapas, magias, inventário, dia e evolução
npm start
```

## Temas e arco da história

Ao criar a mesa, o grupo escolhe um **tema** (ou "Surpresa", que o servidor sorteia e grava) e a **duração**: "Uma noite" (cerca de 2 horas) ou "Campanha" (vários encontros). Tema e duração só mudam no saguão, antes de começar.

Temas: Fantasia Clássica, Escola de Magia, A Grande Jornada, Tronos e Traições, Horror Cósmico, Mares de Piratas, Faroeste Sobrenatural, Neon e Cromo, Ópera Espacial, Terra Devastada, Londres a Vapor, Heróis do Olimpo, Saga Viking, Era dos Samurais, Lendas do Brasil, Mistério na Mansão, Os Últimos de Pé, Heróis Mascarados, Contos Sombrios e Távola Redonda. Cada um tem ambientação, um jeito de reinterpretar raças, classes e magias (a mecânica não muda), um estilo de imagem e uma lista de "sementes" sorteadas para variar a história. Temas inspirados em obras protegidas usam mundo, nomes e personagens originais; só obras em domínio público usam figuras canônicas.

Ao começar a aventura, a IA cria o **arco**: título, vilão, 3 atos (objetivo público, segredo e cenas sugeridas) e desfechos possíveis, a partir do tema, da duração, das fichas, do tom, dos vetos e do "rumo da história" pedido pelo grupo. Se a criação falhar, o clássico usa "A Mina de Pedra-Funda" e os outros temas, um arco mínimo de improviso. Durante o jogo o Mestre avança os atos (um por vez), registra ajustes causados pelas escolhas do grupo e encerra a história no ato 3. O app só recebe a parte pública do arco (título, ato, nome e objetivo do ato, concluído).

| Rota | O que faz |
| --- | --- |
| `GET /api/temas` | Lista de temas (com "Surpresa" primeiro) e de durações |
| `POST /api/mesa/criar` | Aceita `tema` e `duracao` (inválidos viram `classico` e `curta`) |
| `POST /api/configurar-mesa` | Aceita `tema` e `duracao` (só no saguão; depois, 409) e `desejos` (rumo da história, 300 caracteres, em qualquer fase) |
| `GET /api/mesa/:codigo` | Estado da mesa com `tema`, `temaNome`, `temaInspiracao`, `temaIcone`, `duracao`, `desejos`, `arco` público e `nomes` (nomes do tema para raças, classes, magias, técnicas e o rótulo da mana; mesa sem tema = clássico). Rotas e ficha continuam com os nomes mecânicos |
| `GET /api/user/mesas` | Cada mesa com `tema`, `temaNome`, `temaIcone` e `titulo` da história |
| `POST /api/reiniciar-mesa` | Volta ao saguão e apaga o arco; tema, duração e rumo da história ficam |
| `POST /api/criar-personagem` | Usa o tema da mesa se vier `codigo` (ou o `tema` do corpo) |

## Mapa de batalha

Quando um combate começa, a IA manda, junto dos inimigos, o mapa visto de cima: uma grade de `colunas` × `linhas` casas (cada casa = 1,5 m; padrão 10 × 14, de 8×10 a 12×16), o terreno em retângulos e a casa de cada figura. O servidor confere e corrige tudo (limites, tipos, retângulos dentro da grade, no máximo 35% de terreno, ninguém isolado, posições livres e sem sobreposição) e coloca automaticamente quem ficou sem casa: jogadores nas 2 últimas linhas, inimigos nas 3 primeiras. Sem mapa da IA, monta um campo aberto com 2 a 4 obstáculos ou coberturas.

- Terreno: `obstaculo` (bloqueia passagem e visão), `cobertura` (custa 2; +2 de CA contra ataques à distância para quem está nela ou logo atrás), `dificil` e `agua` (custam 2 para entrar), `abismo` (bloqueia).
- Distância de Chebyshev (diagonal custa 1). Deslocamento: 6 casas por turno (Anão e Halfling, 5), em quantas etapas quiser; zera quando a vez passa. Atravessa aliados, nunca inimigos; não termina em casa ocupada.
- Ataques: corpo a corpo só contra quem está ao lado (o personagem avança sozinho até o alvo se o deslocamento der; senão o ataque é cancelado e a vez continua); à distância até 12 casas e com linha de visão. O alcance vem do campo `alcance` do ataque ou de palavras do nome (arco, besta, pistola, raio, magia…).
- Inimigos: os corpo a corpo andam até 6 casas rumo ao personagem mais próximo e só atacam se terminarem ao lado; os de longe se reposicionam para ter linha de visão e atiram no mais próximo.
- A imagem do mapa é gerada em segundo plano (como a do fundo) e só é gravada se ainda for o mesmo combate.
- Combates antigos, sem mapa, continuam funcionando como antes.

O estado da mesa (`GET /api/mesa/:codigo`) traz em `combate`: `mapa` (`colunas`, `linhas`, `descricao`, `terreno`, `imagem`), `posicoes` (`{id: {x, y}}`) e `deslocamento` (`{id: {total, usado}}`); cada inimigo ganha `alcance`.

| Rota | O que faz |
| --- | --- |
| `POST /api/mover` | `{codigo, x, y}`: move a própria ficha na sua vez (sem pausa nem rolagem pendente, personagem de pé), pelo caminho mais curto, até o deslocamento restante. Responde `{ok, posicao, restante}`; erros 409 com a mensagem ("Não é a sua vez.", "O combate está pausado.", "Longe demais: você ainda tem N casas de deslocamento.", "Essa casa está ocupada.", "Não dá para passar por ali.") |

## Turno em etapas, magias, inventário, dia e evolução

- **Turno do jogador no combate** (inimigos como antes): 1) mover (`/api/mover`, só antes da ação); 2) uma ação — ataque ou magia da ficha (`/api/acao-combate`) ou ação livre em texto (`/api/agir`, julgada pelo Mestre); 3) um item rápido (`/api/usar-item`, antes ou depois da ação). O estado público fica em `combate.turno = {id, acaoUsada, itemUsado}`. O turno acaba sozinho quando a ação foi feita e o item também (ou não há poção/item rápido no inventário), com `/api/encerrar-turno`, ou pelos 10 min sem jogar. Só mover não encerra.
- **Lista fechada**: só ataques e magias da ficha. Teste de "ataque" do Mestre com nome fora da ficha vira aviso, sem rolagem e sem gastar a ação. Fora de alcance (mapa) também não gasta a ação.
- **Mana**: Mago (INT) e Clérigo (SAB) têm `manaMax = max(2, 2 + 2×nível + mod)`; truque custa 0, círculo N custa N+1; círculo máximo `min(5, ⌈nível/2⌉)`. Magia de dano rola ataque (proficiência + mod; dano sem atributo); cura e utilidade se resolvem na hora e o Mestre narra numa frase. Fora de combate, cura e utilidade por `/api/usar-magia`.
- **Inventário** `[{nome, qtd, tipo: pocao|rapido|equipamento|municao|outro, efeito, descricao}]` (até 30). O servidor aplica `cura NdM+K`; outros itens rápidos são gastos e narrados. O Mestre dá e tira itens com `itens` (qtd 1–10, efeito só `cura NdM+K`). `equipamento` vira uma lista derivada, para apps antigos.
- **Dia**: `mesa.dia` começa em 1. Com `novo_dia` do Mestre (só fora de combate, nunca duas vezes seguidas sem narração no meio), todos voltam com vida e mana cheias.
- **Evolução**: ao subir de nível (até o 20), a ficha ganha `pendencias` com as opções prontas — `pontos` (+2 nos níveis 4, 8, 12, 16, 19; máx. 20 por atributo), `magias` (Mago +2, Clérigo +1 por nível) e `ataques` (técnicas de Guerreiro e Ladino nos níveis 2, 3, 5, 7… 19) — resolvidas por `/api/evoluir`, também em partes.
- **Ficha travada**: depois de começar, `/api/salvar-ficha` só muda `nome`, `sexo`, `imagem`, `tracos`, `anotacoes` (ou `notas`) e `antecedente`. No saguão, inventário e magias só vêm da ficha criada pelo Mestre (ou do catálogo de nível 1 da classe); vida e mana ficam cheias.
- **Fichas e mesas antigas** são convertidas na leitura, sem migração: `equipamento` vira itens (mais 2 Poções de cura, uma vez), magias `{nome, descricao}` são procuradas no catálogo (senão viram utilidade de 1º círculo), ataques ganham `alcance`, mesa sem dia fica no dia 1, combate sem `turno` ganha um.

| Rota | O que faz |
| --- | --- |
| `POST /api/acao-combate` | `{codigo, tipo: "ataque"\|"magia", nome, alvo}`: a ação do turno. Ataque e magia de dano respondem `{ok, rolagem}` (role com `/api/rolar`); cura responde `{ok, cura}`; utilidade `{ok}`. 409: "Esse ataque não está na sua ficha.", "Essa magia não está na sua ficha.", "Mana insuficiente: Bola de Fogo custa 4 e você tem 2.", "Você já fez sua ação neste turno.", fora de alcance / sem linha de visão |
| `POST /api/usar-item` | `{codigo, item, alvo?}`: poção ou item rápido; no combate, na própria vez e um por turno; em aliado só ao lado (no mapa). `{ok, cura?}` |
| `POST /api/usar-magia` | `{codigo, nome, alvo?}`: cura ou utilidade fora de combate |
| `POST /api/encerrar-turno` | `{codigo}`: encerra a própria vez |
| `POST /api/evoluir` | `{codigo, atributos: {"for":1,"con":1}, magias: [nomes], ataques: [nomes]}`: resolve pendências (parcial vale). `{ok, ficha}` |

## Como o jogo protege as contas e os créditos

- Toda rota do jogo exige o login (`Authorization: Bearer <token>`). O jogador é identificado pelo **id da conta**.
- O cabeçalho `X-User-Id` (id antigo, gerado no aparelho) não identifica ninguém. Ele só serve para migrar, uma única vez, as mesas e fichas criadas antes do login para a conta (tabela `aparelhos`).
- Só quem é membro de uma mesa pode ler, configurar, salvar ficha, começar, agir ou rolar nela.
- Senhas são guardadas com scrypt. Senhas antigas em texto puro continuam funcionando e são convertidas no próximo login.
- O login vale 90 dias.
- Pedidos à IA têm limite por conta, e só um pedido por mesa de cada vez.

## Atualizar o servidor em produção

1. **Faça backup do banco** (`mesa-viva.db`, `-wal` e `-shm`) e da pasta `public/images`.
2. **Tire as credenciais do Google de dentro do código.** Se você colocou o client id e o secret direto no `server.js` do servidor, passe-os para o `.env` (`GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`) e descarte a edição local com `git checkout server.js`. Faça isso antes do `git pull`.
3. **Defina `ADMIN_PASS` no `.env`.** Sem ela, o painel admin fica desligado.
4. **Atualize e reinicie:** `git pull`, depois `npm install` e reinicie o processo.
5. **Publique o APK novo junto.** O app antigo não reconhece a própria ficha com o servidor novo, então todos precisam instalar o APK novo.

As tabelas e colunas novas são criadas sozinhas ao iniciar.

## Idioma da narração

- Coluna `mesas.idioma` (`pt` ou `en`, padrão `pt`): a língua em que o Mestre escreve nessa mesa. A mesa nasce com o idioma do aparelho de quem a criou (cabeçalho `X-Idioma`) e pode ser trocada em Ajustes (`POST /api/configurar-mesa` com `idioma`), em qualquer fase.
- Em português nenhum prompt muda. Em inglês, `blocoIdioma` (em `mestre.js`) acrescenta ao fim dos prompts de narração, de arco e de criação de ficha a instrução de escrever em inglês, sem traduzir ids, chaves do JSON nem nomes de perícias, raças, classes, ataques e magias.
- Continuam só em português: as mensagens de erro, as mensagens de sistema do diário (o app lê algumas delas) e o catálogo de temas.

## Aventuras, ouro, saque, loja e crônica

Tudo aqui é acréscimo: sem usar, o jogo se comporta como antes.

- **Aventuras** (`aventuras.js`): 4 por tema. A escolhida (`mesas.aventura`) entra como elemento-semente do arco e dá o título. `GET /api/aventuras`; `POST /api/mesa/criar` e `/api/configurar-mesa` aceitam `aventura` (só no saguão).
- **Ouro e saque** (`novidades.js`): na vitória, cada personagem de pé ganha ouro e 3 opções de saque com raridade (poção, bolsa de ouro e tônico de mana ou relíquia). `POST /api/saque` com `indice` fica com uma. A ficha ganha `ouro` e os itens, `raridade`.
- **Loja da vila**: `GET /api/mesa/:codigo/loja`, `POST /api/loja/comprar` (`id` de um item ou `estalagem`) e `POST /api/loja/vender`. Só fora de combate.
- **Descanso curto**: `POST /api/descanso-curto`, uma vez por ato, recupera metade da vida e da mana.
- **Crônica**: `GET /api/mesa/:codigo/cronica` devolve os marcos da campanha (tirados do diário), o bestiário, os pontos de salvamento e o epílogo.
- **Pontos de salvamento**: um automático a cada ato, mais `POST /api/salvamento/criar`. `POST /api/salvamento/restaurar` (só o dono) volta a mesa e as fichas ao ponto e apaga o diário posterior. Ficam os 5 mais recentes.
- **Epílogo**: `POST /api/epilogo`, depois do fim da aventura; o Mestre conta o destino de cada personagem (uma chamada à IA, guardada na mesa).
- Itens novos usam os tipos que já existiam; o único efeito novo é `mana N`.

## Progressão, votação, minigames e projeção (leva do app)

Tudo por acréscimo: quem não usa não vê diferença, e o app antigo segue funcionando (os campos novos só aparecem quando existem).

- **Talentos** (`progressao.js`): um a cada 2 níveis, de uma lista de 9 (`POST /api/talento` com `id`). Efeito de uma linha: +1 na CA, crítico no 19, +25% de XP, +2 de dano em chefes (40 PV ou mais), 1 PV por acerto, ficar com 1 PV uma vez por combate, 1d4 em quem acerta, +2 na iniciativa e +20% de ouro.
- **Subclasse**: no nível 3, uma entre duas da classe (`POST /api/subclasse`). Nomes neutros para servir em qualquer tema.
- **Redistribuir atributos**: `POST /api/redistribuir` com os seis atributos; a soma não muda, cada um de 8 a 20. A primeira vez é grátis; depois custa `50 + 25 × nível` de ouro. Só fora de combate.
- `GET /api/mesa/:codigo/progressao` devolve a lista de talentos e subclasses (no idioma do cabeçalho `x-idioma`), as vagas e o preço. A ficha ganha `talentos`, `subclasse`, `redistribuicoes`, `escolhas` (o que falta escolher) e `bonus` (somas para mostrar).
- **Votação do grupo** (`votacao.js`): `POST /api/mesa/:codigo/votacao` (`pergunta`, 2 a 4 `opcoes`), `POST /api/mesa/:codigo/votar` (`opcao`) e `POST /api/mesa/:codigo/votacao/encerrar`. Fecha quando todos os jogadores online votaram, em 90 s, ou quando quem abriu (ou o dono da mesa) encerra. O Mestre também pode abrir (campo `"votacao"` na resposta) e lê o resultado no histórico. A mesa pública ganha `votacao` enquanto houver uma aberta. O app novo manda o cabeçalho `x-app-versao: 2`; o Mestre só abre votação quando todos os jogadores online estão com um app que sabe votar, e uma votação aberta por jogador fecha assim que votam todos os que conseguem (ninguém espera por quem ainda está no app antigo).
- **Minigames** (`minigames.js`): rolagens de Prestidigitação e Investigação saem com `minigame: { tipo, alvo }`. O app joga o desafio e manda `POST /api/minigame` com `acertos`; o servidor soma de −1 a +2 no bônus, uma vez. Quem não joga rola o dado como sempre.
- **Projeção da mesa** (`projecao.js` e `public/projecao.html`): a TV abre `/projecao` (ou `/tv`), mostra um QR Code e um código de 6 letras; um jogador lê o QR pelo app (`POST /api/projecao/parear` com `codigo` e `id`) e a tela passa a mostrar a mesa em tempo real — cena, narração, personagens, tabuleiro e as animações do combate. A tela só lê: recebe um estado público (`GET /api/projecao/:id/estado`, com a chave que só ela conhece) e os mesmos avisos de WebSocket do app. `POST /api/projecao/encerrar` desliga. Telas sem uso expiram sozinhas (15 min sem parear; 12 h paradas). O QR usa o pacote `qrcode-generator`; sem ele a página mostra só o código.
- **Mapa do mundo** (`mapa-mundo.js`, `public/mundos/` e, na TV, `public/projecao-mundo.js`): um desenho para cada um dos 20 temas, feito por código (`tool/desenhar-mundo.py` na Fantasia Clássica; `tool/desenhar-tema.py <tema>` nos outros, com os lugares em `tool/mundos/temas.py`), sem IA. Para mudar um lugar, edite o `temas.py`, rode o desenhador e aumente a `versao` do tema. O Mestre devolve o id do lugar; o servidor guarda a trilha de cada mesa. Mudou o `projecao-mundo.js`? Troque o `?v=` no `projecao.html` (um teste confere).
- **Vídeo do combate** (`video-combate.js`, `video-3d.js` e `public/mapa3d/filme.html`), sem IA: a luta deixa os quadros guardados; o dono da mesa pede o roteiro (`POST /api/mesa/:codigo/video-combate/:id/gravar`), o celular dele grava a cena 3D quadro a quadro e manda para `POST /api/video-combate/filme/:envio` (chave que vale uma vez, por 60 min), em partes de 7 MB: `/parte/0`, `/parte/1`… e `/fim`, até 64 MB somadas; o ffmpeg do servidor põe música e sons. Quem não consegue gravar usa `/gerar`, o replay visto de cima, feito só no servidor. `VIDEO_COMBATE=0` desliga tudo. A página mede o que o codificador do celular gasta e muda a taxa no caminho; num que não obedece, o arquivo sai maior e o fim da luta é encurtado antes do limite; se ele cair no meio, outro continua. Quando a gravação para, o motivo aparece no registro do servidor (`[video] … a gravação parou`).

## Créditos da mesa (`creditos.js`)

- **Só o líder da mesa paga** (a conta que criou a mesa). Quem entra na mesa joga de graça. Mesas criadas pelo painel não cobram de ninguém.
- **1 crédito ≈ 1 hora de mesa no modo Rápido**, para o grupo inteiro. Cada chamada à IA desconta o custo real dela (o `usage.cost` que o provedor devolve) dividido por `creditoUsd`; sem custo informado, vale uma estimativa por chamada. O modo Caprichado gasta mais, sozinho.
- **Boas-vindas**: conta nova ganha `creditosIniciais` (padrão 3) na primeira vez que o servidor olha o saldo dela.
- **Cobrança desligada por padrão**: o uso de cada mesa é medido (tabela `uso_ia_mesa`), mas nada é descontado nem bloqueado. Liga e desliga na aba **Créditos** do painel.
- **Sem créditos**, as rotas que chamam o Mestre respondem `402` com `semCreditos: true` (antes de travar a mesa), e a mesa pública ganha `creditos: { lider, podeJogar, aviso, saldo* }` (*saldo só para o líder; o campo só existe com a cobrança ligada). No meio de uma luta, o combate termina por conta da casa até `cortesiaCombate` créditos.
- **Modo grátis** (`modoGratis`, desligado por padrão; só vale com a cobrança ligada): em vez de parar, a mesa sem créditos continua só com a narração. Usa sempre o modelo Rápido (até no arco da história), não gera imagem, mapa, ícone nem vídeo (ficam os fundos prontos e o tabuleiro desenhado) e não dispara o evento de mesa parada. São `gratisPorDia` narrações (padrão 30; cada resposta do Mestre conta uma) por **líder** e por dia, somando as mesas dele; o dia vira à meia-noite de Brasília. Uma luta em andamento tem mais `gratisCombate` (padrão 15) para acabar; depois disso, `402`. O uso fica em `uso_ia_mesa` com `cobrado = 3`, a mesa pública ganha `creditos.gratis: { porDia, usadas, restantes, voltaEm }`, e o painel mostra o custo real, quantas vezes o limite foi atingido e quantas contas compraram depois. No lugar da cortesia de combate, que só vale com o modo desligado. O diário da mesa recebe uma linha quando ela entra no modo grátis e outra quando os créditos voltam (`creditos_mesa_gratis` guarda quais mesas estão nele); essas linhas levam `dados.avisoCreditos` e ficam fora do que o Mestre lê.
- **Google Play** (`google-play.js`): o app da Play Store compra o pacote (produto avulso consumível, com o ID configurado em cada pacote, padrão `creditos_taverna_5`, `creditos_aventura_12`, `creditos_campanha_30`) e manda o token para `POST /api/conta/creditos/google`. O servidor confere na Google Play Developer API (`purchases.products.get`), exige compra paga e da mesma conta (`obfuscatedAccountId` = hash da conta), credita uma vez só por token e consome a compra (`:consume`; se falhar, tenta de novo a cada 12 h). Vendas ligam e desligam no painel; compras feitas antes de desligar ainda são creditadas. Com as vendas ligadas, o pedido manual some do app, porque a Play Store não permite vender créditos por fora dela.
- **Pedido manual** (testes ou instalação fora da loja): o app cria um pedido (`MV-XXXXXX`) de um pacote; o jogador paga como as instruções do painel disserem (Pix, por exemplo) e o admin confirma no painel, que lança os créditos uma vez só. Sem instruções configuradas, o app não deixa pedir. Pedidos esperando expiram em 7 dias.
- **Painel → Créditos**: no topo, as chaves de **cobrança** e de **vendas pela Google Play** (as duas começam desligadas); compras da Google Play, pedidos para confirmar ou recusar, dar ou tirar créditos de qualquer conta (por e-mail ou ID, com motivo no extrato), saldos, **preço sugerido pelo consumo** (horas de jogo medidas, custo por hora, câmbio, margem e taxa) e a configuração (cobrança, boas-vindas, custo de 1 crédito, cortesia, instruções e pacotes).
- Rotas: `GET /api/conta/creditos`, `POST /api/conta/creditos/google`, `POST /api/conta/creditos/pedido`, `POST /api/conta/creditos/pedido/:id/cancelar`; painel em `/api/admin/creditos*`.
- Tabelas novas: `creditos_config`, `creditos_saldos`, `creditos_extrato`, `creditos_pedidos`, `creditos_google`, `uso_ia_mesa`. Tabelas de uma versão antiga (`contas_creditos`, `compras`, `uso_ia`) não são usadas nem alteradas.

## Ritmo da história (`ritmo.js`)

- **Ganchos**: as regras do Mestre (`mestre.js`) pedem que toda narração termine com algo puxando a história (um NPC que quer algo, um rastro, uma ameaça que se mexe, um prazo), sem perguntar "o que vocês fazem?". Teste que falha nunca é beco sem saída, e uma pista necessária pode ser achada de mais de um jeito.
- **Empurrão** (sempre ligado, sem chamada a mais): o servidor conta as narrações de ações em que a história não andou (sem cena nova, virada de ato, ajuste no arco, novo dia, combate, item ganho ou votação) e as ações vagas seguidas ("olho em volta", "espero", "o que eu faço?"). Com 5 narrações paradas (8 na campanha) ou 2 ações vagas, a próxima narração recebe no contexto a ordem de o mundo agir. Depois do empurrão, a conta recomeça. Em combate, não conta.
- **Evento de mesa parada** (chave no painel, aba **Mesas**; vem ligado, com 4 minutos): fora de combate, sem rolagem nem votação pendente, com alguém online, ninguém digitando e o Mestre tendo falado por último, se ninguém age por N minutos o Mestre narra algo que acontece na cena. É no máximo um por cena e nunca depois de 1 hora sem nada na mesa. O evento não pede teste, não começa combate, não dá item e não vira o ato. A chamada à IA vale como as outras: o líder paga (com a cobrança ligada) e, sem créditos, o evento não acontece.
- Rotas do painel: `GET` e `PUT /api/admin/ritmo` (`eventoAtivo`, `eventoMinutos` de 2 a 30). Tabelas novas: `ritmo_mesas` e `ritmo_config`.

## Sugestões dos jogadores (`sugestoes.js`)

- O app manda um texto curto em **Ajustes → Sobre → Enviar sugestão** (`POST /api/sugestao`, logado: `texto` de 5 a 1500 caracteres e `contato` opcional). Cada conta manda até 5 a cada 24 horas; depois disso, `429`.
- Guarda a conta, a versão do app (`x-app-versao`) e o idioma. O painel tem a aba **Sugestões** (com o número de não lidas) e marca cada uma como lida ou não lida (`GET /api/admin/sugestoes`, `POST /api/admin/sugestoes/:id/lida`). Tabela nova: `sugestoes`.

## Melhorias só de servidor (`melhorias.js`)

Valem com o app já instalado: aparecem na narração, no diário e no texto das rolagens. Tudo é acréscimo; as frases que já existiam no diário não mudam (o app reconhece eventos pelo texto) e nenhum aviso novo usa o tipo `narr` (o app leria em voz alta).

- **Memória da campanha** (`mesas.mundo`): o Mestre pode mandar `"memoria": {"fatos": {...}, "npcs": {...}, "reputacao": {...}}`. O servidor guarda (até 40 fatos, 24 NPCs e 8 grupos, reputação de -10 a +10) e manda tudo de volta em todo contexto. A mudança de reputação aparece no diário. O app não recebe a memória; os pontos de salvamento guardam e reiniciar a mesa apaga.
- **Encontros de estrada**: depois de 6 narrações e de uma mudança de cena, fora de combate, o Mestre recebe uma semente de encontro (uma vez).
- **Clima e período**: `"clima"` e `"periodo"` na resposta do Mestre. À noite e na neblina, Furtividade +2 e Percepção -2; na chuva, Atletismo e Acrobacia -2; o ajuste (no máximo ±2) entra no bônus e no texto da rolagem. O dia novo traz a manhã. `GET /api/mesa/:codigo` devolve `clima` e `periodo`.
- **Chance de sucesso** (`CHANCE_VISIVEL=1`): `(chance 55%)` no fim do texto da rolagem, só quando a mesa mostra a dificuldade.
- **Selos de resultado**: além de `acertou, N de dano`, `sucesso` e `falha`, o diário passa a trazer `crítico! N de dano`, `errou por pouco`, `falha por pouco`, `sucesso crítico`, `falha crítica`, `fraqueza: N de dano`, `resistiu: N de dano` e `imune: 0 de dano`.
- **Elementos** (fogo, gelo, raio, veneno, luz, sombra): o elemento vem do nome do ataque ou da magia; o inimigo pode ter `fraquezas` (dano ×1,5), `resistencias` (metade) e `imunidades` (zero). Na chuva o fogo causa metade do dano.
- **Condições com duração** (envenenado, em chamas, atordoado, protegido, regenerando): o Mestre aplica em `efeitos` (`{"alvo","status","turnos"}`); um crítico de fogo, veneno ou raio também deixa a condição. O efeito vale no começo do turno de quem a tem, de 1 a 5 turnos, só em combate; some no fim da luta ou no dia seguinte.
- **Inimigos que fogem**: com 1/4 da vida ou menos e em desvantagem numérica, metade das vezes o inimigo foge em vez de atacar (chefes com 40 PV ou mais e criaturas com menos de 6 PV não fogem).
- **XP**: `XP_POR_ACAO` por ação narrada e um marco para todos na virada de cada ato e no fim da história.
- **Fundos reaproveitados**: antes de gerar uma imagem, o servidor procura um arquivo em `public/fundos/<tema>/` ou `public/fundos/geral/` com o nome da cena ou do tipo de lugar (`taverna.webp`, `floresta.jpg`...), depois um fundo já gerado para a mesma cena do mesmo tema e, havendo 2 variantes, um do mesmo tipo de lugar. Só reaproveita imagens salvas neste servidor (`public/images/`).
- **Uso da IA**: cada chamada soma chamadas, tokens e custo (quando o provedor informa) em `uso_ia_diario`, por dia, tipo e modelo. `GET /api/admin/uso?dias=30` e a aba "Uso da IA" do painel.
- **Depuração**: `GET` e `PUT /api/admin/mesas/:codigo/mundo` (e o botão "Mundo" no painel) forçam clima, período, ato, fatos, reputação e o próximo encontro.
- **Métricas do painel** (`painel.js`): `GET /api/admin/metricas?dias=30` (de 7 a 180 dias) alimenta os gráficos do painel: totais, comparação com o período anterior, série por dia (contas, mesas, narrações, ações, rolagens, jogadores ativos, uso e custo da IA), narrações por hora, temas, idiomas, níveis e classes dos personagens, modelos e as mesas mais ativas. Só leitura; os dias seguem o fuso de Brasília (`FUSO_MINUTOS`, padrão `-180`). Para ver o painel cheio em desenvolvimento: `test/semente-painel.js` (só em banco de teste).
