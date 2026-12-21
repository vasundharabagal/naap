# Naap

Buy the size your darzi can fix.

Naap checks a kurta size chart against your body measurements and tells you whether to buy a size or skip it. If a size can be fixed by a tailor, it lists the exact alterations and produces a short chit you can send to your darzi.

## Why I built this

Whenever I buy a kurta online, I almost always have to get it altered by a tailor. My tailor once kept mine for a few days because he had other orders, so I couldn't wear it when I needed it. The fit problem is usually the same: if the kurta fits my body, it is tight at the hips, if it is loose I look bigger than I am, and sometimes everything fits but the length is too short. I wanted a tool that tells me before I pay whether a darzi can fix a size, and which size is worth buying.

## What it does

1. **Save your measurements** once (bust, waist, hip, shoulder, length) in inches or cm.
2. **Check a kurta.** Pick a brand's size chart, choose fitted or straight, and tick "Embroidered shoulder" or "Bordered hem". You get BUY (with a size) or SKIP IT, the body part that decided the size, and why the other sizes were rejected.
3. **Take it to the darzi.** Save the result and share the tailor chit (Hinglish and English).

You can also add your own size chart by pasting its rows, and after buying a kurta you can submit real tape measurements of it. Once five measurements exist for one size and body part, their median replaces the brand's published number.

## Screenshots

|                                                       |                                                     |
| ----------------------------------------------------- | --------------------------------------------------- |
| ![Measurements](docs/screenshots/02-measurements.png) | ![Buy verdict](docs/screenshots/03-buy-verdict.png) |
| Save your measurements                                | BUY M for the demo values                           |
| ![Tapes](docs/screenshots/04-tapes.png)               | ![Alterations](docs/screenshots/05-alterations.png) |
| One tape per body part                                | Alterations for the chosen size                     |
| ![Skip it](docs/screenshots/06-skip-embroidered.png)  | ![Tailor chit](docs/screenshots/07-chit.png)        |
| Ticking Embroidered shoulder gives SKIP IT            | Chit for the darzi                                  |
| ![Add chart](docs/screenshots/08-add-chart.png)       |                                                     |
| Add a size chart with live preview                    |                                                     |

## Try the demo

Use the Naap Studio chart (a demo brand, see limitations), Fitted, with these measurements in inches:

| Bust | Waist | Hip | Shoulder | Length |
| ---- | ----- | --- | -------- | ------ |
| 34   | 29    | 35  | 13.7     | 41     |

You should get BUY M. Tick "Embroidered shoulder" and it changes to SKIP IT straight away, without a network request. A shoulder 0.3 in too wide can be taken in, but not through embroidery.

## How it decides

The same function, `planSize` in `shared/`, runs in the browser (for instant results) and on the server (when you save). The server never trusts a result sent by the browser.

For each size and body part it compares the garment with your body plus ease, then asks whether a tailor can close the gap (let out, take in, shorten, lengthen). A size is only recommended if every part can be fixed. The size needing the least work wins. If none can be fixed, you get SKIP IT with a reason for each size. All values are stored in whole millimetres; inches appear only on screen and on the chit.

## Tech stack

- MongoDB (Mongoose)
- Express
- React with React Router (data mode), Vite, CSS Modules
- Node.js, with a shared package of plain JavaScript functions used by both sides
- Vitest, Testing Library, Supertest, mongodb-memory-server
- Biome for formatting and linting
- Docker, for running MongoDB locally

## Project layout

```
client/   React app
server/   Express API and Mongoose models
shared/   solver, rules, chart parser, unit helpers, chit text
docs/     screenshots
```

## Setup

You need Node.js and Docker (for MongoDB).

```bash
git clone https://github.com/vasundharabagal/naap.git
cd naap
npm install
docker compose up -d
cp server/.env.example server/.env
On Windows PowerShell, use copy server\.env.example server\.env  
```

Start the backend and frontend in two terminals:

```bash
# terminal 1
cd server
npm run dev        # http://localhost:4000

# terminal 2
cd client
npm run dev        # http://localhost:5173
```

Open http://localhost:5173, create an account and save your measurements. Use the same address for the whole session, because the login cookie is tied to it.

### Demo charts

The seed script adds three demo charts. It needs at least one registered user, so create your account first, then run this from the project root:

```bash
node server/src/seed.js
```

## Tests

```bash
npm test          # 82 tests
npm run check     # Biome
```

The first `npm test` downloads a MongoDB binary (about 880 MB) for the in-memory test database, so it can take a while.

Covered: solver rules and boundary cases, chart parser, unit helpers, the full API flow (register, measurements, charts, plans, calibration, logout, rate limit) checked against the database, and four client tests. One of them ticks "Embroidered shoulder" and checks that the verdict changes from Buy to Skip without any new request.

