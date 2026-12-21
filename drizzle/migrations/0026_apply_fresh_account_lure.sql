-- Malware guard: fresh-account lure check (see src/lib/guard.ts lureFlag). Applies the new rule once to repos already
-- on file, from stored details, so they are hidden now instead of at their next hourly pass. Same thresholds as the code:
-- owner account and repo under 30 days old, 15 or fewer commits, homepage on owner.github.io, and a star spike: 50+ stars
-- in a day, or 300+ stars already (the spike can cool off before this runs; checked 20 Dec: same 14 repos either way).
with hits as (
  select r.id, r.full_name, r.gain_24h, (r.details->'commits'->>'sampled')::int as commits
  from public.repos r
  where r.flagged = false
    and (r.gain_24h >= 50 or r.stars >= 300)
    and r.repo_created_at > now() - interval '30 days'
    and (r.details->'owner'->>'since')::timestamptz > now() - interval '30 days'
    and (r.details->'commits'->>'sampled')::int <= 15
    and lower(split_part(split_part(r.homepage, '://', 2), '/', 1))
        = lower(split_part(r.full_name, '/', 1)) || '.github.io'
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
  'Fresh-account lure check, applied once to stored repos (migration 0026). Checks now: activity-lure.'
from upd;
