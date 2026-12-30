# 0016: Be found by search engines and answer AI assistants

**Status:** accepted

## Context

People look for results of the Thai lottery by date, for dream numbers and for Siam Si, but our pages
had playful titles and only the latest draws were easy to reach. More and more people ask an assistant
instead of a search engine. Assistants could not read the API, because `robots.txt` closed it.

## Decision

- **An address for every draw**, `/draws/YYYY-MM-DD`, with all prizes and what the forecast had said.
  The sitemap lists all of them.
- **Search titles are separate from headings.** They live under `seo` in the messages, use the words
  people search for and are true for the page. No title promises a win, and we avoid the vocabulary of
  tipsters, such as เลขเด็ด.
- **Structured data** describes only what a page shows: the site, the dataset and the way back.
- **Everything is open to crawlers**, AI included. The API answers with `X-Robots-Tag: noindex`, so
  raw data stays out of search results.
- **`/llms.txt`** gives assistants an overview with the latest result. Google ignores such files. Other
  tools read them, and it costs one small route.
- **`/mcp`** is a Model Context Protocol server with eight tools that change nothing. It keeps no
  session, needs no key and asks nothing about the visitor. Four tools read our data. `play_game`
  draws tarot cards, a Siam Si stick or dice for a number, and `get_game_rules` explains all six
  games. Every answer of these six tools carries the rules: a game, random draws, 20 and over, not
  connected with the lottery.
- **`read_tarot` and `draw_siam_si` tell a fortune for its own sake.** They know nothing of the lottery:
  no number, no draw, no forecast. `play_game` stays for those who want a number.
- **`how_to_read`** comes with every card and stick. It tells the assistant how to turn the texts into
  one reading.
- **Games and fortunes answer in the language that the assistant asks for**, or in English if it names
  none. The number games are written in English and Thai. The fortunes are also written in Chinese,
  Hindi, Spanish, Arabic, French, Bengali (with English the seven most spoken languages by Ethnologue
  2026) and Russian. For any other language the assistant gets the English original with a request to
  translate it. The site itself stays in English and Thai.

## Consequences

- This narrows [0015](0015-visitors-data-stays-in-the-browser.md): `/mcp` accepts `POST`, because the
  protocol asks for it. Its tools take a date, a model, a prize, a limit, a game or a language,
  never a ticket or birthday.
- The dream, birthday and lucky number games need an answer from the visitor. An assistant gets their
  rules and tables and works the number out in its own conversation, so the answer never reaches us.
- There is no tool that checks a number, although it would be easy. It would send the number to us.
- A new page needs an entry under `seo` in both languages. The types enforce it.
- WebMCP, where the page itself offers tools to the browser, is still an experiment. We wait.
