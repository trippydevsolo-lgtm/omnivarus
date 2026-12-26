-- One-time sort of 50 Uncatalogued repos into existing sectors (manual review 25 Dec 2026).
-- Approved by Trippy 25 Dec 05:56 UTC ("Sort 50 + lure check") for tonight's credit reset.
-- Guarded: moves a row only if id AND full_name match, it is unflagged and still Uncatalogued.
-- No scores, flags, labels or Calls change. 7 of the 50 were cleared by the lure check first.
with m(id, full_name, to_sector) as (values
  (1308157901::bigint, 'NVIDIA/NOCA', 'AI & Agents'),
  (1433904617::bigint, 'andyhuo520/digital-human-koubo', 'AI & Agents'),
  (1169471651::bigint, 'yazinsai/OpenOats', 'AI & Agents'),
  (1468649172::bigint, 'DeadInternetStudios/100x-engineer-skill', 'Coding Agents'),
  (1494162388::bigint, 'amElnagdy/design-hillclimb', 'Coding Agents'),
  (1477558518::bigint, 'ibelick/skills', 'Coding Agents'),
  (1466035287::bigint, 'xikhar/papercraft', 'Coding Agents'),
  (1482853152::bigint, 'xikhar/pixelcore', 'Coding Agents'),
  (1490001081::bigint, 'Jaciezyt/bot-avatar', 'Creative Coding'),
  (1493158862::bigint, 'SamG-Coder/ProcThreeTree', 'Creative Coding'),
  (1498030094::bigint, 'azakhary/humanoit', 'Creative Coding'),
  (1474216799::bigint, 'gokayfem/glsl-studies', 'Creative Coding'),
  (1494194672::bigint, 'lovisdotio/cloud-lab', 'Creative Coding'),
  (1459700211::bigint, 'siliconjungle/shapeshift-labs-ink-studio', 'Creative Coding'),
  (1488958466::bigint, 'xikhar/playbanana3', 'Creative Coding'),
  (1503736397::bigint, 'BreadJS/elnino', 'Cybersecurity'),
  (1508375396::bigint, 'Albert-Weasker/awesome-geo-benchmarks', 'Data & Analytics'),
  (1499814479::bigint, 'facebookincubator/origami-oss', 'DevTools'),
  (1504286955::bigint, 'sudo-kw/wasmshake', 'DevTools'),
  (1504983209::bigint, 'taehnkim/webxtract', 'DevTools'),
  (904062647::bigint, 'tuanngocptn/nport', 'DevTools'),
  (3678731::bigint, 'webpack/webpack', 'DevTools'),
  (9384267::bigint, 'electron/electron', 'Frameworks'),
  (237159::bigint, 'expressjs/express', 'Frameworks'),
  (69495170::bigint, 'fastify/fastify', 'Frameworks'),
  (1493585701::bigint, 'cr545l/offidia', 'Frontend'),
  (1502932759::bigint, 'tt-a1i/html-canvas', 'Frontend'),
  (1493021503::bigint, 'Infatoshi/cs2.c', 'GameDev'),
  (1504885598::bigint, 'Return7-T/hd2d-world-builder', 'GameDev'),
  (1498097530::bigint, 'castor639/airglide', 'GameDev'),
  (1495225775::bigint, 'earthtojake/swingverse', 'GameDev'),
  (11081405::bigint, 'auth0/node-jsonwebtoken', 'Identity & Crypto'),
  (9305860::bigint, 'brix/crypto-js', 'Identity & Crypto'),
  (438441323::bigint, 'go-webauthn/webauthn', 'Identity & Crypto'),
  (7391446::bigint, 'googleapis/php-jwt', 'Identity & Crypto'),
  (19029120::bigint, 'indutny/elliptic', 'Identity & Crypto'),
  (494471755::bigint, 'tink-crypto/tink-java', 'Identity & Crypto'),
  (1488556006::bigint, 'QwenLM/Qwen-SVG', 'LLMs'),
  (1490375340::bigint, 'lxe/inference-optimization', 'LLMs'),
  (1473146592::bigint, 'EVWD1337/NinebotDebug', 'Mobile'),
  (1462376421::bigint, 'Taku-OS/taku-os', 'Mobile'),
  (1494241464::bigint, 'z1k1z/school-widget', 'Mobile'),
  (1316755412::bigint, 'GeorgeXie2333/usque-app', 'Rust'),
  (1470611610::bigint, 'google/anneal', 'Rust'),
  (1388640228::bigint, 'anothaDev/luci-theme-vantage', 'Self-hosted'),
  (1470430665::bigint, 'freedns-my/freedns', 'Self-hosted'),
  (1480781204::bigint, 'huladabang/luci-theme-maofan', 'Self-hosted'),
  (27193779::bigint, 'nodejs/node', 'Systems'),
  (1497746849::bigint, 'xoreaxeaxeax/brainfuck-inside', 'Systems'),
  (1495055904::bigint, 'FONSmartChain/fsc-signet', 'Web3')
),
upd as (
  update public.repos r set sector = m.to_sector
  from m
  where r.id = m.id and r.full_name = m.full_name
    and coalesce(r.flagged,false) = false and r.sector = 'Uncatalogued'
  returning r.id
)
select count(*) as moved from upd;
-- Expect moved = 50 (fewer only if a repo was flagged or re-sorted since; more is impossible). Stop and report if moved > 50.
-- Check after: select count(*) from repos where coalesce(flagged,false)=false and sector='Uncatalogued';  -- expect 107 - moved (57 if all moved)
