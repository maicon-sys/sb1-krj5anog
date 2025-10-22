# 🚀 Como Fazer Deploy do Jogo BIOMA

## Passo 1: Subir o Código para o GitHub

### 1.1. Inicializar o Git (se ainda não foi feito)
```bash
git init
git add .
git commit -m "Initial commit - Jogo BIOMA com multiplayer"
```

### 1.2. Criar um Repositório no GitHub

1. Acesse: https://github.com/new
2. Nome do repositório: `jogo-bioma` (ou o nome que preferir)
3. **NÃO marque** "Initialize with README"
4. Clique em **"Create repository"**

### 1.3. Conectar e Enviar o Código

Substitua `SEU-USUARIO` pelo seu username do GitHub:

```bash
git remote add origin https://github.com/SEU-USUARIO/jogo-bioma.git
git branch -M main
git push -u origin main
```

---

## Passo 2: Deploy no Vercel

### 2.1. Acessar Vercel
1. Vá em: https://vercel.com
2. Clique em **"Sign Up"** ou **"Login"**
3. Escolha **"Continue with GitHub"**

### 2.2. Importar o Projeto
1. No dashboard, clique em **"Add New..."** → **"Project"**
2. Selecione o repositório `jogo-bioma`
3. Clique em **"Import"**

### 2.3. Configurar Variáveis de Ambiente
Na página de configuração, antes de fazer deploy:

1. Expanda **"Environment Variables"**
2. Adicione as seguintes variáveis:

```
VITE_SUPABASE_URL = (cole aqui a URL do seu Supabase)
VITE_SUPABASE_ANON_KEY = (cole aqui a chave anon do seu Supabase)
```

**Como encontrar essas informações:**
- Vá em: https://supabase.com/dashboard
- Selecione seu projeto
- Vá em **Settings** → **API**
- Copie:
  - **Project URL** → `VITE_SUPABASE_URL`
  - **anon public** → `VITE_SUPABASE_ANON_KEY`

### 2.4. Fazer Deploy
1. Clique em **"Deploy"**
2. Aguarde alguns minutos ⏳
3. **Pronto!** Seu jogo estará online! 🎉

---

## 🎮 Compartilhar com Amigos

Após o deploy, você receberá um link tipo:
```
https://jogo-bioma.vercel.app
```

### Como Criar e Compartilhar Sala:

1. Acesse o link do jogo
2. Clique em **"JOGAR ONLINE"** → **"CRIAR SALA"**
3. Digite seu nome e crie a sala
4. **Copie o link da sala** (exemplo: `https://jogo-bioma.vercel.app?sala=ABC123`)
5. Envie para seus amigos no WhatsApp, Discord, etc.
6. Seus amigos clicam no link e entram direto!

---

## 🔄 Atualizações Futuras

Sempre que você fizer mudanças no código:

```bash
git add .
git commit -m "Descrição da mudança"
git push
```

O Vercel vai automaticamente detectar as mudanças e fazer um novo deploy! ✨

---

## ⚠️ Problemas Comuns

### Erro: "Environment variables not found"
- Verifique se adicionou as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no Vercel

### Erro: "Database connection failed"
- Verifique se as credenciais do Supabase estão corretas
- Confirme que o projeto Supabase está ativo

### Jogo não carrega
- Limpe o cache do navegador (Ctrl + Shift + R)
- Verifique o console do navegador (F12) para erros

---

## 📞 Suporte

Se tiver dúvidas, abra uma issue no GitHub ou consulte:
- Documentação Vercel: https://vercel.com/docs
- Documentação Supabase: https://supabase.com/docs
