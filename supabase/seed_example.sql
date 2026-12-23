-- ==============================================================================
-- OPCIONAL: Dados iniciais para testes manuais no Supabase SQL Editor.
-- Substitua '00000000-0000-0000-0000-000000000000' pelo UUID do seu usuário
-- (Authentication > Users no painel do Supabase).
-- ==============================================================================

-- select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', false);

-- insert into public.reading_items (user_id, title, author, kind, progress_unit, current_progress, total_progress)
-- values
--   ('00000000-0000-0000-0000-000000000000', 'Vagabond', 'Takehiko Inoue', 'manga', 'capitulo', 214, 327),
--   ('00000000-0000-0000-0000-000000000000', 'Hábitos Atômicos', 'James Clear', 'livro', 'pagina', 148, 320);

-- insert into public.fixed_costs (user_id, name, category, amount_cents, due_day)
-- values
--   ('00000000-0000-0000-0000-000000000000', 'Spotify Duo', 'Assinaturas', 2790, 10),
--   ('00000000-0000-0000-0000-000000000000', 'Academia', 'Saúde', 12990, 5);
