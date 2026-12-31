-- Already run (migration create_enquiries, 31 December 2026). For the Supabase project ncgraphics-site only (idvtjblsebcgqqljsvhr).
-- Keeps every enquiry from the contact form. It must exist before contact-mail/index.ts is deployed.
--
-- Who can read it: only the owner, in the Supabase dashboard (Table Editor > enquiries).
-- The website's public key cannot read, add, change or delete anything here: row level security is on
-- with no policies, and the public roles have no rights on the table at all.
-- Only the contact-mail function (server key) adds rows.
begin;

create table public.enquiries (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name       text not null check (length(name) <= 100),
  org        text check (length(org) <= 150),
  phone      text check (length(phone) <= 40),
  email      text check (length(email) <= 150),
  need       text check (length(need) <= 80),
  message    text check (length(message) <= 3000),
  mailed_at  timestamptz -- empty = the email to the business inbox did not go out
);

comment on table public.enquiries is 'Contact form enquiries. mailed_at empty = the email was not sent, follow up from here.';

alter table public.enquiries enable row level security;
revoke all on public.enquiries from public, anon, authenticated, service_role;
grant select, insert, update on public.enquiries to service_role;

commit;

-- To undo (this deletes every saved enquiry): drop table public.enquiries;
