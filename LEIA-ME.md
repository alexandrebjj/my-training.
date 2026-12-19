# My Training — primeira versão

Aplicativo PWA de registro de treino, com interface escura e funcionamento offline-first.

## O que já funciona
- Treinos A, B e C separados.
- Cadastro, edição e remoção de exercícios em cada treino.
- Séries com repetições, carga e descanso.
- Histórico da última sessão por exercício (aparece ao abrir o mesmo treino).
- Cronômetro de descanso com pausa, reinício e vibração quando suportada.
- Finalização e armazenamento das sessões no aparelho.
- Histórico geral e relatório básico por exercício.
- Exportação e restauração de backup JSON.
- PWA instalável e cache offline.

## Como abrir no Android
Para testar, hospede a pasta em um serviço HTTPS estático (por exemplo, GitHub Pages, Netlify ou Cloudflare Pages) e abra o endereço no Chrome. Use o menu do Chrome → **Instalar app** ou **Adicionar à tela inicial**. O PWA precisa ser servido por HTTPS (ou localhost) para instalar e usar o service worker.

Também pode testar no computador abrindo `index.html`, mas os recursos de instalação/offline dependem de servidor HTTPS.

## Armazenamento e nuvem
A versão atual salva localmente no navegador usando localStorage. A sincronização Supabase está preparada, mas exige criar seu próprio projeto Supabase e executar o SQL abaixo. Sem isso, o app continua funcionando localmente; faça backups regulares.

### Configuração Supabase
1. Crie um projeto em https://supabase.com.
2. Abra SQL Editor e execute:

```sql
create table if not exists public.training_backups (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.training_backups enable row level security;

create policy "anon can read main training backup"
on public.training_backups for select
to anon using (id = 'main');

create policy "anon can insert main training backup"
on public.training_backups for insert
to anon with check (id = 'main');

create policy "anon can update main training backup"
on public.training_backups for update
to anon using (id = 'main') with check (id = 'main');
```

3. Em Project Settings → API, copie Project URL e a chave `anon`/publishable.
4. No app, abra ⚙ Configurações, cole os dois valores e toque em **Salvar configuração e sincronizar**.

**Importante:** este modelo de sincronização é destinado a uso pessoal/teste e não implementa login nem isolamento por usuário. Qualquer pessoa com a chave pública e acesso ao endpoint pode ler/escrever o registro `main` se as políticas acima estiverem ativas. Para uso real com dados privados ou múltiplos usuários, a próxima etapa deve adicionar autenticação e políticas RLS por usuário. Não compartilhe a chave `service_role`.

## Limitações conhecidas desta primeira versão
- A sincronização simples compara o registro mais recente; ainda não faz mesclagem inteligente de sessões concorrentes entre aparelhos.
- O relatório compara primeira e última sessão registrada por exercício; ainda não é uma avaliação de treino ou recomendação médica.
- O plano A/B/C começa vazio para você cadastrar sua divisão real, sem presumir exercícios ou séries.

## Atualização v1.1 — instalação no Android
Esta versão inclui ícones PNG explícitos de 192×192 e 512×512, manifesto PWA com `scope` e `id`, e atualização do cache do Service Worker para melhorar o reconhecimento da opção de instalação pelo Chrome.

**Importante ao atualizar:** publique os arquivos desta versão no mesmo projeto/site Netlify e mantenha o mesmo endereço `https://vocal-chimera-7685df.netlify.app/`. Isso ajuda a preservar os dados locais já gravados neste endereço. Não crie um novo site se quiser manter o mesmo armazenamento local.

Depois de publicar, abra o endereço no Chrome, atualize a página e aguarde alguns segundos. Se a opção de instalação não mudar imediatamente, feche as abas do site, abra novamente e tente pelo menu ⋮. A disponibilidade da instalação depende também da versão do Chrome e da avaliação do próprio navegador.


## Atualização v1.2
O histórico agora permite excluir uma sessão individual pelo ícone de lixeira. O aplicativo pede confirmação antes de excluir. A exclusão remove apenas aquela sessão do histórico e dos relatórios; os exercícios cadastrados no plano permanecem.
