# 0015: Ask for the age, and keep visitors' data in the browser

**Status:** accepted. Replaces the choice of language in [0008](0008-privacy-by-default.md).
Assistants may `POST` public questions since [0016](0016-found-by-search-and-assistants.md), and these are counted since
[0022](0022-count-what-assistants-ask-for.md)

## Context

The site is for people aged 20 and over, but it only said so. Birthdays, dreams and lucky numbers were
sent to the engine, which stored nothing but still received them. The country of a visitor was derived
from the IP address to greet them in Thai. The ingress logged every request.

The best way to protect data is not to receive it.

## Decision

- **Age.** A dialog asks every visitor on entry. The terms, the policies and the page about
  responsible play stay open to everyone. Only the browser remembers the answer, for a year. A refusal
  is not remembered.
- **Oracles and the number check** run in the browser. The server sends public data: the main
  forecast and the winning numbers. The API has no address that accepts a visitor's answer, and the
  web application forwards nothing but `GET`.
- **Language** follows the `Accept-Language` header. A language picked by hand is kept in local
  storage, and a script corrects the address before the page is painted.
- **Colours** follow the device, as before. There is no theme setting and nothing to store.
- **Access logs** are off for our own routes, in the ingress and in the engine. Errors are still
  logged, without anything about the visitor.

## Consequences

- The confirmation is a statement. We do not check documents, because collecting them would do more
  harm than good in a free game.
- The page behind the dialog stays in the document, so search engines can read it and it works without
  scripts. The dialog is a question, not a lock.
- A personal oracle gives other numbers than before, because the browser uses another generator. The
  same answer still gives the same number until the next draw.
- The number check downloads all winning numbers, about 300 KB, when somebody uses it.
- An attack or a fault leaves fewer traces. If we need them, one annotation in
  `deploy/k8s/base/ingress.yaml` turns the log on again, and the privacy policy must say so first.
- Thai law obliges some service providers to keep traffic data for 90 days (Computer Crime Act,
  section 26). We keep no accounts and publish nothing for others, so we assume that it does not apply
  to us. A lawyer has not confirmed this yet.
