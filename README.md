# DevLog

DevLog is a home for a team's projects. Each project keeps its tasks, logins, files, notes, bugs and chat in one place, and only the people on that project can open it. Built with React, Vite and Supabase.

## What it does

- **My work:** The first screen. Your open tasks, the bugs given to you, passwords that need changing, and what changed in your projects.
- **Projects with their own people:** Only the people on a project can open it, and office admins can open all of them. The database enforces this, not just the screens. A project lead can change the project and choose who is on it.
- **Tasks with steps:** Write or paste a list of steps and tick them off. DevLog notes who finished each step and when.
- **Guides:** Save steps you do again and again, such as a release, and start new tasks from them.
- **Assign by email, for free:** Give a task to someone and DevLog opens Gmail with the email already written. You press Send. Other mail apps work too.
- **Logins:** Keep the project's usernames, passwords and keys. They are encrypted, you choose who can open each one, and the history shows every time someone did. See [How logins are protected](#how-logins-are-protected).
- **Start here:** What someone new on the project has to do first.
- **Files and links:** Keep links to Google Docs, Sheets, Drive folders, GitHub and Figma on the project, and attach them to tasks. The files stay where they are, so people also need access to them there.
- **Notes, bugs and chat:** Fixes and how-tos on a timeline, bug reports, a group chat for each project, and direct messages.
- **Search:** Finds tasks, logins (by name), files, guides and notes in the projects you can open.
- **Notifications:** The bell shows when someone gives you a task, a bug or a login.
- **Private offices:** Each office has its own space. People join with an invite link. Admins can group them in teams, and add a whole team to a project at once.
- **When someone leaves:** An admin sees the person's open work and the passwords they know, hands the work to someone else, and DevLog asks for those passwords to be changed.
- **Your account:** Change your name and password, turn on two-step sign-in, or leave the office.

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, React Router
- **Styling and components:** Tailwind CSS, Shadcn UI (Radix UI), Lucide Icons
- **Backend:** Supabase (database, sign-in, live updates, Vault for the logins)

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

In your Supabase project, open the SQL Editor and run the five files in `supabase/migrations` one at a time, in order. Run each file once.

*Already have a DevLog database?* Make a backup first, then run only the files you have not run yet.

- The first three move your people and projects into one office called "My Office", which an admin can rename in Settings. Check the People page afterwards and remove anyone who should not be there.
- The fourth, `20261229100000_project_hub.sql`, makes projects private to their people. Everyone who already wrote, reported or chatted in a project is added to it. Admins see every project and can add the others.
- The fifth, `20261230100000_logins_and_handover.sql`, adds logins, guides, teams, notifications and the steps for when someone leaves.
- The files also replace any access rules you had on DevLog's tables.

### 2. Sign-in

In Supabase, under **Authentication**:

- **URL Configuration:** Set the *Site URL* to your address, such as `https://devlog.example.com`. Add the same address with `/**` at the end to *Redirect URLs*. Without this, links in emails and invites don't lead back to DevLog.
- **Emails, SMTP Settings:** Connect an email service. Supabase's own is only for trying things out: it sends a few emails an hour, and only to members of your Supabase team. Sign-up and "forgot password" need this. (Task and invite emails don't. People send those from their own Gmail.)
- **Multi-Factor:** Check that *Authenticator app (TOTP)* is enabled. Logins only open with two-step sign-in.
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

- **Backups:** Supabase's free plan makes no backups. Make one every week, for example with `pg_dump "<connection string>" -Fc -f devlog.dump`, and keep it somewhere safe. The logins in it stay encrypted with a key that belongs to your Supabase project, so they can't be opened from a backup in another project.
- **Pausing:** Supabase pauses a free project that nobody used for a week. You can start it again from their dashboard.
- **Two admins:** Make a second person admin on the People page. Admins can reset two-step sign-in for someone who lost their phone, but not for themselves.
- **The only admin lost their phone?** Run this in the Supabase SQL Editor, with the right email. They can then sign in with just their password, and should turn two-step sign-in on again.

  ```sql
  delete from auth.mfa_factors
  where user_id = (select id from auth.users where email = 'admin@example.com');
  ```

## How logins are protected

- The username, password and notes are encrypted in the database with Supabase Vault.
- Only the people on a login's list can open it. Office admins and project leads are not on it by themselves. They can add themselves, and the history shows that they did.
- Everyone needs two-step sign-in before they can open one.
- Every opening goes into a history that nobody can change in DevLog.
- Everyone on the project sees a login's name and address, so don't write secrets there. Everyone can also read tasks, notes, guides and chat, so passwords don't belong in those.
- Whoever controls the Supabase project itself can read everything in it, including the logins. Give that access to as few people as you can, and protect it with two-step sign-in too.

## Tests

```sh
npm test
```

The database tests run the real database files in an in-process Postgres, so they need no Supabase project.

## Project Structure

- `/src/app` - The app's frame: addresses, menu, and the shared data (`WorkspaceContext`) with live updates.
- `/src/features` - One folder for each part of the app: such as `projects`, `tasks`, `logins`, `guides`, `people`, `account` and `auth`. The screens and their database calls sit together.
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
