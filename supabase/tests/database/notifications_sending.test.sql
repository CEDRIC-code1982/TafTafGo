-- Sending the messages: what Expo receives, the three attempts, what each answer and each
-- receipt changes, the messages that must not leave any more, and what is cleaned up.
begin;
create extension if not exists pgtap with schema extensions;

select plan(46);

-- Every time below is given to the functions, never read from the clock, except for the
-- cleaning. pg_net sends after the commit, and this file ends with a rollback: nothing leaves.

-- ---------------------------------------------------------------------------
-- Fixtures, inserted as the table owner
-- ---------------------------------------------------------------------------

-- Alice drives and is owed money. Bob has eight phones, Chloé none at first.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris', '2025-09-01 08:00+00');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-09-01', null);

insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at)
  select format('ExponentPushToken[bob-%s]', n), '22222222-2222-2222-2222-222222222222', 'android', now()
    from generate_series(1, 8) as n;

-- Bob rides in the first car, Chloé in the second one: a message about a trip leaves only for
-- someone aboard.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2027-03-10', 800, 3, '08:00', '18:00'),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2027-03-11', 800, 3, '08:00', '18:00');
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-01-05 08:00+00'),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', '2026-01-05 08:00+00');

-- Bob still has to pay Alice (1). Chloé says she did (2).
insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01');
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents, trf_declared_at) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 500, null),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300, '2025-12-02');

-- What the tests read, as the table owner. Each message is named by its title.
create temporary view message as
  select p.psh_id as id, p.psh_title as title, p.psh_status as status, p.psh_tries as tries,
      p.psh_position as place, p.psh_first_tried_at as first_tried_at,
      p.psh_next_try_at as next_try_at, p.psh_expires_at as expires_at,
      p.psh_request_id as request_id, p.psh_ticket_id as ticket_id,
      p.psh_receipt_request_id as receipt_request_id
    from private.push p;

-- ---------------------------------------------------------------------------
-- Nobody to tell
-- ---------------------------------------------------------------------------
select set_config('test.last_request', coalesce(max(id), 0)::text, true) from net.http_request_queue;

insert into private.trip_notice (trn_trip_id, trn_kind, trn_changed_at) values
  ('f0000000-0000-0000-0000-000000000002', 'CANCELLED', '2027-03-09 10:00+00');

select private.prepare_trip_pushes('2027-03-09 10:05+00');
select private.read_push_answers('2027-03-09 10:05+00');
select private.request_push_receipts('2027-03-09 10:05+00');
select private.send_pushes('2027-03-09 10:05+00');

select is_empty(
  $$
    select 'message' from private.push
      where psh_trip_id = 'f0000000-0000-0000-0000-000000000002'
    union all
    select 'notice' from private.trip_notice
      where trn_trip_id = 'f0000000-0000-0000-0000-000000000002'
  $$,
  'a passenger without a phone gets no message, and the notice is over'
);

select is_empty(
  $$
    select id from net.http_request_queue
      where id > current_setting('test.last_request')::bigint
  $$,
  'nothing is sent when there is no message'
);

-- ---------------------------------------------------------------------------
-- What Expo receives
-- ---------------------------------------------------------------------------
insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_transfer_id, psh_month, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_expires_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', null, null, 'CANCELLED', 'Trip', 'Texte', '{"screen": "DAY", "groupId": "aaaaaaaa-0000-0000-0000-000000000001", "date": "2027-03-10"}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-2]', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'e1000000-0000-0000-0000-000000000001', null, 'REFUSED', 'Transfer', 'Texte', '{}', '2027-03-09 09:59+00', null, '2027-03-09 09:59+00'),
  ('ExponentPushToken[bob-3]', 'aaaaaaaa-0000-0000-0000-000000000001', null, null, '2025-11-01', 'CLOSED', 'Month', 'Texte', '{}', '2027-03-09 10:30+00', null, '2027-03-09 10:00+00');

