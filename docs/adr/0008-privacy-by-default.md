# 8. Analytics after consent, geography without third parties

**Status:** accepted. The choice of language is replaced by
[0015](0015-visitors-data-stays-in-the-browser.md)

## Context

We want to know how the site is used, and we want visitors from Thailand to be greeted in Thai. Both
are usually solved by sending visitors' data to somebody else before they have a say.

## Decision

- Google Tag Manager loads only after the visitor allows it. Both answers look the same and take one
  click. Withdrawing is as easy: the cookies are deleted and the page reloads without the scripts.
- Advertising storage, user data for advertising and personalisation are denied for everyone.
- The container is configured with `GTM_CONTAINER_ID`. Without it, neither the banner nor the
  scripts exist, so forks do not report to our property.
- The country is decided on our server from a list of Thai networks published by APNIC. Where the
  network hides the visitor's address, the time zone of the browser decides, inside the browser.
- A language picked by hand always wins and is remembered in a cookie.

## Consequences

- Analytics undercounts: people who decline are invisible to us. We accept that.
- The list of networks ages. `python3 scripts/update_thai_networks.py` refreshes it.
- Everything stored on a device is listed on the cookie page. A new entry needs a new row there.
