# DevLog Live Feed

DevLog Live Feed is a real-time collaborative platform designed for development teams to log solutions, track projects, manage bugs, and communicate seamlessly. Built with React, Vite, and Supabase, it provides a centralized hub for engineering knowledge sharing and workflow transparency.

## Key Features

- **Private Office Spaces:** Each office has its own space. People join with an invite link, and the database stops one office from reading another's data.
- **Real-Time Developer Feed:** Log your solutions, share code snippets, and post updates instantly. Everyone on the team sees new entries on a live timeline.
- **Project Management:** Create, track, and manage development projects, including assigning members, setting statuses (Active/Completed), and handling timelines.
- **QA & Bug Tracking:** Integrated bug reporting and tracking (Open/In Review/Resolved/Closed) directly within your workspaces.
- **Team Collaboration & Presence:** See who is online with real-time presence, view team assignments, and communicate through built-in project group chats and direct messaging.
- **Knowledge Base Search:** A powerful global search designed to find past solutions, code modules, and error explanations instantly.
- **Beautiful UI:** A sleek, fully featured UI built with Tailwind CSS, Shadcn UI, and seamless animations.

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
   In your Supabase project, open the SQL Editor and run the three files in `supabase/migrations` one at a time, in order. Run each file once.

   *Already have a DevLog database?* Make a backup first, then run the same three files. Your people and projects move into one office called "My Office", which an admin can rename on the Team page. Check that page afterwards and remove anyone who should not be there. The files also replace any access rules you had on DevLog's tables.

4. **Configure Environment Variables:**
   Copy `.env.example` to `.env` and add the URL and anon key from your Supabase project settings.

5. **Start the development server:**
   ```sh
   npm run dev
   ```

6. **Open the app:**
   Navigate to `http://localhost:8080` in your browser. Create an account, name your office, then invite colleagues from the Team page.

### Tests

```sh
npm test
```

The office tests run the real database files in an in-process Postgres, so they need no Supabase project.

## Project Structure

- `/src/components` - UI components and domain specific sections (e.g., Timeline, EntryFormModal, QAView).
- `/src/pages` - Application route components (`Index.tsx`, `LoginPage.tsx`, `OfficeSetupPage.tsx`, etc.).
- `/src/services` - Logic for interacting with the backend and Supabase (`officeService`, `projectService`, `bugService`, `chatService`).
- `/src/context` - React contexts containing global application state for Auth and Chat.
- `/src/data` - Local mock data implementation.
- `/src/lib` - Core utilities and Supabase client configuration.
- `/supabase/migrations` - Database tables and the access rules that keep offices apart.

## Contributing

Contributions are welcome on Ifinity Dev Team! Please feel free to submit a Pull Request or open an issue for bug reports and feature requests.

## License

This is not open source. This is a private project for Ifinity Dev Team. all rights reserved. Devlog © 2026.   
