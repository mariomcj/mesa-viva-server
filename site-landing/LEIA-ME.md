# Mesa Viva — landing page

React + Vite + TypeScript + Tailwind, com 3D em React Three Fiber (drei e postprocessing), GSAP ScrollTrigger, Lenis e Framer Motion. É uma página estática, sem backend.

## Trocar os links

Todos ficam em `src/config.ts`: Google Play, ID do trailer no YouTube, APK, redes sociais, privacidade, contato e endereço do site.
O `index.html` (SEO e Open Graph) recebe o link da Play e o endereço do site do mesmo arquivo na hora do build.

- `TRAILER_YOUTUBE_ID` vazio mostra "Trailer em breve".
- Rede social com link vazio não aparece.

## Rodar e gerar

```
npm install
npm run dev        # http://localhost:5173
npm run build      # gera dist/
npm run preview    # serve o dist/ em http://localhost:4173
```

## Publicar

Esta pasta fica dentro do repositório do servidor. Depois de mudar algo, gere o build e copie o `dist/` por cima do `public/`:

```
cd site-landing
npm install
npm run build
cp -r dist/. ../public/
```

Depois é só commitar o `public/` junto com a mudança.

O conteúdo de `dist/` entra assim no `public/`:

- `index.html` substitui a página atual;
- `landing/` é a pasta nova com JS, CSS e fontes;
- `site/` acrescenta `og-mesa-viva.png` e as capas do trailer, e atualiza `site.webmanifest` para as cores novas;
- `robots.txt` e `sitemap.xml` são novos.

O resto do `public/` fica como está: `privacidade.html`, `excluir-conta.html`, `projecao.html` e o APK.

## Desempenho

- O 3D vem num pedaço separado, de uns 310 KB comprimidos. Ele só carrega depois que a página fica ociosa ou na primeira interação. Até lá aparece o d20 em SVG.
- Cada cena só é montada quando chega perto da tela e fica pausada quando sai dela.
- No celular, a página usa menos partículas, desliga o bloom e a vinheta e limita a resolução. Também reduz a resolução sozinha se a taxa de quadros cair.
- Com `prefers-reduced-motion`, o 3D, a rolagem suave e as animações de rolagem são trocados por imagens estáticas (SVG e CSS).
- Lighthouse (build local, 14/12/2026): 100 em desempenho, acessibilidade, boas práticas e SEO, tanto no perfil de celular quanto no de computador.

## Imagem de compartilhamento

`public/site/og-mesa-viva.png` (1200×630) foi feita com uma captura da cena do hero, aberta com `?og`. Esse modo esconde o menu e os botões e liga o `preserveDrawingBuffer`. O título foi composto por cima com a fonte Cinzel.