select is(
  (select private.to_expo_message(p) from private.push p where p.psh_title = 'Trip'),
  '{
    "to": "ExponentPushToken[bob-1]",
    "title": "Trip",
    "body": "Texte",
    "data": {"screen": "DAY", "groupId": "aaaaaaaa-0000-0000-0000-000000000001", "date": "2027-03-10"},
    "expiration": 1804663800,
    "priority": "high",
    "channelId": "trips",
    "sound": "default",
    "collapseId": "trip-f0000000-0000-0000-0000-000000000001",
    "tag": "trip-f0000000-0000-0000-0000-000000000001"
  }'::jsonb,
  'a message about a trip is urgent, and expires with the trip'
);

select results_eq(
  $$
    select m.content ->> 'title', m.content ->> 'priority', m.content ->> 'channelId',
        m.content ->> 'collapseId', m.content ->> 'tag'
      from (
        select p.psh_id as id, private.to_expo_message(p) as content
          from private.push p where p.psh_trip_id is null
      ) as m
      order by m.id
  $$,
  $$
    values
      ('Transfer', 'default', 'settlements', 'transfer-e1000000-0000-0000-0000-000000000001', 'transfer-e1000000-0000-0000-0000-000000000001'),
      ('Month', 'default', 'settlements', 'month-aaaaaaaa-0000-0000-0000-000000000001-2025-11', 'month-aaaaaaaa-0000-0000-0000-000000000001-2025-11')
  $$,
  'a message about money is not urgent, and has one subject per transfer or month'
);

-- ---------------------------------------------------------------------------
-- Three attempts: after 0, 5 and 15 minutes
-- ---------------------------------------------------------------------------
select private.send_pushes('2027-03-09 10:00+00');

select results_eq(
  $$
    select title, status, tries, place, first_tried_at, next_try_at, expires_at
      from message order by id
  $$,
  $$
    values
      ('Trip', 'SENDING', 1, 1, '2027-03-09 10:00+00'::timestamptz, '2027-03-09 10:05+00'::timestamptz, '2027-03-10 07:30+00'::timestamptz),
      ('Transfer', 'SENDING', 1, 0, '2027-03-09 10:00+00', '2027-03-09 10:05+00', '2027-03-10 10:00+00'),
      ('Month', 'WAITING', 0, null, null, '2027-03-09 10:30+00', null)
  $$,
  'due messages leave, oldest first, and one about money expires a day later'
);

select results_eq(
  $$
    select q.url, r.titles
      from (
        select m.request_id, array_agg(m.title order by m.place) as titles
          from message m where m.status = 'SENDING' group by m.request_id
      ) as r
      join net.http_request_queue q on q.id = r.request_id
  $$,
  $$ values ('https://exp.host/--/api/v2/push/send', array['Transfer', 'Trip']) $$,
  'the messages of a run share one request to Expo'
);

select results_eq(
  $$
    select e.content ->> 'title', (e.place - 1)::integer
      from net.http_request_queue q
      cross join jsonb_array_elements(convert_from(q.body, 'UTF8')::jsonb)
        with ordinality as e (content, place)
      where q.id = (select request_id from message where title = 'Trip')
      order by e.place
  $$,
  $$ select title, place from message where status = 'SENDING' order by place $$,
  'each message is in the request at the place written down for it'
);

-- The real answers of pg_net are read here: this request has none.
select private.read_push_answers('2027-03-09 10:04+00');

select results_eq(
  $$ select status from message where title = 'Trip' $$,
  $$ values ('SENDING') $$,
  'an answer may take five minutes'
);

select private.read_push_answers('2027-03-09 10:05+00');

select results_eq(
  $$ select status, tries, next_try_at, request_id from message where title = 'Trip' $$,
  $$ values ('WAITING', 1, '2027-03-09 10:05+00'::timestamptz, null::bigint) $$,
  'no answer in five minutes counts as a failed attempt'
);

select private.send_pushes('2027-03-09 10:05+00');

select results_eq(
  $$ select status, tries, first_tried_at from message where title = 'Trip' $$,
  $$ values ('SENDING', 2, '2027-03-09 10:00+00'::timestamptz) $$,
  'the second attempt leaves five minutes after the first'
);

select results_eq(
  $$
    select title, place, (count(*) over (partition by request_id))::integer
      from message where status = 'SENDING' order by id
  $$,
  $$ values ('Trip', 0, 1), ('Transfer', 0, 1) $$,
  'after an attempt that failed, each message has a request of its own'
);

