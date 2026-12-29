# Mapa 3D da projeção na TV e do combate no app

A vista inclinada, com personagens, cenário e ambiente. A vista de cima continua sendo o padrão; quem quiser liga "Mapa 3D" no menu da projeção ou o botão "3D" no mapa do app (0.2.31).

- `fontes/`: o código. `tv.js` é a entrada (`window.Mapa3D`), `figuras.js` os corpos e as peças com retrato, `modelos.js` os personagens e as animações, `criaturas.js` os bichos e as máquinas (um arquivo por criatura, baixado só quando ela entra na luta), `cenario.js` o mapa montado a partir do terreno, `clima.js` a névoa, a luz e a chuva, `chao.js` o fogo e o gelo no chão, `efeitos.js` as faíscas, os raios e as explosões.
- `toque.js` (em `fontes/`): o que só o app usa: tocar numa figura ou numa casa, arrastar, pinça, as casas acesas e os anéis da mira.
- `aura.js` (em `fontes/`): o brilho da raridade (incomum verde, raro azul, épico roxo, lendário dourado; comum não brilha). É uma casca de luz por cima da malha: os materiais das peças são divididos entre os personagens e não podem mudar por causa de um deles. Some com os efeitos desligados e para de pulsar para quem pede menos movimento.
- `companheiro.js` e `bichos.js` (em `fontes/`): o bicho vestido no espaço do companheiro anda ao lado do dono. Só desenho: não ocupa casa, não luta e não recebe toque. `companheiro.js` usa os modelos de `criaturas/` quando existem; os outros (aves, gato, furão, esquilo, macaco, tartaruga, tatu, lagarto, fada) são feitos por código em `bichos.js`. Companheiro novo no catálogo: uma linha em `BICHO_DA_PECA` (`../figura3d.js`) e um corpo num dos dois; o teste avisa se faltar.
- `../public/mapa3d/app.html`: a página que o app mostra dentro do mapa de combate. O app manda o estado, as marcas e os golpes por `MV.receber(texto)`; a página responde por `MesaViva.postMessage(texto)` (toques, "pronto", começo, impacto e fim do golpe, falha). Quem manda do outro lado é `app/lib/widgets/mapa_3d.dart`. **Aplicativos já instalados usam esta página: só acrescente mensagens, não mude as que existem.**
- `../public/mapa3d/previa.html` e `fontes/previa.js`: a prévia do personagem na tela "Aparência no mapa 3D" da ficha do app (`app/lib/telas/aparencia_3d.dart`). Mesma ponte da `app.html`, com a mensagem `heroi {id, figura}`. Também é usada por aplicativos instalados: só acrescente.
- `masmorra.js` (em `fontes/`) e `../masmorra.js`: a masmorra na TV, fora do combate. O servidor sorteia a planta uma vez por mesa e lugar (sempre a mesma), diz ao Mestre a sala atual e as saídas, confere o passo pedido em `"sala"` e manda para a TV só o que o grupo já viu. O desenho usa as mesmas peças do mapa de combate: `cenario.js` recebe `planta` e monta paredes, portas e tochas; `tv.js` faz o grupo andar e a câmera seguir. Por enquanto só pedra (ruína, templo, torre, cemitério, castelo), nos temas de fantasia antiga. `MASMORRA_3D=0` desliga.
- `../public/mapa3d/masmorra.html`: a mesma masmorra na aba Mapa do app (0.2.36, `X-App-Build` 47 ou mais). O `GET /api/mesa/:codigo` manda `masmorra` com as salas vistas e as fichas (`masmorraDoApp`, em `projecao.js`). Aplicativos instalados usam a página: só acrescente mensagens.
- `entradas.js` (em `fontes/`): por onde cada lado chega ao combate (escada, porta, rua ou trilha) e os degraus do terreno alto. É só desenho: ninguém ocupa casa ali. `tv.js` faz os dois lados entrarem andando no começo da luta, os reforços entrarem e quem foge sair por ali. O vídeo do combate não mostra a chegada. A claridade das passagens é pintada nas peças (`brasa`, em `cenario.js`), porque cada luz a mais pesa no quadro todo.
- Níveis da masmorra: `niveis` e `trechos`, em `../masmorra.js`, saem só da planta guardada (nada novo no banco). O terreno alto que toda luta ganha é o `garantirAlto`, em `../mapa.js`.
- `../aparencia.js`: o que o jogador pode escolher (cabelo, barba, pele, roupa, chapéu) e o que é válido. Uma opção nova entra ali, em `fontes/modelos.js` e em `app/lib/servicos/aparencia.dart`.
- `empacotar.mjs`: junta tudo em `public/mapa3d/mapa3d.js`. Também atualiza a versão (`?v=`) nas três páginas que o carregam. Rode depois de mudar algo em `fontes/` (usa o empacotador e o three.js de `site-landing/node_modules`).
- `preparo/`: como os modelos originais viraram os arquivos de `public/mapa3d/`. Não precisa rodar de novo. `criaturas.py` e `esqueleto.py` rodam no Blender: o primeiro gera `public/mapa3d/criaturas/`, o segundo põe a malha do esqueleto no fim de `modelos/pecas.bin` (rode-o de novo se um dia refizer esse arquivo).
- `../public/mapa3d/arte/`: o visual detalhado das pessoas (roupa, armadura, armas e escudos com relevo). Tem dois tamanhos com os mesmos arquivos: `completa` (prévia da ficha e TV) e `leve` (combate no celular, luta com mais de 8 figuras e TV lenta). Se um arquivo não chega, ou se o aparelho não aguenta, a pessoa fica com o visual simples, que continua inteiro em `fontes/modelos.js`. **Arma nova no catálogo precisa de uma linha em `MODELOS`** (`fontes/modelos.js`), que pode apontar para uma peça que já existe; o teste avisa se faltar.
- `preparo/arte/`: como a pasta `arte/` foi feita, no Blender 4.5 e em Python (numpy e Pillow). A ordem é `texturas.py`, `tecido.py`, `pano_da_pele.py`, `corpo.py`, `pecas.py` (inclui `armas.py`, `classes.py` e `feminino.py`), `gravar.py`, `leve.py` e `compactar.py`. Os originais usados não estão no repositório. Depois de mudar a arte, rode `empacotar.mjs`: a pasta inteira tem uma versão só no endereço.
- `../figura3d.js`: o servidor escolhe o corpo, as armas, o lugar e a hora. Só desenho, nenhuma regra. Para dar corpo a um inimigo novo, acrescente uma linha na lista `CRIATURAS` de lá.

