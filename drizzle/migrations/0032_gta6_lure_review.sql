-- 0032: manual lure review (23 Dec 2026). Hides 4 GTA 6 lure repos. Sticky via the activity-lure id.
with upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure',
        'label', 'Hidden after a manual lure review',
        'detail', case when r.full_name = 'skicarver522/VI-Emotes'
          then 'Manual review 23 Dec 2026: owner account and repo made the same week, one repo, large zip downloads plus tiny hotfix zips, for a game with no PC release. Fake free-download repos look like this.'
          else 'Manual review 23 Dec 2026: part of a batch of GTA 6 PC port repos made on 12 Dec; the repo and its owner account are gone from GitHub and a sister repo was already flagged for a password-protected download.' end))
  where r.full_name in (
      'WraithRegentBeam/GTA6-Vice-City-Windows-Research',
      'Villageuepincers/GTA6-Vice-City-Port-Research',
      'YottaFlamingo/GTA6-Vice-City-Desktop-Research',
      'skicarver522/VI-Emotes')
    and r.flagged = false
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual lure review, GTA 6 batch (migration 0032).'
from upd;