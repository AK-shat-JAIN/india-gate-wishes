<div align="center">

  <img src="public/assets/india-gate.webp" alt="India Gate at a peaceful winter twilight, with lanterns and a couple walking together" width="100%">

  # Delhi in the Glow 🏮
  **A little gratitude, shared with the world.**

  A handcrafted holiday postcard inspired by India Gate, New Delhi.  
  Release a wish, watch the lanterns glow, and enjoy a peaceful original café guitar soundtrack.

  [![Vercel](https://img.shields.io/badge/Hosting-Vercel-black?logo=vercel)](https://vercel.com/)
  [![Neon](https://img.shields.io/badge/Database-Neon_Postgres-00E599?logo=postgresql&logoColor=white)](https://neon.tech/)
  [![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
  [![Node](https://img.shields.io/badge/Runtime-Node.js-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

  [**Visit the live postcard →**](https://india-gate-wishes.vercel.app/)

  Designed and built for **Akshat Jain**.

</div>

---

## 🌆 Live preview

<a href="https://india-gate-wishes.vercel.app/"><img src="docs/postcard-preview.jpg" alt="The live India Gate postcard with greeting, motion and sound controls, and anonymous wish release" width="100%"></a>

<details>
<summary>Explore the all-wishes drawer</summary>

<img src="docs/all-wishes-preview.jpg" alt="All wishes drawer on the live postcard before any wishes were approved" width="100%">

</details>

## ✨ Experience

| For everyone | For the private card owner |
| --- | --- |
| Cinematic India Gate artwork with lanterns and a golden cursor trail | One password-protected admin account |
| Original, gentle guitar loop with sound and animation controls | Review pending, approved and rejected wishes |
| Release a wish without providing a name | Approve, reject or permanently delete messages with confirmation |
| Five featured **approved** lanterns, newest approvals first by default | Full-screen workspace: drag approved wishes into queue order, then use the expandable numbered layout preview |
| Move lanterns by drag, touch or keyboard; layout stays on that browser | Server-side moderation and database-persisted layout |
| Open **View all wishes** to explore every approved message | Secure, single-use admin account enrollment |

No visitor sign-in is needed. Wishes must be reviewed before becoming public. The postcard starts silent and respects reduced-motion preferences.

## Architecture

<img src="docs/architecture.svg" alt="Architecture showing public browser, Vercel, Neon Postgres and the private admin dashboard" width="100%">

**Request flow:** visitors open the site on Vercel; the serverless API validates their request and creates a pending record in Neon. The private dashboard approves or rejects it. The public API selects the top five approved wishes in the owner’s persisted display order (new approvals begin at the top), and exposes the full approved archive in a paginated drawer.

The personal version is independent of Salesforce, Slack, or the AIforce League. No League ticket is collected, and no previous data is copied automatically. The collective summary is derived from the approved count, rather than requiring a paid AI provider.

## 🛠️ Tech stack

- **Frontend:** semantic HTML, CSS, vanilla JavaScript; responsive artwork and optional original audio.
- **Hosting/API:** Vercel Node.js functions, static assets and same-origin JSON APIs.
- **Database:** Neon Postgres via the serverless driver.
- **Auth:** a single admin account, salted scrypt password hashes, expiring opaque server-side sessions, HttpOnly and Secure cookies in production.
- **Guardrails:** validation, origin checks, hashed rate-limit keys, parameterized SQL and approved-only public responses.
- **Tests:** Node's native test runner, isolated in-memory fixtures for handler and UI verification.

## 📁 Project structure

```text
public/
  index.html        # Interactive postcard and dialogs
  styles.css        # Postcard, drawer and dashboard styling
  app.js            # Audio, animation, drag and moderation UI
  assets/           # Original artwork and guitar track
api/
  wishes.js         # Public GET / POST
  admin.js          # Setup, login, moderation, rank, deletion, layout
lib/                # Database access, auth, request validation
db/schema.sql       # Postgres schema and indexes
scripts/            # Local preview and build checks
tests/              # Isolated tests; fixtures are never deployed as data
docs/architecture.svg
```

## 🚀 Local development

1. Create a dedicated Neon database, then apply the idempotent schema in `db/schema.sql`.
2. Copy `.env.example` to a local, git-ignored environment file and set `DATABASE_URL`, `ADMIN_SETUP_TOKEN_HASH`, and `RATE_LIMIT_SECRET` securely.
3. Install dependencies and run checks:

```bash
npm install
npm test
npm run build
node --env-file=.env.local scripts/dev.mjs
```

For an isolated visual demo with fictional wishes, run `npm run dev -- --fixture` on your own machine. The fixture mode is not used in production.

### Private admin enrollment

Use a cryptographically random one-time setup token, and configure only its SHA-256 hash in the server environment as `ADMIN_SETUP_TOKEN_HASH`. Provide the token privately to the owner through a URL fragment such as `/#admin-setup=<one-time-token>`. Choose the username and a strong password in the setup form. The token is immediately removed from the URL and cannot enroll a second admin. Never commit the token, database connection string, rate-limit secret, or a real password.

Once enrolled, use the shield icon next to **Sound on** to sign in. The password is salted and hashed; it is never stored in plaintext.

### Production deployment

Import this repository into Vercel, configure the three environment variables for production, and deploy. The database connection is server-side only; the static browser does not receive the Neon password or administrative secrets.

## API overview

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/wishes` | GET | Top five ordered approved lanterns and count |
| `/api/wishes?all=1&offset=0` | GET | Paginated approved archive |
| `/api/wishes` | POST | Submit a pending anonymous wish |
| `/api/admin?mode=status` | GET | Admin session/setup status |
| `/api/admin?mode=dashboard` | GET | Authenticated moderation dashboard |
| `/api/admin` | POST | Setup, login, logout |
| `/api/admin` | PATCH | Authenticated approval, rejection, drag-to-reorder, confirmed deletion and layout save |

---

<div align="center">

**May the lights of India Gate carry a little gratitude into the year ahead.**

Merry Christmas and a beautiful New Year! 🌟

</div>
