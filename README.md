# MetaFit Pro (versão web)

App de emagrecimento e recomposição corporal: calorias por foto do prato, diário, cardápio semanal com lista de compras, treino guiado com guia dos aparelhos e evolução.

- Site estático (HTML, CSS e JS, sem etapa de build). Pode ser hospedado no GitHub Pages ou no Render (Static Site, pasta raiz, sem comando de build).
- Login e dados: Supabase, projeto `qpqaqulnldgxwqacwiqv` (conta separada), tabela `metafit_docs` (RLS: cada usuário só vê os próprios dados).
- IA: função `metafit-ai` no Supabase, que chama a API do Claude com a chave guardada no servidor (segredo `ANTHROPIC_API_KEY`), limite de 40 análises por pessoa por dia.
- CSS: gerado com Tailwind a partir de `css/src.css` (`npx tailwindcss -i css/src.css -o css/app.css --minify`).
