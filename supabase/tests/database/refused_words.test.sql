-- Refused words: what the check catches, what it lets through, and the two functions
-- that use it to save a first name and a group name.
begin;
create extension if not exists pgtap with schema extensions;

select plan(40);

-- Fixtures, written as the table owner. Alice has no profile yet. The three invented
-- words show what is caught without a page of insults.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr');

insert into private.refused_word (rfw_word) values ('zorglub'), ('zoeuf'), ('zabbul');

-- ---------------------------------------------------------------------------
-- What is caught
-- ---------------------------------------------------------------------------
select ok(private.has_refused_word(n.name), 'refused: ' || n.reason)
  from (values
    ('zorglub', 'the word itself'),
    ('ZorGLUB', 'capitals'),
    ('Zôrglüb', 'accents'),
    ('Zœuf', 'two letters in one'),
    ('ZŒUF', 'two letters in one, in capitals'),
    ('zorglubs', 'the plural'),
    ('Équipe Zorglub du lundi', 'a word among others'),
    ('les-zorglub_92', 'a word between signs'),
    ('Z0rglub', 'a digit for a letter'),
    ('Z0rglub!!', 'a digit for a letter, then an exclamation mark'),
    ('N@z!', 'signs for letters'),
    ('Zooorglub', 'a letter repeated'),
    ('Zabbbul', 'a double letter repeated'),
    ('Zabbbuuul', 'two letters repeated, one of them double'),
    ('KKKK', 'a letter added to three identical ones'),
    ('Zorglubsss', 'a plural repeated'),
    ('Zorglub92', 'a number stuck to the word'),
    ('z o r g l u b', 'letters set apart by spaces'),
    ('Z.O.R.G.L.U.B.', 'letters set apart by dots'),
    ('F.D.P', 'three letters set apart'),
    (E'zorg\u00adlub', 'a soft hyphen in the word'),
    (E'zorg\u200blub', 'a zero-width space in the word'),
    ('ｚｏｒｇｌｕｂ', 'full-width letters')
  ) as n (name, reason);

select is(
  (
    select string_agg(f.rfw_word, ', ' order by f.rfw_word)
    from private.refused_word f
    where not private.has_refused_word(initcap(f.rfw_word))
  ),
  null,
  'refused: every word of the list'
);

-- ---------------------------------------------------------------------------
-- What passes
-- ---------------------------------------------------------------------------
select is(
  (
    select string_agg(n.name, ', ')
    from unnest(array[
      'Constance', 'Connie', 'Connor', 'Conan', 'Consuelo', 'Adolphe', 'Oussama', 'Jihad', 'Isis',
      'Dick', 'Nazim', 'Nazir', 'Naziha', 'Fanny', 'Dominique', 'Monique', 'Nigel', 'Pedro',
      'Salomé', 'Jean-Baptiste', 'Anne-Lise', 'D’Artagnan', 'Zoé', 'Lætitia', 'Bo', 'J.', 'J. P.'
    ]) as n (name)
    where private.has_refused_word(n.name)
  ),
  null,
  'accepted: first names that look like a refused word'
);

select is(
  (
    select string_agg(n.name, ', ')
    from unnest(array[
      'Putte', 'Condom', 'Bitche', 'Nègrepelisse', 'Puteaux', 'Covoit Puteaux', 'Équipe 2x8',
      'Site 4', 'Bât. B1', 'A B C D', 'Les 35 h', 'RER A, quai 1', 'Lundi 8 h !', '2027',
      'Départ 5h17', 'Bâtiment B173', 'Pique-nique du vendredi', 'Les Enfoirés', 'Puteaux2'
    ]) as n (name)
    where private.has_refused_word(n.name)
  ),
  null,
  'accepted: towns, sites and working hours'
);

select is(
  (
    select string_agg(n.name, ', ')
    from unnest(array['Дмитрий', 'محمد', '美咲', 'Léa 🚗', '🚗', '!!!', '']) as n (name)
    where private.has_refused_word(n.name)
  ),
  null,
  'accepted: other alphabets, emoji and signs alone'
);

-- ---------------------------------------------------------------------------
-- Who can read the list
-- ---------------------------------------------------------------------------
select is(
  has_table_privilege('authenticated', 'private.refused_word', 'select'), false,
  'a user cannot read the list'
);

select is(
  has_table_privilege('anon', 'private.refused_word', 'select'), false,
  'a visitor cannot read the list'
);

select is(
  has_function_privilege('authenticated', 'private.has_refused_word(text)', 'execute'), false,
  'a user cannot call the check'
);

-- ---------------------------------------------------------------------------
-- First name: Alice, signed in, has none yet
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.set_profile('Zorglub') $$,
  'P0001', 'INVALID_FIRST_NAME',
  'a first name with a refused word is refused'
);

select is(
  (select count(*) from profile), 0::bigint,
  'a refused first name creates no profile'
);

select lives_ok(
  $$ select public.set_profile('Constance') $$,
  'another first name is saved'
);

select throws_ok(
  $$ select public.set_profile('Z0rglub') $$,
  'P0001', 'INVALID_FIRST_NAME',
  'changing a first name for a refused word is refused'
);

select is(
  (select prf_first_name from profile), 'Constance',
  'a refused change keeps the previous first name'
);

-- ---------------------------------------------------------------------------
-- Group name
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.create_group('Les zorglubs du lundi') $$,
  'P0001', 'INVALID_GROUP_NAME',
  'a group name with a refused word is refused'
);

reset role;

select is(
  (select count(*) from carpool_group), 0::bigint,
  'a refused group name creates no group'
);

set local role authenticated;

select lives_ok(
  $$ select public.create_group('Covoit Puteaux') $$,
  'another group name is saved'
);

select is(
  (select cpg_name from carpool_group), 'Covoit Puteaux',
  'the group has the name that was typed'
);

select is(
  (select count(*) from member where mbr_role = 'ADMIN'), 1::bigint,
  'the creator is the admin of the group'
);

select * from finish();
rollback;
