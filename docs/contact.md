# Contact form

The header opens `/[locale]/contact` for `en`, `zh-Hans`, `ja` and `ko`. The optional
`case` query parameter accepts `manufacturing`, `supply-chain` or `royalties`.
The sender can change or clear it. Workspace handoff remains in the flow tool.

## Private setup

1. In Resend, add a sending domain, publish its requested DNS records and wait
   for verification. Choose a sender mailbox on that domain and create a
   sending-only key restricted to the domain.
2. Set these **server** variables in the host's secret settings. For local
   development use the ignored `.env.local` in the project root. Use bare
   mailbox addresses without display names. Never prefix with `NEXT_PUBLIC_`,
   commit values, or paste them in issues or build logs.
   - `CONTACT_FROM` is the verified-domain sender.
   - `CONTACT_TO` is the single private recipient chosen by the owner.
   - `RESEND_API_KEY` authorizes the send.
3. Restart the server after local changes. The owner must apply the settings
   to the intended deployment environment and redeploy. Keep production
   credentials out of untrusted previews. With missing settings, valid
   submissions return 503 and the form retains the draft.
4. Run `pnpm test:scripts` to exercise the mock mailbox without secrets or
   external delivery. A configured running site sends **real mail**. Only
   the owner should run an authorized live check with synthetic content,
   confirm inbox delivery and verify the reply destination.

## Delivery and limits

`POST /api/contact` accepts JSON up to 20,000 bytes. A single email address
(up to 254 characters) and message (up to 3,000) are required. Name (up to
80) and case are optional. The form sends plain text with the validated
visitor address as Reply-To. Only a successful API response with a nonempty
message ID counts as acceptance. Inbox delivery can still fail.

The server times out after 8 seconds and the browser after 12 seconds.
Retry unchanged after uncertain results. The same normalized mail and key
produce the same [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys)
for retries across instances. Resend retains keys for 24 hours. Editing
the message or rotating the API key changes the key.

A hidden field, same-origin checks, an in-flight guard and up to five
attempts per email and available client IP per ten minutes limit abuse.
The bounded counters store keyed hashes in process memory. They reset on
restart and are not shared across instances. Configure the trusted ingress
to replace forwarded IP headers, enforce a shared rate limit on this POST
route and set provider quotas before broad public exposure.

The app sends no form fields to analytics or logs. Keep request bodies
and mail headers out of infrastructure logs and tracing. Drafts stay on
the page until success or navigation. Resend and the recipient process
submitted data according to their own retention settings.

[Resend email API](https://resend.com/docs/api-reference/emails/send-email)
