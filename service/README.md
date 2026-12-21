# Nomosio subscriptions

The free site still builds with `node build.js` at the repository root. GitHub Pages serves only that static output. Its workflow has a manual trigger. No recurring publishing or mailing job is installed. There is no live checkout by default.

## Reproduce the offline tests

Use Node 24 in this directory.

```sh
npm ci --ignore-scripts
npm test
```

The tests use temporary builds, loopback HTTP, in-memory SQLite, local Stripe SDK signatures, simulated provider responses and a capture mailbox. The retry tests deliberately simulate an SMTP failure and an unsettled invoice. The SDK configuration tests send requests exclusively to a loopback fixture. No external recipients or charges are involved. A passing test run does not demonstrate a Stripe payment, SMTP login or inbox placement.

## Check Stripe without opening checkout

From this directory, `node preflight.js test` or `node preflight.js live` reads the selected provider configuration. Use a matching restricted read-only key in the private runtime. This command makes GET requests only. It never starts the server, creates a payment, sends an email or changes an approval. A pass cannot verify the webhook signing secret, network delivery, a successful checkout or a payout.

Set `STRIPE_ACCOUNT_ID`, `STRIPE_SECRET_KEY`, `PRICE_MONTH`, `PRICE_YEAR`, `STRIPE_PORTAL_CONFIGURATION` and the confirmed `NOMOSIO_VAT` choice for that environment. Keep the two environments separate. For a live check, also set `STRIPE_WEBHOOK_ID` for the enabled endpoint at `https://nomosio.gr/membership/webhook`. Its version must match the installed SDK. Do not send live events to the public static site.

- Use `NOMOSIO_VAT=stripe` only with an approved product tax code and inclusive prices. This path expects an active Greek Stripe Tax registration and collects the billing address for recurring tax calculations. Verify that the setup matches the seller’s actual registrations before using it.
- Use `NOMOSIO_VAT=external` only if the business has confirmed separate tax handling. This path sends the listed gross price to Checkout without requesting automated tax calculation. Review invoicing with the accountant.
- With no choice, the service stays closed. Do not reuse the historical Nomosio+ €5 and €49 prices.

## Private provider test

Use an isolated Stripe sandbox and a private machine. Put secrets in the runtime secret manager outside the repository. Never share them in chat or expose the QA site to the internet.

- Set `NOMOSIO_MODE=test`, `NOMOSIO_QA=private`, and `QA_RECIPIENTS` to a comma-separated list of up to four controlled inboxes. The first is also the test operator. Use two different inboxes for the annual plan. The test service binds to 127.0.0.1 on port 4300 by default.
- Set `NOMOSIO_STATE` to a dedicated absolute path on a persistent private volume outside the checkout. Use one process and one writer. Back up the database securely and test restoring it. Keep the whole directory private, including SQLite journal files.
- Supply the sandbox settings above, `STRIPE_WEBHOOK_SECRET` from the test listener and `PRICE_MONTH`, `PRICE_YEAR` for the two recurring EUR prices. The products must have metadata `app=nomosio`. The current catalog expects 600 cents monthly and 6000 cents annually, quantity one, no discount, no additional tax on top. Verify applicable VAT treatment and invoicing before sale.
- Use `STRIPE_PORTAL_CONFIGURATION` for a dedicated customer portal with cancellation at period end, payment method management and no changes to customer email or plan. The cardholder manages billing. An invited reader controls only their own emails.
- Set `SMTP_PASSWORD` for the support mailbox in `content/subscription.js`. The server verifies the connection to Hostinger over TLS at startup. The address and server must match the approved sender. Grant access only to the runtime.
- Forward **sandbox** events with the Stripe CLI to `http://127.0.0.1:4300/membership/webhook`. Use the SDK API version in the lockfile (2026-12-16.endive). Subscribe to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, `invoice.marked_uncollectible`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` and `charge.refunded`.
- Start `npm start` and open `http://127.0.0.1:4300/syndromi/`. Complete both test checkouts using Stripe test cards and different buyer inboxes. Verify the paid invoices, terms attachments, first delivery, a single guest claim and matching expiry. Replay the paid event and check that only one receipt exists. Exercise renewal, payment failure and recovery, withdrawal, cancellation and full refund. Verify both readers stop receiving editions when access ends. Cancel all test subscriptions afterwards. Keep the sales and publishing approvals closed.

## Operations before any launch

- Choose a commercial host with persistent encrypted storage. The dynamic app serves a separate fresh build. Never point a static server at the repository. For a future deployment place TLS on the loopback reverse proxy, replace forwarded client headers, and exclude membership URLs, tokens and POST bodies from access logs.
- Confirm seller details and support phone, terms, privacy, retention and tax treatment. Review the first receipts, a real provider-driven delivery to test inboxes and the customer portal. Record the evidence before changing any approval. Do not mix test and live data.
- The outbox processes transactional messages and previously approved editions only. Monitor the count of unsent rows and attempts in `outbox`, webhook failures, SMTP bounces and requests in `requests`. Each send has a stable message ID. SMTP may accept mail before a process crash, so verify provider status before replaying a failed send. Keep sensitive records out of logs. Review and remove obsolete records per the approved retention policy.
- **Withdrawal is a human-operated refund workflow.** A timestamped request queues an acknowledgement and an operator alert. A matching request suspends delivery. Review the request, stop future billing and process any refund in Stripe, then verify both actions and notify the buyer. A Stripe refund on its own does not cancel renewal. The webhook ends delivery on a full current-period refund. Review partial refunds and disputes individually. A delayed payment failure keeps the order pending to avoid duplicate charges. Reconcile that order with Stripe before releasing the email for a new purchase.
- Content remains editorial. A future approved edition may be queued once per Athens day with `node server.js edition YYYY-MM-DD NEWS_ID` in this directory. The command accepts up to five reviewed news IDs, rejects stale, missing or expired items and deduplicates per recipient and day. Review linked sources and imminent dates before any send. There is no scheduler or automatic scraping. The command is blocked in the current configuration.
- Sales and editions have distinct approvals in `content/site.js` and runtime gates. Keep both closed until the owner explicitly approves. Do not enable sales without an operating delivery service. Keep the service available for existing members if future sales are suspended.
