# Google Sheets lead mirror

D1 is the source of truth. Google Sheets is a retryable operator-facing mirror.

1. Create a Google Sheet.
2. Open Extensions → Apps Script and paste `Code.gs`.
3. In Project Settings → Script properties add:
   - `SPREADSHEET_ID`: the ID from the Sheet URL.
   - `WEBHOOK_SECRET`: a random secret generated for this integration.
   - `REVIEW_SYNC_URL`: `https://models.voltquay.com/api/internal/reviews`.
4. Deploy as a Web app, executing as yourself, accessible to anyone with the URL.
5. Add the deployment URL to Sites as secret `GOOGLE_SHEETS_WEBHOOK_URL` and add
   the same random value as secret `GOOGLE_SHEETS_WEBHOOK_SECRET`.
6. In Apps Script → Triggers, add a time-driven trigger for `syncReviews` every
   15 minutes. This sends completed quality reviews back to D1 using the same
   HMAC secret.

The webhook verifies an HMAC signature and deduplicates by `lead_id`. Team members
may edit `quality`, `outcome`, `notes`, and `reviewed_at`. Use `pending`, `good`, or
`bad` for quality. The two columns beginning with `_` are technical and should not
be edited.

The script treats user-provided strings as text, so values beginning with spreadsheet
formula characters cannot execute as formulas. An authenticated lead deletion in
the Site also removes the matching mirror row when this webhook is configured. A
hidden `_deleted_leads` sheet keeps only a one-way hash of the deleted lead ID and a
timestamp so a delayed delivery cannot recreate the deleted row.
