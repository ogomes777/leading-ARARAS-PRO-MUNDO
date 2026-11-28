-- ARARAS WORLD™ · Global Leaderboard (BETA) · SET77 Labs
-- Aplicar em um projeto Supabase dedicado ao Araras World.
-- Tabelas sem acesso direto (RLS sem políticas); todo acesso passa por funções SECURITY DEFINER.
-- Boards: 'beta' (produção pública, começa vazio) e 'dev' (testes; nunca aparece no jogo publicado).

create extension if not exists pgcrypto;

create table if not exists public.aw_players (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(nickname) between 3 and 16 and nickname ~ '^[A-Za-z0-9_. -]+$'),
  secret_hash text not null,
  created_at timestamptz not null default now(),
  last_submit_at timestamptz
);
create unique index if not exists aw_players_nick_unique on public.aw_players (lower(nickname));

create table if not exists public.aw_scores (
  player_id uuid not null references public.aw_players(id) on delete cascade,
  board text not null check (board in ('beta','dev')),
  mode text not null default 'livre' check (mode ~ '^[a-z_]{2,20}$'),
  best_score integer not null check (best_score >= 0),
  duration_s integer not null,
  game_version text not null,
  achieved_at timestamptz not null default now(),
  primary key (player_id, board, mode)
);
create index if not exists aw_scores_rank on public.aw_scores (board, mode, best_score desc, achieved_at asc);

alter table public.aw_players enable row level security;
alter table public.aw_scores  enable row level security;
revoke all on public.aw_players, public.aw_scores from anon, authenticated;

-- Registro de visitante: o cliente gera um segredo aleatório (não é senha); guardamos só o hash.
create or replace function public.aw_register_player(p_nickname text, p_secret text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  if p_secret is null or char_length(p_secret) < 24 then raise exception 'invalid_secret'; end if;
  insert into aw_players (nickname, secret_hash) values (trim(p_nickname), crypt(p_secret, gen_salt('bf', 8)))
  returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'nickname_taken';
end $$;

-- Envio de pontuação com verificação de identidade, limite de frequência e plausibilidade.
create or replace function public.aw_submit_score(
  p_player uuid, p_secret text, p_board text, p_mode text,
  p_score integer, p_duration integer, p_version text, p_stats jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_p aw_players; v_prev integer; v_improved boolean := false;
begin
  select * into v_p from aw_players where id = p_player;
  if not found or v_p.secret_hash <> crypt(p_secret, v_p.secret_hash) then raise exception 'unauthorized'; end if;
  if v_p.last_submit_at is not null and v_p.last_submit_at > now() - interval '10 seconds' then raise exception 'rate_limited'; end if;
  if p_board not in ('beta','dev') then raise exception 'invalid_board'; end if;
  if p_duration < 15 or p_duration > 21600 then raise exception 'invalid_duration'; end if;
  if p_score < 0 or p_score > p_duration * 150 + 5000 then raise exception 'implausible_score'; end if;
  update aw_players set last_submit_at = now() where id = p_player;
  select best_score into v_prev from aw_scores where player_id = p_player and board = p_board and mode = p_mode;
  if v_prev is null or p_score > v_prev then
    insert into aw_scores (player_id, board, mode, best_score, duration_s, game_version, achieved_at)
    values (p_player, p_board, p_mode, p_score, p_duration, left(p_version, 20), now())
    on conflict (player_id, board, mode) do update
      set best_score = excluded.best_score, duration_s = excluded.duration_s, game_version = excluded.game_version, achieved_at = excluded.achieved_at;
    v_improved := true;
  end if;
  return jsonb_build_object('improved', v_improved, 'best', greatest(coalesce(v_prev, 0), p_score), 'previous', v_prev);
end $$;

-- Ranking: desempate por quem alcançou a pontuação primeiro.
create or replace function public.aw_leaderboard(p_board text, p_mode text, p_limit integer default 10, p_offset integer default 0)
returns table (rank bigint, nickname text, best_score integer, achieved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.rank, r.nickname, r.best_score, r.achieved_at from (
    select rank() over (order by s.best_score desc, s.achieved_at asc) as rank, p.nickname, s.best_score, s.achieved_at
    from aw_scores s join aw_players p on p.id = s.player_id
    where s.board = p_board and s.mode = p_mode) r
  order by r.rank limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

create or replace function public.aw_player_rank(p_player uuid, p_board text, p_mode text)
returns table (rank bigint, best_score integer, total bigint)
language sql stable security definer set search_path = public as $$
  with r as (select player_id, best_score, rank() over (order by best_score desc, achieved_at asc) as rank
             from aw_scores where board = p_board and mode = p_mode)
  select r.rank, r.best_score, (select count(*) from r) from r where r.player_id = p_player
  union all select null, null, (select count(*) from r) where not exists (select 1 from r where player_id = p_player);
$$;

revoke all on function public.aw_register_player(text, text), public.aw_submit_score(uuid, text, text, text, integer, integer, text, jsonb),
  public.aw_leaderboard(text, text, integer, integer), public.aw_player_rank(uuid, text, text) from public;
grant execute on function public.aw_register_player(text, text), public.aw_submit_score(uuid, text, text, text, integer, integer, text, jsonb),
  public.aw_leaderboard(text, text, integer, integer), public.aw_player_rank(uuid, text, text) to anon;
