-- A first name and a group name are seen by colleagues: a short list of insults and
-- hateful, sexual or criminal words is refused when either is saved.
--
-- READER'S NOTICE: this file holds offensive words, in clear. They are here to be
-- refused, and in clear so that anyone can check what the app refuses and why.
--
-- The filter is a first barrier, not a judge. It compares whole words only, so that
-- Constance, Puteaux or Nègrepelisse pass, and it lets through two words stuck
-- together, a word cut in two or letters borrowed from another alphabet. The rest is
-- reported by the members and handled by hand, as the terms of use say.
--
-- Known collisions: a few surnames (Nègre, Batard) and places written in several words
-- (Cap Nègre, La Négresse in Biarritz) are refused too.

-- ---------------------------------------------------------------------------
-- The list
-- ---------------------------------------------------------------------------

-- Lower case, no accent, singular. A new word comes with a new migration.
create table private.REFUSED_WORD (
  RFW_WORD text primary key check (RFW_WORD ~ '^[a-z]{3,30}$')
);

revoke all on private.REFUSED_WORD from public, anon, authenticated;

-- Left out on purpose:
-- - mild or ambiguous words (con, cul, boulet, chatte, raton, mongol);
-- - words that are also first names (Adolf, Dick, Isis, Jihad, Oussama);
-- - words found in ordinary group names: « nique » (Pique-nique du vendredi) and
--   « enfoire » (Les Enfoirés, after the charity concert).
insert into private.REFUSED_WORD (RFW_WORD) values
  -- Insults and vulgar words
  ('asshole'), ('batard'), ('bitch'), ('branleur'), ('conard'), ('conasse'), ('connard'),
  ('connasse'), ('couille'), ('encule'), ('enculer'), ('enculeur'), ('fdp'),
  ('fuck'), ('fucker'), ('merde'), ('motherfucker'), ('niquer'), ('ntm'),
  ('petasse'), ('poufiasse'), ('pouffiasse'), ('putain'), ('pute'), ('salaud'), ('salopard'),
  ('salope'), ('shit'), ('trouduc'),
  -- Racist, antisemitic, homophobic and ableist words
  ('bamboula'), ('bougnoul'), ('bougnoule'), ('chintok'), ('faggot'), ('fiotte'), ('gouine'),
  ('mongolien'), ('negre'), ('negresse'), ('negro'), ('nigga'), ('nigger'), ('pede'),
  ('tantouze'), ('tarlouze'), ('triso'), ('youpin'), ('youtre'),
  -- Sexual words
  ('bite'), ('branlette'), ('cunt'), ('gangbang'), ('partouze'), ('pedophile'), ('penis'),
  ('porn'), ('porno'), ('slut'), ('sodomie'), ('violeur'), ('whore'),
  -- Nazism and terrorism
  ('daesh'), ('goebbels'), ('himmler'), ('hitler'), ('kkk'), ('nazi'), ('terroriste');

-- ---------------------------------------------------------------------------
-- The check
-- ---------------------------------------------------------------------------