-- One answer per request from now on.
select private.apply_push_answer(m.request_id, 500, 'Internal Server Error', '2027-03-09 10:06+00')
  from message m where m.title in ('Trip', 'Transfer');
select private.send_pushes('2027-03-09 10:14+00');

select results_eq(
  $$ select status, tries, next_try_at from message where title = 'Trip' $$,
  $$ values ('WAITING', 2, '2027-03-09 10:15+00'::timestamptz) $$,
  'the third attempt waits for the fifteenth minute'
);

select private.send_pushes('2027-03-09 10:15+00');

select results_eq(
  $$ select status, tries, expires_at from message where title = 'Transfer' $$,
  $$ values ('SENDING', 3, '2027-03-10 10:00+00'::timestamptz) $$,
  'the expiry counts from the first attempt, not from the last'
);

select private.apply_push_answer(m.request_id, null, null, '2027-03-09 10:16+00')
  from message m where m.title in ('Trip', 'Transfer');

select results_eq(
  $$ select title, status, tries from message order by id $$,
  $$ values ('Trip', 'FAILED', 3), ('Transfer', 'FAILED', 3), ('Month', 'WAITING', 0) $$,
  'a message is given up after three attempts'
);

-- ---------------------------------------------------------------------------
-- A request answered as a whole
-- ---------------------------------------------------------------------------
delete from private.push;

-- One request per case, for one message. Their numbers are negative: pg_net never gives such
-- ones.
insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_tries, psh_first_tried_at, psh_next_try_at, psh_expires_at, psh_is_alone, psh_request_id, psh_position, psh_created_at)
  select 'ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
      'CANCELLED', format('Case %s', n), 'Texte', '{}', 'SENDING', 1, '2027-03-09 10:00+00', '2027-03-09 10:05+00',
      '2027-03-10 07:30+00', true, -n, 0, '2027-03-09 10:00+00'
    from generate_series(1, 7) as n;

select private.apply_push_answer(a.request_id, a.status_code, a.content, '2027-03-09 10:01+00')
  from (
    values
      (-1, 429, '{"errors":[{"code":"TOO_MANY_REQUESTS"}]}'),
      (-2, 503, 'Service Unavailable'),
      (-3, null, null),
      (-4, 200, '<html>Bonjour</html>'),
      (-5, 200, '{"data":"\u0000"}'),
      (-6, 200, '{"errors":[{"code":"INTERNAL"}]}'),
      (-7, 400, '{"errors":[{"code":"VALIDATION_ERROR"}]}')
  ) as a (request_id, status_code, content);

select results_eq(
  $$ select title, status, next_try_at from message where title <> 'Case 7' order by title $$,
  $$
    values
      ('Case 1', 'WAITING', '2027-03-09 10:05+00'::timestamptz),
      ('Case 2', 'WAITING', '2027-03-09 10:05+00'),
      ('Case 3', 'WAITING', '2027-03-09 10:05+00'),
      ('Case 4', 'WAITING', '2027-03-09 10:05+00'),
      ('Case 5', 'WAITING', '2027-03-09 10:05+00'),
      ('Case 6', 'WAITING', '2027-03-09 10:05+00')
  $$,
  'too many requests, a failure of the server or an unreadable answer is tried again'
);

select results_eq(
  $$ select status, tries from message where title = 'Case 7' $$,
  $$ values ('FAILED', 1) $$,
  'a message refused in a request of its own is not tried again'
);

-- ---------------------------------------------------------------------------
-- One bad message among others
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_expires_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Bad', 'Texte', '{}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-3]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Good', 'Texte', '{}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00');

-- Both leave in one request, and Expo refuses it without saying which one is wrong.
select private.send_pushes('2027-03-09 10:00+00');
select private.apply_push_answer(
  (select request_id from message where title = 'Bad'), 400, '{"errors":[{"code":"VALIDATION_ERROR"}]}', '2027-03-09 10:01+00'
);

select results_eq(
  $$ select title, status, tries, next_try_at, request_id from message order by id $$,
  $$
    values
      ('Bad', 'WAITING', 0, '2027-03-09 10:01+00'::timestamptz, null::bigint),
      ('Good', 'WAITING', 0, '2027-03-09 10:01+00', null)
  $$,
  'messages refused together are put back at once, and this attempt does not count'
);

