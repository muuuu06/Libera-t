-- 1. Tabla de usuarios 
create table if not exists public.users (
  id bigserial primary key,
  username text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- 2. Tabla de confesiones 
create table if not exists public.confessions (
  id bigserial primary key,
  user_id bigint references public.users(id) on delete set null,
  tiempo_relativo text not null default 'ahora',
  tema text not null default 'General',
  categoria text not null default 'Desahogo',
  titulo text not null,
  extracto text not null,
  contenido text not null,
  cluster_id int not null default 0,
  risk_flag boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. Tabla de comentarios 
create table if not exists public.comments (
  id bigserial primary key,
  confession_id bigint not null references public.confessions(id) on delete cascade,
  user_id bigint references public.users(id) on delete set null,
  contenido text not null,
  toxicity_score double precision not null default 0.0,
  is_hidden boolean not null default false,
  category text not null default 'neutro',
  cluster_id int not null default 0,
  created_at timestamptz not null default now()
);

-- Índices para acelerar consultas de comentarios, temas y clústeres
create index if not exists idx_confessions_cluster on public.confessions(cluster_id);
create index if not exists idx_confessions_tema on public.confessions(tema);
create index if not exists idx_comments_confession on public.comments(confession_id);
create index if not exists idx_comments_cluster on public.comments(cluster_id);