-- Whether a name holds a refused word, however it is dressed up: capitals, accents,
-- invisible characters, digits for letters, spaced letters, repeated letters, plural.
create function private.has_refused_word(p_name text) returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_name text;
begin
  -- NFKD splits an accented letter into the letter and its accent, and turns full-width
  -- or stylised letters into plain ones. It leaves « œ » and « æ » alone.
  v_name := normalize(p_name, NFKD);
  v_name := regexp_replace(v_name, '[œŒ]', 'oe', 'g');
  v_name := regexp_replace(v_name, '[æÆ]', 'ae', 'g');
  -- Accents, then the characters that show nothing: soft hyphen, zero-width characters,
  -- writing directions, byte order mark.
  v_name := regexp_replace(
    v_name,
    '[\u0300-\u036f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]', '', 'g'
  );
  v_name := lower(v_name);

  return exists (
    with written (word) as (
      -- Without the number stuck before or after it, if there is one.
      select regexp_replace(w.word, '^[0-9]+|[0-9]+$', '', 'g')
        from regexp_split_to_table(v_name, '[^a-z0-9]+') as w (word)
      union
      -- Digits and signs read as letters, in a word that has at least one letter: the
      -- « 4 » of « Site 4 » stays a number, and so do two digits in a row (« 5h17 »,
      -- « B173 »). A final « ! » is punctuation or an « i ».
      select translate(r.word, '013457@$!', 'oieastasi')
        from regexp_split_to_table(v_name, '[^a-z0-9@$!]+') as w (word)
        cross join lateral (values (w.word), (rtrim(w.word, '!'))) as r (word)
        where w.word ~ '[a-z]' and w.word !~ '[0-9]{2}'
      union
      -- At least three letters in a row, each on its own.
      select regexp_replace(s.letters[1], '[^a-z]+', '', 'g')
        from regexp_matches(
          v_name, '(?:^|[^a-z0-9])([a-z](?:[^a-z0-9]+[a-z]){2,})(?![a-z0-9])', 'g'
        ) as s (letters)
    ),
    -- The plural, then each run of three identical letters or more, which stands for one
    -- to three of them: « connaaassse » becomes the pattern « conna{1,3}s{1,3}e ». A word
    -- holds only a-z and 0-9 here, so nothing in it is read as a pattern by accident.
    pattern (word) as (
      select regexp_replace(r.word, '(.)\1{2,}', '\1{1,3}', 'g')
        from written w
        cross join lateral (values (w.word), (regexp_replace(w.word, 's+$', ''))) as r (word)
    )
    select 1 from pattern p
      join private.refused_word f on f.rfw_word ~ ('^' || p.word || '$')
  );
end;
$$;

revoke all on function private.has_refused_word(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The two functions that save a name
-- ---------------------------------------------------------------------------

-- Same signatures and same codes as before: an app already installed shows its message
-- for a name that is not accepted. Only the check on refused words is new.

create or replace function public.set_profile(p_first_name text) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_first_name text := btrim(coalesce(p_first_name, ''));
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if char_length(v_first_name) not between 1 and 40 then
    raise exception 'INVALID_FIRST_NAME'
      using detail = 'a first name has 1 to 40 characters';
  end if;

  if private.has_refused_word(v_first_name) then
    raise exception 'INVALID_FIRST_NAME'
      using detail = 'a first name holds no refused word';
  end if;

  insert into public.profile (prf_user_id, prf_first_name)
    values (v_user_id, v_first_name)
    on conflict (prf_user_id) do update
      set prf_first_name = excluded.prf_first_name, prf_updated_at = now();
end;
$$;

-- The creator becomes the admin of the group and gets its first invitation code.
create or replace function public.create_group(p_name text, p_expires_in_days integer default 7)
returns table (group_id uuid, invitation_code text, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_group_id uuid;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not exists (select 1 from public.profile p where p.prf_user_id = v_user_id) then
    raise exception 'PROFILE_REQUIRED';
  end if;

  if char_length(v_name) not between 1 and 80 then
    raise exception 'INVALID_GROUP_NAME'
      using detail = 'a group name has 1 to 80 characters';
  end if;

  if private.has_refused_word(v_name) then
    raise exception 'INVALID_GROUP_NAME'
      using detail = 'a group name holds no refused word';
  end if;

  -- Anti-abuse cap: an account administers at most 5 groups at a time.
  perform pg_advisory_xact_lock(3, hashtext(v_user_id::text));

  if (
    select count(*) from public.member m
    where m.mbr_user_id = v_user_id and m.mbr_role = 'ADMIN' and m.mbr_left_at is null
  ) >= 5 then
    raise exception 'GROUP_LIMIT_REACHED'
      using detail = 'an account administers at most 5 groups';
  end if;

  insert into public.carpool_group (cpg_name) values (v_name) returning cpg_id into v_group_id;
  insert into public.member (mbr_group_id, mbr_user_id, mbr_role)
    values (v_group_id, v_user_id, 'ADMIN')
    returning mbr_id into v_member_id;

  return query
    select v_group_id, i.invitation_code, i.expires_at
    from private.issue_invitation_code(v_group_id, v_member_id, p_expires_in_days) i;
end;
$$;