select private.send_pushes('2027-03-09 10:01+00');

select results_eq(
  $$
    select title, status, tries, place, (count(*) over (partition by request_id))::integer
      from message order by id
  $$,
  $$ values ('Bad', 'SENDING', 1, 0, 1), ('Good', 'SENDING', 1, 0, 1) $$,
  'messages refused together leave again, each in its own request'
);

select private.apply_push_answer(
  (select request_id from message where title = 'Bad'), 400, '{"errors":[{"code":"VALIDATION_ERROR"}]}', '2027-03-09 10:02+00'
);
select private.apply_push_answer(
  (select request_id from message where title = 'Good'), 200, '{"data": [{"status": "ok", "id": "ticket-good"}]}', '2027-03-09 10:02+00'
);

select results_eq(
  $$ select title, status, tries, ticket_id from message order by id $$,
  $$ values ('Bad', 'FAILED', 1, null::text), ('Good', 'ACCEPTED', 1, 'ticket-good') $$,
  'only the bad message fails, and the other one gets through'
);

-- The same, but the bad message goes with its phone before the answer is read.
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_expires_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Bad', 'Texte', '{}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-3]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Good', 'Texte', '{}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00');

select private.send_pushes('2027-03-09 10:00+00');
delete from private.push where psh_title = 'Bad';
select private.apply_push_answer(
  (select request_id from message where title = 'Good'), 400, '{"errors":[{"code":"VALIDATION_ERROR"}]}', '2027-03-09 10:01+00'
);

select results_eq(
  $$ select title, status, tries, next_try_at from message $$,
  $$ values ('Good', 'WAITING', 0, '2027-03-09 10:01+00'::timestamptz) $$,
  'a message refused with others leaves again, even when it is the only one left of its request'
);

-- The only message of a run is alone in its request, without any failure before.
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_expires_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Only', 'Texte', '{}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00');

select private.send_pushes('2027-03-09 10:00+00');
select private.apply_push_answer(
  (select request_id from message where title = 'Only'), 400, '{"errors":[{"code":"VALIDATION_ERROR"}]}', '2027-03-09 10:01+00'
);

select results_eq(
  $$ select title, status, tries from message $$,
  $$ values ('Only', 'FAILED', 1) $$,
  'the only message of a run fails at once when it is refused'
);

-- ---------------------------------------------------------------------------
-- A mixed answer, read by position
-- ---------------------------------------------------------------------------
delete from private.push;

-- The places run against the order of the rows. Place n goes to Bob's phone n + 1.
insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_tries, psh_first_tried_at, psh_next_try_at, psh_expires_at, psh_request_id, psh_position, psh_created_at)
  select format('ExponentPushToken[bob-%s]', n + 1), 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
      'CANCELLED', format('Place %s', n), 'Texte', '{}', 'SENDING', 1, '2027-03-09 10:00+00', '2027-03-09 10:05+00',
      '2027-03-10 07:30+00', -10, n, '2027-03-09 10:00+00'
    from generate_series(5, 0, -1) as n;

-- Six messages, five answers.
select private.apply_push_answer(
  -10, 200,
  '{"data": [
    {"status": "ok", "id": "ticket-0"},
    {"status": "error", "message": "Gone", "details": {"error": "DeviceNotRegistered"}},
    {"status": "error", "message": "Key", "details": {"error": "InvalidCredentials"}},
    {"status": "error", "message": "Slow down", "details": {"error": "MessageRateExceeded"}},
    {"status": "error", "message": "Unknown"}
  ]}',
  '2027-03-09 10:01+00'
);

select results_eq(
  $$ select place, status, ticket_id, next_try_at from message where place in (0, 1) order by place $$,
  $$ values (0, 'ACCEPTED', 'ticket-0', '2027-03-09 10:16+00'::timestamptz) $$,
  'a message taken by Expo keeps its ticket for a receipt, 15 minutes later'
);

select results_eq(
  $$ select place, status, ticket_id from message where place >= 2 order by place $$,
  $$ values (2, 'FAILED', null::text), (3, 'WAITING', null), (4, 'FAILED', null), (5, 'WAITING', null) $$,
  'an error fails, but a message slowed down or left without an answer is tried again'
);

