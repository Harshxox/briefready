# Phase 5 — Client replies and decision tracking

BriefReady keeps the original request, replies and approvals in the current tab. The reviewer chooses what each quote supports. A reply alone cannot approve a field. This feature runs locally without a key or a server.

## Try a correction and a withdrawal

1. Open a new [BriefReady tab](http://127.0.0.1:5173/). If the preview is stopped, run `npm.cmd run dev` from the project root. Refreshing clears the current draft.
2. Select **Weekly report** and **Create brief**. Approve **Deliverable**. The checklist should have one weekly report. The client supplies the data by 10 May 2027, but delivery is still open.
3. Select **Add client reply**, enter **Friday**, then **Add reply**. The reply should show zero linked decisions.
4. Under that reply select **Link decisions**, then **Use whole reply**. Leave **Answer a decision** selected. Choose **Delivery date** and **Review changes**. Expect one affected decision and five unchanged. **Back** returns to the selection without updating the draft.
5. Select **Apply links** and approve **Delivery date**. Open **Decision map** and select the Friday quote. The exact words should be highlighted in Client reply 1.
6. Choose **Replace** on that reply. Change the text to **Monday**. Choose **Use whole reply**, **Delivery date** and **Review changes**. Check Friday is crossed out and Monday is proposed. Select **Replace reply**. The new reply gets a new number. Approve the updated date. The report remains approved.
7. Choose **Withdraw**. Verify the date reopens and the question returns. **Keep draft** should leave Monday approved. Repeat and choose **Withdraw reply**. Only the report stays on the checklist. In **Preview & copy**, the date is **To be confirmed**. Check the new preview before approving it.

## Test the less obvious cases

| Scenario | How to try it | What to look for |
| --- | --- | --- |
| Two facts in one reply | Add “Friday. Two pages.” Select only “Friday” for **Delivery date**, choose **Link another**, then select “Two pages” for the meaning of “short”. | The preview shows two affected fields. Approve each separately. The map shows the correct quote for each field. |
| Independent evidence | While Friday is approved, add “Due Friday” as a separate reply. Select its words and choose **Add independent support** for **Delivery date**. Check both quotes, apply and approve again. | Withdrawing the first reply keeps the date approved. Withdrawing the second reopens it. Use this mode only if either source alone supports the answer. |
| A second deliverable | Add “Staff summary” as a reply. Choose **Link decisions**, **Use whole reply** and **Create a decision**. Keep the type **Deliverable**, name the field **Summary**, review, apply and approve it. | Both the weekly report and summary should appear on the checklist. |
| A dependent writer | Open **Decision map** and choose **Add detail** on the summary. Keep **Responsibility** and **Missing**. Enter “Who writes the summary?” and choose **Add decision**. Link “Our editor” from a new reply to this field. Approve and then withdraw that reply. | Only the writer reopens. The summary and report remain approved. Questions are limited to the three highest priorities. |
| Cancellation | In **Decision map**, choose **Cancel deliverable** for the summary. Review the linked details and confirm cancellation. | The summary, writer and associated question disappear together. The weekly report and its separate constraints stay in place. |

## Boundaries

- **Answer a decision** replaces the prior basis for the selected field. **Add independent support** keeps the existing wording and adds evidence. A reviewer must check meaning, especially negation, conditions and dates. A matching quote alone cannot do that.
- Replacing a reply retires the entire old message. Link each relevant phrase from the corrected message. Unmapped fields without other evidence reopen. Retired messages keep their identities in memory until the session ends. They cannot supply new evidence and are excluded from the active source list.
- One deliverable may have direct details. If the deliverable loses support, approved details wait and dependent questions are withheld. Cancellation removes that branch. Unrelated decisions stay intact.
- The preview shows changes to the current checklist and top three questions. Recheck the final client text after approvals. Private notes, reply metadata and unused message text stay out of that copy.
- The [Round 3 commitments](round-3.md) cover adaptive follow-ups, conflict resolution across replies and safe restoration of old versions.

## Repeat the automated checks

Run `npm.cmd run check` for the build, 102 Node tests and six backend tests. Run `npm.cmd run test:browser` and open [the diagnostic page](http://127.0.0.1:4178/) within three minutes. Wait for eight browser checks and 59 editor checks. The editor uses a 375 px frame, synthetic examples and a simulated clipboard. No external service or live client text is used.
