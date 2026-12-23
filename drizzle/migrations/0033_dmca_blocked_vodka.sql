-- 0033: manual review (23 Dec 2026). Hides skuza-oss/vodka, which GitHub has blocked over a DMCA takedown. Sticky via the activity-lure id so a refresh does not bring it back.
with upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure',
        'label', 'Hidden: GitHub blocked this repo over a DMCA takedown',
        'detail', 'Manual review 23 Dec 2026: GitHub shows this repository as disabled following a DMCA takedown notice, so its code cannot be viewed or checked. Hidden until GitHub restores it.'))
  where r.full_name = 'skuza-oss/vodka'
    and r.flagged = false
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual review: GitHub DMCA takedown (migration 0033).'
from upd;