select results_eq(
  $$
    select phn_push_token from private.phone
      where phn_user_id = '22222222-2222-2222-2222-222222222222'
      order by phn_push_token
  $$,
  $$
    values
      ('ExponentPushToken[bob-1]'), ('ExponentPushToken[bob-3]'), ('ExponentPushToken[bob-4]'),
      ('ExponentPushToken[bob-5]'), ('ExponentPushToken[bob-6]'), ('ExponentPushToken[bob-7]'),
      ('ExponentPushToken[bob-8]')
  $$,
  'only the phone the app was removed from is forgotten, not one refused for our own settings'
);

-- ---------------------------------------------------------------------------
-- Receipts
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_tries, psh_first_tried_at, psh_next_try_at, psh_expires_at, psh_ticket_id, psh_created_at)
  select format('ExponentPushToken[%s]', m.phone), 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
      'CANCELLED', m.title, 'Texte', '{}', 'ACCEPTED', 1, m.first_tried_at::timestamptz, m.next_try_at::timestamptz,
      '2027-03-10 07:30+00', format('ticket-%s', m.place), '2027-03-09 10:00+00'
    from (
      values
        (1, 'bob-1', 'Taken', '2027-03-09 10:00+00', '2027-03-09 10:15+00'),
        (2, 'bob-3', 'Too big', '2027-03-09 10:00+00', '2027-03-09 10:15+00'),
        (3, 'bob-4', 'Gone', '2027-03-09 10:00+00', '2027-03-09 10:15+00'),
        (4, 'bob-5', 'Not ready', '2027-03-09 10:00+00', '2027-03-09 10:15+00'),
        (5, 'bob-6', 'Too soon', '2027-03-09 10:45+00', '2027-03-09 11:00+00'),
        (6, 'bob-7', 'Too old', '2027-03-08 10:15+00', '2027-03-09 10:15+00')
    ) as m (place, phone, title, first_tried_at, next_try_at)
    order by m.place;

select private.request_push_receipts('2027-03-09 10:15+00');

select results_eq(
  $$ select title, receipt_request_id is not null, next_try_at from message order by id $$,
  $$
    values
      ('Taken', true, '2027-03-09 10:30+00'::timestamptz),
      ('Too big', true, '2027-03-09 10:30+00'),
      ('Gone', true, '2027-03-09 10:30+00'),
      ('Not ready', true, '2027-03-09 10:30+00'),
      ('Too soon', false, '2027-03-09 11:00+00'),
      ('Too old', false, '2027-03-09 10:15+00')
  $$,
  'a receipt is asked for after 15 minutes, and no longer after a day'
);

select results_eq(
  $$
    select q.url,
        (
          select array_agg(i.ticket_id order by i.ticket_id)
            from jsonb_array_elements_text(convert_from(q.body, 'UTF8')::jsonb -> 'ids') as i (ticket_id)
        )
      from net.http_request_queue q
      where q.id in (select receipt_request_id from message)
  $$,
  $$
    values (
      'https://exp.host/--/api/v2/push/getReceipts',
      array['ticket-1', 'ticket-2', 'ticket-3', 'ticket-4']
    )
  $$,
  'one request asks for all the receipts due'
);

select private.apply_push_receipts(
  (select receipt_request_id from message where title = 'Taken'), 500, 'Internal Server Error', '2027-03-09 10:16+00'
);

select results_eq(
  $$
    select title, status, receipt_request_id, next_try_at from message
      where title in ('Taken', 'Too big', 'Gone', 'Not ready') order by id
  $$,
  $$
    values
      ('Taken', 'ACCEPTED', null::bigint, '2027-03-09 10:31+00'::timestamptz),
      ('Too big', 'ACCEPTED', null, '2027-03-09 10:31+00'),
      ('Gone', 'ACCEPTED', null, '2027-03-09 10:31+00'),
      ('Not ready', 'ACCEPTED', null, '2027-03-09 10:31+00')
  $$,
  'receipts that could not be read are asked for again'
);

select private.request_push_receipts('2027-03-09 10:31+00');
select private.apply_push_receipts(
  (select receipt_request_id from message where title = 'Taken'), 200,
  '{"data": {
    "ticket-1": {"status": "ok"},
    "ticket-2": {"status": "error", "details": {"error": "MessageTooBig"}},
    "ticket-3": {"status": "error", "details": {"error": "DeviceNotRegistered"}}
  }}',
  '2027-03-09 10:32+00'
);

