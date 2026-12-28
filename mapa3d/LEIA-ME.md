# Mapa 3D da projeção na TV e do combate no app

A vista inclinada, com personagens, cenário e ambiente. A vista de cima continua sendo o padrão; quem quiser liga "Mapa 3D" no menu da projeção ou o botão "3D" no mapa do app (0.2.31).

- `fontes/`: o código. `tv.js` é a entrada (`window.Mapa3D`), `figuras.js` os corpos e as peças com retrato, `modelos.js` os personagens e as animações, `cenario.js` o mapa montado a partir do terreno, `clima.js` a névoa, a luz e a chuva, `chao.js` o fogo e o gelo no chão, `efeitos.js` as faíscas, os raios e as explosões.
- `toque.js` (em `fontes/`): o que só o app usa: tocar numa figura ou numa casa, arrastar, pinça, as casas acesas e os anéis da mira.
- `../public/mapa3d/app.html`: a página que o app mostra dentro do mapa de combate. O app manda o estado, as marcas e os golpes por `MV.receber(texto)`; a página responde por `MesaViva.postMessage(texto)` (toques, "pronto", impacto e fim do golpe, falha). Quem manda do outro lado é `app/lib/widgets/mapa_3d.dart`. **Aplicativos já instalados usam esta página: só acrescente mensagens, não mude as que existem.**
- `empacotar.mjs`: junta tudo em `public/mapa3d/mapa3d.js`. Também atualiza a versão (`?v=`) nas duas páginas que o carregam. Rode depois de mudar algo em `fontes/` (usa o empacotador e o three.js de `site-landing/node_modules`).
- `preparo/`: como os modelos originais viraram os arquivos de `public/mapa3d/`. Não precisa rodar de novo.
- `../figura3d.js`: o servidor escolhe o corpo, as armas, o lugar e a hora. Só desenho, nenhuma regra.

## Licenças

| O quê | De quem | Licença |
| --- | --- | --- |
| Corpos humanos, roupas e animações (`public/mapa3d/modelos/`) | Quaternius | CC0 |
| Terrenos e objetos (`public/mapa3d/cenario/`) | Poly Haven | CC0 |
| Elfo, orc, draconato, goblin e diabrete (`public/mapa3d/racas/`) | Quaternius (Fantasy Races e Bestiary) | QAL |
| three.js | three.js authors | MIT (`public/mapa3d/LICENSE-three.txt`) |

**A pasta `racas/` não entra no repositório.** A licença deixa usar os modelos dentro do jogo, mas não distribuir os arquivos soltos, e um repositório público seria isso. Ela vai direto para `public/mapa3d/racas/` no servidor. Sem ela o mapa 3D funciona: as raças usam o corpo humano, e o goblin e o diabrete viram a peça com o retrato.
