// Public changelog. Add an entry in the same change that ships a feature (PRODUCT) or changes a rule,
// threshold or data source (METHOD). Newest first. Dates are UTC days the change went live.
import { msg } from "@/i18n/messages";
export type ChangeEntry = { date: string; title: string; body: string };

export const PRODUCT_CHANGES: ChangeEntry[] = [
  {
    date: "2027-01-02",
    title: msg("Home page polish: clearer safety check, tidier phone swipes"),
    body: msg(
      'In the home page\'s "Is it safe?" list, the malware guard now says No flags or Flagged instead of Not found, which read as if there were no guard. On phones, the Call tags on Called it have a bigger tap area, and the cards at the edges of the Q-Day top 3 fade out instead of showing cut-off words. The chapter rail on desktop is now translated and sits on the right in Arabic, and the Arabic text for the Sectors section and the Calls cards was rewritten by hand. Display only: no database, score, label or Call changes.',
    ),
  },
  {
    date: "2027-01-02",
    title: msg("A shorter, clearer home page"),
    body: msg(
      "The home page is shorter: the space between sections is trimmed, the second live dossier in the Dossier section is gone (the one at the top stays), and the formulas fold behind one Show the formulas button above Honest answers. Radar dots are now coloured by sector group, and each filter chip shows its colour, so the chips are the key. The Early Signal weights show their final numbers at once instead of counting up. In Built in the open, stars and forks appear once they reach 10. On phones, the six ways to contribute are short rows and the sectors are one swipe row. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("The malware guard catches game-cheat lures and star batches"),
    body: msg(
      'The wording check now also catches cheat, trainer and mod-menu offers for popular games, fake PC versions of GTA 6 and "patched" paid apps offered for download. A new same-day star batch check flags young repos with only a few commits when five or more owners\' repos made the same day sit at nearly the same star count and one of them is already flagged. Flagged repos leave the lists as before, and their dossier keeps "This flag looks wrong". Under "Hide flagged repos", the Screener now says the guard can miss some and links to a report form. No score, label or Call changes.',
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Steadier home page, smaller phone headings, tab bar steps aside"),
    body: msg(
      "On a first visit the home page no longer jumps while its fonts load: the stand-in fonts now take up the same width, so the headline wraps the same way before and after. The Q-Day scan line moves without shifting the page. On phones, section headings are a step smaller, so most fit in three or four lines, and the bottom tab bar slides away with the top bar while you scroll down and comes back when you scroll up. The top bar also keeps tucking away after you open another page, not only on the first page you load. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Wider desktop pages, a header that steps aside, peeks on Called it"),
    body: msg(
      "On wide screens, Builders Rising and Builder moves use the full width: Rising shows three cards per row with Follow and Open together, and moves are slim rows with the pager inside the sort card. A Call page puts why it was called beside the receipt, and a builder with fewer than 10 repos gets their charts in a row under the repos instead of a sparse side column. The top bar slides away while you scroll down and comes back as soon as you scroll up. On the home page, the open Calls and latest results show the same repo peek as the Call board's next five. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Arabic dates and counts, wider info pages, compact Calls headers"),
    body: msg(
      "In Arabic, Hindi and Spanish, counts like 8 of 9 are translated and keep their numbers in place, and dates on Calls, Results and the Changelog use month names in the reader's language. The Scanner title is fixed in six languages. Pricing, Support & FAQ, About, Partners and Public API sit in a centred column on desktop, the Roadmap numbers sit in one row, and the Docs side menu starts level with the content. On phones the Calls subpages have a smaller header, so their own content starts higher. Display only: no database, score, label, threshold or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Home page: clearer tiles, a radar legend, and Call board on its own"),
    body: msg(
      "On the home page, the first feature tile shows the top riser with its momentum, and the Calls tile shows how many Calls hit at day 7 and when the first 30-day grade lands. The list of tools under the tiles is now a compact index. The radar has a legend: colour is the sector, the pulsing glow marks the top 5 by momentum, and smaller dots rank lower. Next up on the Call board and Called it now have their own section, and the Early Signal heading reads Spotted before it trended. Display only: no database, score, label, threshold or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Home Top 5 is the Call board's next five"),
    body: msg(
      "On the home page, Top 5 is now the first five rows of the Call board, titled Next up on the Call board, in the board's own order. Repos called in the last 30 days are left off, as on the board, and show in Called it right below. Each row shows the points and confidence it still needs for a Call, and the link goes to the Call board. The Method formulas sit on a lighter spec sheet that fades out to one side. Display only: no database, score, label, threshold or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Home Top 5 and Called it, clearer"),
    body: msg(
      "On the home page, Top 5 right now is now ranked from every repo past its 7-day warm-up, not only the loudest ones, and the big number on each row is the Early Signal score it is ranked by. Momentum sits smaller with its label. A repo that is a Call shows its Call number and Open, Hit or Miss instead of the same Breakout badge. Called it shows the open Calls as cards with stars now against the 7-day hit line and a bar, the last three graded Calls with their results, and the date the first 30-day grade lands instead of Warming up. Display only: no database, score, label, threshold or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Profile, contact, sign-in and 404 on the card design"),
    body: msg(
      "Your profile shows your account on a Signed in card, or a Not signed in card with the Sign in button. The contact form sits on a Message card and a sent message on a Sent card. Sign-in buttons share one card, and a failed sign-in now shows its note in your language. The 404 page and the GitHub repository analytics sections are cards. Error notes use a neutral outline instead of red, which stays for Call misses. Fixed the Rival dossier button, which was garbled in Arabic, Hindi, Korean and Chinese. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Builder graph and Rivals on the card design"),
    body: msg(
      "On the Builder graph, search, sector and zoom sit in one card above the map, the map and the selected-node panel are cards with a tab, and the two lists under it sit on cards with long names wrapping. On a repo's Rivals tab, the fight card table sits in a card tabbed with both repo names, and Closest alternatives is a card. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Docs, Community and Roadmap on the card design"),
    body: msg(
      "On the Docs, search and Open all sections share one card above the folded sections, each page's sections sit on one card, and the Other Docs pages links are cards with a tab. On Community, the live counts, the latest posts, How rooms work, Busiest rooms and the sector room list sit on cards. On the Roadmap, each future idea is a card with an Idea tab, approved requests and the Suggest a feature form sit on cards, and an upvote you gave is outlined instead of solid green. Empty and loading notes across the site use the same card. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Sector pages on the card design"),
    body: msg(
      "On each sector's page, the five questions (is growth broad or one hit, is it alive or stale, who builds it, are newcomers winning, is it speeding up) now sit on cards, with their figures side by side and thin rules between them. The three weekly ones carry a Last 7 days tab. Loudest signals, Signal mix, Languages, License tiers and Common topics each sit on their own card, and long repo and builder names wrap instead of being cut off. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("Builder profiles on the card design"),
    body: msg(
      "On a builder's page, Calls on their repos, Stars gained per day, Upkeep, Recent moves, Followers over time, Licenses, Who commits to their repos, Rank in their main sector, Also commits to and the two follower counts now sit on cards: figures side by side with thin rules, each list in the same card as its figures, and long repo names wrap instead of being cut off. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-02",
    title: msg("The sector map on the card design"),
    body: msg(
      "On Sectors, the Heat and Chart views now follow the Call board: the 1h, 24h and 7d windows and the chart readings sit in one card above the map or chart, the selected one uses the underline, and the heat map, its legend, the sector history chart and the Today, by sector bars each sit on their own card. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Legal pages on the card design"),
    body: msg(
      "Terms, Privacy, Cookies, Disclaimer and Takedown now share a tab row with the page you are on underlined, an On this page card with numbered links to each section, numbered section headings and a Contact card at the end. On translated pages the note that the English version applies sits in its own card. The legal text itself is unchanged, and wrong labels are fixed in Arabic, German, Japanese, Chinese, Russian, Portuguese and Hindi. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("The Changelog on day cards"),
    body: msg(
      "Each day on the Changelog and Method changes is now one card, with its date in the tab on top and the newest day marked Latest. Search, sort, dates and topics sit together in one filter card, the count and page buttons sit above the list as on the Call board, and the selected topic uses the underline. Wrong labels and intros are fixed in Arabic, German, Korean, Japanese, Chinese, Hindi, Russian, Spanish and Portuguese. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Page titles are centered"),
    body: msg(
      "The title at the top of every page is now centered like the landing page: the breadcrumbs, the small label, the big heading, the intro and the buttons right under it. Section headings further down stay lined up with the tables and text they belong to, so pages still read left to right, and right to left in Arabic. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("The Roadmap as a commit graph"),
    body: msg(
      "The main roadmap now reads like a git log: one line from the first shipped item to the last planned one. Shipped items sit on the solid green part as one-line commits with their date where our records give one, and open to show the details. A HEAD marker shows where we are today, work in progress branches off, and planned work sits on the dashed part. The Speed pass item now says later lab runs vary (46 to 67 on 30 Dec 2026) instead of implying the 100 still holds, and the Shipped, In progress and Planned labels are fixed in several languages. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Sort cards on phones, and the Sectors table on the card design"),
    body: msg(
      "Sorting now sits in one card above the list on every screen size, phones included: Screener, Weekly movers, Already called, Results, Early evidence and the Builders Rising and Moves tabs. On Sectors, search, filters, sort and CSV share that card, and the desktop table sits on the card design with ranks read 01, 02, 03. The builder profile's sector footprint and the sector history numbers table use the same table style. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Screener, Builders, Q-Day board and Sweep finds tables match the Call board"),
    body: msg(
      "On tablets and desktops these tables now follow the Call board: sort and filter buttons sit in one card above the table, the count and page buttons share the row under it, ranks read 01, 02, 03, and repo names wrap at the slash instead of being cut off. The Q-Day board shows each score with a bar and the 80 line for PQC-ready, and Builders link the loudest repo by its full name. The selected order button uses the underline everywhere, and the Japanese, Korean and Chinese PQC-ready labels are fixed. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("New badges on the new pages"),
    body: msg(
      "The five new pages and Early evidence carry a New mark in the menus, the phone menu and the footer for 14 days from the day they went live, then it goes away by itself. Nothing about you is read or stored to show it.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg(
      "About, Public API, Support, Pricing and Partners pages, and every page in the menus",
    ),
    body: msg(
      "Five new pages. About says what Omnivarus is, who runs it and the rules it keeps. Public API lists every free endpoint with an example request, the fields to read carefully, caching, the CSV download, RSS feeds and badges. Support and FAQ gathers the common questions in one searchable page, with Status, Contact, Corrections and Security at the bottom. Pricing says it plainly: everything is free, nothing is for sale today, and what money can never buy. Partners covers sponsors, data partners and investors, under the same rule. The menus and footer now also link Early evidence, Rising, Builder moves, Method changes and Ideas. Display only: no database, score, label or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Watchlist, Status, Badge and Scanner on the card design"),
    body: msg(
      "The last pages on the old design move to cards. Your watchlist shows each repo as the Screener's card, with saved repos Omnivarus doesn't track yet on their own card, and builders you follow as cards with their picture. Status puts the headline, each part, uptime and answer times on cards. The Scanner's latest reports are cards with the grade in the tab and the score out of 100, and a scan report's evidence steps, crypto libraries and other risks are cards. The report's readings, evidence steps and migration guide are now translated. Display only: no database, score, label or scan changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Q-Day on the card design"),
    body: msg(
      "The Q-Day clock and the readiness leaderboard move to the card design. The December 2026 curve watch, ML-KEM, ML-DSA and the three steps to take are cards, and the steps are now translated. On phones each library on the leaderboard is a card with its rank in the tab, green from a reading of 80, and Open scan in the footer. Library names wrap instead of being cut off. Display only: no database, score, label or scan changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Rising counts this week, with daily history; every builder move on pages"),
    body: msg(
      "Rising builders now compares the stars a builder's newest repo gained over the last 7 days with the usual pace of their older repos, instead of the repo's lifetime average. A big launch months ago no longer keeps a builder on the list. Rising shows 12 builders a page, and a Day picker opens Rising history: the list as it stood on each UTC day, kept from 1 Jan 2027 and never changed. Builder moves now lists every move on file, 24 a page, with a page box and newest or oldest first. Display only: no score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Builders on the card design"),
    body: msg(
      "The Builders page moves to the card design. The top three builders are tall cards with their rank in the tab, the first in green. In Cards view each builder is a card with the rank tab, Repos, Stars and Momentum side by side, the top-10% bar, and the loudest repo with Open in the footer. On phones the ranking is one card of rows, and on tablets and desktops the table sits on the same surface. Rising builders are cards with how many times faster their newest repo is in the tab, and Builder moves are cards with the day the move was seen. Builder and repo names wrap instead of being cut off, and the selected Table or Cards view uses the underline. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("The rest of Calls on the card design"),
    body: msg(
      "The Call board, Already called, Results, Sweep finds, Tamper-proof record and Early evidence move to the card design. On phones each board row, Call, result, find and evidence repo is a card with its rank or Call number in the tab and the full name wrapping at the slash instead of being cut off. A Call's tab is green for a Hit and red for a Miss; red stays reserved for Misses. The board's selected filter uses the underline, and a repo over the line is no longer shown in magenta, which stays for Breakouts and Q-Day. The record's latest fingerprint is a card with Check it now in the footer. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Compare on the card design"),
    body: msg(
      "Compare moves to the card design. Each chosen repository is a card with its chart line in the tab, the full name wrapping at the slash instead of being cut off, and Move left and Remove in the footer, now 44px on touch screens. Each verdict is a card with its title in the tab, green when it has a leader. The star growth chart, the phone metric cards and the tablet and desktop table sit on the same matte surface, and a winning value is marked by green bold text without a tinted cell. The verdict titles Speed, Stability, Safety and Setup are now translated. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Weekly movers on the card design"),
    body: msg(
      "Weekly movers is now a grid of cards: the rank in the tab, a Called #n tab when the repo has a Call, the full name wrapping at the slash instead of being cut off, Watch and Add to compare on every card, then stars gained, % growth and the stars a week ago and now side by side, with the trend line and Open in the footer. The figure the list is sorted by has a green label, and the selected sort and sector now use the underline like the rest of the site. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Screener spotlight, a calmer sorted column, and the sector coverage card"),
    body: msg(
      "The Current signal leader at the top of the Screener is now a spotlight card: the owner's avatar in a lit frame, the name, sector and labels, a bigger momentum figure with its trend line, stars, 24h, 7d and stars per day side by side, and Watch, Add to compare and Open dossier in the footer. Its light is one gradient, magenta only when the leader is a Breakout. In the Screener table, the sorted column no longer tints every cell green: its green header and arrow mark it. On a dossier's Trust & security tab, Coverage for this sector moves to the card design, with the coverage level in the tab and the sector's icon. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Screener: repos on the new cards"),
    body: msg(
      "Repo cards on the Screener, shown on phones and in Grid view, move to the matte card design used on Sectors and Calls: the rank sits in a tab notched into the top edge, magenta only when the repo is a Breakout, the three figures sit side by side with thin rules between them, and a footer bar holds the trend line and an Open button. The Current signal leader box becomes a wide card with its label in the tab, and a long repo name now wraps at the slash instead of being cut off. The table view and the Open repo box sit on the same card surface. In right-to-left languages such as Arabic, the thin rules between a card's figures now sit on the correct side, on the Screener and on every other card. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: radar backdrop, a wider product window and a Builders tab"),
    body: msg(
      "The photo behind the home page's opening is replaced by radar rings drawn in code, in one colour, with a single sweep that turns once when the page opens; the same radar returns behind the closing call to action. With no image to download, the headline is the first thing to paint on phones. On desktop the product window now sits in a full-width band, with a line above and below it, and the opening has more room. The window's Launches tab is replaced by Builders: the six builders whose newest repo is outrunning their own history the most, read only when you open the tab. Three more sections get an entrance that plays once: the What it is cards are dealt in one by one, the sector tiles arrive in rank order, and each formula in Method is typed out. Every animation uses only transform, opacity or clip-path and is off when your device asks for reduced motion. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Calls: why each Call was made, and evidence history"),
    body: msg(
      "Every Call receipt now has a Why it was called section: the readings saved with the Call at the moment it was made, with the Hacker News post and the score parts, never today's figures. They are part of the Call's fingerprint in the daily record, so they cannot change unnoticed. Every outside-evidence check is now also kept in an add-only evidence history, one row per repo per day, shown on each dossier under Evidence history and copied in the weekly backup. History starts on 1 Jan 2027; earlier checks were not kept.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Calls: Early evidence gets its own tab"),
    body: msg(
      "Early evidence now has its own tab under Called it, with every repo checked so far instead of the newest 60: 20 to a page, a page number you can type, and sorting by newest check, HN points, notable stargazers or Early Signal, plus filters for the kind of evidence and the sector. The page and filters stay in the address, so Back and shared links work. How it works is now a short lesson for newcomers in four steps, with a real graded Call as the example; the full rules stay in Docs.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: calmer section endings"),
    body: msg(
      "Each home page section now ends in the middle, under its heading, with its last link or note centred, and the faint backgrounds fade out at the top and bottom of every section instead of stopping at a hard line. Desktop and wide screens get more space between sections; phones keep the tighter spacing. On phones, the Watch and Add to compare buttons on the dossier and home page show only their icon, with the words kept for screen readers and as a tooltip. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: every box is a card"),
    body: msg(
      "The rest of the home page now uses the new card design: the four things Omnivarus does, the signal-label counts, the Early Signal parts and Top 5, the latest Calls, the safety checklist, the Q-Day checks and Top 3, the formulas, the Omnivarus repo card and the closing call to action. Each of the four offers has a numbered tab and an outlined action in its footer. The hover text on a contributor now says “1 commit” instead of “1 commits”, in every language. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Dossier: the repo header is a card"),
    body: msg(
      "The top of every dossier, with the repo name, description, tags and actions, is now a wide card in the new design, with the last reading and the actions in its footer bar. The second Compare button is gone: Add to compare does the same job, and the compare tray opens the comparison. The GitHub link is now an outline button, and a long repo name breaks after the slash on phones instead of mid-word. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Dossier: the new card design"),
    body: msg(
      "Boxes on every dossier tab now use the new Omnivarus card design: a matte black card with a lit edge and a cut corner. The Momentum score and Early Signal boxes get a tab on their top edge, magenta for Breakout and green for a Strong Early Signal, and the green glow around Strong is gone. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Sectors: cards say they open"),
    body: msg(
      "On phones and tablets each card in the Sectors table now says Show details under its figures, and Hide details once it is open, so it is clear the card opens. Opening one card still leaves the cards next to it unchanged. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Calls: the new card design"),
    body: msg(
      "Call receipts, the Top 5 on the Calls page and the links to the other Calls pages now use the new Omnivarus card design: a matte black card with a lit edge and a tab with the Call number, green when the 7-day grade was a hit. Each receipt ends with its Early Signal score and an Open receipt and share button. The Open button on sector cards now works too. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Sectors: a new card design"),
    body: msg(
      "Sector cards on the home page, the Sectors list on phones and tablets, and the figures at the top of each sector page now use the new Omnivarus card design: a matte black card with a lit edge, the sector's own line icon, a rank tab, and figures side by side with thin rules between them. Home page cards show median momentum, how many measured repos rose in 24 hours and the repo count, with the loudest repo at the bottom. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: sections stacked, more room between them"),
    body: msg(
      "Home page sections now run top to bottom instead of side by side: the live radar, the Early Signal parts and its Top 5, the dossier, the open-source box and the formulas and answers each sit below their heading, and there is more space between sections. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: one heading per section"),
    body: msg(
      "Each home page section now opens with its heading alone. The small number and label above every heading, which often repeated the same name twice, are gone. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: centered titles"),
    body: msg(
      "The home page's top section and section titles are now centered. The headline, search and jump links sit in the middle, the product window runs full width underneath, and each title's quieter second half starts on its own line. Paragraphs, cards, lists and FAQ answers stay left-aligned so they are easy to read. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Site menu: a floating bar on wide screens"),
    body: msg(
      "On wide screens the menu bar now floats just below the top of the page as a panel with a cut corner, and pages scroll underneath it. On phones the bottom tab bar stays out of the way while the home page's top section fills the screen, and slides back in once you scroll past it. Every other page shows it as before. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: a new look with a live product window"),
    body: msg(
      "The home page has a new look. There are no lines or bands between sections, titles have a quieter second half, and the top of the page is a product window with tabs for the live dossier, top movers, new launches and the Call record, with the radar's live numbers in its status bar. It replaces the separate live feed. A chip above the title links the latest graded Call, hit or miss, and a key hint shows that / opens search. The offer cards show small live pictures, and the sector tiles, Q-Day top 3, contributor cards and closing panel use the same card style as the rest of the site. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Home page: honest examples and wording"),
    body: msg(
      'The home page no longer shows your recently viewed repos (they are still in search, press /). The Early Signal text now says a Call needs a confidence of 60 as well as a score of 70. The example dossier is the loudest repo past its 7-day warm-up instead of a day-old spike, and its "Is it safe?" list now shows the stored security policy and Dependabot checks instead of "Not read yet". The dossier list names the current tabs, the sector tiles fill two full rows on wide screens, "0 days since last push" reads "Pushed today", the hero\'s Calls count is translated, and the Q-Day top 3 explains "256-bit curve: under watch". Display only: no database, score, label, flag or Call changes.',
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Clearer translations on the main pages"),
    body: msg(
      "Hand-checked fixes across the 10 other languages on the home page, menus, footer, Docs index and every Called it page. Arabic had 177 lines still in English, a stray English “s” followed the binary file count in every language, some Hindi buttons had lost their words (Follow showed only the name), and machine-garbled lines such as the Call board's warm-up count were rewritten. Words only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Overview and People & risk answer what you ask before adopting a repo"),
    body: msg(
      "The Overview now opens with four answers before the Momentum score: is it maintained, does it ship releases (latest version, how often, and whether it is still 0.x), can you use it under its license, and are there safety warnings, each linked to its evidence. People & risk adds how long pull requests typically take to merge, how many merged ones came from outside the team, how long issues take to close, open issues apart from open pull requests, the files that show how to contribute and get help, and a plain note when most recent commits come from one person. Read live from GitHub when the tab opens, kept for six hours; typical times need at least 5 items. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("The Code tab finds tests anywhere and shows what to install"),
    body: msg(
      "The Code tab said “Tests · none” for repos such as Ollama, whose Go tests sit beside the code, because it only looked for a tests folder at the root. It now finds test files anywhere in the file list. Quick launch shows the full clone and cd commands without cutting them off, with one button to copy them all, plus the install line for a package on npm, crates.io or PyPI when the registry's page links back to the repo. Two new panels show the repo's size, biggest folders and dependency count, and the files that tell coding agents how to work in it (AGENTS.md, CLAUDE.md and others) or set up a dev container. Read live from GitHub and the public registries when the tab opens, kept for six hours. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("The Call board shows every gap to a call, and how much evidence a repo has"),
    body: msg(
      "A repo one point under the score line read “1 points to go” even when its confidence was under its line too, so reaching 70 would not have made a call. The board now shows both gaps when both are short, and says “1 point to go” for one. A repo short on confidence also shows how many of the formula's 100 points have evidence, such as 60 of 100, so you can see the gap is missing evidence, not a weak signal. Some confidence labels were also mistranslated (Korean said anger). Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Rivals are picked by shared topics, not just the sector"),
    body: msg(
      "A dossier's Rivals tab set every repo against the fastest riser in its sector, even when the two did different things. Rivals are now the tracked repos whose topics overlap most with it, and a repo that lists many topics counts for less, so it can't match everything. Ties go to the same sector, then the most stars per day, and a repo from another sector needs two shared topics and a close overlap. The fight card says which topics the two share, each alternative shows how many it shares, and the momentum column is labelled. A repo pulled in on demand, with no sector yet, now gets rivals too when its topics match. Only which repos are shown changed: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Jump links on the Trust & security tab"),
    body: msg(
      "The Trust & security tab of a dossier now opens with a row of links, one for each check every repo gets. On a phone the tab runs to 6,000px or more, so one tap takes you straight to the check you came for. Every panel stays open as before. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Selected tabs are underlined, and sign-out and delete buttons are neutral"),
    body: msg(
      "Selected tabs, toggles and filter chips now show green text with a green underline instead of a solid green block, so solid green marks only the main action on a screen. Sign out, Delete and invalid form fields now use a neutral outline instead of magenta, which stays for Breakouts and Q-Day. The Sign out and Remove labels were also mistranslated in some languages (Japanese and Korean said sign up, Russian said subscribe). Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Sticky bars and jump links no longer hide under the header"),
    body: msg(
      "On narrow phones the status strip wraps and the header grows, so the sticky tab bars slid under it and jump links landed behind it. The header now reports its real height, so tab bars, side menus and anchors on Called it, Sectors, Screener, Movers, Builders and the home page sit just below it on every screen size. Tab-strip arrows and fades now follow the reading direction in Arabic, and bottom-bar labels such as Watchlist fit on 320px phones. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Security checks moved to Trust & security"),
    body: msg(
      "A dossier's security checks (Coverage for this sector, Built for this repo and every safety panel, from Supply chain to Identity and passkeys) were on People & risk, mixed in with who builds the repo. They now sit on the Trust tab, renamed Trust & security, after the star checks. People & risk keeps the author, maintainer concentration, license, upkeep and Q-Day readiness. Old links to a safety panel open it on its new tab. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Dossier tabs open on their own content on phones"),
    body: msg(
      "On a phone, the Trust, People & risk, Code, Rivals and Community pages opened on the repo header alone: topics, the reading line, share and action buttons filled the first screen, and the tab's own content started below it. On those pages phones now show the repo name, its signal and sector, and one Details and actions button that opens the rest. The Overview and wider screens are unchanged, and a reading older than usual always stays in sight. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Lighter pages in every language but English"),
    body: msg(
      "Every page in another language carried all of that language's text, about 1 MB, so each page you opened downloaded it again. The text now comes in its own file that your browser keeps, so it downloads once. A German Calls page went from about 1 MB to about 54 KB. English pages were never affected. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Faster Sectors page"),
    body: msg(
      "The Sectors page read the whole catalogue on every visit, so it took about a second before anything showed. Its numbers are now saved right after each hourly reading, and visitors read the saved copy. The time shown with each view still says when the numbers were read. No new tables, and no score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Fresh link previews"),
    body: msg(
      "Shared Omnivarus links could keep an old preview picture: on 31 Dec Discord still showed 1 graded Call on a Calls link after five had graded, because apps keep a picture for as long as its address stays the same. Preview pictures now get a new address every hour, so an app that reads the page again fetches the current numbers. An app that keeps the whole preview for days can still show the old one until it reads the page again. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Bigger tap targets on Builders"),
    body: msg(
      "On phones the Builder moves links were only about 18px tall, and the Follow buttons and tablet page numbers were 36px. Builder and repo links in Moves, Follow buttons and page numbers across the site are now at least 44px tall on any touch screen, phones and tablets alike. With a mouse on a wider screen they keep their smaller size. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Followers trending is now Most followed"),
    body: msg(
      "With only a handful of follows on Omnivarus so far, the Followers trending tab numbered builders 01, 02, 03 on ties of one follow each. The tab is now called Most followed, and until there are 25 follows in total it lists builders by total follows, then by name, with no numbered ranks. From 25 follows it ranks by new follows this week again. The old /followers link still works. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Builders are ranked by their best repo"),
    body: msg(
      'The Ranked tab added up the momentum of each builder\'s best 3 repos, so three middling repos could outrank one much stronger repo, and the ranking could disagree with the top repo on the builder\'s own profile. Builders are now ranked by the momentum of their best repo, the same top repo their profile shows, and a falling repo still never pulls anyone down. Sector links on the Sectors page also carry the word "sector" for screen readers and search engines, so a bare "Go" link no longer reads as "go here". No database, Early Signal, label, flag or Call changes.',
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Rising shows both speeds in full on phones"),
    body: msg(
      "On a phone, each Rising row cut its line off before the usual speed, and big numbers had no thousands separator (×2632.2). The newest repo's name now has its own line, and both speeds sit in full on the line below, written in the page language's number format. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Each Builders tab has its own intro and page title"),
    body: msg(
      "Ranked, Rising, Builder moves and Followers trending each open with a line saying what that tab shows, and each has its own page title and link preview, so a shared link to a tab no longer reads like the Ranked page. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("No first-day scores in Sweep finds"),
    body: msg(
      "Sweep finds showed an Early Signal number for repos tracked for only a day, often 100 from a single part of the formula. It now follows the same rule as every other page: warming up until there are 7 days of readings, and a dash while the evidence is still thin. Closest to qualifying on the Calls page also leaves out repos whose score rests on less than half the formula. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profile fixes: sector rank and search"),
    body: msg(
      "The Rank in their main sector panel added up 7-day percentages and showed them as stars, so its 7-day rank and star count were wrong. It now counts the stars each repo gained, the same way as the rest of the site. The Find a builder box now explains logins with the wrong characters or more than 39 characters instead of running off the screen, and Enter opens the top match. Repo names next to a New repo tag no longer get cut off on phones, and links in the builder panels are easier to tap. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Search on the Builders page"),
    body: msg(
      "The Builders page has a Find a builder search box. Type a GitHub login and matching tracked builders show with their repo count and stars, each linking to their profile. It says so when nobody matches. Only listed repos count: flagged and adult repos are left out. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Search finds builders, not just repos"),
    body: msg(
      "Search now finds builders too. Type a login (or the owner part of owner/name) in quick search or the home page search, and matching builders show with their tracked repo count, linking straight to their profile. The Screener lists them above its repo results. Only listed repos count: flagged and adult repos are left out. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show their rank in their main sector"),
    body: msg(
      "Builder profiles now have a Rank in their main sector panel: the sector holding most of the builder's tracked repos, and where they rank there against every builder with a tracked repo in it, by stars and by measured stars gained over 7 days. Only repos Omnivarus tracks count, and ties share a rank. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show who commits to their repos"),
    body: msg(
      "Builder profiles now have a Who commits to their repos panel: how many people Omnivarus saw committing to the builder's own tracked repos, how many of those commits were the owner's, and the busiest committers with links to their profiles. It counts the commits Omnivarus read, up to the latest 100 per repo from the last 90 days, and leaves out bots and AI co-author tags. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show licenses"),
    body: msg(
      "Builder profiles with two or more tracked repos now have a Licenses panel: how many of the builder's repos fall in each license tier, the license ids GitHub reports, and which repos they are. It uses the license GitHub reports and doesn't read license files, so a repo GitHub can't match counts as Custom. Not legal advice. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show followers over time"),
    body: msg(
      "Builder profiles now have a Followers over time panel: the GitHub follower counts Omnivarus saved on different days, and the change from the first saved count to the latest. A count is saved when we read commits on one of the builder's repos, so readings are uneven. The panel shows only with at least 3 readings spanning 7 days or more. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show recent moves"),
    body: msg(
      "Builder profiles now have a Recent moves panel: each time Omnivarus saw the builder start a new repo or make their first commits to an existing one, with the date we first saw it. Moves are only recorded for builders with 1,000 or more followers, and the date can trail the real move by days, because a few repos' commits are read every hour. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show upkeep"),
    body: msg(
      "Builder profiles now have an Upkeep panel: how many tracked repos had code pushed in the last 30 and 90 days, how many are archived, and when each one was last pushed, as GitHub reported it at our latest reading. A push to any branch counts, bots included, so it shows a repo is not abandoned rather than that it is well maintained. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg(
      "Builder pages: commit counts in your language, and why some follower counts are missing",
    ),
    body: msg(
      "The Also commits to list on a builder's page now writes its commit counts in the page language. When a builder shows no GitHub follower count, the page now says why: Omnivarus reads follower counts from the people whose commits it reads, so organisations and builders with no commits read yet show none.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show stars gained per day"),
    body: msg(
      "Builder profiles now show the stars a builder's tracked repos gained on each of the last 7 days, from saved readings, counted the same way as the sector charts. A repo counts from its second day of readings, so newly tracked repos never show their existing stars as a gain. The panel stays hidden until at least 3 days have readings. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show which Calls landed"),
    body: msg(
      "Builder profiles used to show only a Call hit rate. Now a Calls on their repos list shows each Call on the builder's tracked repos with its number, date and latest grade, or before grading whether it is above or behind its target, and links to its receipt. A repo gone at its grade mark now counts as a miss in a builder's hit rate, the same as on Results. Display only: no database, score, grade, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles use the full width on desktop"),
    body: msg(
      "On wide screens a builder's page used to stop at about 1,000px and leave the right side empty. Now the stats run across the page, and from 1,280px the repo list sits in the main column with Sector footprint, Also commits to and Builds with in a column beside it. Phones and tablets keep the same order as before. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles show where growth comes from"),
    body: msg(
      "Combined momentum added up momentum scores across a builder's repos, which made builders with many repos look stronger. It is replaced by Growth from top repo: the share of the last 7 days' measured star gain that came from the builder's top repo, shown once 3 or more repos have a measured reading. Builders with repos in two or more sectors also get a Sector footprint table with repos, stars and measured 7-day stars per sector. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder profiles list each repo once"),
    body: msg(
      "A builder's repos created in the last 90 days used to show twice: under Recent launches and again under Repositories on the radar. Now there is one list, where those repos carry a New repo tag, and a filter shows only them when the builder also has older repos. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Calls above target pulse at the tip"),
    body: msg(
      "When a Call passes its target before grade day, its progress bar stays green and now pulses slowly at the tip, and its tag reads Above target · not graded yet with a small blinking dot. It is still progress, not a hit: only the grade-day reading counts. The pulse and dot stand still if you ask your device for less motion. Display only: no grade, score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Results show growth since the grade reading"),
    body: msg(
      "Each graded Call on Results now shows how much its stars have grown since the reading its latest grade used: the 7-day reading, or the 30-day reading once that grade is in. It sits under Since the grade, which still compares today's stars with the same target. Display only: no grade, label, score or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Hover previews and expanded sectors fixed"),
    body: msg(
      "Repo hover previews in lists such as the Screener now sit on top of the rows around them instead of letting rows show through. On the Sectors Table, opening one sector no longer stretches the sector next to it into a blank card. The Sectors link at the top of a sector page now takes you back to all sectors. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sectors tab notes read as normal sentences"),
    body: msg(
      "The notes under the Sectors Table, Heat and Chart tabs, such as what tile size and colour mean or how the bars are scaled, are now normal sentences instead of small spaced-out capitals, so they are easier to read on a phone. Same wording as before. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Full sector names on phone Heat tiles"),
    body: msg(
      "On phones the Sectors Heatmap is a little taller, and tiles now wrap a sector's name onto a second line instead of cutting it short. Long words shrink slightly or break at a hyphen, such as Cyber-security. Tiles too small to label are listed below the map one per row with their full names, and every tile and row opens its sector. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Calls and Breakouts get their own Discord channels"),
    body: msg(
      "Discord alerts now go to two channels: new Calls and their 7- and 30-day grades to #call-alerts, and new Breakouts to #breakouts-alerts. Each channel has its own limit of five posts an hour, so a busy Breakout hour can no longer bury a Call. Until the second channel is set up, both keep posting to #call-alerts as before. Site admins can test each channel on its own. No change to what is posted, or to scores, labels, flags or Calls.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Clearer grade times on Call receipts"),
    body: msg(
      "Under each grade, a Call receipt now shows two times: the star reading the grade used and the mark it was graded for. Call #2, for example, shows a day-7 reading at 04:14 UTC and a mark at 05:25 UTC on 30 Dec, so an early reading no longer looks like an early grade. When a countdown reaches zero it now says the mark is reached and the grade follows within a few minutes. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Calls are never graded from a reading after the mark"),
    body: msg(
      "When no star reading fell in the 3 hours before a Call's mark, the grade used to take the repo's current count, which was read after the mark. Now a grade only ever uses a reading taken at or before the mark, looking back at most 24 hours, and with none the Call stays ungraded instead. Calls #1 and #2 were both graded from readings before their marks, so no grade changes. The Docs now describe this rule. No change to scores, labels or flags.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("A fresh star reading just before each Call's mark"),
    body: msg(
      "Stars are read stalest repo first, so a Call's last reading before its mark could be over an hour old: Call #2's was taken at 04:14 UTC for a 05:25 mark. In the 15 minutes before a Call's 7- or 30-day mark, the grading check now reads that repo's stars itself, so the grade uses a reading from minutes before the mark. If that read fails, the grade uses the last ordinary reading, as before. No change to scores, labels or flags.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Calls graded within minutes of the mark"),
    body: msg(
      "A Call's 7- and 30-day grades used to wait for the hourly scoring run, so Call #2, which marked at 05:25 UTC on 30 Dec, only showed its grade about an hour later. Every scheduled tick now checks for a passed mark and writes the grade straight away, from the same reading as before: the last one taken at or before the mark. Discord grade alerts still go out with the hourly run. No change to how a Call is graded, or to scores, labels or flags.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sectors Chart scales you can read"),
    body: msg(
      "On the Sectors Chart, the rising share is now drawn on a fixed 0 to 100% scale and the repo count from 0 to a round number above the largest sector, with the scale written above the bars. Momentum bars stay scaled to the top sector, because typical momentum is low everywhere, but the chart now says so and gives the top sector's value out of 100, so a full bar no longer reads as a full score. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sectors Table signals in plain words"),
    body: msg(
      "The Signals column in the Sectors Table now names each badge with its count, such as 3 Breakout and 12 Climbing, instead of letter codes. On desktop the Table's header row stays on screen as you scroll, so you can always see which column is which. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Shorter Sectors Table rows on phones"),
    body: msg(
      "On phones and tablets each sector in the Table is now a short row: its name, median momentum, 24h move and stars in 24h. Tap the row to open the rest: repo count, how many were measured, launches, signals, growth by window and the loudest repos. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sectors opens on the Table"),
    body: msg(
      "omnivarus.dev/sectors now opens on the Table, and Table comes first in the tab strip, followed by Heat and Chart. The heatmap has its own link (?view=heat). Older links that name a view, such as ?view=table, still open the same view. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Bigger tap targets on sector pages"),
    body: msg(
      "On sector pages, the repo, builder and next-door sector links in Growth spread, Alive or stale, Builders and Newcomers are now at least 24px tall, so they are easier to tap on a phone and meet the WCAG 2.2 minimum target size. Display only: no database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sector page notes keep a readable width on desktop"),
    body: msg(
      "On wide screens, the notes inside sector page panels now stop at a comfortable line length instead of running the full width of the panel, and the sector's discussion box spans the same width as the panels above it. Phones are unchanged. No database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sector section links fit one row on phones"),
    body: msg(
      "On phones and tablets, the links to each part of a sector page now sit in one row you swipe sideways, with faded edges and arrows showing there are more, instead of wrapping onto four rows above the first section. Desktop keeps its pinned side list. No database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sector page notes are easier to read"),
    body: msg(
      "The longer notes under the sector history and its chart, such as what a figure counts and which days were filled in later, are now ordinary sentences instead of small spaced-out capitals. Short labels keep their look. No database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Sector page panels line up"),
    body: msg(
      "On sector pages, the figures in each panel now sit on one line even when their labels wrap to two or three lines, and the paired panels on wide screens end at the same height. No database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Small numbers on sector pages read right"),
    body: msg(
      "Sector pages no longer round a small daily growth down to +0.00% or a small share down to 0.0%: they keep enough digits to show it, or print <0.1%. The two stars-gained figures now say what they count, each repo's latest 7-day reading in Growth spread and whole recorded days in the history, and the page explains why the two can differ. No database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Is a sector speeding up or slowing down?"),
    body: msg(
      "Each sector page now has its own day-by-day history: stars gained, median growth, momentum and the share climbing, for that sector alone, with a link to compare it with others on the Sectors chart. Above it, a verdict says whether the typical repo grew faster, slower or at the same pace over the last 7 recorded days than the 7 before, judged on median daily growth so a bigger catalogue can't fake it, and shows the sector's share of every sector's stars. It needs two full weeks of recorded days, and calls a sector barely moving when the typical repo gained almost nothing in both. No database, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Sector pages use the whole desktop screen"),
    body: msg(
      "On desktop, sector pages now keep a list of their sections pinned on the right, with the part you're reading marked, so you can jump around a long page. On wide screens the four short panels, growth spread, alive or stale, builders and newcomers, sit two side by side, so there is less scrolling. Phones and tablets get the row of section links at the top. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Are newcomers winning a sector?"),
    body: msg(
      "Each sector page now says whether repos created on GitHub in the last 90 days are winning its week of star growth, punching above their weight, keeping pace, or trailing established repos. It compares their share of measured repos with their share of the week's stars, names the top newcomers with their age, and shows how much of their part came from the single biggest one. It uses only creation dates and measured 7-day readings already stored, and needs at least three measured newcomers for a verdict. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Who builds a sector, and which sectors are next door?"),
    body: msg(
      "Each sector page now says whether its repos come from many builders or a few, names the builders with two or more repos there, shows how many also build in other sectors and who holds the most stars. It also lists up to three sectors next door: the ones whose repos share the most topics, with topics found across many sectors counting for less, and how many builders the two share. It uses only owners and topics already stored. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Is a sector alive, or going stale?"),
    body: msg(
      "Each sector page now says whether its repos are still being worked on. It sorts them by commits on their main branch in the past week: busy with 10 or more, some with 1 to 9, quiet this week, no push in 30 days, or archived, and shows what share of the week's stars went to repos with no commits, with the top few named. It uses only commit counts already stored when each repo's details were read; repos never read are left out, and the page says how many were checked. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Is a sector's growth broad, or one hit?"),
    body: msg(
      "Each sector page now says whether its week of star growth is spread across many repos, led by a few, or carried by one hit. It shows how much of the week's stars came from the top repo and the next two, how many measured repos grew, and how few repos brought half the gain. It uses only measured 7-day readings already stored; repos without one are left out, and the page says how many were measured. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Clearer sector pages and heatmap"),
    body: msg(
      "A sector page now shows median momentum instead of the average, the same figure as the Sectors page, so one runaway repo can't make a whole sector look hot. On phones, a row of links at the top jumps straight to each part of a sector page. The heatmap key now shows real numbers: how fast the fastest growing sector is, and how far the fastest shrinking one fell, with stronger colours that are easier to tell apart. On phones, tiles too small for a name carry a number that matches the list under the map. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Phone and desktop fixes from a device review"),
    body: msg(
      "A check of 36 pages at six screen sizes, from a 360px phone to a 1920px desktop, found one real break and four rough edges, now fixed. On phones, the Results sort menu no longer makes the page wider than the screen, and the tab strips on Calls, Docs, dossiers and other pages start on a whole tab instead of half a word. Small ticks and links, such as Compare in the Sectors Table and Show as numbers, now have a tap area of at least 44px. On desktop the Watchlist and the Status summary reach the same right edge as the rest of the page. Status now says why Q-Day scans are quiet while sector history fills in, and how many libraries are waiting for their weekly rescan. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Sector history on the Chart"),
    body: msg(
      "The Sectors Chart now shows each sector over time: stars gained per day, median daily growth, median momentum and the share of repos climbing or breaking out, for up to 4 sectors side by side, with every day also as numbers. Star history goes back to 15 Dec 2026 and is measured from stored star readings, grouped by the sector each repo is in today. Momentum and signals were never saved before, so their history starts from the first day recorded at its close and is never made up. A new day is added each night after midnight UTC. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Sorts that can't change the order are switched off"),
    body: msg(
      "Some sort options gave the same order as another, because there was nothing yet to sort on. On the Screener, Most watched, Most boosted, Most used in prod and Best docs now show No watches yet or No votes yet and can't be picked until a shown repo has a watch or a vote, and they run highest first only. On Results, the sorts wait for 2 graded Calls (2 day-30 grades for the 30-day gain). They switch on by themselves when the data is there. Ties on any Screener sort are broken by momentum, then stars. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Sectors Heatmap, and the Table fits a phone"),
    body: msg(
      "The Heat view is now a heatmap: each sector is a tile sized by how many repos it tracks and coloured by the median measured growth of its repos over 1 hour, 24 hours or 7 days, so it shows where growth is happening rather than repeating the Table. A sector with fewer than 3 measured repos for that window is hatched and says Too few or Not yet instead of taking a colour. On phones and tablets the Table now shows each sector as a card with its figures in full and a Sort by menu, instead of a wide table you had to scroll sideways. Sector readings now load with the page. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Sectors Table: compare, filter and download"),
    body: msg(
      "The Sectors Table now shows what the other views don't: each sector's measured 1-hour, 24-hour and 7-day growth with how many repos it rests on, stars gained in the last 24 hours, its Breakout, Climbing, Steady and Cooling counts, and how many repos launched on GitHub in the last 30 days. Search it, filter it, open a row for its loudest repos, tick up to 4 sectors to compare side by side, and download what you see as a CSV. A growth figure from fewer than 3 measured repos shows Too few instead of a number, and estimated readings are never counted as measured. Everything comes from data Omnivarus already stores. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("New sector: Networking & VPN"),
    body: msg(
      "Networking & VPN gathers VPNs, tunnels, proxies, DNS resolvers, mesh networks and network monitors, such as Tailscale, headscale, frp and Sniffnet. It gets its own sector page and shows Basic checks, because its main risk is what a tool does with the traffic it carries, and Omnivarus doesn't connect to or run it. Omnivarus now sweeps 28 sectors, adding the vpn and wireguard topics. 26 tracked repos that are networking tools first moved in after a repo-by-repo review. Repos that only mention networking, such as blockchains, LLM proxies, remote desktops and security tools, stay where they are, and no repo's GitHub topics were changed. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Q-Day scans get a time limit"),
    body: msg(
      "Three scheduled Q-Day scans on 29 Dec 2026 still stopped part way and saved nothing, most likely because a GitHub or OSV request with no time limit kept the run waiting until it was ended. Every request in a scan now shares a 15-second limit. A scan that runs out of time keeps the library's complete earlier report and is reported, instead of stopping quietly. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("The author's own English on dossiers"),
    body: msg(
      "Many descriptions mix Chinese, Japanese, Korean, Russian or another script with an English sentence the author wrote. A dossier now shows that English part on its own, word for word as typed, instead of leaving it to a machine translation that can get it wrong. In English the description then no longer translates itself; the Translate button still works for the whole text. Nothing is translated, saved or sent for this. No number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Enrich waits an hour on discovery days"),
    body: msg(
      "Once a day the discovery sweep for new repos runs in the same scheduled tick as enrich, which gathers outside evidence for the most promising repos. On 29 Dec 2026 the two together ran past the tick's time and enrich was cut off part way. Now, on the hour discovery runs, enrich waits for the next hourly tick instead. Nothing waits longer than an hour. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Q-Day scans run again"),
    body: msg(
      "The scheduled Q-Day scan of the listed crypto libraries had not saved a new report since 23 Dec 2026. The scheduler stops waiting after 5 seconds, and a scan's nine GitHub code searches ran one after another and took longer, so runs ended before saving. The searches now run three at a time, so a scan finishes in a few seconds, and a scan that is cut off, runs slow or keeps its earlier report because some searches failed is reported instead of failing quietly. Earlier reports stay until a fresh scan replaces them. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Download-button lures and Windows desktop apps"),
    body: msg(
      "The malware guard now catches a fake tool repo that holds only a README and a license while its README links straight to a program, script or archive to download, with no code in the repo. When the owner account is under 30 days old the repo is hidden; from an older account it stays listed and is marked for review, because real closed-source apps ship this way too. Fresh fast-rising repos get this check within hours, without waiting for someone to open their dossier. Separately, new repos tagged for Windows or desktop app toolkits (WPF, WinForms, WinUI, Avalonia) or simply desktop now land in Desktop Apps instead of Uncatalogued. Repos already in a sector stay where they are. No score or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Daily discovery runs again"),
    body: msg(
      "The once-a-day search for newly created repositories already picking up stars had not finished since 28 Dec 2026, so no new repos came in that way. It now runs first in its hourly slot, and a run that stalls or gets no answer from GitHub is reported instead of failing quietly. Repos it missed are picked up on its next run if they still match. No number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Added repos get a sector"),
    body: msg(
      "A repo you add with Add to Omnivarus or the Q-Day scanner is now placed in its best-fit sector from its topics and language, the same way as repos found outside the sector sweeps, instead of always landing in Uncatalogued. When nothing fits it stays Uncatalogued, and a repo already on file keeps its sector. No number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Big figures line up"),
    body: msg(
      "The large outlined rank numbers and the Status page figures now use even-width digits, like every other number on the site, so columns of figures line up instead of shifting with each digit. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Display font only at 18px and up"),
    body: msg(
      "The bold display font (Unbounded) now appears only at 18px and up: big headings, scoreboards and large figures. Smaller headings, row numbers, table figures and the main buttons use the body font in bold, which reads more clearly at small sizes. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("One heading scale"),
    body: msg(
      "Headings now use four set sizes instead of many slightly different ones, so pages line up and read the same everywhere. The smallest labels, such as the New badge and the watchlist count, are now 11px instead of 10px. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Descriptions in other languages translate by themselves"),
    body: msg(
      "On a dossier, a description or What it is summary written in another language, such as Chinese, now shows its translation into the site language as soon as the page opens, in browsers that translate on the device and already have the language pack (recent Chrome and Edge on desktop). Nothing is downloaded or sent anywhere for it, and Hide translation puts it away. Other browsers keep the Translate button. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Exact star counts where they are evidence"),
    body: msg(
      "Dossiers, Calls, receipts, Results, Compare and share images now show the exact star count, such as 1,555, instead of a rounded 1.6K. Short counts stay only in tight spots such as lists and tables. They are always rounded down, so they never show more than the real number, and give the exact count on hover and to screen readers. Each Call's Stars now also says when it was read. Display only: the stored counts are the same, and no score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("No sideways scroll on People and risk"),
    body: msg(
      "On a phone, long evidence labels on a dossier's People and risk tab, such as 167 pinned versions in GitHub's dependency list, stayed on one line and pushed the page wider than the screen. They now wrap inside their tag. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Square help buttons"),
    body: msg(
      "The small ? buttons that explain a term now sit in a filled square with the site's cut corner instead of a round icon, so they match the other small controls. They still open the same explanation, keep the same tap area and show a focus ring for keyboard users. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Unused code removed"),
    body: msg(
      "35 interface parts the site never showed and 26 libraries only they used are gone, so there is less code to keep patched and less to check for security fixes. Nothing you see changes: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Embed card and offline page in the new look"),
    body: msg(
      "The repo card you can embed on other sites and the page shown when you are offline now use the site's dark filled tile with a cut corner instead of a rounded green-edged box. The embed label turns green only for a called repo, and the offline page has a quiet amber dot and a grey Try again button. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Share pictures in the new look"),
    body: msg(
      "Link previews for repos, Calls, Builders, sectors, Movers, Compare and the home page now use the same dark filled tiles with a cut corner as the site, with grey labels and less green. A Call's picture now says Signal at call, so it is clear the number is the score when the call was made. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Thin dark scrollbars and filled close buttons"),
    body: msg(
      "Every box that scrolls sideways or up and down now shows a thin grey scrollbar with no track, instead of the browser's wide light one. The close button on the search box, the phone menu, Help, the Screener filters and the radar's detail windows is now a small filled square that turns green on hover, so it is easier to see and to tap. The translation note's close button gets the same hover. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("One open and close mark for fold-out rows"),
    body: msg(
      "Every row that folds open now uses the same mark: a small filled box on the right with a chevron that turns over when open. The two \"doesn't apply here\" groups on a dossier's People safety panel and the admin cluster list move from a left-side arrow or no mark to this one. The phone menu keeps its own lighter arrows. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Tables share one style"),
    body: msg(
      "Every table now uses the same look: grey mono headers, solid hairlines between rows instead of dashed ones, no line under the last row and a quiet grey hover. The Sectors table and the admin rate-limit table join the shared style. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-29",
    title: msg("Small boxes in the new look"),
    body: msg(
      "Avatar placeholders, initials tiles, rank numbers in the Top 3, the show-more icons, Compare's icon buttons, People safety rows, the dependency list and the view switches on the Call board, Community and the embed settings now use soft filled tiles instead of thin grey outlines. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Language picker and Call board search show their icons again"),
    body: msg(
      "The language picker at the top looked empty: the new field style covered its globe and language code (such as EN). The search icon in the Call board's search box was hidden the same way. Both show again. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Less green in headings"),
    body: msg(
      "Small headings above sections and panels (such as Builder, Called it, Next in line and the footer groups) are now grey, with only the // in green. Green stays for links, actions, live states and what actually means something. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Switch, FAQ and the last round corners"),
    body: msg(
      "The on/off switch now uses the green signal when on and a quiet grey track when off, with no shadows. The fold-out questions on the home page get a hairline between each and turn green on hover instead of underlining. The Top 3 slider's previous/next buttons, its dots, the watchlist counter and the filter panel on a phone are now square. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Avatars with a cut corner"),
    body: msg(
      "Builder and owner pictures across the site no longer have a frame: each is a filled tile with a small cut corner, the same as the cards, so a picture that fails to load still reads as a square. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Charts and bars in the new look"),
    body: msg(
      "The star chart on a dossier now sits in a soft filled box with no frame, with its range buttons as a filled switch and the floating reading as a cut-corner card. The Compare chart gets faint dotted grid lines so growth is easier to read. Every bar and progress meter now uses the same quiet grey track. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Loading blocks match the cards"),
    body: msg(
      "While a page loads, the placeholders now take the shape of the cards that are coming: a filled number grid and card rows, with a slow light sweep instead of a blink. They stay still if you asked for less motion. The offline message is now a card with a yellow edge. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("No frames inside cards"),
    body: msg(
      "Boxes inside cards (safety checks, the quantum report, builder cards, dossier lists and more) no longer draw their own outline. They use a soft fill with hairlines between rows, so cards never stack frame inside frame. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Admin screens match the site"),
    body: msg(
      "The private admin pages (reports, clusters and site settings) now use the same filter tabs, filled cards and buttons as the public pages. Only the site's admins can see them. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Tags and key hints get the cut corner"),
    body: msg(
      "Status tags now carry a tiny cut corner like the cards, and the leftover hand-made labels (sector coverage, roadmap status, adult notice, people-safety levels and repo bits) use the shared tag. Key hints such as / and ? sit in small dark keys, map and radar tooltips use the pop-up style, and the error page button matches the rest. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Header, menus and pop-ups match the cards"),
    body: msg(
      "The top bar buttons, the phone tab bar, menus, pop-ups, dialogs, the search palette, the help and More drawers, toasts, the cookie bar and the compare tray now use the same dark fill and cut corner as the cards. The open tab on the phone bar gets a green line on top. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("One look for search boxes and forms"),
    body: msg(
      "Search boxes, filters, sort menus, page jumps and form fields on the Screener, Calls, Compare, Graph, Scanner, Badge maker, Docs, Changelog, Roadmap, Contact and community pages now share one style: a dark field with a small cut corner that lights up green while you type and red when something needs fixing. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Matching buttons everywhere"),
    body: msg(
      "Buttons and button links on Home, the Screener, Calls, dossiers, sector and builder pages, the Add repo box and the error pages now share one style: solid for the main action, outlined for the next one, plain for the rest, and red for delete. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Filled cards everywhere else"),
    body: msg(
      "The Scanner, Graph, Q-Day pages, Badge maker, profile, community votes, the dossier preview on Home and the score breakdown now use the same filled card with a cut corner as the rest of the site, and their small headings are grey. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Movers, Builders and Sectors get filled cards"),
    body: msg(
      "The Movers list, the Sectors table and chart, each sector's top list, the Builders podium and lists, and builder pages now sit inside the same filled card with a cut corner. Rows inside stay plain, and the small headings are grey. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Status, Watchlist and Compare get filled cards"),
    body: msg(
      "The Status page parts list and uptime and response boxes, the empty Watchlist box, and Compare's repo cards, verdicts, chart and phone metric cards now use the same filled card with a cut corner, and the verdict headings are grey. Chart line colours are unchanged. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Dossier gets filled cards"),
    body: msg(
      "The dossier's at-a-glance numbers, momentum score, Why it's rising notes and its corroboration, anomaly, builder, license and security boxes now use the same filled card with a cut corner, and their small headings are grey. Warnings keep their amber edge. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Home and Screener get filled cards"),
    body: msg(
      "The Home page number grids, Top 5 box and formula list, and the Screener's signal leader and open-a-repo box now use the same filled card with a cut corner. The leader card only gets a pink edge when it really is a Breakout. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Filled cards across the site"),
    body: msg(
      "Number grids, empty and loading boxes, and the link cards at the foot of pages now use the same filled card with a cut corner as the Called it pages, and their small headings are grey. Long lists stay as plain rows. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Less green on cards"),
    body: msg(
      "Cards now have a plain near-black fill with no green tint, and section headings are grey instead of green. Green is kept for what it means: a Hit, stars that reached the target, live readings and the open tab. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Called it pages get filled cards and calmer colours"),
    body: msg(
      "The Called it pages now use filled cards with a cut corner instead of outlined boxes, and the four track-record numbers sit in one scoreboard. The open tab is underlined instead of a solid green block, so green stands out where it matters. Status labels have a dark tint of their own colour, a graded hit has a green edge, and a Miss is now red, the same size and place as a Hit. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Build with us loads for everyone, and the Screener opens repos by name"),
    body: msg(
      "The home page's Build with us numbers and contributors are now read by our server and shared by every visitor. Before, each browser asked GitHub itself, and GitHub allows 60 such asks an hour per internet address, so people on shared mobile networks often saw nothing. They can now be up to 10 minutes behind GitHub. In the Screener, a search for owner/name or a pasted GitHub link that isn't in the results now shows a row to open that repo's page, where signed-in members can add it, the same as the home page search. Repos members add from now on say Added by a signed-in member on their dossier's Source line. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("New sector: Desktop Apps"),
    body: msg(
      "Desktop Apps gathers apps you install on a Mac, Windows or Linux computer: menu bar tools, music players, display managers and the like. It gets its own sector page and shows Basic checks, because its main risk is the app you download, and Omnivarus doesn't download, install or run it. Omnivarus now sweeps 27 sectors. Repos tagged as Mac or desktop apps land here, and Swift, Objective-C or Kotlin repos tagged for the Mac no longer stay unsorted; repos already in another sector stay where they are. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Calls pages read better on a phone"),
    body: msg(
      "On a phone, the Called it tabs and the other page tabs now show an arrow where the strip goes on, so a cut-off label reads as more to scroll to. A receipt no longer puts a day count next to its live countdown, which rounded differently (in 23 days beside 22d 21h): it gives the grade's date, and the Next result tile gives the mark's time in UTC. Results now shows Still in play as 4 / 5, like the tile beside it, with Not graded yet under it. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Calls show progress toward day 30, and Behind target as plainly as a win"),
    body: msg(
      "After its 7-day grade, a call's receipt and its Already called row now show progress toward the 30-day target, +25% from the same stars at the call; a 7-day hit doesn't settle day 30. A call under the line of its next grade is tagged Behind target, the same size and place as Target reached early, and the top 5 says Behind target instead of Live. 7-day misses in the top 5 are no longer greyed out. No grade, score or target changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("A grade's time is now the star reading it used"),
    body: msg(
      "The time under each Hit or Miss now reads Stars read, because it is the time of the hourly star reading the grade was measured from, not the moment the grade was written. The grade is written at an hourly run after its mark, so the two times can differ. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Already called is the live log, Results the scorecard"),
    body: msg(
      "Already called now shows each Call compactly: stars at the call and today, a live countdown while it's in play, and its latest Hit or Miss once graded. Results lists graded Calls only, with the full 7-day and 30-day numbers, and links to the Calls still in play. Every Call shows the time it was called, and every grade the time it was recorded, in UTC. Open Calls pages now pick up a new grade without a reload. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Results: every grade side by side, and how each Call did since"),
    body: msg(
      "A new Results tab under Called it lists every Call with its stars at the call, its 7-day and 30-day grades and its stars today, with the 7-day and 30-day hit rates on top. Since the grade shows whether a hit is still above its target or a miss got there later. It is a separate label: a grade never changes once written. Filter by hits, misses or not graded yet, and sort by the biggest gain. Built from the stored Calls data only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("The grade countdown now runs the whole week, then the 30 days"),
    body: msg(
      "Every Call's 7-day grade now has a live countdown from the moment it's called, with days in front, instead of only in the last 48 hours. Once the 7-day mark passes, the 30-day grade's countdown takes over on the receipt and Already called. At zero it still says the Call is graded at the next hourly reading. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Live countdown to a Call's grade"),
    body: msg(
      "In the last 48 hours before a Call is graded, its due date now shows a live countdown on the Calls board, each receipt, Already called and the home page. At zero it says the Call is graded at the next hourly reading, because the hourly job writes the grade from the stored reading, not the countdown. Display only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Call receipts, Movers and Sectors use the full desktop width"),
    body: msg(
      "On wide screens the Call receipt pages, Weekly movers and Sectors were narrower than the rest of the site, leaving empty space at the sides. They now line up with the header like every other page: a Call receipt shows its share links and navigation beside the receipt, Weekly movers lists two columns of repos, and the Sectors heat grid shows five sectors a row. Layout only: no number, score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Growth phase on every dossier star chart"),
    body: msg(
      "Under each dossier's star chart, one line now names the growth phase its measured daily gains show: Spike, Second wind, Cooling or Steady, with the numbers behind it. It uses full UTC days of stored readings only, shows no phase and says why when there are too few days or too few stars, and the thresholds are in Docs under Snapshots. It is display-only: no score, Early Signal, Call, Breakout or flag changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("A plain-words summary on every dossier"),
    body: msg(
      "Each dossier's front page now has a short summary in plain words under the description: its sector and language, its stars and forks, its measured growth, what the stored dependency scan counted, any stored warnings and its Call. It is built from stored data only, says so plainly wherever a reading is missing, and never treats finding nothing as proof of safety. Search engines get the same summary as the page description, so dossiers no longer all read alike. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Formal Methods: Lean alone no longer decides"),
    body: msg(
      "GitHub counted tinyobjloader, a C++ library that loads 3D models, as a Lean repo, so the Lean sweep put it in Formal Methods. A Lean repo now needs topics, a name or a description that mention proofs, theorems, verification, maths or a proof tool, or no topics at all. Repos already stored keep their sector; moving tinyobjloader out is a separate one-time change that waits for approval. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("New sector: Formal Methods"),
    body: msg(
      "Formal Methods gathers proof assistants, verified code and model checkers: Lean, Coq, Isabelle, Agda, Dafny and TLA+ projects. It gets its own sector page and shows Basic checks, because its main risk is a proof that isn't really finished or sound, and Omnivarus doesn't check proofs. Omnivarus now sweeps 26 sectors. New repos with these topics land here, and so do unsorted repos the sweep finds again; repos already in another sector stay where they are. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Share row on dossiers and previews for Builders, Sectors and Movers"),
    body: msg(
      "Each dossier now has a Share row: Copy link, Post on X with the repo name and the link, and the phone's share menu where it has one. Flagged and adult repos get none. Builder profiles, sector pages, the Sectors page and Weekly movers now show their own picture when shared, drawn from stored readings only, with Warming up wherever a number isn't measured yet. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Hourly evidence step starts all four repos at once"),
    body: msg(
      "After the four-second deadline went live, the hourly outside-evidence step saved 0 and then 2 of its 4 repos. It ran them two at a time, and one repo takes about two seconds, so the second pair had no time left to start. All four repos now start together, each still with up to three seconds inside the same four-second deadline. How repos are picked, scored and flagged is unchanged.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Hourly evidence step stops at four seconds"),
    body: msg(
      "The hourly outside-evidence step looks at four repos. A slow lookup late in the run could still hold the step past the host time limit, so some repos were stamped and the step never recorded that it was done. The whole step now has a four-second deadline. Each repo waits the shorter of three seconds and the time left, and no new repo starts with under one second left. A skipped or stopped repo is left for the next hour, and the step records that it is done. How repos are picked, scored and flagged is unchanged.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Hourly evidence step stops a slow repo and still finishes"),
    body: msg(
      "The hourly outside-evidence step looks at four repos. A slow GitHub or Hacker News lookup could hold one repo past the host time limit, so the step finished only two repos and never recorded that it was done. Each repo now has about three seconds. A slow lookup is stopped, that repo is left for the next hour, the other repos still finish, and the step records that it is done. How repos are picked, scored and flagged is unchanged.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Public reads send cache headers"),
    body: msg(
      "Public JSON, badges, cards, widgets, feeds and preview pictures now say how long a browser or cache may reuse them. Hourly readings last five minutes, then may be served stale for ten more. Daily Calls files last one hour. Error responses, the job tick, inbound mail and signed-in exports stay uncached. Sitemap headers are unchanged. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Backup and recovery: hourly job alarm, smoke check and weekly Calls export"),
    body: msg(
      "Sentry now gets one cron check-in from the hourly malware-guard tick, so two missed hours raise an alarm. A free GitHub Actions smoke check loads the public pages every 30 minutes, and a weekly export saves public Calls and ledger fingerprints for 90 days. Docs explain how to recover. The export is not a full database backup. Hourly readings, the ledger backup and Early Signal are unchanged. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Sitemap lists every public repo"),
    body: msg(
      "The sitemap at /sitemap.xml is now an index. It points at /sitemaps/pages.xml for public pages, sectors and Call receipts, and at /sitemaps/repos/1.xml onward for tracked repos, 1,000 per file. Flagged and likely adult-content repos stay out. Repo URLs no longer carry a last-modified date, because the hourly reading time is not a content change. robots.txt still points at /sitemap.xml. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg(
      "If the daily fingerprint is missed, an hourly backup publishes it later the same day",
    ),
    body: msg(
      "The daily Calls fingerprint still publishes from the 01:00 UTC Workflow. If that run is skipped, the hourly malware-guard tick checks from 02:00 UTC whether today's fingerprint is already recorded and, only if it is missing, publishes it with the same repeat-safe job. The next hour retries on its own. No score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Hourly malware guard and evidence step finish again"),
    body: msg(
      "The malware guard and the evidence step had not finished an hourly run since 27 December, because each shared a short run with slower work. The guard now has its own scheduled run and a time budget. Evidence runs first on the signals tick, also on a time budget. Star readings take the stalest repos first, at most today's eighth of the catalogue, and a run that stops early covers the rest next tick. Early Signal is unchanged. How repos are scored and flagged is unchanged.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Home page: public tools, clearer claims and two FAQ answers"),
    body: msg(
      "The home page lists public tools, clearer growth wording and two new FAQ answers. Display only: no score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Home page: Called it receipts and a stored safety checklist"),
    body: msg(
      "The Early Signal chapter now lists the latest three Calls with their numbers, dates, stars at call and 7-day outcomes, hits and misses alike, and the hit rate sits only there. The hero keeps a Track record link. The Dossier chapter adds Is it safe? for a third radar repo, using stored list-row fields only: the malware-guard flag, license and last push, plus Not checked where details were not loaded. Scorecard and the star check stay off this list because they are not stored. A clean result is not a guarantee. Display only: no score, label, flag or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Home page formulas, lists and dossier match the live data"),
    body: msg(
      "The home page Method formulas now match the code: Momentum uses measured windows only, each capped at +100%, and the post-quantum score names the library terms and caps instead of ± libraries. The What is Omnivarus copy no longer lists investors or community rooms, and it no longer repeats the repo count. The Top 3 strip under the hero is gone because Top 5 covers it. Top 5 right now re-ranks the repos already on the radar by Early Signal score, and says so: those rows were picked by momentum, so a quieter repo with a higher Early Signal is not claimed. Warming-up scores still sit after ready ones. The dossier chapter shows a live mini-dossier of the second repo on the radar, with recorded numbers only. Display only: no score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Translate on the English site goes back to English"),
    body: msg(
      "The Translate button on a repo description, a What it is summary and a discussion post used the browser language while the site was in English. A visitor whose browser was set to Chinese then saw a Chinese description as already translated, so it never came back to English. The button now follows the site language, and English is the target on the English site. Nothing is stored, and the servers still never see the text. Text only: no score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Translations filled in and cleaned up"),
    body: msg(
      "Every shipped language now has the site's own text, Afrikaans included, so Afrikaans is no longer marked in progress. Missing lines were filled, leftover English keys were dropped, and machine-translated labels that read as the wrong thing were rewritten: Weekly movers no longer reads as house removals, Get your badge no longer reads as a police badge, and broken Korean labels such as Status and Sectors are restored. Placeholders and rich-text tags are checked in the tests. Text only: no score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-26",
    title: msg("Add repo opens the new dossier"),
    body: msg(
      "After pressing Add to Omnivarus, the page stayed on the Add button until a full refresh, even though the repo had been added. It now opens the new repo's dossier straight away. Display only: no score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-26",
    title: msg("Warming-up momentum, totals and a few page loads"),
    body: msg(
      "A repo with no stars and no measured window now shows warming up for momentum and its signal badge, instead of 0.0 and Steady. Counts on Community, Compare, Movers, Sectors and the home hit-rate strip follow the page language. Movers, Sectors and a single Call use the data already loaded for the page, so they do not fetch it again on arrival. Display only: stored scores, labels and Calls are unchanged.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Early Signal scoring saves in smaller steps"),
    body: msg(
      "Early Signal scoring was still being cut off before it could save its results. Scores are now saved in small batches, the repos scored longest ago first, and a run that runs short of time stops cleanly and carries on from there next hour. A failed save is now reported. How repos are scored is unchanged.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Clearer shared links and home feed"),
    body: msg(
      'A shared omnivarus.dev link now shows its own picture with the headline and live counts, instead of a shrunken screenshot of the whole page. Link previews on X showed apostrophes as "&#x27;" (for example "what&#x27;s next"); preview titles and descriptions now use typographic quotes, so they read correctly everywhere. The home page live feed shows each repo with its owner, so a repo named like its owner no longer reads as the leader beside it. Compare now says that only tracked repositories can be compared without signing in. Display only: no score, label or Call changes.',
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Evidence step and Early Signal fixed"),
    body: msg(
      "After the hourly job was split, the malware guard ran again, but two steps still did not finish. The step that gathers outside evidence stopped after two repos because GitHub sometimes sends a commit author without a username, and the check let that through and then failed on it. A missing username is now skipped, and one repo that fails is reported and skipped instead of stopping the rest. Early Signal scoring was being cut off after the hourly star readings in the same run, so it now runs first, using the readings already stored. How repos are scored and flagged is unchanged.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Afrikaans: Screener and dossier pages written by hand"),
    body: msg(
      "The Screener and every dossier tab (overview, trust, people, code, rivals and community) are now in Afrikaans, checked by hand: 277 lines that still showed in English. A few words are kept as they are, such as Screener, Momentum, Breakout and Called it. Other pages are still mostly English, so Afrikaans stays marked as in progress. Text only: no score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Afrikaans: menus and home page written by hand"),
    body: msg(
      'The menus, footer and home page are now fully in Afrikaans, checked by hand. Nine home page lines that still showed in English are translated, and machine-translated words that read wrong are fixed, such as "lêer" (a computer file) where a repo dossier was meant. The rest of the site is still mostly English, so Afrikaans stays marked as in progress. Text only: no score, label or Call changes.',
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Sector counts translated by hand"),
    body: msg(
      'The Sectors page line "2,198 repos in 25 sectors · 101 not sorted yet" showed in English in every language. It is now written by hand in all 11 languages. The home page heading "Sector heat" was machine-translated as heat supply or a department in some languages and is corrected too. Text only: no score, label or Call changes.',
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Malware guard and Early Signal run again"),
    body: msg(
      "The hourly job ran six steps one after another, and the host stops background work about 10 seconds in. The step that gathers outside evidence (Hacker News, contributors) was still working at that point, so the malware guard and the Early Signal scores after it had not run since 24 December, and nothing reported it. The steps now run in separate scheduled runs a few minutes apart: the guard and the scores each get their own, and the evidence step looks at 8 repos at a time and starts no new one after 6 seconds. Each step now records when it finishes, and a step that started but never finished is reported. Error reports from the background run were also being dropped, which is fixed. How repos are scored and flagged is unchanged.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("No Early Signal number on thin evidence, and a warning on old readings"),
    body: msg(
      'Early Signal is taken over the signals that have evidence, so a repo with only one or two of them could show a score that looks more certain than it is. Now, while less than half of the formula has evidence, the repo reads "Not enough evidence yet" instead of a number, and the API says insufficient_evidence. No repo is under that line today; it is a guard. A dossier whose last reading is more than three hours old now says so in amber, since readings normally come hourly. The API docs now say that a single adult repo is still returned, with adult: true. Display only: stored scores, labels and Calls are unchanged.',
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Counts written the way your language writes them"),
    body: msg(
      "Counts on the site used English digit grouping in every language. They now follow the language you picked: 1.204 in German and Portuguese, 1 204 in French and Russian, 12,04,567 in Hindi, and 1204 in Spanish, which only groups from 10.000. Digits stay 0 to 9 in every language, Arabic included, so every browser shows the same number. Years, Call numbers and decimals are left as they were. Follows arjunbattula17's issue #68. Nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Admin: a spotter for look-alike repo groups"),
    body: msg(
      "Fake download repos often come in batches: many brand-new accounts, each with one repo made the same week, near-identical star counts, a handful of commits and the same README title. A new admin page groups repos that share at least three of these signals so an admin can look at them together. It only reads: nothing there flags, hides or scores a repo, and any hide still goes through a reviewed change. Its first run found 11 listed repos from a group whose other 56 members were already hidden. Nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Plural fix for counts like 1,204 in other languages"),
    body: msg(
      'Since the previous plural fix, counts written like "1,204" were read as 1.204 in Portuguese, French, Russian, German and Spanish, so texts such as "1,204 forks so far" used the singular. Counts written in whole groups are now always read as whole numbers, with tests for these languages. The forks text was also mistranslated in several languages (as cutlery forks) and is corrected. Thanks to arjunbattula17 for issue #68.',
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Status bar says Hourly instead of Live"),
    body: msg(
      'The status bar said Live right next to "Refreshed 36m ago", which read as a contradiction. Repo data refreshes about once an hour, so the bar now says Hourly. Pages still update on their own when a refresh lands. Thanks to Eric Hans for the feedback.',
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Sectors page counts repos not sorted yet"),
    body: msg(
      "The Sectors page counted only repos placed in one of the 25 named sectors, so it showed fewer repos than Omnivarus lists. It now says how many repos are in the 25 sectors and how many are not sorted into a sector yet, with a link to see those in the Screener. No repo moved sector, and nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Plural fix for large totals in Portuguese and German"),
    body: msg(
      "Also from arjunbattula17's review. Totals such as \"1.204 repos\" are written with a dot in Portuguese and German, and the plural check read that dot as a decimal point, so Portuguese showed the singular for every total from 1,000 to 1,999 and German did at exactly 1,000. Counts are now read with each language's own digit grouping, with a test for it. Three older translations in Arabic, Korean and Chinese that the earlier run had replaced are back as well. Nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg(
      "Translations: hand-checked words kept, plural forms and a machine-translation note",
    ),
    body: msg(
      'Thanks to a review by arjunbattula17 on GitHub. An earlier translation run had replaced a few hand-checked words, such as "Created" and "Stars/day" in eight languages; they are back, and the translation scripts now never replace a translation they did not write. Common counts such as repos, stars, days and posts now use each language\'s own plural forms in Russian, Arabic, French, Spanish, Portuguese, German and Hindi, so Russian reads 1 день, 3 дня, 5 дней. In any language other than English a one-line note says the page is machine-translated, with a link to suggest a better wording; it can be hidden. Afrikaans is marked in progress in the language menu. Arabic was checked on 14 pages on phone and desktop: nothing spills off the screen, repo descriptions in English now keep their own direction, and English text left untranslated keeps its full stop at the end. Nothing here changes a score, label or Call.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Wording and alignment check: tidier sentences and even buttons"),
    body: msg(
      'A read of 60 pages on phone and desktop for wording and line-up. Nine sentences had a stray space before a full stop after a link, on the Changelog, Privacy, Cookie, Terms, Takedown and Roadmap pages and the GitHub analytics guide; they are fixed in every language. The daily star list on dossiers read "1 stars"; it now says 1 star. In the dossier header the GitHub and Report buttons were shorter than Watch and Compare beside them; all five are now the same height. New text from this week\'s pages is translated into the 10 languages with the free offline models. Nothing here changes a score, label or Call.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Polish pass 2: one sector view on the home page, and no cut-off labels"),
    body: msg(
      "The home page showed the top six sectors twice, as tiles and again as a chart with the same numbers, so the chart is gone from the home page; it stays on the Sectors page. On sector tiles the loudest repo's score now stays visible when a long repo name is cut short. On phones, long sector names in the Sectors chart, the dossier summary notes and the license names on sector pages now wrap or fit instead of being cut off. Nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Accessibility pass 2: plainer words and no -0.0 scores"),
    body: msg(
      'A second check of 31 pages on phone and desktop (axe, WCAG 2.2 AA) came back clean, so this pass looked at what an automated scan misses. Scores that round to zero showed as -0.0 on dossiers, lists, badges and embeds; they now read 0.0. The Watchlist and radar used the word "contacts" for repos; they now say repos. On 320px phones the Early Signal score pushed dossiers 2px sideways, and the link next to each Changelog entry was smaller than a fingertip; both are fixed. Nothing here changes a score, label or Call.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("New Sectors page, in the menu, with a sector chart on the home page"),
    body: msg(
      "omnivarus.dev/sectors shows every sector three ways: heat tiles, a sortable table (repos, median momentum, share up in 24h, loudest repo) and a bar chart you can switch between readings. It sits under Discover in the menu and in the footer. The home page now shows the top six sectors and a short chart of the top ten, with a link to the full page, instead of a long grid. Flagged and adult-content repos stay out of every count, and nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg(
      "Accessibility pass: clearer page landmarks and no sideways scroll on narrow screens",
    ),
    body: msg(
      'An automated check (axe, WCAG 2.2 AA) of 28 pages on phone and desktop, plus keyboard, menu and 320px zoom tests, found the site clean apart from three small things, now fixed. Builders and Changelog had two page navigations with the same name, so screen readers couldn\'t tell them apart. The Changelog filter column was marked as a sidebar inside the main content. On very narrow screens the "Target reached early" tag on Calls pushed the page sideways; it now wraps.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Small polish on Calls tabs, sector pages and link cards"),
    body: msg(
      "On phones the Called it tabs now fade at the edge they're cut off at, like the other tab strips, so it's clear there's more to scroll. Sector pages label their arrows Prev and Next, so a sector called Go no longer reads as a button. The Already called section has its own label instead of repeating Track record, and the arrow on link cards stays on the same line as the title.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Faster Calls, Call board and Movers"),
    body: msg(
      "The Calls page, the first page of the Call board and the first page of Movers in each order are now kept ready in the database, like Status, Home and Builders, and rebuilt every hour right after new Calls are made. Most visitors now get them without waiting on several live reads. They are never more than a few minutes old.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Cleaner page addresses for search engines"),
    body: msg(
      'Sector pages with a space or "&" in their name now give search engines the same address the sitemap lists, and the sitemap lists the Q-Day page without a trailing slash, so it no longer points at a redirect.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Tighter limits on adding repos, the sweep and sign-in links"),
    body: msg(
      "The Q-Day scanner now counts a repo Omnivarus didn't track yet against the same 20-an-hour limit as Add repo, so it can't be used to get around it. The background sweep that a visitor's tab can start now checks on the server that the data really is stale before doing anything, so repeated calls cost almost nothing. After signing in you're sent back only to a page on this site; links back to Builders now work too.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Screener page numbers past the end, and locked-down badges"),
    body: msg(
      'A Screener address with a page number past the end now goes to the last real page instead of showing "0 matches · page 400 of 1", the way Weekly movers already did. README badges and repo cards opened on their own now carry a strict content policy, so they can never run a script.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Sweep Finds is adding new repos again"),
    body: msg(
      "The daily sweep for new repos stopped saving after 21 Dec: it ran last in a scheduled call that stops waiting after a few seconds, so it was cut off part-way and then waited a whole day to try again. It now runs first, saves in small batches, and a run that doesn't finish tries again within the hour. The daily gap only counts from a run that finished.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("More of the site translated, and a Trustpilot link"),
    body: msg(
      "About 9,400 more strings are translated across French, Spanish, Portuguese, German, Chinese, Japanese, Korean, Hindi, Arabic and Russian, with a free offline translator and a check that drops any line with broken links, placeholders or repeated words, so it shows in English instead. Each language now covers roughly 85 to 98 percent of the site; the rest stays in English. Afrikaans stays in English for now. The footer has a plain link to leave a review on Trustpilot: the same link for everyone, no widget and no tracking script.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Model and data files, and smart contract project hygiene"),
    body: msg(
      "Two new panels on the People & risk tab, for the three sectors that had only basic checks. Model and data files counts pickle-based weights and data files that can run code when loaded, safer formats such as safetensors, notebooks, unpickling calls and trust_remote_code=True, from the file list and up to 30 Python files; LLMs and Data & Analytics now have deeper checks. Smart contract project hygiene looks for contract tests, analyzers and fuzzers set up, audit report files (not verified) and wallet key files checked in. It is not a contract audit, so Web3 moves to standard checks, not deeper. Coverage is now 14 deeper, 11 standard and none basic. Both panels show counts only, read live and never change a score or flag.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Widget, badge and API fixes from a tool audit"),
    body: msg(
      "The iframe widget no longer cuts off its numbers on narrow screens: below 520 pixels wide it drops the sparkline and keeps the four figures on one row. A momentum badge for a falling repo is now amber instead of green. The public API's ?sector= matches a sector whatever its case, so rust finds Rust, and a name that matches no sector returns an error listing the sectors instead of an empty list. An empty Compare page now has a clean address.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Changelog: filter by date and sort by busiest days"),
    body: msg(
      "A When box filters the changelog to the last 7 days, the last 30 days, one month (each listed with its number of changes) or dates you pick. Sort adds Busiest days first, for the days with the most changes. The dates stay in the address, so a filtered view can be shared.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Faster Builders page"),
    body: msg(
      "Builders now reads only what the open tab shows: the Ranked list no longer waits on the Rising, Builder moves and Followers lists. The saved ranking is packed to about half its size so it reads faster, the other tabs are kept for 2 minutes, and the cards layout is only drawn when you pick it. The ranking itself is unchanged.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Screener: download CSV, copy a link, save views"),
    body: msg(
      "The Screener can download the repos that match your filters as a CSV file, in the same order, up to the top 500, with 1h, 24h and 7d growth each marked measured or estimated. Copy link copies a link to the exact filters and sort. Save view keeps up to 12 filter sets as buttons above the results, in this browser only, with no account needed. Nothing about who watched or voted is in the file, and nothing you save is sent to Omnivarus.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Search every Docs page at once"),
    body: msg(
      "The Docs have one search box that looks through every section on every Docs page, FAQ answers included, and shows each match with its page and a snippet. Every open section ends with a link to itself, and opened sections no longer hide under the page tabs.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("The changelog has search, topics, sorting and pages"),
    body: msg(
      "Search every change, filter by topic such as Calls, Safety or Tools, sort newest or oldest first, and page through 20 at a time. Changes are grouped by day, each has its own link, and the filters stay in the address so you can share a view.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Shared comparisons get their own preview"),
    body: msg(
      "A Compare link now shows what it compares when you post it: its own title, like react vs vue, and a picture with each repo's stars and measured 7-day growth. Untracked, flagged and adult repos are left off the picture. Copy link and Download image work as before.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Calls say when a target is reached early"),
    body: msg(
      "A call that passes its +10% target before grade day now says Target reached early on its receipt and in the top 5. That's progress, not a hit: the grade is still the day-7 reading, which can fall below the target before then. The targets themselves don't change.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Already called page, top 5 Calls, New tags and an 18+ notice"),
    body: msg(
      "Every Call now has its own page, Already called, between the Call board and Sweep finds: 25 a page, with Next, Previous, Go to page and six sorts. The main Calls page shows the top 5 calls by progress toward the same +10% target, so a small repo and a big one are judged alike, then the three newest receipts. New pages and sectors carry a New tag that disappears by itself 14 days after they went live; nothing about your visits is stored. Adult-content repos now carry an 18+ tag, and a one-time notice asks whether you are 18 or older before they show in a list or their dossier opens. It's a notice, not age verification, and your answer stays in your browser.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Star check and basic checks on dossiers"),
    body: msg(
      "Dossiers have a new Star check panel: of a repo's latest stargazers (up to 100), how many accounts were brand new when they starred and how many are empty. Counts only, no names, and it is not proof of fake stars. Repos OpenSSF Scorecard hasn't scanned now get basic checks in its place, labelled as Omnivarus's own: security policy, license, Dependabot or Renovate, and last push. Neither one changes any score.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("A builder graph you can explore"),
    body: msg(
      'The Builder graph now leaves out AI co-author tags and bots: claude, the busiest "builder" before, was a Co-authored-by line, not a person, and the graph says how many such accounts it left out. It shows 45 people instead of 30. Search for a builder or repo to jump to it, pick a sector to see only its repos and the builders behind them, and zoom with the buttons, Ctrl + scroll or a pinch. Tapping a node opens a panel with its connections and a link to the builder page or dossier, so it works on phones without hovering. Squares grow with stars, and owner accounts with no commits of their own are drawn hollow.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Two new sectors: Coding Agents and Observability"),
    body: msg(
      "Coding Agents gathers Claude Code, Codex and Cursor tools, skills and plugins that used to sit inside AI & Agents and DevTools. Observability gathers monitoring, tracing and metrics tools that used to sit inside DevOps. Both start with the repos we already track, both get their own sector page and room, and both show deeper safety checks. Omnivarus now sweeps 25 sectors.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Speed pass"),
    body: msg(
      "Every page downloads about 44 KB less code: the dossier was sneaking into every page through its tab list. Builders now sends only the 25 builders on the page you're viewing instead of all of them. Status, the home page and Builders keep their slowest reads in a cache shared by our servers nearby, so most visits skip the database and Sentry round trips.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Second polish pass, on the newest pages"),
    body: msg(
      "Call receipts and the Already called strip show exact star counts (1,892, not 1.9K), since a Call is graded on those numbers, and count down in calendar days, so a grade due on 28 Dec reads in 5 days all of 23 Dec. The Status page no longer says all systems normal while one of our jobs is running late, marks a 7- or 30-day uptime figure that rests on fewer days of checks, and judges Q-Day scans by whether any library is overdue for its weekly rescan, not by the hours since the last scan. Two Q-Day libraries that moved on GitHub, Tink and php-jwt, now point at their new homes so they get scanned. Smaller links on Call receipts, dossiers and the home page are easier to tap, and Weekly movers shows <0.1% instead of +0.0% for a tiny gain.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Polish pass"),
    body: msg(
      "Breadcrumb and legal links are easier to tap, sliding tab rows fade at the edge to show there's more, the Screener sort box on phones no longer cuts off its label, and a sector address typed in lower case, like /sector/rust, now opens the sector instead of a dead end.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Pages and sort order on more lists"),
    body: msg(
      "Weekly movers now lists every repo with a measured gain this week, 25 a page, with a jump-to-page box, and sorts by stars gained or % growth, highest or lowest first. The Builders ranking and the Q-Day leaderboard can flip to lowest first, and Sweep finds to oldest first. Flipping the order never changes a rank or a score: each row keeps its place number.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Every page in the main menu"),
    body: msg(
      "The top menu now has six groups: Discover, Calls, Builders, Safety, Community and About. Each opens a list of its pages with a line on what each is for, so Weekly movers, the Call board, Sweep finds, Builder graph, Q-Day, Status, Changelog and Get your badge no longer live only in the footer. Tablets show the same six menus in one row. On phones, More now lists every page in the same six groups. Search finds the newer pages too.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Weekly movers, and Calls on the star chart"),
    body: msg(
      "A new Weekly movers page (omnivarus.dev/movers) ranks repos by real stars gained in the last 7 days, from our own readings only: a repo whose week isn't fully measured is left out, never estimated. Filter by sector, and Called repos carry their Call number. On dossiers, a repo with a Call now shows it on the star chart: a marker at the Call, the +10% bar its 7-day grade needs, and the result once it's graded. Busy repos' charts also keep showing their newest readings instead of stopping at an old cap.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Get your badge page and a Featured badge"),
    body: msg(
      "omnivarus.dev/badge finds the README badge for any tracked repo: paste owner/name or a GitHub link, pick what it shows and copy one line of markdown. A new Featured badge (?metric=featured) is earned, never bought or granted: it reads called #n for a repo with a Call on the public record, hit or miss, or breakout while its measured growth alone reaches Breakout, and tracked otherwise. The page lists every repo that has earned it right now. Stored readings only; flagged and adult-content repos are left out, and community boosts never count. The note on dossiers for repos with no sector now reads in normal case.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Coverage label for each sector"),
    body: msg(
      "The People & risk tab now opens with Coverage for this sector: Deeper checks, Standard checks or Basic checks for the repo's sector, what goes deeper there, and what Omnivarus doesn't check for it, such as smart contracts for Web3 or pickled model files for LLMs. 10 sectors have deeper checks, 10 standard and 3 basic. The label describes Omnivarus's checks, not the repo: it is the same for every repo in a sector, never changes a score or flags a repo, and a deeper label doesn't mean a repo is safer.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Dossiers now adapt to the repo"),
    body: msg(
      "The People & risk tab now puts the safety panels that match a repo first. A new Built for this repo block lists what was found in the repo's own files and dependency list (for example Dockerfiles, C and C++ sources, an Android manifest, an MCP SDK or a sign-in library) and links to each matching panel. Supply chain, build integrity and secrets still show for every repo. Panels that don't apply are grouped under one closed line with what each looked for, and only load when opened. Crypto libraries link to Q-Day readiness. Library families only, never package names or file paths; nothing is saved, and it never changes a score or flags a repo. Not found doesn't mean safe.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Mobile app safety on dossiers"),
    body: msg(
      "Repos with their own Android or iOS app have a new Mobile app safety panel on the People & risk tab. It reads the app's manifests, network security configs, Gradle files, Info.plist and entitlements, outside tests, examples and dependencies, and shows whether plain http is allowed, debug switches are on in release, app data can be backed up, other apps can open its screens or content providers without a permission, release builds are signed with the debug key, and which Android API level it targets. Counts only, as with every security finding: files and screens are not named. Nothing is built or run, it is read live and kept in memory for six hours, and it never changes a score or flags a repo. Repos without a mobile app show one line saying it doesn't apply.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("C and C++ memory safety on dossiers"),
    body: msg(
      "Repos with C or C++ code have a new C and C++ memory safety panel on the People & risk tab. It reads the repo's build files, GitHub workflows and an even sample of up to 40 of its own source files, outside tests and vendored code, and shows whether sanitizers, fuzzing, static analysis, compiler hardening options and strict warnings are set up, plus a count of gets, strcpy, strcat and sprintf calls per 1,000 lines. Counts only, as with every security finding: files and lines are not named. Nothing is compiled or run, it is read live and kept in memory for six hours, and it never changes a score or flags a repo. Repos without C or C++ show one line saying it doesn't apply.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Container and infrastructure checks on every dossier"),
    body: msg(
      "The People & risk tab has a new Containers and infrastructure panel. It reads a repo's Dockerfiles, Compose files, Kubernetes workloads and Terraform, outside tests and examples, and counts common risky patterns: base images on latest, containers running as root, downloads piped into a shell, privileged containers or a mounted Docker socket, firewall rules open to the whole internet, public databases or storage, encryption switched off, and secrets typed into the files. Counts only, as with every security finding: files and lines are not named. Nothing is built or run, it is read live and kept in memory for six hours, and it never changes a score or flags a repo.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Dependency safety on every dossier"),
    body: msg(
      "The People & risk tab has a new Dependency safety panel. It checks the exact dependency versions in GitHub's dependency list against the free OSV database, up to 1,000 per repo, and counts those with a published advisory. It also counts dependencies on OSV's malicious-packages list, install-time scripts in the root package.json or setup.py that download, contact the web or run hidden code, and npm or PyPI names one letter or one dash away from a widely used package. Counts only, as with every security finding: affected packages are not named. Everything is read live and kept in memory for six hours. Findings are things to look at, not confirmed problems, and the panel never changes a score or flags a repo.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Adding a new repo needs sign-in"),
    body: msg(
      "Opening a repository Omnivarus doesn't track used to look it up on GitHub and add it for anyone. Now a signed-out visitor sees a Not tracked yet page with Sign in to add, and only signed-in members can add it, up to 20 new repos an hour per account. This stops scripts from filling the catalogue with junk or spending our GitHub allowance. Every repo already tracked stays free to read without an account, and the post-quantum scanner already needed sign-in.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Found at X stars, and where a repo came from"),
    body: msg(
      "Dossiers now show the stars a repo had at Omnivarus's first reading next to today's count, and where it came from: the daily discovery sweep, or a sector sweep or a visitor's search (those two share one record, so we don't split them). Sweep finds shows found stars → now for each find. Star readings are kept for 30 days, so once a repo's first reading is older than that the found count is left out rather than replaced with a later one. Display only: none of it feeds a score.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Security headers on every page"),
    body: msg(
      "Every page now sends a Content Security Policy. Other sites can no longer load Omnivarus pages inside a frame, which blocks clickjacking; the embeddable widget is the one page built to be framed and keeps working. The browser may only load scripts from omnivarus.dev itself, never from another site, and only talks to our own servers, our database and our error reporting. Plugins are blocked, and pages tell the browser not to guess file types. One honest limit: the framework hydrates pages with small inline scripts, so scripts from our own pages are allowed to run inline.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("A fuller Status page"),
    body: msg(
      "The Status page now lists each part of Omnivarus and when it last did its work: the website, hourly star readings, Q-Day scans, the daily tamper-proof Calls file and how much of our GitHub allowance is left. It adds 90 daily uptime bars, where grey means no data rather than a guess, and the home page's typical and slowest answer times from Sentry's checks. The maintenance notice shows there too. The page now arrives whole from the server, so it no longer jumps while loading. Incident write-ups are not built yet.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Share images that carry the receipt"),
    body: msg(
      "A dossier's link preview now shows stars, 7-day star growth, Early Signal and momentum, all from stored readings. A repo that has been called also gets a Call stamp: its Call number and date, the stars it had at the call and its 7-day grade, or the day the grade is due. README cards and the widget share the same signature, a green top edge and the // OMNIVARUS line with the Call number when there is one. Badges stay small. Early Signal reads Warming up until a repo has 7 days of readings, and hidden or untracked repos still get a plain card.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Already called, above the Call board"),
    body: msg(
      "Repos called in the last 30 days now sit in their own Already called strip above the Call board instead of in the ranking, since they can't be called again until those 30 days pass. They no longer count toward the board's total or take a candidate's place on a page. Each shows its score at the call next to today's score, its stars against the 7-day target (+10%) and a link to its receipt. Today's score is context only: a call is graded on its stars 7 and 30 days later and nothing else, so a score that drops after a call never changes the grade.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Sector heat on the home page"),
    body: msg(
      "Section 04 is now Where it's moving: sectors are ranked by their median momentum, the typical repo rather than the loudest, so one breakout can't carry a whole sector. Each tile shows how many of its repos gained stars in the last 24 hours and names its loudest repo. Before, the tiles were sorted by how many repos Omnivarus tracks in each sector, which says more about the sweep than about activity, and showed an unlabelled average. Flagged and adult repos are left out, and Omnivarus's own repo is never put forward as a sector's loudest; wherever it does appear it carries an ours tag. On phones each sector gets its own full-width row. The heat is read only when the section comes into view and kept for two minutes.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Q-Day top 3 on the home page, and a clearer tablet menu"),
    body: msg(
      "The Q-Day chapter on the home page now ends with the three highest readings from the Q-Day leaderboard, as the same 2 · 1 · 3 podium as Top 3 blips, and as a slider on phones and tablets that opens on #1. Each card shows the score, the reading, which new standards were found and how far the evidence goes (Mentioned or Implemented), so a high score from mentions alone is not mistaken for proof. These are first-pass readings, not a security audit. The band loads only when you scroll near it, from a cached read. On tablets the menu row now fades at the edge with an arrow when more links sit off screen, its links are taller to tap, and a few small links on the home page got bigger tap areas.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Top 3 blips on the home page"),
    body: msg(
      "A new band under the hero shows the three repos with the highest measured momentum right now, as a 2 · 1 · 3 podium. On phones and tablets it keeps the same 2 · 1 · 3 order as a slider that opens on #1 in the middle, moved by swiping, the arrows or the dots. Nothing rotates on its own. Each card shows the repo's own recent star readings, its 24h change, momentum, stars, forks, license, malware check and Early Signal, with a link to its dossier. Flagged repos never appear. It uses the same rows the home page already loads, so it adds no extra request.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Screener cards show the number you sorted by"),
    body: msg(
      "Sort the Screener by Forks, 1h, 7d, Stars per day or Newest and every card's middle number now shows that value, marked in green, instead of always showing 24h. Stars and Momentum stay where they were. In the table the sorted column stays visible on smaller screens and is lightly shaded, and Stars per day and Newest get a column of their own while picked. Most watched and the community sorts mark the matching count on each row, shown even at 0. This only changes what is displayed: community counts still never feed momentum, Early Signal, Called it or any label. Also fixed several machine-translated community labels, such as Best docs reading as best doctors.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("GitHub names in discussions"),
    body: msg(
      "Members who sign in with GitHub now post under their name instead of Member plus a short code. GitHub sign-in runs through WorkOS, whose sign-in record has no name, so right after a GitHub sign-in the Omnivarus server asks WorkOS for it and stores it where members cannot edit it. The browser never supplies the name. A Google name still comes first if you use both, a GitHub sign-in still has no picture, and your email is never used. Sign in with GitHub once more to pick up your name; earlier posts keep the name they were posted with. The Privacy policy now says GitHub sign-in passes on your name as well as your email.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("PageSpeed fixes: Builders searchable, steadier and lighter pages"),
    body: msg(
      "Builder pages (/authors and every /author/<login>) were accidentally hidden from search engines by a robots.txt rule meant only for the sign-in page. They are crawlable again, and link previews can fetch share pictures, badges and repo cards. Sweep finds now arrives with its table already filled, so the page no longer jumps while loading. The builder graph is laid out once on the server instead of on every phone that opens it. The Docs tab that was just called More is now API and more, sector filters on the Screener are announced as sectors, and the headings on How it works and Followers trending are in order.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Docs, dossiers, Builders, Changelog, Roadmap and Community get tabs"),
    body: msg(
      "Six long pages are now split into tabbed pages, like Called it, so each part gets the whole screen. Docs: Start here (/docs) plus Signals and calls, Dossier checks, Safety and Q-Day, Pages and tools, and More, each at /docs/<topic>, with the contents still listing every section. Repo dossiers: the Overview with the at-a-glance strip and Signal, then Trust, People & risk, Code, Rivals and Community, each at /repo/<owner>/<name>/<tab>. Builders: Ranked, Rising, Builder moves and Followers trending. Changelog: What's new and Method changes (/changelog/method). Roadmap: Main roadmap, Future ideas (/roadmap/ideas) and Community requested (/roadmap/requests). Community: Latest posts and Rooms (/community/rooms). Old links to a section, such as /docs#api or a dossier's #trust, forward to the right tab.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Clearer record, counts and age groups"),
    body: msg(
      'The Tamper-proof record now shows calls covered as "0 of 1" and explains that a call made after the daily file was written goes in the next one, so nothing is missing. The Call board and Sweep finds say "1 repo matches" and "1 find" instead of "1–1 of 1". Dossiers of repos under 30 days old now say in the Early Signal panel that they are compared with other young repos, and how much a typical young repo grew.',
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Called it, split into five pages"),
    body: msg(
      'Called it is now five pages with tabs instead of one long scroll: The calls (/calls), Call board (/calls/board), Sweep finds (/calls/finds), Tamper-proof record (/calls/record) and How it works (/calls/method). Old links to the board, its filters, the finds pages and each section still land in the right place. Also fixed: the Call board no longer makes the browser redraw the page as it loads, the record says when a call is newer than the latest daily file, and Docs and Help show "Warming up" instead of raw code.',
    ),
  },
  {
    date: "2026-12-21",
    title: msg("A page for every Call"),
    body: msg(
      "Each Call now has its own receipt page, such as omnivarus.dev/calls/1, with a copy-link button, a Post on X link and its own link preview picture showing the score and stars at the call. Receipts on the Calls page link to it, and Call pages are in the sitemap.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Every sweep find, with when we found it"),
    body: msg(
      "The Called it page now lists every repo the discovery sweep has found, newest first, 20 a page, with Next, Previous and Go to page. Each find shows the date and time of its first reading on Omnivarus, accurate to the hour, next to the date the repo was created on GitHub. This replaces the short list of eight recent finds.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Called it, rebuilt: receipts and the Call board"),
    body: msg(
      "Each call now shows as a receipt with the stars at call, the stars now and how far it has come toward the 7-day target, which is progress, not a grade. A new Call board lists every repo past warm-up by Early Signal, 25 a page, with Next, Previous and Go to page, sector and name filters, and what each repo still needs to be called. A repo that was already called shows its call instead of appearing as a candidate. A new tile shows when the next result is due, and a bar of section links stays at the top while you scroll. The count of repos with a score now leaves out flagged and adult-content repos, like the board. The call rules are unchanged.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Polish and speed pass"),
    body: msg(
      "The home page reuses its opening numbers for 90 seconds instead of 20, and loads a smaller heading font and the open-source section only when you get near it. The Screener's first HTML holds 10 rows per layout, and once the page runs it keeps only the layout on your screen. The Calls page no longer shows a first-call date that has passed: it lists the repos closest to qualifying, with their score and how long until they have 7 days of readings. On phones, the back-to-top button shows only while you scroll up, messages sit above the tab bar, and the Watchlist no longer jumps while loading. Small standalone links have a larger tap area. Scores, signals and rankings are unchanged.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Faster public API and badges"),
    body: msg(
      "The public API, README badges, repo cards and widgets now keep recent answers in server memory for up to two minutes (one minute for the Calls export), so repeat requests skip the database. A new reading or a newly hidden repo can take up to two minutes longer to show there. The site's own pages are unchanged.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Our own email addresses"),
    body: msg(
      "You can now write to privacy@omnivarus.dev for data requests, legal@omnivarus.dev for corrections and takedowns, and security@omnivarus.dev for security problems. The Privacy policy, Terms, Takedown page, security policy and a new /.well-known/security.txt list them. The Contact form still works as before.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Lighter background refreshing"),
    body: msg(
      "Open pages now wait for the live update that follows each new reading instead of checking every 20 to 60 seconds, and fall back to a check every two to five minutes. The hourly schedule keeps the catalogue fresh; a visitor's tab only starts a refresh if that schedule has missed a run. Numbers, scores and reading times are unchanged.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("The whole site in 12 languages"),
    body: msg(
      "Pick a language in the header and the whole site switches, Docs, the FAQ, the glossary, the Roadmap and the changelog included. The translations are made by free open-source models, not a translator, so some wording will be clumsy; anything not translated shows in English. Discussion posts now have a Translate button too, and every Translate button uses the language you picked.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Status page"),
    body: msg(
      "A new Status page shows whether omnivarus.dev is up, from a check every five minutes, with uptime over the last day, week and month, and how many errors the site caught each day for two weeks. It shows counts only: no error details and nothing about visitors. It's linked in the footer.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Appeal a malware flag"),
    body: msg(
      "On a flagged repo, Report this repo is now Report or appeal, with a This flag looks wrong option. Appeals and reports go to an admin's review queue and send the admin inbox an email, so nothing waits unseen. You get a thank-you as soon as it's sent. Flags still clear only when the check that matched was wrong, never on request alone. The Takedown page now links straight to the Contact form with Correction or takedown picked.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Download your data"),
    body: msg(
      "Signed-in members can now press Download my data on their Profile page and get one JSON file with everything Omnivarus stores for their account: email and sign-in methods, watchlist, followed builders, votes, posts, suggestions and reports. It is made when you ask, only for your own account, and we keep no copy. The Privacy policy says so.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("GitHub rate-limit watch"),
    body: msg(
      "Omnivarus now keeps an eye on how much of GitHub's hourly allowance it has left. The hourly job checks it, admins can see it on Site controls, and we get a warning when less than 20% is left, before readings stall. While a limit is used up, the requests that hit it are skipped and tried again on a later run. Nothing about scores or readings changes.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Community signals get their own space on the Screener"),
    body: msg(
      "On wider screens, Watched by, the signal chips and Vote now sit in their own Community column instead of under the repo name. The Sort menu has a new Community signals group: Most boosted, Most used in prod and Best docs, counted over the last 7 days. These sorts only change the order of the list. Boost and the other signals are opinions and still never change momentum, Early Signal, Called it or any label. The Worth a Tap badge in the footer is smaller too.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("New Omnivarus logo"),
    body: msg(
      "The radar icon is gone. The header, sign-in page, app icons and share images now use the new Omnivarus logo: a metallic O around a green globe with an orbit ring. Browser tabs show a simpler version of it, because the full logo is too detailed at that size.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Clearer page titles in link previews"),
    body: msg(
      "Pages no longer fall back to the homepage's title and description when shared. A page without its own preview text now shows its own page title instead, and the Profile page and the page for a builder we don't track yet have their own. That builder page also now says it is a builder page, not just the GitHub name.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Contact form"),
    body: msg(
      "There is now a Contact page, linked in the footer under Legal. Questions, bug reports, corrections and privacy requests go straight to our inbox from contact@omnivarus.dev, and we reply to the email you give. The message is not stored on our servers. The Privacy policy names Resend, which delivers it.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Sign in with GitHub"),
    body: msg(
      "The sign-in page now has Continue with GitHub, next to Google. The Continue with Lovable option is gone; nobody had used it. GitHub sign-in runs through WorkOS, which passes on your email address only; the Privacy policy says so. If you already signed in with Google using the same email, GitHub signs you into that same account. Proving you own a repo with GitHub comes later.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Watchlist alerts"),
    body: msg(
      "When a repo on your watchlist changes signal label, for example it reaches Breakout or gets malware-flagged, the Watchlist link now shows a small number on every page, and the repo is marked Alert and listed first. Mark all seen clears it. Worked out in your browser only, like Since your last visit. See Docs, Watchlist: since your last visit.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Discord alerts"),
    body: msg(
      "The #call-alerts channel in the Omnivarus Discord now gets a post when a new Call is made, when a Call is graded at 7 or 30 days, and when a repo newly reaches Breakout on measured growth. At most five posts an hour, each event once, no pings, and never malware-flagged or adult repos. See Docs, Discord alerts.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Error tracking and an uptime check"),
    body: msg(
      "When a page or the server breaks, a short error report now reaches us through Sentry, so we can fix it before anyone has to tell us. Reports carry the error and the page path only: no IP address, account, email, cookies or recordings. Sentry also checks every five minutes that omnivarus.dev is up. See Docs, Error tracking, and the Privacy policy.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Discord and X links"),
    body: msg(
      "The footer now links to the Omnivarus Discord server and @OMNIVARUS on X, so you can talk to us, report bugs and follow updates. They are plain links: nothing loads from Discord or X until you click one.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Listed on Worth a Tap"),
    body: msg(
      "Omnivarus is listed in the Worth a Tap app directory, and the footer now carries its badge linking to the listing. The badge picture loads from worthatap.com; the Privacy policy says so.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Free public API, version 1"),
    body: msg(
      "Omnivarus now has a free, read-only JSON API with no key: one repo's readings, signals and Q-Day grade, the top of the radar by momentum, Early Signal or stars, and every call as stored. It reads stored readings only, keeps answers for up to five minutes, and follows the site's rules: no momentum number without measured growth, estimates marked as estimates. See Docs, Free public API.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("More badges, repo cards and widgets"),
    body: msg(
      "The dossier's badge panel is now a Badges and embeds panel. README badges can show momentum, 7-day growth, the signal label or the Q-Day grade, in rounded or flat style. A new repo card picture works in READMEs, and a widget can sit in an iframe on any site. All are drawn from stored readings, never a live GitHub lookup, in dark or light. Hidden repos show their name only.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Translations, first wave (in progress)"),
    body: msg(
      "Translations are in progress and not finished yet. A new language menu in the header switches pages in one click, with no reload: English, French, Spanish, Portuguese, German, Chinese, Japanese, Korean, Hindi, Arabic (right to left), Russian and Afrikaans. This first wave covers the header and footer, the home page, the Screener, dossiers, Builders, Compare, Called it, the Q-Day pages and the scanner, and most of its text is translated so far. Anything not translated yet shows in English. Docs, the FAQ, the glossary, the Roadmap, the changelog and the legal pages are prepared next and stay in English until their translations are made. Translations are made by machine and can be clumsy in places. Repo names, code, descriptions and posts stay as written, with a Translate button where it helps. For any other language, More languages opens the site through Google Translate, where sign-in and live updates may not work. The English Terms and Privacy policy are the ones that count.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Tamper-proof calls: a daily fingerprint on GitHub"),
    body: msg(
      "Once a day Omnivarus now publishes a SHA-256 fingerprint of every call to the calls-ledger branch of its public GitHub repository, one new file per day. The Called it page shows the latest fingerprint with a Check it now button that compares the published file with the live calls in your browser, and three steps to check by hand. The calls can be downloaded as stored from /api/public/calls.json. It shows calls were not changed after their first daily fingerprint; it does not cover the hours before that or say a call was right. The daily job starts with the next publish of the site.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Maintenance banner"),
    body: msg(
      "Admins can switch on a one-line notice under the header on every page while the site is being worked on, with an optional message. It is only a notice: pages, readings and calls keep working. Visitors see a change within about five minutes.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Legal pages name who runs Omnivarus"),
    body: msg(
      "Every legal page now says Omnivarus is run by MA AMOD, in South Africa. The Terms say they are governed by South African law, while keeping any rights your own country's law gives you, and the Privacy policy names MA AMOD as the responsible party under POPIA. That finishes Phase 1 of the Roadmap.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Link preview pictures for dossiers and Called it"),
    body: msg(
      "Share a dossier or the Called it page in Discord, X, WhatsApp or Slack and it now shows a picture: a dossier shows the repo, its description, momentum, stars, 24-hour growth and language, and Called it shows the calls logged and the 7-day and 30-day hit rates. The pictures use only stored, measured readings: no measured growth reads Warming up, and an ungraded hit rate reads Pending. Apps keep their own copy, so an older share can show older numbers.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Speed pass done: 100 on phone and desktop"),
    body: msg(
      "Google PageSpeed Insights now scores the home page 100 for performance, accessibility, best practices and SEO on both phone and desktop. On its slow-phone test the first content shows in 1.1 s and the main content in 1.3 s, with no blocking time and no layout shift; on phones it scored 53 to 55 before. On top of that, the site's fonts now cache for a year instead of downloading again on every visit, the pulsing radar dots and the home chart's sweep-in animate without repainting the page, and the home page measures its layout once instead of once per section. These are lab tests: real visitors' times depend on their device and connection.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("New address: omnivarus.dev"),
    body: msg(
      "Omnivarus now lives at omnivarus.dev. Every page tells search engines that omnivarus.dev is its main address, and the sitemap, robots.txt, RSS feeds, share links and the README badge snippet all use it. The old address, repo-radar-discovery.lovable.app, still works and forwards to the same page on omnivarus.dev, so existing links, bookmarks and badges keep working.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Earlier home-page image and data loading"),
    body: msg(
      "Omnivarus preloads the opening image. The home page gets both lists' trend lines in one bulk read instead of two successive reads, and its 20-second public cache reuses only completed results, never another visitor's unfinished request. The look, reduced-motion support, rankings and signals are unchanged. Real-visitor load times still depend on the connection and will need checking after publication.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Clearer page titles, a repository analytics explainer and a tidier sitemap"),
    body: msg(
      "The Screener and Compare pages now carry fuller headings: GitHub Repository Screener and Compare GitHub Repositories. A new page, GitHub repository analytics, explains in plain words what Omnivarus measures on a public repository, how growth is worked out and what the numbers do not tell you; it is linked from the footer. The sitemap and the RSS feeds now always list the public address, never a preview one.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Roadmap brought up to date"),
    body: msg(
      "The Roadmap now lists what is already live: the Screener, dossiers and Compare, Builders and the Builder graph, the Q-Day clock, scanner and leaderboard, the security evidence panels, the watchlist, community rooms, the adult-content filter, live updates and the installable app, the contributor kit and the clearer page layout. The malware guard and hourly readings are marked Shipped now that both are confirmed running on real data. The speed pass and translations are In progress. Screen readers now hear names that match the visible text on the compare, sort, page and room buttons.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Polish pass: bigger tap targets and tidier edges"),
    body: msg(
      "Rows on Builders, Called it, the Builder graph and the Q-Day leaderboard can now be tapped anywhere, not just on the name. The Screener's tick boxes, its 1H/24H/7D column headers and the home page chapter markers are bigger. The phone tab bar labels went from 10px to 12px. Section headings follow the right order for screen readers, and the List/Grid switches announce the current view properly. Dossiers no longer repeat a tag like Rust Rust. On phones the cookie notice is a single slim line. The Q-Day clock, changelog, watchlist, profile, builder profiles and legal pages now line up with the same edges as the rest of the site.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Shorter, clearer pages"),
    body: msg(
      "Pages now share one outline and fold what most people don't need first. The Method page has a contents menu by topic and folding sections. The changelog is grouped by month. A dossier puts its summary first and folds Trust, People & risk, Code, Rivals and Community until you open them. The Q-Day leaderboard and the scanner's latest reports come in pages. Builders shows compact rows on phones. The Builder graph lists start with the top 10 and have bigger tap targets. The Roadmap shows one phase at a time as tabs. The home page is down from 15 chapters to 8, with the live label counts moved into the radar chapter. On phones the footer folds into Explore, Learn and Legal.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Safer discussion rooms"),
    body: msg(
      "Discussion posts now show the name and picture from your sign-in record, which can't be changed from inside Omnivarus, so nobody can post under someone else's name. If your sign-in has no name you show as Member plus a short code; the start of your email address is never used. Pictures only come from Google's and GitHub's image hosts. Each member can post 5 times a minute and 30 times a day.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Builders lists every builder, with an adult toggle; tidier dossiers on phones"),
    body: msg(
      "The Builders momentum ranking now covers every tracked builder instead of the top 60, 25 a page with numbered pages and a page jump, and has its own Hide adult content toggle. On dossiers, commits whose email isn't tied to a GitHub account read Unlinked email instead of invalid-email-address. On phones, People & risk panels stack instead of swiping sideways, which removes the big empty gaps; on wider screens they flow into two balanced columns.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Dossiers: CI/CD and build integrity, and Secrets hygiene panels"),
    body: msg(
      "Two new panels under People & risk. CI/CD and build integrity reads a repo's public GitHub Actions workflows for token permissions, actions pinned to a commit, fork pull requests run with secrets, untrusted text in scripts, and signed releases or provenance, plus whether deploys use short-lived cloud identity (OIDC) or stored keys. Secrets hygiene shows whether a secret scanner runs, whether .env files are kept out, and how many files with secret-prone names are committed, without opening them or showing paths. Across all evidence panels, Not found now reads No evidence found, with a line saying it is not a vulnerability finding, and Scorecard's Missing now reads Not met.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Live updates, a Build with us chapter and a cookie notice"),
    body: msg(
      "Pages now update by themselves: when new readings land or someone votes, watches, posts or upvotes, open pages reload those numbers over a websocket, and the status strip says Updated just now. Nothing about anyone travels on it. The home page has a new Build with us chapter with the GitHub repo, its contributors and six ways to help. First-time visitors get a short notice that Omnivarus uses no tracking cookies, with links to the Cookie policy and Privacy policy.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Licenses GitHub can't name are read and named"),
    body: msg(
      "When GitHub reports a license as Other, the dossier now reads the license file and names a standard license when it finds that license's wording, such as CC-BY-4.0, GPL-3.0 or MIT, and says when a file holds several. Creative Commons licenses get their own tier with a note on what each variant allows, and real licenses outside the main groups now show as Other standard instead of Unspecified. Unspecified now only means no license file. Not legal advice: a file can still add its own terms.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Moved and renamed repos are followed"),
    body: msg(
      "When a repo is renamed or moved on GitHub, Omnivarus now picks up the new name at the next hourly reading. The old dossier address forwards to the new one, the dossier says what the repo was formerly called, scanner links with the old name open the same report, and watchlist entries saved under the old name are updated. facebook/react now leads to react/react, and the Omnivarus repo's old name leads to trippydevsolo-lgtm/omnivarus.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Scanner reports show their age"),
    body: msg(
      "A scanner report used to say it was kept for 24 hours, which was wrong: a report stays on file until the repo is scanned again. Reports now show how old they are, are marked once they are older than 24 hours, and the Latest reports list shows each scan date. Small fixes: the Recently viewed chips no longer cut off the start of a name, Quick answers puts the Breakout rule first when you ask why a repo is not Breakout, and the scanner says 1 day ago, not 1 days ago.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Screener: watch counts, signal chips and a Most watched sort"),
    body: msg(
      "Every Screener row and card now shows Watched by N (signed-in members with the repo on their watchlist), its top community signals from the last 7 days, and a Vote button that opens all five signals. A new Most watched sort orders the list by that count, and desktop now has a Sort menu with a direction button in both list and grid view. Totals only: nobody can see who watched or voted. It all works signed out, except voting.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Dossiers: an Identity and passkeys panel"),
    body: msg(
      "Dossiers now have an Identity and passkeys panel under People & risk. It shows whether a repo's README or topics mention passkeys, WebAuthn, hardware security keys or phishing-resistant sign-in, and whether a known library for them is a dependency, on the same four-step ladder as Q-Day. Verified and Adopted stay empty. Read live from GitHub, kept six hours, never stored and never part of a score.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Faster first load on phones, and a header that fits small windows"),
    body: msg(
      "The home page now does less work before it first appears on a phone: sections far down the page are laid out only as you approach them, the background image no longer needs a colour filter, and the page's opening numbers are reused for 20 seconds between visits. The look is unchanged. The header also fits windows narrower than a phone, such as a browser pop-up, where it used to make the page scroll sideways.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("FirstBlip is now Omnivarus"),
    body: msg(
      "New name, same site: Omnivarus, the intelligence behind what's next. The address, data, calls, hit rates and your watchlists and follows all stay as they were. The open-source repo is now github.com/trippydevsolo-lgtm/omnivarus, and the old link forwards there.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Dossiers: a Translate button on descriptions"),
    body: msg(
      "A repo's description and its What it is summary now have a Translate button. Browsers with built-in on-device translation translate the text without it leaving your device. Other browsers get a link to Google Translate, with a note that opening it sends the text to Google. Translations are machine-made and are not saved.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Supply chain: readings filed under a repo's previous name"),
    body: msg(
      "When OpenSSF Scorecard has no reading under a repo's current name, the Supply chain panel now looks for an earlier name linked in the repo's README, checks with GitHub that it redirects to the same repository, and shows that reading with a note such as \"filed under the previous name facebook/react\". If no earlier name is found, the panel still says there is no reading.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Dossiers: an AI and agent security panel"),
    body: msg(
      "Repos that build AI agents or MCP servers now get an AI and agent security panel under People & risk. It names the agent framework found and lists six safeguards (tool permissions, sandboxing, prompt-injection defence, audit trail, agent identity, human approval), each marked Implemented, Mentioned or Not found, plus whether the repo has a SECURITY.md. Other repos say the panel doesn't apply.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Dossiers: a Supply chain panel from OpenSSF Scorecard"),
    body: msg(
      "Every dossier now has a Supply chain panel under People & risk. It shows the repo's OpenSSF Scorecard grade out of 10, when it was scanned, and ten checks in plain words (safe CI workflows, pinned dependencies, signed releases, branch protection and more), each with Pass, Partial, Missing or Not decided, plus a link to the full Scorecard report. Repos Scorecard hasn't scanned say so instead of showing a zero.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Q-Day: a second clock for 256-bit curves"),
    body: 'The Q-Day page now has a December 2026 panel: what the NSA, Chrome, Germany\'s BSI and W3C announced, what is still unconfirmed, and a countdown to 15 March 2027, when Chrome stops trusting certificate chains with a P-256 CA key. Scan reports and the leaderboard show an evidence ladder and a msg("256-bit curve: under watch") label where it applies. The Method page has two new sections with sources.',
  },
  {
    date: "2026-12-19",
    title: msg("A three-column home page top on wide screens"),
    body: msg(
      "On wide desktop screens the top of the home page now has three columns: a live feed on the left (top movers, new launches and the Called it status as plain terminal lines), the headline and search in the middle, and the live dossier of the loudest blip with the Called it hit rate on the right. Tablets and phones keep the earlier layout.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Lighter look: fewer boxes, terminal-style readouts"),
    body: msg(
      "Number tiles are now open readouts with a single rule instead of boxed grids, data tables lost their outer frame and filled header and use dashed row lines, and the four cards under What is Omnivarus are open columns. Colours are unchanged: true black, neon green, magenta only for breakouts.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Keyboard shortcuts and hover previews"),
    body: "Press g, then a letter, to jump between pages: h Home, s Screener, c Called it, b Builders, w Watchlist, x Compare, q Q-Day, r Roadmap, m Method. The full list is at the bottom of the Help panel (? key). With a mouse, resting on a repo name in a list shows a small preview: description, stars, forks, 24-hour growth, momentum, language, license, last push and topics. Previews use data already on the page and do not appear on touch screens.",
  },
  {
    date: "2026-12-19",
    title: msg("Screener: roomier list rows"),
    body: msg(
      "List rows are taller with padded rank numbers, a one-line description on wide screens and more room for the repo name.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Faster first load"),
    body: msg(
      "Fonts are now served from Omnivarus itself instead of Google Fonts, the home page background image is about a sixth of its old size, and the radar loads only when you scroll near it, with its space held so the page does not jump.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("A live dossier at the top of the home page"),
    body: msg(
      "The home page now opens with a live mini-dossier of the loudest blip next to the search box: its momentum, 24-hour growth, stars, language, license and malware check, a star line from its recent readings, three plain reasons it is on top (built only from what Omnivarus has measured) and buttons to open the full dossier, watch it or add it to compare. The radar moved into its own chapter, Live radar, just below, with its sector filters, List and Freeze controls unchanged.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("A home page you can read in chapters"),
    body: msg(
      "The home page is now split into numbered chapters, each with a marker line, bigger headings and more room. On desktop a slim rail on the left edge shows where you are; hover or tab to a mark to see its name and jump to it. A few chapters get a very faint backdrop: pulse rings behind Early Signal, a lattice behind Q-Day, node lines behind Builders and a blueprint grid behind the methodology. Each chapter now arrives its own way: Early Signal weights count up and their bars fill, the reading guide dots pop in with a ping, fresh launches slide in like a feed, the dossier panel unfolds, a scan line sweeps across Q-Day, builder graph lines draw themselves, the telemetry steps light up in order and the two fight card sides slide in from opposite edges. With a mouse, a soft glow follows your cursor across cards. Each effect plays once. If your device asks for reduced motion, none of it moves and everything is simply there.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Jump to any Screener page"),
    body: msg(
      "The Screener now has numbered pages with First and Last, a pager above the results as well as below, and a Go to page box: type a number and press Go. The page number stays in the link, so you can share it. Changing page takes you back to the top of the results, and the new rows fade in briefly. On phones you get Prev, Next and the page box, sized for thumbs. Builders rows fade in the same way. With reduced motion on, nothing fades.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Calmer, quicker motion"),
    body: msg(
      "Panels and sheets open faster, buttons share one easing, and home page sections rise in gently as you scroll to them. Freeze on the radar now stops the pulsing top dots as well as the sweep. If your device is set to reduce motion, the scroll effects, pulses and smooth scrolling are all switched off and the Freeze button is hidden because nothing moves.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Quick answers helper"),
    body: msg(
      "A Help button in the header (or the ? key) opens quick answers. Type a question in your own words and it finds the matching answer or term, with a link to the full explanation on the Method page. With nothing typed, it shows the questions that fit the page you are on. Search (/) also suggests answers. It matches words with fixed rules, uses no AI, and nothing you type leaves your browser.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Builder cards"),
    body: msg(
      "The Builders page has a Cards view next to the table: each builder shows their main sector, tracked repos, stars, combined momentum, their loudest repo, a Follow button and a bar comparing their momentum with the top 10% of builders, so one runaway repo can't flatten every bar. Phones always get cards. Builder pages now have Copy link and Share buttons.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Guided post-quantum scanner"),
    body: msg(
      "The scanner now walks you through four steps: pick a repo (or try an example), scan it with a live timer, read the report and share it with a link, Markdown line or your device's share sheet. Errors now stay on the page instead of flashing past.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Screener filters in a bottom sheet on phones"),
    body: msg(
      "On a phone, Filters now opens a sheet from the bottom with sort, order, language, sector and the hide toggles in one place. Results update as you pick, and the button shows how many repos match. Reset puts everything back to the defaults.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Clearer loading and error states"),
    body: msg(
      "A thin green bar shows when a page is loading, and slow pages show a skeleton instead of a blank screen. When something fails, you now get a Try again button that reloads just that part, a note if your device is offline, and a link to known limits.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Dossier at a glance"),
    body: msg(
      "Every dossier now opens with six quick facts: stars and 24h gain, Early Signal (or how many warm-up days are left), last push and commits, safety warnings, license and Q-Day readiness. Each one jumps to the section that explains it.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Watchlist changes, compare tray and recently viewed"),
    body: msg(
      "Your watchlist now shows what moved since you last checked. Add repos to a compare tray from any page and compare up to 4 at once, and find your last 10 dossiers on the home page and in search. All three stay in your browser only.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("More explanations and screen-reader captions"),
    body: msg(
      "Info pop-ups now explain calls, hit rates, Q-Day, harvest-now-decrypt-later, PQC-ready, rising builders and shared builders, each with a link to the method. Every data table has a caption for screen readers.",
    ),
  },
  {
    date: "2026-12-18",
    title: "Watchlist export and import",
    body: "Download your watchlist and followed builders as a file, and import it on another device or browser. Import only adds, and the file never leaves your device.",
  },
  {
    date: "2026-12-18",
    title: msg("Sitemap, RSS feeds and installable app"),
    body: msg(
      "A sitemap for search engines, RSS feeds for the changelog and for calls, and Omnivarus can now be installed as an app on phones and desktops. The app keeps no data offline; numbers always load live.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Changelog and takedown page"),
    body: msg(
      "This page, plus a takedown and corrections page for repo owners and anyone named in Omnivarus content.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Mobile polish"),
    body: msg(
      "Bigger touch targets for footer links, breadcrumbs and checkboxes, a shorter home search hint, and full repo names in Loudest signals on phones.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Adult-content filter and Method links on dossiers"),
    body: msg(
      "Lists hide likely adult-content repos by default, with a Screener toggle. Every dossier panel now links to the Method section that explains it.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Screener grid, Called it countdown and shared styling"),
    body: msg(
      "A list or grid view in the Screener, a live countdown to the first possible call with an example receipt marked as not real, and one consistent style for buttons, chips and tags.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Interactive star chart and community rooms upgrade"),
    body: msg(
      "Dossier charts with 24H to All ranges and values on hover, tap or arrow keys. Rooms got activity counts, filters, a character meter and clearer vote states.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Malware guard fixes and wider pages"),
    body: msg(
      "Fewer false flags on established repos, private repos never stored or shown, and pages that use more of a wide desktop screen.",
    ),
  },
  {
    date: "2026-12-17",
    title: msg("Roadmap page"),
    body: msg(
      "A yearly main roadmap, a future ideas list and community requests with upvotes and an automatic check before anything is posted.",
    ),
  },
  {
    date: "2026-12-16",
    title: msg("Malware guard and Called it hit rate on the home page"),
    body: msg(
      "Repos that look like malware bait are warned about and kept out of rankings and calls. The running hit rate now sits on the home page.",
    ),
  },
  {
    date: "2026-12-15",
    title: msg("Review fixes from the Lovable Discord"),
    body: msg(
      "One live indicator, a shorter tagline, stats inside the hero, a quieter radar with a hotspot list, and a lighter mobile layout.",
    ),
  },
  {
    date: "2026-12-14",
    title: msg("Builders, Q-Day tools and legal pages"),
    body: msg(
      "Builder profiles, rising builders, the builder graph, Followers trending, the Q-Day clock and readiness leaderboard, and Terms, Privacy, Cookies and Disclaimer pages.",
    ),
  },
  {
    date: "2026-12-14",
    title: msg("Early Signal, Called it and Compare"),
    body: msg(
      "A 0 to 100 Early Signal score with confidence, dated calls checked after 7 and 30 days, and Compare for up to four repos.",
    ),
  },
  {
    date: "2026-12-14",
    title: msg("Omnivarus goes live"),
    body: msg(
      "The radar, Screener, dossiers, sectors, post-quantum scanner, community rooms and watchlists.",
    ),
  },
];

export const METHOD_CHANGES: ChangeEntry[] = [
  {
    date: "2027-01-02",
    title: msg("Tools that get around AI safety or software protection are not featured"),
    body: msg(
      "Repos whose name, description or topics read like a tool built to get around AI safety or software protection, such as AI jailbreaks, refusal removers, cracks and licence bypasses, are no longer featured. They stay listed and searchable with a Not featured note on their dossier, and their Early Signal score is unchanged, but they are kept off the Call board, the home page and the Calls pages and can never be logged as a Call. Device jailbreaks and internet-censorship tools are not covered. On 2 Jan 11 unflagged repos matched. No existing Call matched, and Calls are never edited or removed.",
    ),
  },
  {
    date: "2027-01-01",
    title: msg("Rising builders measured over the last 7 days"),
    body: msg(
      "Rising compared a newest repo's lifetime stars a day with the builder's older repos, so a launch with a big first month stayed on the list for months after it went quiet. It now uses the stars gained over the last 7 days, from the daily star closes, against the same usual pace. The lines are unchanged: 2× the usual pace, at least 3 stars a day, at least two older repos. On 1 Jan 7 builders qualified. Rising never fed Early Signal, Calls or a label, and still does not.",
    ),
  },
  {
    date: "2026-12-31",
    title: msg("Evidence is read the day before warm-up ends"),
    body: msg(
      "Outside evidence (Hacker News, contributors, notable builders) was read for the top-scoring repos only once they reached day 7, a few at a time. On 31 Dec five repos reached the score line together and waited hours for it, so their confidence sat at 55 and none could be called. Top-scoring repos now join that queue on day 6, so most reach day 7 with their evidence in hand. The score, the call line of 70 and the confidence line of 60 are unchanged. Calls already made keep their recorded score.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Builder moves check GitHub history before saying joined"),
    body: msg(
      "A builder was marked as joining a repo when their first commit in the sample Omnivarus reads, the latest 100 commits from the last 90 days, was under 14 days old. On busy repos that sample can cover only a few days, so long-time maintainers looked new: 34 of 49 saved joined moves had earlier commits on GitHub. Omnivarus now asks GitHub for any commit by that builder before the 14-day window and keeps joined only when there is none; no answer means no move. renovate-bot is now left out as a bot too. New moves follow this from the next time each repo's commits are read. Moves saved before stay until they are cleared separately. Calls already made keep their recorded score.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Bots and AI co-author tags no longer count as builder moves"),
    body: msg(
      "A Co-authored-by line names an AI tool as a commit author, so accounts such as claude, codex and cursoragent were being saved as builder moves: 27 of 136. Builder moves now leave out the same accounts the builder graph does: AI co-author tags, GitHub's web-commit account and bots. They are gone from the Moves tab and builder profiles now, and stop counting toward a repo's Early Signal the next time Omnivarus reads its commits, so 27 repos can lose a little from the notable-builders part. Calls already made keep their recorded score.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Weekly backup of the long-term history"),
    body: msg(
      "Once a week, on Sunday shortly after 03:00 UTC, the long-term history is now copied to a private Google Drive folder: daily star counts, daily Early Signal history, the last 44 days of Early Signal scores, Calls and sector history, as compressed CSV files. Hourly readings are left out. Each copy holds finished UTC days only and is checked row for row against the database before it counts. The 8 newest copies and the first copy of each month are kept. The files hold public repository figures only, and no page or public address can start the backup or read them. See Docs, Backups.",
    ),
  },
  {
    date: "2026-12-30",
    title: msg("Daily star counts are now kept long term"),
    body: msg(
      "Omnivarus now keeps one reading per repo per day for good: the last star and fork count of each UTC day, starting from 14 December 2026. Hourly readings are still deleted after 30 days, and the first of those deletes is due around 13 January 2027. Each new hourly reading updates its day's row. The daily readings are stored on the server only and no page, chart, score, label, flag or Call reads them yet. See Docs, Snapshots.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Malware guard: lures caught after their star burst"),
    body: msg(
      "The fresh-account lure check no longer needs to catch a repo on the day its stars jump. A brand-new repo that averaged 50 or more stars a day since it was made now counts the same, and each hour up to 4 fresh look-alike repos get their owner's account age and commit count read directly instead of waiting for someone to open their dossier. This came from one network of 183 fake download repos for paid audio plugins and copies of popular projects, all made on 21 and 22 December: 93 were hidden on their burst day, and the other 90 stayed listed until a manual review hid them. Other checks are unchanged, and no repo the check doesn't flag changes score.",
    ),
  },
  {
    date: "2026-12-28",
    title: msg("Malware guard: fake download pages that redirect"),
    body: msg(
      'A new file check catches repos that are only a fake "preparing your download" page: a near-empty repo whose top-level page sends visitors to a site outside GitHub and reads their operating system or talks about a download. It reads at most three small top-level files and never runs them. On an account or repo under 30 days old it hides the repo like the other guard flags; older repos stay listed and are marked Needs review. It runs when a dossier\'s details are next read, at most once a day. No change to scores of repos it does not flag.',
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Daily discovery waits 19.5 hours"),
    body: msg(
      "The daily discovery sweep now runs after 19.5 hours instead of 20 hours, so a tick that lands a few seconds early still counts as due. Outside evidence still picks half by Early Signal score once a repo has 7 days of readings, and the rest by momentum. Oldest evidence time only breaks ties. No score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-27",
    title: msg("Manual lure hides survive dossier rechecks"),
    body: msg(
      "A repo hidden after a manual lure review now keeps its manual-lure flag when a later dossier check finds nothing, just like the automatic activity-lure flag. Opening the dossier cannot clear the hide. No score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-26",
    title: msg("Evidence panels read tracked repos only, follow dates set by the server"),
    body: msg(
      "The live evidence panels in a dossier (Supply chain, dependency safety, build integrity, AI and agent security, identity and passkeys, star check and the others) now look a repo up on GitHub and other outside sources only when Omnivarus already tracks it, and always under the name on file. A request for any other repo is refused before a lookup starts, so the shared GitHub allowance can't be used up on repos nobody added. The date of a follow is now set by the database, so a follow can't be backdated to change the new-follows count on Followers trending. No score, label or Call changes.",
    ),
  },
  {
    date: "2026-12-26",
    title: msg("Q-Day scans, incomplete readings and the malware guard"),
    body: msg(
      "A post-quantum scan now runs GitHub code searches one after another, and a scan whose code search only partly returned no longer keeps a readiness score: a missed RSA or elliptic-curve search used to drop that family and lift the number. An incomplete rescan leaves a complete earlier report in place. The Q-Day leaderboard's lowest-first order now ranks scored libraries from the bottom and keeps unscanned ones at the end. The hourly malware guard may add a star-spike flag from stored details, and never clears a stored star-spike flag: the spike needs 50 or more stars in a day, so dropping it the next day would put a fake-star repo back on the lists. Early Signal scoring that stops on its time budget is marked finished, so the next hour is not reported as a silent cut-off, and flagged repos are excluded even past the old 5,000-row cap.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("More topics recognised when placing new repos"),
    body: msg(
      "A hand review of the Uncatalogued list found repos whose topics we didn't recognise yet. New repos are now placed by more topics: Node web servers and frameworks (express, fastify) go to Frameworks, bundlers and build tools to DevTools, runtimes to Systems, passkeys and WebAuthn to Identity & Crypto, OpenWrt themes to Self-hosted, shaders and WebGL to Creative Coding, and agent skills to Coding Agents. A lone nodejs, css or swift tag no longer decides a sector on its own, and a Swift repo tagged as a Mac app no longer lands in Mobile. Repos already in a sector stay where they are. Most of the repos still unsorted have no topics at all, and those stay Uncatalogued rather than being guessed from their description. Nothing here changes a score, label or Call.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Background jobs no longer cut off after 5 seconds"),
    body: msg(
      "The scheduled job that keeps readings, discovery and Early Signal moving waited for all of its work before answering its scheduler, which gives up after 5 seconds, so longer runs were cut off and Sweep Finds saved nothing after 24 December. The job now answers within 3 seconds and finishes its work in the background. Nothing about how repos are scored or flagged changes.",
    ),
  },
  {
    date: "2026-12-25",
    title: msg("Repo reports: review fields are set by the server"),
    body: msg(
      "When a member files a report on a repo, its status, review note, review date and filing time are now always set by the database, so a report always starts as open and dated now. Only admins can change them after that.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Calls are graded from the reading at day 7 and day 30"),
    body: msg(
      "A Call's 7-day grade now uses the last hourly reading at or before the moment it turns 7 days old (and the same at 30 days), looking back at most 3 hours, instead of whatever count was stored when the grading job happened to run. If no reading falls in that window, the stored count is used. Thresholds are unchanged: +10% at 7 days, +25% at 30 days.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Seven more lure repos hidden after review"),
    body: msg(
      'Seven repos were hidden with the sticky lure flag after a review of each one: five offering "patched" free copies of a paid Steam app, the last survivor of a network of "enhanced" forks that ship only installers, and one more lure repo. Hidden repos leave every list, ranking and Call. Owners can appeal from the dossier.',
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Momentum counts measured growth only, capped at doubling"),
    body: msg(
      "Momentum now adds up measured windows only: an ≈ estimate is still shown but adds nothing, so a repo a few days old no longer looks like it doubles every week. Each window adds at most +100%, so one huge jump still ranks near the top without drowning out everything else (one repo had scored 546.7). The 1-hour window was often comparing with a reading two hours old, because hourly readings land a second more than an hour apart; it now uses a reading at least 55 minutes old. A window whose reading is too old (over 3 hours, 30 hours or 8 days) counts as an estimate. Breakout, Featured, Early Signal and Calls already used measured growth only.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Builders Trending counts each builder's best 3 repos"),
    body: msg(
      "A builder's Trending momentum used to add up every repo they own, including estimates and repos losing stars, so owners of many small repos climbed on numbers alone. It now adds the momentum of their best 3 repos above zero.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("A Call on a repo that's gone counts as a miss"),
    body: msg(
      "If GitHub no longer serves a called repo when its 7-day or 30-day grade is due, the Call is graded a miss and marked Repo gone, with no star reading made up for it. Before, it would have stayed pending forever and never counted against the hit rate.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Calls stay on the record when a repo disappears"),
    body: msg(
      "When a called repo went private, its Call used to be deleted with it, which would have quietly removed a possible miss from the hit rate. Calls are now never deleted. Repos that GitHub no longer serves at all (deleted, or blocked for legal reasons) used to stay listed with frozen numbers; each hourly reading now double-checks any repo GitHub stopped answering for and stops tracking it only when GitHub confirms it is gone.",
    ),
  },
  {
    date: "2026-12-24",
    title: msg("Hit rates wait for five graded calls"),
    body: msg(
      "Until five calls have been graded, Called it, the home page, builder pages and the share image show a hit rate as a count, such as 1 of 1, and say it is too few to judge, instead of a percentage like 100%. From the fifth graded call on, the percentage returns. Grading itself is unchanged: a call is a hit at 7 days when its stars grew by at least 10% since the call.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("How repos land in Coding Agents and Observability"),
    body: msg(
      'A repo goes to Coding Agents when it carries a claude-code, codex, cursor or similar topic and would otherwise have landed in AI & Agents, DevTools, a language bucket or no sector. A security tool or a game that only ships a Claude Code skill stays in its own sector, since that tag often just means "works with". Observability takes the monitoring and observability topics DevOps used to sweep. Repos we already tracked moved once, by the same rule; repos whose sector came from another sweep stayed where they were. Moving a repo changes its sector only: scores, labels, Calls and flags are untouched.',
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Coming from OSS Insight"),
    body: msg(
      "OSS Insight shut down on 4 December 2026. A new Docs section, Coming from OSS Insight, shows where each of its parts lives on Omnivarus (dossiers, Compare, sectors, Builders, badges and the public API) and says plainly what we don't have, such as star history from before we tracked a repo, contributor locations and a query explorer.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Featured Breakout needs real star gains"),
    body: msg(
      "The Featured badge's breakout now needs all three growth windows measured, momentum of 50 or more, and at least 250 real stars gained in 7 days and 25 in the last day. Before, a repo going from 13 to 437 stars could earn it on percentages alone. The list on omnivarus.dev/badge is ranked by stars gained in 7 days. The Breakout label on the Screener and dossiers is unchanged, and Called badges are unchanged.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Broad topics need backing up to place a repo"),
    body: msg(
      "When a language sweep places a new repo by its topics, broad topics (react, android, ios, docker, security, database, encryption, tls) now only count when another topic points at the same sector. Checked against the 138 stored repos the old rule would move: it keeps the 116 we moved and stops 11 of the 22 wrong moves we left out, such as Bun, Caddy, Vaultwarden and rclone. Repos already stored keep their sector, and sectors never change a score, a label or a Call.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Language sweeps place new repos by topic"),
    body: msg(
      "New repos found by the Rust, Go, Python, TypeScript and Systems (C) sweeps now go to the sector their GitHub topics name, for example AI & Agents or Cloud & Infra, and stay in the language sector only when no topic fits. Repos already stored keep their sector. Sectors never change a score, a label or a Call; they only change which lists, rivals and heat-board rows a repo appears in.",
    ),
  },
  {
    date: "2026-12-23",
    title: msg("Suggestions only match public requests"),
    body: msg(
      "A new suggestion is now compared only with requests that are already public and with your own. Before, it could be merged into another member's request that was still waiting for review, which showed that request's title early. Also tightened: a member can check only their own role, visitors can read only the maintenance banner setting, and mail forwarded from our inbox is plain text only.",
    ),
  },
  {
    date: "2026-12-22",
    title: msg("Known post-quantum libraries count as Implemented"),
    body: msg(
      "A repo that is itself one of the post-quantum libraries Omnivarus already recognises as a dependency (liboqs and its Go and Python bindings, noble-post-quantum, CIRCL) now reaches Implemented on the evidence ladder. Before, those libraries stayed at Mentioned because they do not depend on a post-quantum library, they are one. Other libraries that write their own ML-KEM still stay at Mentioned, because Omnivarus does not read source code. The PQ score is unchanged; this is only the evidence label beside it.",
    ),
  },
  {
    date: "2026-12-21",
    title: msg("Early Signal: young repos compared with young repos"),
    body: msg(
      "Repos under 30 days old now earn star-growth and fork-jump points only for how far they beat the median young repo, instead of maxing out just for being new: 16 of the 17 repos scoring 70 or more were under 30 days old. Nothing counts at the median or below, full credit comes only at the top 10% of young repos, and a young repo never gets more than an older repo would for the same growth. Older repos are scored as before. Past calls and grades are unchanged. See Docs, Early Signal and calls.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Malware guard: fresh-account lure check"),
    body: msg(
      "A new malware-guard check hides repos that look like fake free-download pages for paid software: an owner account and repo both under 30 days old, 50 or more stars in a day, 15 or fewer commits, and a homepage on the owner's own GitHub Pages site. It runs every hour from stored details. The flag stays once set. See Docs, Malware guard.",
    ),
  },
  {
    date: "2026-12-20",
    title: msg("Calls fingerprint: what is hashed (format v1)"),
    body: msg(
      "Each call's fingerprint is the SHA-256 of v1, call id, repo id, repo name, call time in Unix milliseconds, score, confidence, stars at call, forks at call and the reasons as key-sorted JSON, joined with |. The 7-day and 30-day results get their own fingerprints (v1, call id, 7d or 30d, stars recorded, time recorded) once they exist. A daily file lists these per call, one fingerprint for the whole list and the previous day's fingerprint. A published call fingerprint or result fingerprint must never change; an empty result may be filled in later. The call rules, thresholds and hit rules are unchanged.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Adult-content filter: age gates, promo links and more terms"),
    body: 'The filter now also matches age gates written as a promise ("18+ only", "for 18+", msg("18+. Try it")), doujinshi, hanime, ecchi and lewd, a known adult promo link, and more adult GitHub topics. Version numbers like "Node 18+" still don\'t count. Topics are now read up to GitHub\'s limit of 20, not 12.',
  },
  {
    date: "2026-12-19",
    title: msg("CI/CD, cloud identity and secrets hygiene: evidence rules"),
    body: msg(
      "New dossier readings from the default-branch file list, up to 25 workflow files, the file names on the three latest releases, .gitignore and .pre-commit-config.yaml, read live, cached up to six hours, never stored and never part of a score. Token permissions: every workflow declares them (top level or every job); write-all is a pattern to review. Pinned actions: third-party actions pinned to a 40-character commit. Fork pull requests: pull_request_target with a checkout of the pull request head is a pattern to review. Untrusted text: PR, issue, comment, commit-message or branch-name expressions inside run steps are a pattern to review. Provenance: signature or attestation files on releases, or a known signing step. Cloud identity: OIDC logins versus named long-lived key secrets. Secrets: a known scanner in CI or pre-commit, .env in .gitignore plus a .env.example, and counts of secret-prone file names outside test and example folders. Evidence wording: Not found is now No evidence found on the AI and agent security and Identity and passkeys panels, and Scorecard's Missing band is now Not met; the rules behind them are unchanged.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Post-quantum score: PQC-ready needs broad post-quantum use"),
    body: msg(
      "A scan now reads PQC-ready only when post-quantum use is broad: ML-KEM or ML-DSA named in at least 3 files, or a post-quantum library among the dependencies, and no more files naming classical algorithms (RSA, elliptic curves) than post-quantum ones. Otherwise a scan with some post-quantum evidence is capped at 79 (In transition). Before, one file naming ML-KEM could lift a repo to PQC-ready. Stored reports are graded with the current rule whenever they are shown. The points, the 50 cap without post-quantum evidence and the 80 and 55 grade lines are unchanged.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("License tiers: Creative Commons and Other standard"),
    body: msg(
      "Two new license tiers. Creative Commons holds the CC Attribution family (CC0 stays Permissive). Other standard holds real SPDX licenses outside the main groups, which used to count as Unspecified; Unspecified now means no license file. For licenses GitHub reports as NOASSERTION, dossiers read the license file and use the tier of a standard license whose wording it contains. A few more ids joined existing groups: Artistic-2.0, PostgreSQL, NCSA, UPL-1.0, PSF-2.0, Unicode and X11 as Permissive, OFL as Weak copyleft.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Post-quantum score: no ready grade without post-quantum evidence"),
    body: msg(
      "A scan that finds no ML-KEM or ML-DSA in the code and no post-quantum library among the dependencies is now capped at 50 (Not ready). Before, a repo with RSA only and nothing post-quantum scored 80 and read PQC-ready. 25 stored reports were lowered to 50, and stored reports are graded with the current rule whenever they are shown. The other points and the 80 and 55 grade lines are unchanged.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("License tiers: Custom is separate from Unspecified"),
    body: msg(
      "A repo with a license file GitHub cannot match to a standard license (reported as Other / NOASSERTION, as for Bun and Node.js) now reads Custom instead of Unspecified. Unspecified is kept for repos with no license file found. Omnivarus does not read the file, so Custom says nothing about how permissive the terms are.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Security policy: owner-wide defaults count"),
    body: msg(
      "When a repo has no SECURITY.md of its own, Omnivarus now also checks the owner's public .github repository, where GitHub keeps one default policy for all of an owner's repos. The dossier, the AI and agent security panel and scanner reports say Present for these and name it as the owner-wide default. Only the file's existence is checked.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Identity and passkeys: evidence rules"),
    body: msg(
      "New dossier reading. Mentioned: the README prose or topics name passkeys, WebAuthn, FIDO2, security keys (YubiKey, U2F, CTAP) or phishing-resistant or passwordless sign-in; code blocks are skipped. Implemented: a listed passkey, WebAuthn, hardware-key or passkey sign-in library appears in GitHub's dependency list. Verified and Adopted are never set, because there is no independent test source and no adoption measure. Source: live GitHub reads shared with the AI and agent security panel, six-hour memory cache, no database, no effect on any score.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Screener: watch counts shown and sortable, still outside every signal"),
    body: msg(
      "The Screener now displays the signed-in watch total and 7-day community signal totals, and can sort by the watch total (ties by momentum). Signed-out watchlists are not counted. These numbers remain display-only: they are not inputs to momentum, Early Signal, Called it or any label, and Most watched changes no other ranking.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Builders: flagged and adult-content repos no longer count"),
    body: msg(
      "The Builders ranking, rising builders, builder moves, the builder graph, builder profiles and Followers trending now leave out the repos the Screener hides by default: repos flagged by the malware guard and repos matched by the adult-content filter. A builder's repos, stars, momentum, top repo and top sector are counted from what remains, and a builder with nothing left drops off. Before this, adult promo accounts could rank near the top of Builders.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Watch counts and signal totals: what is counted"),
    body: msg(
      "Omnivarus can now report two public totals per repo: how many signed-in members have it on their watchlist, and 7-day counts for each of the five community signals. Watchlists kept on a device while signed out are never counted. Only totals are returned, never who watched or voted, and these numbers never feed Early Signal, Called it or Breakout. The Screener does not show them yet.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("New rules: AI and agent security evidence"),
    body: msg(
      "A repo counts as an agent repo when GitHub's dependency list has a known agent framework or MCP SDK (16 families, listed in src/lib/agentsec.ts) and its README mentions agents, MCP or LLMs, or it has an agent topic. Each of six safeguards is Implemented when a known library for it is a dependency, Mentioned when its words appear in the README prose (code blocks, HTML and images are skipped) or topics, and Not found otherwise. Verified is never given. Read live from GitHub, cached up to six hours, not stored, and never part of any score.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("New data source: OpenSSF Scorecard"),
    body: msg(
      "Dossiers read OpenSSF Scorecard's free public API live and cache the answer for up to six hours; nothing is stored. Checks read Pass at 8+, Partial at 4-7, Missing at 0-3 and Not decided at -1; readings older than 30 days are marked. Scorecard grades are shown beside Omnivarus's numbers and do not change momentum, Early Signal, Called it or Q-Day scores.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Post-quantum evidence levels"),
    body: msg(
      "Post-quantum findings now carry an evidence level. Mentioned: ML-KEM, ML-DSA, Kyber or Dilithium appear in the repo's files. Implemented: the repo depends on a known post-quantum library. Verified and Adopted stay empty until Omnivarus has an independent test source and a measure of ecosystem use. The score formula is unchanged.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("256-bit curve watch"),
    body: 'Scans now mark msg("256-bit curve: under watch") when they find Ed25519 / X25519 or a dependency built on a 256-bit curve, and msg("Possible 256-bit curve: under watch") for ECDSA / ECDH or multi-curve libraries, where names cannot tell the size. This follows the December 2026 advice from the NSA, Chrome and Germany\'s BSI. Nothing public shows these curves broken, so the label is a precaution and does not change any score.',
  },
  {
    date: "2026-12-19",
    title: msg("Fewer Uncatalogued repos"),
    body: msg(
      "A repo found outside the sector sweeps is placed by its topics first, now with more recognised topics (for example jwt, oauth and tls go to Identity & Crypto, bitcoin to Web3). If no topic fits, a language with one clear home places it (C++ to Systems, Swift and Kotlin to Mobile, HTML and CSS to Frontend, Shell to DevOps). JavaScript, Java and C# repos with no matching topic stay Uncatalogued rather than being guessed. Repos already stored as Uncatalogued were re-placed with the same rules.",
    ),
  },
  {
    date: "2026-12-19",
    title: msg("Fonts no longer loaded from Google"),
    body: msg(
      "The site's fonts are served from Omnivarus, so opening a page no longer sends a request to Google Fonts. The Privacy and Cookies pages say so.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Licenses are rechecked, and NOASSERTION is explained"),
    body: msg(
      "A license added or fixed after a repo was first stored used to stay stale, because hourly readings refresh only stars and forks. Opening a dossier now rechecks the license against GitHub once a day, or at most once an hour while it reads as missing or unrecognised. The dossier also says in plain words when GitHub found a license file it could not match to a standard license.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Adult-content filter catches AI companion spam"),
    body: 'The filter now also matches msg("uncensored for 18+") or msg("uncensored for adults"), futa, deepnude, undress AI and sex toys, plus topics like hentai2read and ai-futa-generator. This caught four repos from one promo network. msg("AI girlfriend") alone is not filtered, and repos only about uncensored text models stay listed.',
  },
  {
    date: "2026-12-18",
    title: msg("Adult-content filter catches more wording"),
    body: 'The filter now also matches msg("for adults") in French and Spanish (pour adultes, para adultos), promo wording like msg("hot AI photos") and the topic uncensored-ai-image-video-generator. Repos only about uncensored text models stay listed.',
  },
  {
    date: "2026-12-18",
    title: msg("No estimates for repos with zero stars"),
    body: msg(
      "A repo with zero stars and no measured window used to get a large ≈ estimate from its lifetime rate (one week over a one-week floor reads as +100%). It now shows warming up, momentum 0 and Steady until it has a star or a real reading. The README badge says warming up too.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Adult-content filter"),
    body: msg(
      "Lists hide repos whose name, description or exact topics match an adult-content word list, by default. The filter reads no source code and can be turned off in the Screener.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Malware guard: Needs review and key tools"),
    body: msg(
      "On established repos, a match from the README wording check alone now shows Needs review instead of a flag. Standard key-generation commands (ssh-keygen, openssl genrsa, gpg --gen-key) no longer trigger the keygen wording check.",
    ),
  },
  {
    date: "2026-12-18",
    title: msg("Private repositories removed"),
    body: msg(
      "A repo GitHub marks private is never stored. A tracked repo that turns private is removed with its readings, scans and calls at the next hourly check.",
    ),
  },
  {
    date: "2026-12-16",
    title: msg("Malware guard thresholds"),
    body: msg(
      "Flags come from wording (description, topics, README), top-level file names on near-empty repos (8 entries or fewer), star spikes of 50 or more a day on accounts under 30 days old with 3 commits or fewer, and dependencies on the OSV malicious-packages list.",
    ),
  },
  {
    date: "2026-12-14",
    title: msg("Followers trending counts Omnivarus follows"),
    body: msg(
      "Ranking uses follows made on Omnivarus while signed in. GitHub follower counts are shown separately and labelled.",
    ),
  },
  {
    date: "2026-12-14",
    title: msg("Call rules"),
    body: msg(
      "A call is logged at an Early Signal of 70 or more with confidence 60 or more and 7 days of readings. It is a hit at +10% stars in 7 days or +25% in 30 days, graded separately.",
    ),
  },
  {
    date: "2026-12-14",
    title: msg("Breakout needs measured growth"),
    body: msg(
      "The Breakout label counts only windows Omnivarus measured itself. Estimates cap a repo at Climbing.",
    ),
  },
];