select results_eq(
  $$ select title, status from message where title in ('Taken', 'Too big', 'Gone') order by id $$,
  $$ values ('Taken', 'DELIVERED'), ('Too big', 'FAILED') $$,
  'the receipt says whether the message was delivered'
);

select results_eq(
  $$ select status, receipt_request_id, next_try_at from message where title = 'Not ready' $$,
  $$ values ('ACCEPTED', null::bigint, '2027-03-09 10:47+00'::timestamptz) $$,
  'a missing receipt is asked for again 15 minutes later'
);

select results_eq(
  $$
    select phn_push_token from private.phone
      where phn_push_token in ('ExponentPushToken[bob-3]', 'ExponentPushToken[bob-4]')
  $$,
  $$ values ('ExponentPushToken[bob-3]') $$,
  'a receipt also tells that the app was removed from a phone'
);

select private.read_push_answers('2027-03-09 12:00+00');

select results_eq(
  $$ select status from message where title = 'Not ready' $$,
  $$ values ('ACCEPTED') $$,
  'a message taken by Expo is never sent again for want of a receipt'
);

-- ---------------------------------------------------------------------------
-- Messages of no use any more
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at) values
  ('ExponentPushToken[chloe]', '33333333-3333-3333-3333-333333333333', 'ios', now());

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_transfer_id, psh_month, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_expires_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', null, null, 'CANCELLED', 'Trip over', 'Texte', '{}', '2027-03-10 07:25+00', '2027-03-10 07:30+00', '2027-03-10 07:25+00'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'e1000000-0000-0000-0000-000000000001', null, 'DECLARED', 'Payment withdrawn', 'Texte', '{}', '2027-03-10 07:25+00', null, '2027-03-10 07:25+00'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'e1000000-0000-0000-0000-000000000002', null, 'DECLARED', 'Payment declared', 'Texte', '{}', '2027-03-10 07:25+00', null, '2027-03-10 07:25+00'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'e1000000-0000-0000-0000-000000000002', null, 'REFUSED', 'Declared again', 'Texte', '{}', '2027-03-10 07:25+00', null, '2027-03-10 07:25+00'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', null, null, '2025-11-01', 'REMINDER', 'Bob owes', 'Texte', '{}', '2027-03-10 07:25+00', null, '2027-03-10 07:25+00'),
  ('ExponentPushToken[chloe]', 'aaaaaaaa-0000-0000-0000-000000000001', null, null, '2025-11-01', 'REMINDER', 'Chloe paid', 'Texte', '{}', '2027-03-10 07:25+00', null, '2027-03-10 07:25+00');

select private.send_pushes('2027-03-10 07:30+00');

select results_eq(
  $$ select status, tries from message where title = 'Trip over' $$,
  $$ values ('FAILED', 0) $$,
  'an expired message is not sent'
);

select results_eq(
  $$ select title, status, tries from message where title <> 'Trip over' order by id $$,
  $$
    values
      ('Payment withdrawn', 'FAILED', 0),
      ('Payment declared', 'SENDING', 1),
      ('Declared again', 'FAILED', 0),
      ('Bob owes', 'SENDING', 1),
      ('Chloe paid', 'FAILED', 0)
  $$,
  'a message about money leaves only while it is still true'
);

-- ---------------------------------------------------------------------------
-- An older message about a trip never leaves after a newer one
-- ---------------------------------------------------------------------------
delete from private.push;
select set_config('test.last_request', coalesce(max(id), 0)::text, true) from net.http_request_queue;

-- The first news is on its way when the second one is prepared for the same phone. The phone
-- bob-3 has only the first one.
insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_tries, psh_first_tried_at, psh_next_try_at, psh_expires_at, psh_request_id, psh_position, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'TIMES_CHANGED', 'First news', 'Texte', '{}', 'SENDING', 1, '2027-03-09 10:00+00', '2027-03-09 10:05+00', '2027-03-10 07:30+00', -20, 0, '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-3]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'TIMES_CHANGED', 'First news elsewhere', 'Texte', '{}', 'SENDING', 1, '2027-03-09 10:00+00', '2027-03-09 10:05+00', '2027-03-10 07:30+00', -20, 1, '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'TIMES_CHANGED', 'Second news', 'Texte', '{}', 'WAITING', 0, null, '2027-03-09 10:02+00', '2027-03-10 07:30+00', null, null, '2027-03-09 10:02+00');

