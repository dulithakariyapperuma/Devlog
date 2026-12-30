# DevLog

DevLog is a home for a team's projects. Each project keeps its tasks, files, notes, issues and chat in one place, and only the people on that project can open it. Built with React, Vite and Supabase.

## What it does

- **My work:** The first screen. Your open tasks, the issues given to you, passwords that need changing, and what changed in your projects.
- **Projects with their own people:** Only the people on a project can open it, and office admins can open all of them. The database enforces this, not just the screens. A project lead can change the project and choose who is on it.
- **Tasks with steps:** Write or paste a list of steps and tick them off. DevLog notes who finished each step and when.
- **Guides:** Save steps you do again and again, such as a release, and start new tasks from them.
- **Assign by email, for free:** Give a task to someone and DevLog opens Gmail with the email already written. You press Send. Other mail apps work too.
- **Locked notes:** Notes only you can open, locked in your browser with a PIN of your choosing. See [DevLog does not hold your secrets](#devlog-does-not-hold-your-secrets).
- **Start here:** What someone new on the project has to do first.
- **Files and links:** Keep links to Google Docs, Sheets, Drive folders, GitHub and Figma on the project, and attach them to tasks. The files stay where they are, so people also need access to them there.
- **One project timeline:** Notes and issues on a single timeline, newest first, so the project's whole story reads in order. Filter it to just the notes or just the issues.
- **Issues with their files:** Report what is broken, give it to someone, and attach the screenshot, the log or the sheet. Those links also show in Files, so the project keeps one list of its files.
- **Chat:** A group chat for each project — no one-to-one chat, so what is said about a project stays with it. Each project also keeps a link to where the team already talks, so an urgent message reaches phones. See [Making sure nobody misses a message](#making-sure-nobody-misses-a-message).
- **Search:** Finds tasks, files, guides and notes in the projects you can open.
- **Notifications:** The bell shows when someone gives you a task, an issue or a login.
- **Private offices:** Each office has its own space. People join with an invite link. Admins can group them in teams, and add a whole team to a project at once.
- **When someone leaves:** An admin sees the person's open work and the passwords they know, hands the work to someone else, and DevLog asks for those passwords to be changed.
- **Your account:** Change your name and password, turn on two-step sign-in, or leave the office.

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, React Router
- **Styling and components:** Tailwind CSS, Shadcn UI (Radix UI), Lucide Icons
- **Backend:** Supabase (database, sign-in, live updates)

## Try it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
git clone <YOUR_GIT_URL>
cd Devlog
npm install
npm run dev
```

Open `http://localhost:8080`. Without a Supabase project, DevLog runs as a demo: pick one of the people on the sign-in page and look around. Nothing is saved.

## Put it online

### 1. The database

In your Supabase project, open the SQL Editor and run the eight files in `supabase/migrations` one at a time, in order. Run each file once.

*Already have a DevLog database?* Make a backup first, then run only the files you have not run yet.

- The first three move your people and projects into one office called "My Office", which an admin can rename in Settings. Check the People page afterwards and remove anyone who should not be there.
- The fourth, `20261229100000_project_hub.sql`, makes projects private to their people. Everyone who already wrote, reported or chatted in a project is added to it. Admins see every project and can add the others.
- The fifth, `20261230100000_logins_and_handover.sql`, adds logins, guides, teams, notifications and the steps for when someone leaves.
- The sixth, `20261231100000_issue_links.sql`, lets a link belong to an issue. It adds one column, so it is safe to run on a database already in use.
- The seventh, `20270101100000_project_chat_link.sql`, keeps a link to where each team already talks. One column, also safe to run on a live database.
- The eighth, `20270102100000_no_secrets_locked_notes.sql`, **deletes** the saved logins and the one-to-one chats, and adds locked notes. Anything in those tables is lost, so save what you need first.
- The files also replace any access rules you had on DevLog's tables.

### 2. Sign-in

In Supabase, under **Authentication**:

- **URL Configuration:** Set the *Site URL* to your address, such as `https://devlog.example.com`. Add the same address with `/**` at the end to *Redirect URLs*. Without this, links in emails and invites don't lead back to DevLog.
- **Emails, SMTP Settings:** Connect an email service. Supabase's own is only for trying things out: it sends a few emails an hour, and only to members of your Supabase team. Sign-up and "forgot password" need this. (Task and invite emails don't. People send those from their own Gmail.)
- **Multi-Factor:** Check that *Authenticator app (TOTP)* is enabled, so people can turn on two-step sign-in.
- **Email sign-in:** Set the minimum password length to 8, the same as in DevLog.

### 3. Hosting

Any host for static websites works. On Cloudflare Pages, which has a free plan, connect this repository and use:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output folder | `dist` |
| `VITE_SUPABASE_URL` | Your project's address, from the Supabase API settings |
| `VITE_SUPABASE_ANON_KEY` | Your project's `anon` (publishable) key. **Never** the `service_role` (secret) key |

`public/_redirects` and `public/_headers` are for Cloudflare Pages and Netlify. The first makes every address open DevLog, so links in emails work. The second adds security rules, which only let the page talk to `*.supabase.co`. On another host, set both up there. If your Supabase project has its own domain, add it to `connect-src` in `_headers`.

Then open your address, create an account, name your office, and invite colleagues from Settings.

### 4. Keep it running

- **Backups:** Supabase's free plan makes no backups. Make one every week, for example with `pg_dump "<connection string>" -Fc -f devlog.dump`, and keep it somewhere safe. Locked notes in it stay locked: without the writer's PIN there is nothing in them to read.
- **Pausing:** Supabase pauses a free project that nobody used for a week. You can start it again from their dashboard.
- **Two admins:** Make a second person admin on the People page. Admins can reset two-step sign-in for someone who lost their phone, but not for themselves.
- **The only admin lost their phone?** Run this in the Supabase SQL Editor, with the right email. They can then sign in with just their password, and should turn two-step sign-in on again.

  ```sql
  delete from auth.mfa_factors
  where user_id = (select id from auth.users where email = 'admin@example.com');
  ```

## Making sure nobody misses a message

DevLog's bell only rings for someone who has DevLog open in a tab. It sends no email and no push notification. For anything urgent, that is not enough on its own, so each project keeps a link to where its team already talks, on the Chat tab.

If you want DevLog to reach people by itself, these are the options, cheapest first.

| Way | What it costs | What it takes |
| --- | --- | --- |
| **A link to the team's chat** (built in) | Nothing | Paste the Google Chat space, WhatsApp group, Slack channel or Teams link on the project. People tap it. DevLog posts nothing by itself. |
| **Google Chat or Slack webhook** | Nothing | The space gives you a webhook address. A Supabase Edge Function posts to it when someone is given a task or an issue. Everyone already has those apps on their phone. |
| **Email** | A few dollars a month | A Supabase Edge Function and an email service such as Resend or Postmark. Works for everyone, arrives even when no app is open. |
| **Browser notifications** | Nothing | A service worker and VAPID keys. Fine on a computer. On an iPhone it only works if DevLog is added to the Home Screen first. |
| **WhatsApp, sent by DevLog** | Per message, and approval | The WhatsApp Business API needs a Meta business account, a registered number and approved message templates. There is no free way to post into a WhatsApp group from a program. |

**The webhook is usually the right one.** It is free, it needs no new app, and it reaches the phones people already watch.

Two things to know before building it:

- The webhook address is a password. Anyone who has it can post into your space. It belongs in the Edge Function's secrets, never in the browser and never in a table the team can read.
- The browser cannot call a webhook directly. Google and Slack don't allow it from a web page, so the call has to come from the Edge Function, triggered either by DevLog or by a database trigger.

## DevLog does not hold your secrets

DevLog used to keep client usernames and passwords. It no longer does, and this is on purpose. A tool that holds a client's credentials has to be defended like a password manager — and this is a project hub, not a password manager.

**Where passwords go instead:** whatever your team already uses. Keep the sheet or the vault where it is, and put a link to it in the project's Files. The link is useful; the password does not need to live here.

**Locked notes** are for the other thing people wanted that store for — a private note to yourself.

- The words are locked in your browser, before anything is sent. The server receives only the locked text.
- The key comes from your PIN, through 600,000 rounds of PBKDF2-SHA256, and is thrown away when you close the note. The PIN itself is never sent, never stored, and never leaves your browser.
- The note is sealed with AES-GCM, which also notices if the stored text was altered.
- The database only ever hands a locked note back to the person who wrote it. Not their team, not an office admin, not whoever runs the Supabase project.
- **Nobody can recover a note whose PIN is forgotten.** There is no reset, by design. Treat a locked note as something you could lose.
- **The title is not locked** — it is how you find the note in a list. Keep anything sensitive out of it.

Two honest limits:

- A six-digit PIN has a million combinations. The 600,000 rounds make each guess slow, but a short PIN is still the weakest part. A longer one is far stronger, and the box takes a passphrase.
- Once you unlock a note, it is on your screen and, if you copy it, on your clipboard. DevLog locks it again when you close the window; your clipboard is your own.

## Tests

```sh
npm test
```

The database tests run the real database files in an in-process Postgres, so they need no Supabase project.

## Project Structure

- `/src/app` - The app's frame: addresses, menu, and the shared data (`WorkspaceContext`) with live updates.
- `/src/features` - One folder for each part of the app: such as `projects`, `tasks`, `locked`, `guides`, `people`, `account` and `auth`. The screens and their database calls sit together.
- `/src/components` - Small pieces used in several places. `/ui` holds the Shadcn components.
- `/src/hooks` - Small pieces of behaviour used in several places.
- `/src/data` - The data types and the demo data.
- `/src/lib` - The Supabase client, database types and small helpers.
- `/src/test` - Tests.
- `/supabase/migrations` - Database tables and the rules that decide who can open what.

## Contributing

Contributions are welcome on Ifinity Dev Team! Please feel free to submit a Pull Request or open an issue for bug reports and feature requests.

## License

This is not open source. This is a private project for Ifinity Dev Team. all rights reserved. Devlog © 2026.   
