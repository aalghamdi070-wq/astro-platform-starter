# PRD — تطبيق إدارة المدرسة (School Management App)

## Original Problem Statement
"اريد بناء تطبيق لادارة المدرسة" — Build a school management application (Arabic, RTL).

## Implemented (as of 2026-02)

### Iteration 1 — MVP
- Auth: register/login/me/logout (JWT)
- CRUD: subjects, classes, students, teachers, attendance, schedule
- Admin dashboard, Teacher dashboard, Parent dashboard
- Backend tested 19/19 ✅

### Iteration 2 — Multi-tenant + School linking
- New `School` collection. Admin registration creates a school
- All entities scoped by `school_id`
- Removed student role — replaced with parent (one parent → many students)
- Backend tested 27/27 ✅

### Iteration 3 — School Invite Code (parent self-register)
- Each school has a unique 8-char `invite_code` (no 0/O/I/1)
- New public endpoint `POST /api/auth/register-parent` with `invite_code`
- Admin endpoint `POST /api/school/regenerate-code`
- Admin School page redesigned with prominent invite code card

### Iteration 4 — Pivot to Behavior/Follow-up + Excel Imports + New Roles
**New Roles**: `vice_principal` (الوكيل), `counselor` (الموجه الطلابي), `activity_leader` (رائد النشاط)

**Removed**: exam grades feature, AI smart reports

**New Backend Collections**:
- `student_records` — behavior_positive, behavior_negative, homework, participation, motivational
- `transfers` — student transfers from teachers to vice_principal/counselor with reason + resolution
- `news` — news, activities, top_student announcements (broadcast to all parents)
- `notifications` — auto-generated for parents (attendance, behavior, transfers, news)

**New Backend Endpoints**:
- `/api/staff` — Admin manages all staff roles (teacher/vice/counselor/activity)
- `/api/student-records` — Teachers/admin add records → notify parent
- `/api/transfers` + `/api/transfers/{id}/resolve` — workflow for student transfers
- `/api/news` — activity_leader/admin posts news → notify all parents
- `/api/notifications/me` + read/read-all — in-app notifications
- `/api/auth/change-password`
- `/api/templates/{kind}` — Excel templates (teachers/students/classes/parents/schedule)
- `/api/import/{kind}` — Excel import endpoints (validates & creates with auto-generated passwords)

**New Frontend Pages**:
- `/admin/staff-roles` — manage vice_principal/counselor/activity_leader accounts
- `/admin/imports` — 5-section import panel with template download + upload + result summary
- `/admin/news` — manage news/activities/top students
- `/teacher/follow-up` — record behavior/homework/motivational points (5 quick types)
- `/teacher/transfers` — transfer student to vice/counselor
- `/vice-principal/*`, `/counselor/*`, `/activity/*` — dedicated dashboards
- DashboardLayout: notification bell with unread badge + drawer
- ParentOverview redesigned: stats, child performance chart, school news feed
- Excel round-trip tested ✅ (download → fill → upload → import works)

## Test Credentials
- Admin: `admin@school.com / Admin@123`
- Teacher: `teacher@school.com / Teacher@123`
- Parent: `parent@school.com / Parent@123`

### Iteration 5 — WhatsApp Click-to-Chat for credentials handover
- New `lib/whatsapp.js` helper: `wa.me` link generator with phone normalization (Saudi 05x → 9665x)
- New `WhatsAppCredsButton` component (green WhatsApp button) opens admin's WhatsApp with pre-filled message containing credentials
- New endpoints: `POST /api/staff/{uid}/reset-password` & `POST /api/parents/{uid}/reset-password` (admin only) — generates new password and returns it for handover
- "Send via WhatsApp" added to all credential dialogs (Teacher / Vice / Counselor / Activity / Parent)
- "Resend credentials" paper-plane button on all staff/parents tables — resets pw + opens WhatsApp link
- Uses admin's regular phone number — no API key, no Twilio account required
- Future-proof: keeps the door open for Phase 2 (Meta WhatsApp Business API) later

## Backlog
### Phase 2 (needs external integrations / user inputs)
- [ ] WhatsApp messaging (Twilio or Meta Cloud API) — pending provider choice + keys
- [ ] SMS verification for teacher self-registration via national_id (Twilio or Unifonic) — pending provider
- [ ] Daily attendance import from "حضوري" — pending sample export format
- [ ] Schedule import from "نور" — pending sample export format
- [ ] Charts comparing student vs class average (currently per-child only)

### P1
- [ ] Bulk credentials export (PDF/CSV) for admin handover
- [ ] Push notifications via web push or app
- [ ] Teacher-class ownership: restrict attendance/records to own classes
- [ ] PUT /api/news (edit posts)

### P2
- [ ] QR code for school invite code
- [ ] Mobile app (React Native)
- [ ] Production: cookie `secure=True`, narrow CORS
- [ ] Split server.py into routers