select private.apply_push_answer(-20, 503, 'Service Unavailable', '2027-03-09 10:03+00');

-- As if the second news had been prepared after send_pushes gave up the older messages.
select is(
  private.hold_due_pushes(true, '2027-03-09 10:05+00'),
  array(select id from message where title = 'First news elsewhere'),
  'an older message is not picked, even when it was not given up yet'
);

select private.send_pushes('2027-03-09 10:05+00');

select results_eq(
  $$ select title, status, tries from message order by id $$,
  $$
    values
      ('First news', 'FAILED', 1),
      ('First news elsewhere', 'SENDING', 2),
      ('Second news', 'SENDING', 1)
  $$,
  'a message is given up once a newer one about the same trip exists for its phone'
);

select results_eq(
  $$
    select e.content ->> 'title'
      from net.http_request_queue q
      cross join jsonb_array_elements(convert_from(q.body, 'UTF8')::jsonb) as e (content)
      where q.id > current_setting('test.last_request')::bigint
      order by 1
  $$,
  $$ values ('First news elsewhere'), ('Second news') $$,
  'nothing is sent for the message given up'
);

-- ---------------------------------------------------------------------------
-- A seat given back before the next attempt
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_tries, psh_first_tried_at, psh_next_try_at, psh_expires_at, psh_request_id, psh_position, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'TIMES_CHANGED', 'Seat given back', 'Texte', '{}', 'SENDING', 1, '2027-03-09 10:00+00', '2027-03-09 10:05+00', '2027-03-10 07:30+00', -21, 0, '2027-03-09 10:00+00'),
  ('ExponentPushToken[chloe]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'TIMES_CHANGED', 'Still aboard', 'Texte', '{}', 'SENDING', 1, '2027-03-09 10:00+00', '2027-03-09 10:05+00', '2027-03-11 07:30+00', -21, 1, '2027-03-09 10:00+00');

select private.apply_push_answer(-21, 503, 'Service Unavailable', '2027-03-09 10:01+00');
delete from trip_member
  where tmb_trip_id = 'f0000000-0000-0000-0000-000000000001'
    and tmb_member_id = 'a0000000-0000-0000-0000-000000000002';
select private.send_pushes('2027-03-09 10:05+00');

select results_eq(
  $$ select title, status, tries from message order by id $$,
  $$ values ('Seat given back', 'FAILED', 1), ('Still aboard', 'SENDING', 2) $$,
  'whoever gave their seat back hears no more about the trip'
);

-- Bob gets in again, for the tests below.
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-01-05 08:00+00');

-- ---------------------------------------------------------------------------
-- A change of the trip not announced yet
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_transfer_id, psh_kind, psh_title, psh_body, psh_data, psh_is_alone, psh_next_try_at, psh_expires_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', null, 'TIMES_CHANGED', 'Trip', 'Texte', '{}', false, '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-3]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', null, 'TIMES_CHANGED', 'Trip alone', 'Texte', '{}', true, '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-5]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', null, 'TIMES_CHANGED', 'Trip over', 'Texte', '{}', false, '2027-03-09 10:00+00', '2027-03-09 10:01+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[chloe]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', null, 'TIMES_CHANGED', 'Other trip', 'Texte', '{}', false, '2027-03-09 10:00+00', '2027-03-11 07:30+00', '2027-03-09 10:00+00'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'e1000000-0000-0000-0000-000000000001', 'REFUSED', 'Transfer', 'Texte', '{}', false, '2027-03-09 10:00+00', null, '2027-03-09 10:00+00');
insert into private.trip_notice (trn_trip_id, trn_kind, trn_changed_at) values
  ('f0000000-0000-0000-0000-000000000001', 'CANCELLED', '2027-03-09 10:00+00');

select private.send_pushes('2027-03-09 10:01+00');

