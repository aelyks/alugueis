# Organizador de aluguéis

Site estático (GitHub Pages) com banco e login no Supabase.

- `index.html`, `style.css`, `app.js`: o app
- `config.js`: URL e chave **pública** do Supabase (nunca a senha do banco nem a chave secret/service_role)
- `schema.sql`: estrutura do banco; rodar no SQL Editor do Supabase (pode rodar de novo sem duplicar)

Acesso: só e-mails cadastrados em `usuarios_permitidos` e com usuário criado em Authentication > Users.
