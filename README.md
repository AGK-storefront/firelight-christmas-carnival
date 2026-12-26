# Firelight Christmas Carnival

Mobile game passes, station queues, a staff desk, one-time collection reminders, and live basketball and 67 Challenge leaderboards. This is the Firelight release with the basketball station named **The Three Gifts**. Its permanent station ID is `star`.

**Stack:** Next.js 16 (React 19) on **Firebase App Hosting**, data in **Cloud Firestore**, staff code in **Cloud Secret Manager**.

## Run locally

Needs Node.js 22+, Java 21+ (for the Firestore emulator) and the Firebase CLI (`npm i -g firebase-tools`).

```sh
npm install
echo "STAFF_ACCESS_CODE=choose-a-local-code" > .env.local
npm run dev            # Firestore emulator + Next.js on http://localhost:3000
```

The emulator UI at http://localhost:4000 shows the data. Emulator data is discarded when you stop.

## Host on Firebase

App Hosting runs server code, so the Firebase project must be on the **Blaze (pay-as-you-go)** plan. A one-evening event normally stays inside the free monthly allowance. Set a budget alert in Google Cloud Billing anyway.

1. Create a project in the [Firebase console](https://console.firebase.google.com), upgrade it to Blaze, then in **Build → Firestore Database** create the `(default)` database in **Native mode**, location `asia-southeast1` (Singapore).
2. Link this folder to the project and publish the Firestore rules (they block all direct browser access; only the server reads and writes):
   ```sh
   firebase login
   firebase use --add            # pick your project
   firebase deploy --only firestore:rules
   ```
3. Create the backend once, choosing region `asia-southeast1`, and set the private game-master code:
   ```sh
   firebase apphosting:backends:create --backend firelight-carnival --primary-region asia-southeast1
   firebase apphosting:secrets:set STAFF_ACCESS_CODE   # grants the backend access when prompted
   ```
   When asked to connect a GitHub repository, you can skip it and deploy from your computer (next step), or connect the repo with root directory set to this folder so every push to `main` deploys automatically.
4. Deploy from this folder:
   ```sh
   firebase deploy --only apphosting
   ```
5. Open the published `https://…hosted.app` address (or attach your own domain under **App Hosting → Settings → Domains** and use that final address for all event signs). Sign in at `/?view=staff`, set the event date and test a registration, station scan, score submission and gift reminder before opening queues. The event cutoff is 9:55 PM Malaysia time.

## QR signs

From the **final public address**, open **Staff desk → QR signs** and print the entrance and three station signs. Each QR uses the origin of the page that generated it. The entrance opens `/`. The stations open `/?play=bethlehem`, `/?play=star` and `/?play=67`. If you move to another domain, replace previously printed signs or arrange an old-domain redirect that preserves the query string.

## Data

| Firestore path | Contents |
|---|---|
| `meta/event` | Event date, freeze flag, live queues and leaderboards (one document, so each 4-second status poll costs only two reads) |
| `guests/{passId}` | Display name and Mini Jesus collection |
| `turns/{n}` | Permanent record of every turn: guest, station, final state and score |

Guest passes and staff sessions are host-scoped cookies, so a browser on a new domain needs a new registration. Moving from the old Cloudflare D1 deployment starts with an empty database; migrate records privately if an event is already in progress, and keep production exports out of Git. To reset after a rehearsal, delete the `meta`, `guests` and `turns` collections in the Firestore console.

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
