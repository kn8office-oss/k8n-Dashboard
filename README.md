# OfficeFlow — Connect. Collaborate. Monitor.

OfficeFlow is a modern, multi-tenant workplace collaboration & office management SaaS platform built with **Next.js**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **Socket.IO**, **WebRTC**, and **Recharts**.

## Key Features

- **Multi-Company SaaS & RBAC**: Isolated `companyId` tenant data, company workspace registration (`/register`), and backend-enforced role permissions (`SUPER_ADMIN`, `COMPANY_ADMIN`, `MANAGER`, `TEAM_LEADER`, `EMPLOYEE`).
- **Overview & Personal Dashboards**: Role-aware KPIs, customizable widgets, date range filters, Recharts visualizations, announcements, and activity timeline.
- **Real-Time Chat & Channels**: Direct 1:1, group chats, and department/project channels with Socket.IO live delivery, typing indicators, emoji reactions, replies, pins, file sharing, and **Convert Message to Linked Task**.
- **Task & Project Management**: Drag-and-drop Kanban board, List, Calendar, and Timeline views, subtasks, comments, and dedicated Project Workspaces with milestones.
- **Meetings & WebRTC Video Calls**: Scheduled & instant meetings, live peer-to-peer WebRTC audio/video, screen sharing, participant list, meeting chat, and notes.
- **People, Attendance & Timesheets**: Employee directory with availability status, transparent check-in/out & break tracking, leave request & approval workflow, and timesheets.
- **Files & Collaborative Documents**: Secure file uploads/downloads/previews and markdown-friendly team documents.
- **Analytics, Reports & AI Assistant**: Database-computed analytics with CSV/PDF export and a permission-scoped AI Office Assistant (`GEMINI_API_KEY` or `OPENAI_API_KEY`).

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment**:
   Copy `.env.example` to `.env` and adjust secrets as needed.

3. **Initialize & seed the database**:
   ```bash
   npx prisma db push
   npm run db:seed
   ```

4. **Run the development server (Next.js + Socket.IO + WebRTC signaling)**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Seeded Demo Accounts (`Password123!`)

- **Company Admin**: `admin@officeflow.io`
- **Manager**: `manager@officeflow.io`
- **Team Leader**: `lead@officeflow.io`
- **Employee**: `alex@officeflow.io`

## Switching to PostgreSQL in Production

Update `provider = "postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL` in `.env` to your PostgreSQL connection string, and run `npx prisma migrate deploy`.
