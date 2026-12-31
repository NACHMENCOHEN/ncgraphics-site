-- Already run (migration enquiries_delete_after_12_months, 31 December 2026).
-- For the Supabase project ncgraphics-site only (idvtjblsebcgqqljsvhr).
-- Once a day at 03:17 UTC: delete contact form enquiries sent more than 12 months ago. No other table.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'delete-old-enquiries',
  '17 3 * * *',
  $$delete from public.enquiries where created_at < now() - interval '12 months'$$
);

-- To stop it (enquiries already deleted do not come back): select cron.unschedule('delete-old-enquiries');
