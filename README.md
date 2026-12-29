# DevLog

DevLog is a home for a team's projects. Each project keeps its tasks, files, notes, bugs and chat in one place, and only the people on that project can open it. Built with React, Vite and Supabase.

## Key Features

- **My work:** The first screen. Your open tasks, the bugs given to you, and what changed in your projects.
- **Projects with their own people:** Only the people on a project can open it, and office admins can open all of them. The database enforces this, not just the screens. A project lead can change the project and choose who is on it.
- **Tasks with steps:** Write or paste a list of steps and tick them off. DevLog notes who finished each step and when.
- **Assign by email, for free:** Give a task to someone and DevLog opens Gmail with the email already written. You press Send. Other mail apps work too.
- **Files and links:** Keep links to Google Docs, Sheets, Drive folders, GitHub and Figma on the project, and attach them to tasks. The files stay where they are, so people also need access to them there.
- **Notes:** Fixes and how-tos on a timeline, with code and error messages.
- **Bugs and chat:** Bug reports and a group chat for each project, and direct messages between colleagues.
- **Search:** Finds tasks, files and notes in the projects you can open.
- **Private offices:** Each office has its own space. People join with an invite link.

Please don't keep passwords in tasks, notes or chat. Everyone on the project can read those.

## Tech Stack

- **Frontend Framework:** React 18, Vite, TypeScript
- **Styling & Components:** Tailwind CSS, Shadcn UI (Radix UI), Lucide Icons
- **Backend Service:** Supabase (Database, Authentication, Real-Time Subscriptions)
- **Data Fetching:** `@tanstack/react-query`
- **Routing:** React Router v6
- **Forms & Validation:** React Hook Form, Zod

## Getting Started

### Prerequisites

- Node.js & npm installed - [Install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)
- A Supabase project set up for database, auth, and real-time functionality.

### Installation & Setup

1. **Clone the repository:**
   ```sh
   git clone <YOUR_GIT_URL>
   cd devlog-live-feed
   ```

2. **Install dependencies:**
   ```sh
   npm install
   ```

   To try the app on demo data, skip to step 5 and sign in with `dulitha@devlog.io` / `pass123`.

3. **Set up the database:**
   In your Supabase project, open the SQL Editor and run the four files in `supabase/migrations` one at a time, in order. Run each file once.

   *Already have a DevLog database?* Make a backup first, then run only the files you have not run yet.
   - The first three move your people and projects into one office called "My Office", which an admin can rename in Settings. Check the People page afterwards and remove anyone who should not be there.
   - The fourth, `20261229100000_project_hub.sql`, makes projects private to their people. Everyone who already wrote, reported or chatted in a project is added to it. Admins see every project and can add the others.
   - The files also replace any access rules you had on DevLog's tables.

4. **Configure Environment Variables:**
   Copy `.env.example` to `.env` and add the URL and anon key from your Supabase project settings.

5. **Start the development server:**
   ```sh
   npm run dev
   ```

6. **Open the app:**
   Navigate to `http://localhost:8080` in your browser. Create an account, name your office, then invite colleagues from Settings.

### Tests

```sh
npm test
```

The database tests run the real database files in an in-process Postgres, so they need no Supabase project.

### Putting it online

Every screen has its own address, such as `/tasks/<id>`, and emails link straight to it. Set your host to answer every address with `index.html` (often called a "single-page app" or "rewrite" setting). Without it, those links show "not found".

## Project Structure

- `/src/app` - The app's frame: addresses, menu, and the shared data (`WorkspaceContext`) with live updates.
- `/src/features` - One folder for each part of the app: `projects`, `tasks`, `files`, `notes`, `bugs`, `chat`, `my-work`, `search`, `people`, `settings` and `auth`. The screens and their database calls sit together.
- `/src/components` - Small pieces used in several places. `/ui` holds the Shadcn components.
- `/src/data` - The data types and the demo data.
- `/src/lib` - The Supabase client, database types and small helpers.
- `/src/test` - Tests.
- `/supabase/migrations` - Database tables and the rules that decide who can open what.

## Contributing

Contributions are welcome on Ifinity Dev Team! Please feel free to submit a Pull Request or open an issue for bug reports and feature requests.

## License

This is not open source. This is a private project for Ifinity Dev Team. all rights reserved. Devlog © 2026.   
