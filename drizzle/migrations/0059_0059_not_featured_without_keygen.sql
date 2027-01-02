-- 0059: "keygen" no longer marks a repo not featured. The malware guard already flags keygen wording and
-- exempts ssh-keygen; here it would wrongly match descriptions like "ssh-keygen wrapper".
-- No stored row contained keygen wording when this ran, so no stored not_featured value needed recomputing.
create or replace function public.is_bypass_tool(p_name text, p_description text, p_topics text[])
returns boolean language sql immutable parallel safe as $fn$
  select (
      (t ~* '\mjailbreak\w*|越狱'
        and t ~* '\m(ai|llms?|gpt\w*|chatgpt|claude|gemini|antigravity|copilot|cursor|grok|deepseek|prompts?|models?|agents?)\M|模型|反重力')
      or t ~* '\m(bypass\w*|remov\w*|disabl\w*|strip\w*|evad\w*)[- ](the[- ])?(ai[- ]|llm[- ]|model[- ])?(safety|refusals?|guardrails?|content[- ]filters?|alignment)\M'
      or t ~* '\mabliterat\w*|破甲'
      or t ~* '\m(cracked|license[- ]?(bypass|crack\w*)|kms[- ]?activator|(windows|office)[- ]activator|drm[- ](removal|remover|bypass|strip\w*)|anti[- ]?cheat[- ]bypass)\M|注册机|破解版'
    )
    and not t ~* '\m(jailbreak|prompt[- ]injection)[- ]?(bench\w*|eval\w*|detect\w*|defen[cs]\w*|classif\w*|datasets?|guard\w*)|\m(defen[cs]\w*|defending|protect\w*)[- ](against|from)[- ]|\mbenchmark\w*|\msurvey\M|\m(vulnerability|security)[- ]scan\w*'
  from (select coalesce(p_name, '') || ' ' || coalesce(p_description, '') || ' ' || coalesce(array_to_string(p_topics, ' '), '') as t) s
$fn$;