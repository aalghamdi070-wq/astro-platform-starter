# PRD — تطبيق إدارة المدرسة (School Management App)

## Original Problem Statement
"اريد بناء تطبيق لادارة المدرسة" — Build a school management application (Arabic, RTL).

## User Choices (Initial)
1. Roles: Admin + Teachers + Students + Parents (later: student role replaced with parent — students are entities; parent accounts can hold multiple children)
2. Features: Students/Teachers/Classes/Attendance/Grades/Schedule
3. Auth: Custom JWT (email + password)
4. Language: Arabic only (RTL)
5. AI: Yes — smart reports + teacher assistant chatbot (Claude Sonnet 4.5)

## User Choices (Iteration 2)
- Link admin account to a school name (multi-tenancy)
- Admin creates teachers and parents; students are entities only (no login)
- A parent account holds multiple students enrolled at the same school
- Public registration is admin-only (with school details); other roles are admin-managed

## Architecture
- **Backend**: FastAPI + MongoDB (motor) + JWT (httpOnly cookie + Bearer fallback)
- **Frontend**: React 19 + Tailwind + Shadcn/UI + Sonner + framer-motion + @phosphor-icons/react
- **Design**: Swiss High-Contrast (Navy `#0A2540` + Signal Red `#E63946`), Kufam (heading) + Tajawal (body) — RTL throughout
- **AI**: emergentintegrations + Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`)

## Implemented (as of 2026-02)
### Iteration 1 — MVP
- Auth: register/login/me/logout (JWT)
- CRUD: subjects, classes, students, teachers, attendance, grades, schedule
- Admin Dashboard with stats + recharts bar chart
- Teacher Dashboard with attendance/grades/AI chatbot
- Student & Parent dashboards
- AI smart report generator (per-student)
- Backend tested: 19/19 ✅

### Iteration 2 — Multi-tenant + School linking
- New `School` collection (id, name, address, phone)
- Admin registration creates a school (`POST /api/auth/register-admin`)
- All entities scoped by `school_id` (subjects/classes/students/teachers/attendance/grades/schedule/parents)
- Removed student role — replaced with parent (one parent → many students)
- `POST /api/students` supports `parent_id` (existing) **or** `parent_email + parent_name` (auto-create parent + return generated password)
- `POST /api/teachers` auto-generates password if not supplied; returned to admin once for handover
- New admin pages: `/admin/parents`, `/admin/school`
- 2-step admin+school registration UI
- Generated-credentials dialog with copy buttons
- Multi-tenancy isolation tested across two schools (27/27 ✅)

## Test Credentials
- Admin: `admin@school.com / Admin@123` (school: مدرسة النموذج التجريبية)
- Teacher: `teacher@school.com / Teacher@123`
- Parent: `parent@school.com / Parent@123`

### Iteration 3 — School Invite Code (parent self-register)
- Each school has a unique 8-char `invite_code` (no 0/O/I/1 ambiguity)
- New public endpoint `POST /api/auth/register-parent` with `invite_code` payload — creates parent account in matching school
- New admin endpoint `POST /api/school/regenerate-code` to rotate code
- `GET /api/school` now returns `invite_code` (admin only), auto-generates if missing for legacy schools
- New page `/parent-register` (Arabic RTL) with prominent code field
- Admin School page redesigned with prominent code card (copy code / copy link / regenerate)
- Login page links to parent self-register

## Backlog
### P1
- [ ] Partial PUT `/api/school` (`exclude_unset`)
- [ ] Scope `students.update_many` in `delete_parent` to current `school_id`
- [ ] Rename `generated_password` field on `POST /api/parents` (admin supplies it)
- [ ] PDF/CSV export for generated credentials

### P2
- [ ] Restrict teacher grade/attendance writes to classes they teach
- [ ] Split `server.py` into routers (auth, school, academic, ai)
- [ ] Bulk-import students from CSV
- [ ] Email notifications when admin creates accounts
- [ ] Production: cookie `secure=True`, narrow CORS origins

### P3
- [ ] Multi-school per admin (school switcher)
- [ ] Teacher-class ownership enforcement
- [ ] Attendance heatmap visualisations
- [ ] Parent ↔ teacher messaging
