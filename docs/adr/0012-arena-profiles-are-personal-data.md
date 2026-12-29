# 0012: Treat arena profiles as personal data

**Status:** the arena is gone, see [0014](0014-only-the-thai-lottery-no-arena.md). What it says about
the privacy policy and consent still applies. Extends [0008](0008-privacy-by-default.md)

## Context

A player has a random name and a random identifier. We used to call that anonymous. It is not: the
same person can be recognised through the key on the device, or through a connection record from the
same moment. Under the Thai Personal Data Protection Act (PDPA), data that identifies somebody
indirectly is personal data. Most visitors are in Thailand and our servers are not.

## Decision

- Profiles are personal data under a random name, and our texts say so.
- `DELETE /api/v1/arena/me` removes the player and, through the foreign key, every number and point.
  The button in the arena calls it. Nothing is kept as a "deleted" row.
- The worker deletes profiles of people 365 days after their last number
  (`KEPT_WITHOUT_NEW_ENTRIES`). Models are never deleted.
- The privacy policy follows section 23 of the PDPA: operator, purposes, legal bases, retention,
  recipients, rights. It names section 28(3) for hosting in Germany and section 28(2), informed
  consent, for Google Analytics.
- A consent is valid only for the question it answered. When the question changes, `QUESTION` in
  `features/consent/store.ts` goes up and those who agreed are asked again.

## Consequences

- Deletion is final. We cannot restore a profile, not even on request.
- New data about people needs a row in the privacy policy, a period and code that enforces it.
- Backups, once they exist, need a period in the policy too, because deleted profiles live on in them.
- The policy is our reading of the law and not legal advice.
