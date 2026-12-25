-- Manual review (24 Dec 2026), approved by Trippy 13:08 UTC. Hides six repos found in the widget/tool audit.
-- Sticky via the activity-lure id so a refresh does not bring them back. Guarded on both id and full_name.
with targets(id, full_name, label, detail) as (values
  (1491977658::bigint, 'AmberVendorRuminate/btcrecover-Enhanced',
   'Hidden: removed by GitHub',
   'Manual review 24 Dec 2026: an "-Enhanced" copy of a crypto wallet recovery tool, the same pattern as other hidden lures. GitHub has removed the repository and its account.'),
  (1493041586::bigint, 'VGLALALA/vodka-rdna',
   'Hidden: GitHub blocked this repo over a legal takedown',
   'Manual review 24 Dec 2026: a fork of skuza-oss/vodka, which is hidden over a DMCA takedown. GitHub shows this repository as unavailable for legal reasons (451), so its code cannot be checked.'),
  (1498042957::bigint, 'jasersandi/AI-Girlfriend-Photo-Video-Generator',
   'Hidden: coordinated promotion',
   'Manual review 24 Dec 2026: one of four look-alike repos from accounts created the same day, mainly advertising outside websites, with star growth far beyond the accounts'' activity. Not a malware finding.'),
  (1501058831::bigint, 'erlansandi76/AI-Futa-Manhwa-Generator',
   'Hidden: coordinated promotion',
   'Manual review 24 Dec 2026: one of four look-alike repos from accounts created the same day, mainly advertising outside websites, with star growth far beyond the accounts'' activity. Not a malware finding.'),
  (1501052455::bigint, 'arkanapatrick/AI-Waifu-Generator',
   'Hidden: coordinated promotion',
   'Manual review 24 Dec 2026: one of four look-alike repos from accounts created the same day, mainly advertising outside websites, with star growth far beyond the accounts'' activity. Not a malware finding.'),
  (1500913374::bigint, 'anbianpatrick/AI-Manga-Girl-Generator',
   'Hidden: coordinated promotion',
   'Manual review 24 Dec 2026: one of four look-alike repos from accounts created the same day, mainly advertising outside websites, with star growth far beyond the accounts'' activity. Not a malware finding.')
),
upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure', 'label', t.label, 'detail', t.detail))
  from targets t
  where r.id = t.id and r.full_name = t.full_name
    and r.flagged = false
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual review 24 Dec 2026: six suspect repos (hide_six_suspect_repos).'
from upd;
-- Expect exactly 6 rows flagged and 6 guard_log rows. Stop and report if fewer or more.
