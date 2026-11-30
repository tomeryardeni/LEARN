-- The app connects as its own database role, which can do nothing except
-- read and write Yomi's three tables. The role's password is set separately
-- (alter role yomi_app with password '...') and never stored in the repository.

do $$
begin
  if not exists (select from pg_roles where rolname = 'yomi_app') then
    create role yomi_app login;
  end if;
end
$$;

grant usage on schema public to yomi_app;
grant select, insert, update, delete on messages, items, login_attempts to yomi_app;

drop policy if exists "yomi app has full access" on messages;
create policy "yomi app has full access" on messages
  for all to yomi_app using (true) with check (true);

drop policy if exists "yomi app has full access" on items;
create policy "yomi app has full access" on items
  for all to yomi_app using (true) with check (true);

drop policy if exists "yomi app has full access" on login_attempts;
create policy "yomi app has full access" on login_attempts
  for all to yomi_app using (true) with check (true);
