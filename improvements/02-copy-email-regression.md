# Check Copy email before release

**Correction:** The earlier review suggested `CopyEmailButton` never restored its mounted flag. At commit `6aa3474`, `src/components/ui/CopyButton.tsx` already sets `mounted.current = true` in effect setup and resets it in cleanup. Do not add a duplicate fix. The useful follow-up is to test the visible behavior.

Start the development site with `npm run dev`, open `/contact/` on localhost, and keep React Strict Mode enabled. Test these paths:

| Action | Expected result |
| --- | --- |
| Activate **Copy email** with the keyboard, then paste into a blank text field. | The pasted value matches the displayed address. The button announces **Email copied**, then returns to **Copy email** after about 2.6 seconds. |
| Make the clipboard write reject, using a browser test stub if necessary. | The control leaves **Copying…**, shows the fallback message, and allows another attempt. The email address remains selectable. |
| Delay a clipboard write, navigate away, then let it settle. Return to Contact. | No stale success message appears on the new page, and the control works on the next attempt. |

Record the browser, build, and failing step if any. Change the component only for a reproduced failure.
