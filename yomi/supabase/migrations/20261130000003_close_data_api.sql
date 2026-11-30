-- Supabase grants its public Data API roles (anon, authenticated) table
-- privileges on everything in the public schema by default. Row level security
-- already gives them no rows; this removes the privileges as well, so these
-- tables are not reachable through the Data API at all.

do $$
declare
  api_role text;
begin
  foreach api_role in array array['anon', 'authenticated'] loop
    if exists (select from pg_roles where rolname = api_role) then
      execute format('revoke all on messages, items, login_attempts, mail_accounts from %I', api_role);
    end if;
  end loop;
end
$$;
