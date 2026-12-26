-- DRAFT, NOT APPROVED. Borderline 13 from the 25 Dec lure check (manual review 25 Dec 2026 ~08:40 UTC).
-- Run after sort_50, hide_23 and hide_11. Part A sorts 10, part B hides 1. Two repos are left Uncatalogued on purpose
-- (Minglink/Antigravity-jailbreak, iliaoke/AntiGravity-Unlocked: AI-tool restriction bypass tools, not malware, not featured in a sector).
-- Part A: guarded on id AND full_name, unflagged and still Uncatalogued. No scores, flags, labels or Calls change.
with m(id, full_name, to_sector) as (values
  (1460716130::bigint, 'zheznanohana/nekodrop', 'Systems'),
  (1471654666::bigint, 'isaac-btw/AmericasLauncher', 'GameDev'),
  (1490223392::bigint, 'sahib453/WinMac', 'GameDev'),
  (1491065997::bigint, 'seek0999v2/Polaris', 'GameDev'),
  (1472852514::bigint, 'Fanch-hui/agy-lab', 'Coding Agents'),
  (1461133538::bigint, 'nkjDSLcvanv/antigravity-codex-theme', 'Coding Agents'),
  (1501017030::bigint, '51bodila/101-percent-of-astra-6.3', 'Coding Agents'),
  (1499319429::bigint, 'SirilLM/siri-llm', 'LLMs'),
  (1492299338::bigint, 'museaigen/awesome-muse-prompts', 'AI & Agents'),
  (1497081023::bigint, 'IdentityCop/car-negotiation-skill', 'AI & Agents')
),
upd as (
  update public.repos r set sector = m.to_sector
  from m
  where r.id = m.id and r.full_name = m.full_name
    and coalesce(r.flagged,false) = false and r.sector = 'Uncatalogued'
  returning r.id
)
select count(*) as moved from upd;
-- Expect moved = 10. Stop and report if more.

-- Part B: hide 1, sticky via activity-lure id.
with targets(id, full_name, label, detail) as (values
  (1505568610::bigint, 'madriztra/Madify',
   'Hidden: unverified downloads',
   'Manual review 25 Dec 2026: says it is "written in Rust" but the repo holds no source code at all (18 files: README, images, changelog), only Setup.exe and Portable.zip downloads, pointed to from its own github.io page; about 550 stars in 4 days. Same pattern as known malware lures. Not a confirmed malware finding.')
),
upd as (
  update public.repos r
  set flagged = true, early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('id','activity-lure','label',t.label,'detail',t.detail))
  from targets t
  where r.id = t.id and r.full_name = t.full_name and coalesce(r.flagged,false) = false
    and not (coalesce(r.flag_reasons,'[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual review 25 Dec 2026: borderline-13 review, no source code, binary-only downloads (borderline_13).' from upd;
-- Expect exactly 1 row flagged and 1 guard_log row.
