-- Reapply the fresh-account lure flag to six repos cleared by the old live build before the sticky rule shipped.
-- Matches migration 0026's activity-lure evidence and wording; no other repos are selected.
with hits as (
  select r.id, r.full_name, r.gain_24h, (r.details->'commits'->>'sampled')::int as commits
  from public.repos r
  where r.full_name in (
    'Laur403/ujam-virtual-bassist-rowdy-2',
    'sameerpowell/ecamm-live-windows',
    'Leafbranchcore1991/native-instruments-supercharger-gt',
    'fadiegorov1/tracktion-f-em',
    'songjerry1994/orchestral-tools-metropolis-ark-2',
    'WindLabs66/vienna-symphonic-library-vienna-instruments-pro'
  )
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
), upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure',
        'label', 'Brand-new account sending visitors to its own download page',
        'detail', 'Activity check: an owner account and repo under 30 days old, a star spike (+' || coalesce(h.gain_24h, 0) || ' stars in the last day), '
          || h.commits || ' commits, and a homepage on the owner''s own GitHub Pages site. Fake free-download repos for paid software look like this.'))
  from hits h
  where r.id = h.id
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged',
  'Fresh-account lure check, reapplied after the old live build cleared it (migration 0029). Checks now: activity-lure.'
from upd;
