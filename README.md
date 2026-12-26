# Firelight Christmas Carnival

Mobile game passes, station queues, a staff desk, one-time collection reminders, and live basketball and 67 Challenge leaderboards. This is the Firelight release with the basketball station named **The Three Gifts**. Its permanent station ID is `star`.

## Host on Cloudflare Workers with D1

Use Node.js 24 and npm. Run these commands from the repository root. The app serves browser assets and a Worker API on the same HTTPS origin. GitHub stores the source. The running app needs the Worker and database.

1. Install dependencies and authenticate to your hosting account.
   ```sh
   npm ci
   npx wrangler login
   npx wrangler d1 create firelight-carnival
   ```
2. Copy the returned database ID into `wrangler.host.json`. Keep the binding named `DB`.
3. Build the app and apply the schema to the new database.
   ```sh
   npm run build
   npx wrangler d1 migrations apply DB --remote --config wrangler.host.json
   ```
4. Publish and set a private game-master access code at the interactive prompt.
   ```sh
   npx wrangler deploy --config wrangler.host.json
   npx wrangler secret put STAFF_ACCESS_CODE --config wrangler.host.json
   ```
5. Open the published HTTPS address. For your own domain, attach it to this Worker in Cloudflare and use that final address for all event signs. Sign in at `/?view=staff`, set the event date and test a registration, station scan, score submission and gift reminder before opening queues. The event cutoff uses Malaysia time.

## QR signs

From the **final public address**, open **Staff desk → QR signs** and print the entrance and three station signs. Each QR uses the origin of the page that generated it. The entrance opens `/`. The stations open `/?play=bethlehem`, `/?play=star` and `/?play=67`. The basketball rename preserves its QR path. If you move to another domain, replace previously printed signs or arrange an old-domain redirect that preserves the query string.

## Records and player passes

The source includes the schema and artwork. A newly created D1 database starts empty. To retain an event already in progress, arrange a private data migration before switching hosts. Keep production database exports out of Git. Guest passes and staff sessions use host-scoped cookies, so a browser on a new domain needs a new registration or a separately arranged pass transfer. Changing only the hosting provider behind the same hostname preserves that cookie scope.

## The 67 Challenge

Open the staff desk and choose **Practice 67** to test the camera without a player.
For a scored turn, choose **67 Challenge**, start the next guest, then select
**Play 67 Challenge**. Allow camera access over HTTPS or localhost. The three-second
countdown is followed by nine seconds of alternating raises, with a limit of 24
per rolling second. The camera model runs in this browser. Video stays on the device.
**Save to leaderboard** records the result for the current guest, completes
the turn and updates the guest’s best score. Closing a practice round or leaving the game
does not submit a score. Manual entry remains available from 0 to 216.

The bundled Google MediaPipe Tasks Vision and Pose Landmarker Lite assets are
under public/challenge/vendor with their Apache 2.0 license.