## API

| Method | Endpoint                       | Purpose                                     |
| ------ | ------------------------------ | ------------------------------------------- |
| GET    | `/api/health`                  | Health check                                |
| POST   | `/api/auth/register`           | Create account                              |
| POST   | `/api/auth/login`              | Sign in                                     |
| POST   | `/api/auth/logout`             | Sign out                                    |
| GET    | `/api/me`                      | Current user                                |
| PUT    | `/api/me/body`                 | Save body measurements                      |
| GET    | `/api/charts`                  | List charts                                 |
| GET    | `/api/charts/:id`              | One chart with calibration data             |
| POST   | `/api/charts`                  | Add a chart                                 |
| POST   | `/api/charts/:id/measurements` | Add a real garment measurement              |
| POST   | `/api/plans`                   | Save a plan (server recomputes the verdict) |
| GET    | `/api/plans`                   | Last five plans                             |
| GET    | `/api/plans/:id`               | One saved plan                              |

Frontend build: about 111 KB of JavaScript, gzipped (reported by `vite build`).

## Bugs found and fixed

- **Tie-breaking in the solver:** equal scores picked the wrong size. It now follows the chart order.
- **Shoulder rule never mattered:** while writing the client test I found that an embroidered shoulder could never change a verdict, because the general 25 mm "loose" tolerance was larger than the 10 mm shoulder take-in limit. I added a separate 5 mm tolerance for the shoulder and tests for the 5, 8, 10 and 11 mm cases.
- **Unit switch on the measurements page** left old numbers unconverted. Values are now converted when you switch between inches and cm.

## Known limitations

- The three seeded charts are illustrative demo data, not real brand charts.
- Several rule values (seam allowance, 5 mm shoulder tolerance, ease for fitted and straight) are judgement calls based on two tailoring guides, not measured per garment.
- Calibration needs five measurements per size and body part, and the seed does not include four sample measurements, so that flow has to be tried by hand.
- Saved-plan tapes assume a garment chart; for a body-type chart the target mark can be slightly off. The verdict itself is always computed correctly on the server.
- The chart parser reads inches only and does not accept a lone fraction such as `1/2` (mixed numbers like `13 1/2` work).
- The alterations list can show zero-size lines such as "let out 0.0 in".
- No live deployment, and Lighthouse scores were not measured.
- Two terminals are needed to run the app; there is no single dev command.
- Kurtas only, five body parts, English UI with a Hinglish chit.

## AI development experience (Code0)

I used the Code0 VS Code extension at several points while building Naap. These notes are my own account of what happened.

| #   | Task                                | What I asked Code0                                                                                                     | How it helped                                                                                                                                                                            | What I verified myself                                                                                          | Outcome                                                                                                    |
| --- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | Solver review                       | Asked it to review the sizing solver, the tailoring rules and the tests for cases that could give a wrong BUY or SKIP. | It was a second pair of eyes on the solver. The tie-breaking issue came out of this review.                                                                                              | Read the change, checked the new test, ran the full tests and Biome.                                            | Equal scores now follow the chart order. Commit `ca4badf`.                                                 |
| 2   | Request flow and `planSize` callers | Asked it to trace the request flow and find every place `planSize` is called.                                          | It showed me the order on the server: login check, body check, chart, calibration, `planSize`, then saving the plan. It also showed that the only production call is in the plans route. | Opened the files it pointed to and followed the same path myself.                                               | Confirmed the server recalculates the verdict and saves a snapshot, and never trusts the browser's result. |
| 3   | Plan snapshot                       | Asked for a plan to return the new plan's id and store the brand, body and sizes with it.                              | It wrote a plan, I approved it, then it edited the model, the route and the API test.                                                                                                    | Ran the full test suite and Biome, and read the diff of the three changed files.                                | `POST /api/plans` returns `planId`, and saved plans keep a snapshot.                                       |
| 4   | Shoulder tolerance bug              | Asked for a plan to fix the shoulder rule.                                                                             | It wrote a clear plan, but CodeZero kept saying "Not authenticated" even after I reconnected, so it could not go further.                                                                | Made the fix with another tool, found and removed a duplicated line that broke the build, and re-ran all tests. | An embroidered shoulder now changes the verdict to SKIP IT.                                                |
| 5   | Git history review                  | Opened Git Tree to look over my commits.                                                                               | It showed the history in order, and an uncommitted change in `solver.js` that I had missed.                                                                                              | Checked the diff (formatting only), formatted the file and pushed.                                              | Clean history on `main`. Next time I would make one commit per task.                                       |

## License

MIT
