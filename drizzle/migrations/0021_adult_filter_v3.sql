-- Adult filter v3, a copy of src/lib/adult.ts: promo age gates ("18+ only", "18+. Try it"),
-- the dchai.in promo link, doujin/hanime/ecchi/lewd terms and more promo-network topics.
-- Builders, the builder graph, rising builders, profiles and the Most watched sort use this.
CREATE OR REPLACE FUNCTION public.is_adult_repo(full_name text, description text, topics text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select full_name ~* $re$(\m(porn\w*|hentai|e-?hentai|exhentai|nsfw|nudity|nude|xxx|rule ?34\w*|onlyfans|xvideos|xhamster|xnxx|erotic\w*|futa(nari)?|deepnude|undress[- ]?ai|sex[- ]?toys?|doujin(shi)?|hanime|ecchi|lewd|waifu[- ]generator|spicy[- ](ai|clips?|videos?|photos?|chat))\M(?![- ]?(filter|block|blocker|blocking|detect|detection|detector|classifier|classification|moderation))|\m((for|pour|para)[- ]adult(e|o)?s|adult[- ](content|videos?|ai|api|sites?)|adults?[- ]only|hot[- ](ai[- ])?(photos?|pics|images?|videos?)|uncensored[- ](for[- ])?(18|adults?))\M|18 ?\+ ?only|(^|[^a-z])for 18 ?\+|18 ?\+\. ?(try it|start free|join free)|dchai\.in|成人)$re$
      or (coalesce(description, '') ~* $re$(\m(porn\w*|hentai|e-?hentai|exhentai|nsfw|nudity|nude|xxx|rule ?34\w*|onlyfans|xvideos|xhamster|xnxx|erotic\w*|futa(nari)?|deepnude|undress[- ]?ai|sex[- ]?toys?|doujin(shi)?|hanime|ecchi|lewd|waifu[- ]generator|spicy[- ](ai|clips?|videos?|photos?|chat))\M(?![- ]?(filter|block|blocker|blocking|detect|detection|detector|classifier|classification|moderation))|\m((for|pour|para)[- ]adult(e|o)?s|adult[- ](content|videos?|ai|api|sites?)|adults?[- ]only|hot[- ](ai[- ])?(photos?|pics|images?|videos?)|uncensored[- ](for[- ])?(18|adults?))\M|18 ?\+ ?only|(^|[^a-z])for 18 ?\+|18 ?\+\. ?(try it|start free|join free)|dchai\.in|成人)$re$ and coalesce(description, '') !~* $re$(block|filter|hosts|parental|safe ?search|moderation|detect|classif)$re$)
      or coalesce(topics, '{}') && array['hentai','e-hentai','exhentai','nsfw','porn','nudity','rule34','hentai-downloader','adult-content','adult-video','adult-ai','adult-api','onlyfans','xxx','uncensored-ai-image-video-generator','hentai2read','ai-futa-generator','ai-futanari-generator','ai-generated-futa','sextoys','undres','undress-ai','desnude-ia','wan-nsfw','nsfw-ai','ai-gf','ai-waifu','aigirl','ai-girfriend-call','virtual-girlfriend','doujin','doujinshi','hanime','e-hentai-viewer','ecchi','lewd','unrestricted-ai','uncensored-llm-2026','ai-nsfw','nsfw-generator','porn-generator','hentai-generator','ai-hentai']::text[];
$function$;
