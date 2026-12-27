# Reseller announcements

Admin → Announcements creates plain-text messages with an optional button to Customers, Help Center, Support or Updates. Save draft keeps a message private. Preview shows the actual pop-up without publishing. Publish to all resellers exposes it on the next dashboard load. Save and republish after a content change creates a new version; previous acknowledgements do not hide that version. Withdraw returns it to draft. Save draft on a published message also withdraws it.

The first announcement explains the new Trex M3U customer workflow: customer and connection details, Full US versus EZTV Curated Lineup, local stations, managed player credentials, and setup-email status. It does not enroll, renew or alter an account.

Resellers can acknowledge with Got it or choose Remind me next time. Acknowledgement is stored for the account and exact message version across devices. Closing, Escape, or following the optional link postpones without acknowledging. Postponement lasts for the current application load, including navigation; reload/sign-in checks again. Updates provides a persistent reading history. Support impersonation does not acknowledge on behalf of the reseller. Announcements yield to other open dialogs and load independently of dashboard data. Load failure does not block sign-in.

Tables: `platform_announcements`, `platform_announcement_receipts`. Both use RLS. Drafts and writes require database-backed admin role; reseller receipts are private and can only acknowledge an existing published version for their own account. Messages render as escaped text; button routes are constrained in both the database and UI. Conflicting admin saves require refresh rather than overwriting another session.

Apply only `20261227160328_reseller_announcements.sql` to the live self-hosted EZTV database, once. Never replay historical migrations. It seeds the UMP message as a draft. Publish after release verification. Rollback: withdraw messages, restore the previous frontend if necessary, and retain the additive tables and receipts. Never point the frontend back to the retired cloud backend.

Verification: `node --test tests/announcements-db.test.mjs` exercises actual isolated PostgreSQL permissions and revision rules; `node tests/announcements-browser.mjs` verifies the React flow at 390/1280px with a fixture transport and external traffic blocked. Release acceptance separately exercises the real Auth/REST flow with temporary QA users, without provider purchases, trials or emails.

Released December 27, 2026: production deployment `24c5aba3-ca52-4b2c-8e43-5188089c5a59`, application commit `31d0b94`. The initial UMP message is published as version 1. Live admin/reseller Auth/REST checks passed at 390px and 1280px, including acknowledgement/reload/history and inspection of the actual customer form; QA data removed.