select results_eq(
  $$ select title, status, tries, next_try_at from message order by id $$,
  $$
    values
      ('Trip', 'WAITING', 0, '2027-03-09 10:00+00'::timestamptz),
      ('Trip alone', 'WAITING', 0, '2027-03-09 10:00+00'),
      ('Trip over', 'FAILED', 0, '2027-03-09 10:00+00'),
      ('Other trip', 'SENDING', 1, '2027-03-09 10:06+00'),
      ('Transfer', 'SENDING', 1, '2027-03-09 10:06+00')
  $$,
  'a message waits while a newer change of its trip is not announced, unless it expires'
);

delete from private.trip_notice;
select private.send_pushes('2027-03-09 10:02+00');

select results_eq(
  $$
    select title, status, tries from message
      where title in ('Trip', 'Trip alone') order by id
  $$,
  $$ values ('Trip', 'SENDING', 1), ('Trip alone', 'SENDING', 1) $$,
  'a message kept back leaves once no change is pending any more'
);

-- ---------------------------------------------------------------------------
-- Many messages at once
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_expires_at, psh_created_at)
  select 'ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
      'CANCELLED', 'Crowd', 'Texte', '{}', '2027-03-09 10:00+00', '2027-03-10 07:30+00', '2027-03-09 10:00+00'
    from generate_series(1, 501);

select private.send_pushes('2027-03-09 10:00+00');

select results_eq(
  $$
    select r.message_count, r.first_place, r.last_place
      from (
        select request_id, count(*)::integer as message_count, min(place) as first_place,
            max(place) as last_place
          from message where status = 'SENDING' group by request_id
      ) as r
  $$,
  $$ values (100, 0, 99), (100, 0, 99), (100, 0, 99), (100, 0, 99), (100, 0, 99) $$,
  'a run sends five requests of 100 messages at most'
);

select is(
  (select count(*)::integer from message where status = 'WAITING'), 1,
  'what is left waits for the next run'
);

-- ---------------------------------------------------------------------------
-- Cleaning up. The real time is used here: the log of pg_cron is emptied as well.
-- ---------------------------------------------------------------------------
delete from private.push;

insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_next_try_at, psh_created_at) values
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Old', 'Texte', '{}', 'DELIVERED', now(), now() - interval '7 days 1 second'),
  ('ExponentPushToken[bob-1]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'CANCELLED', 'Recent', 'Texte', '{}', 'DELIVERED', now(), now() - interval '7 days');

update private.phone set phn_renewed_at = now() - interval '90 days 1 second'
  where phn_push_token = 'ExponentPushToken[bob-7]';
update private.phone set phn_renewed_at = now() - interval '90 days'
  where phn_push_token = 'ExponentPushToken[bob-8]';

insert into private.month_notice (mtn_group_id, mtn_month, mtn_day, mtn_kind) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', (now() - interval '90 days')::date - 1, 'CLOSED'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', (now() - interval '90 days')::date, 'REMINDER');

select lives_ok(
  $$ select private.purge_notifications(now()) $$,
  'the cleaning runs, down to the log of pg_cron'
);

select results_eq(
  $$ select title from message $$,
  $$ values ('Recent') $$,
  'a message is erased after 7 days'
);

select results_eq(
  $$
    select phn_push_token from private.phone
      where phn_push_token in ('ExponentPushToken[bob-7]', 'ExponentPushToken[bob-8]')
  $$,
  $$ values ('ExponentPushToken[bob-8]') $$,
  'a phone not renewed for 90 days is forgotten'
);

select results_eq(
  $$
    select mtn_kind from private.month_notice
      where mtn_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  $$,
  $$ values ('REMINDER') $$,
  'what a group was told is erased after 90 days'
);

-- ---------------------------------------------------------------------------
-- When it all runs
-- ---------------------------------------------------------------------------
select results_eq(
  $$
    select jobname::text, schedule::text, active from cron.job
      where jobname in ('prepare-trip-pushes', 'prepare-money-pushes', 'send-pushes', 'purge-notifications')
      order by jobname::text
  $$,
  $$
    values
      ('prepare-money-pushes', '* * * * *', true),
      ('prepare-trip-pushes', '* * * * *', true),
      ('purge-notifications', '20 2 * * *', true),
      ('send-pushes', '* * * * *', true)
  $$,
  'messages leave every minute, and the cleaning runs at night'
);

select * from finish();
rollback;