## Licenças

| O quê | De quem | Licença |
| --- | --- | --- |
| Corpos humanos, roupas e animações (`public/mapa3d/modelos/`) | Quaternius | CC0 |
| Terrenos e objetos (`public/mapa3d/cenario/`) | Poly Haven | CC0 |
| Lobo, cão, raposa, touro, cavalo, aranha, cobra, vespa, sapo, dinossauros, tubarão, tentáculo e robôs (`public/mapa3d/criaturas/`) | Quaternius (poly.pizza e opengameart.org, Animated Mech Pack) | CC0 |
| Dragão (`dragao.glb`) | opengameart.org/content/cethiels-dragon-3d | CC0 |
| Golem (`golem.glb`) | opengameart.org/content/lava-golem | CC0 |
| Árvore viva (`arvore.glb`) | Čestmír Dammer (CDmir), opengameart.org/content/forest-monster | CC0 |
| Rato (`rato.glb`) | opengameart.org/content/evil-giant-rat | CC0 |
| Morcego (`morcego.glb`) | opengameart.org/content/vampire-bat-animated | CC0 |
| Inseto (`inseto.glb`) | opengameart.org/content/alien-bug-animated | CC0 |
| Caranguejo (`caranguejo.glb`) | opengameart.org/content/crab-low-poly-animated-3d-model | CC0 |
| Esqueleto (em `modelos/pecas.bin`) | opengameart.org/content/skeleton-with-rig | CC0 |
| Gosma (`gosma.glb`) | feita aqui, por código | do projeto |
| Elfo, orc, draconato, goblin e diabrete (`public/mapa3d/racas/`) | Quaternius (Fantasy Races e Bestiary) | QAL |
| Armaduras, roupas de classe, armas e escudos detalhados (`public/mapa3d/arte/*.bin` e as imagens de mesmo nome, `cota`, `bordado`, `trama`) | feitos aqui, por código, no Blender | do projeto |
| Pele, cabelo, couro e olhos detalhados (as outras imagens de `public/mapa3d/arte/`) | Quaternius, adaptados | CC0 |
| three.js | three.js authors | MIT (`public/mapa3d/LICENSE-three.txt`) |

**A pasta `racas/` não entra no repositório.** A licença deixa usar os modelos dentro do jogo, mas não distribuir os arquivos soltos, e um repositório público seria isso. Ela vai direto para `public/mapa3d/racas/` no servidor. Sem ela o mapa 3D funciona: as raças usam o corpo humano, e o goblin e o diabrete viram a peça com o retrato.
