-- 0037: manual lure review (23 Dec 2026). Hides 5 Lossless Scaling lure repos. Sticky via the activity-lure id.
-- Lossless Scaling is a paid Steam app; these offered "patched"/"download" copies (README + images only,
-- same description copied across accounts made seconds apart). All 5 repos and owner accounts now 404 on GitHub.
with upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure',
        'label', 'Hidden after a manual lure review',
        'detail', 'Manual review 23 Dec 2026: offered a "patched" free download of the paid app Lossless Scaling, with only a README and images; the repo and its owner account are gone from GitHub.'))
  where r.id in (1265145372, 1504742978, 1503684455, 1503753237, 1495367257)
    and r.flagged = false
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual lure review, Lossless Scaling batch (migration 0037).'
from upd;
-- Verify: exactly 5 guard_log rows; all 5 ids flagged, early_score null.