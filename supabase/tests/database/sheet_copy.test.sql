begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(5);

insert into auth.users (id, email) values
    ('00000000-0000-4000-8000-000000000201', 'copy-a@example.test'),
    ('00000000-0000-4000-8000-000000000202', 'copy-b@example.test');
insert into public.profiles (id) values
    ('00000000-0000-4000-8000-000000000201'),
    ('00000000-0000-4000-8000-000000000202');
insert into public.sheets (id, owner_id, title, draft_content) values
    ('10000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000201',
     'Source', '{"problemIds":["gfg-bfs","gfg-dfs"]}');

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-000000000201';
select public.publish_sheet_link('10000000-0000-4000-8000-000000000201', now(),
    encode(sha256(convert_to('copy-' || repeat('a', 48), 'UTF8')), 'hex'));

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-000000000202';
select lives_ok(
    $$insert into public.sheets (id, owner_id, title, draft_content)
      select '10000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000202',
             content ->> 'title', jsonb_build_object('problemIds', content -> 'problemIds')
      from public.read_shared_sheet('copy-' || repeat('a', 48)) as content$$,
    'A signed-in viewer can save a snapshot as their own draft'
);
select throws_ok(
    $$insert into public.sheets (id, owner_id, title)
      values ('10000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000202', 'Again')$$,
    '23505', null, 'A repeated copy with the same ID is rejected'
);

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-000000000201';
select is(
    (select count(*) from public.sheets where id = '10000000-0000-4000-8000-000000000202'),
    0::bigint, 'The source owner cannot see the copy'
);
select public.revoke_sheet_link('10000000-0000-4000-8000-000000000201', now());
update public.sheets set title = 'Changed source', draft_content = '{"problemIds":[]}'
where id = '10000000-0000-4000-8000-000000000201';

set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-000000000202';
select is(
    (select title || (draft_content ->> 'problemIds') || status from public.sheets
     where id = '10000000-0000-4000-8000-000000000202'),
    'Source["gfg-bfs", "gfg-dfs"]draft', 'The copy keeps its content after the source changes'
);
with changed as (
    update public.sheets set title = 'My version'
    where id = '10000000-0000-4000-8000-000000000202' returning id
)
select is((select count(*) from changed), 1::bigint, 'The copied draft stays editable');
reset role;
select * from finish();
rollback;
