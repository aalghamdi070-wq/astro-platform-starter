"""School Management API - end-to-end backend tests"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://edu-admin-58.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@school.com", "password": "Admin@123"}
TEACHER = {"email": "teacher@school.com", "password": "Teacher@123"}
STUDENT = {"email": "student@school.com", "password": "Student@123"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"login failed for {creds['email']}: {r.status_code} {r.text}"
    return r.json()["token"]


def H(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def admin_token():
    return _login(ADMIN)


@pytest.fixture(scope="session")
def teacher_token():
    return _login(TEACHER)


@pytest.fixture(scope="session")
def student_token():
    return _login(STUDENT)


@pytest.fixture(scope="session")
def ctx(admin_token):
    """Build subject, class, teacher, student for chained tests."""
    h = H(admin_token)
    suf = uuid.uuid4().hex[:6]
    sub = requests.post(f"{API}/subjects", json={"name": f"رياضيات {suf}", "code": f"MATH{suf}"}, headers=h).json()
    cls = requests.post(f"{API}/classes", json={"name": f"الصف {suf}", "grade_level": "1"}, headers=h).json()
    tea = requests.post(f"{API}/teachers", json={"name": f"معلم {suf}", "email": f"TEST_t_{suf}@s.com",
                                                 "password": "Pass@1234", "subject_ids": [sub["id"]]}, headers=h).json()
    stu = requests.post(f"{API}/students", json={"name": f"طالب {suf}", "email": f"TEST_s_{suf}@s.com",
                                                  "password": "Pass@1234", "class_id": cls["id"]}, headers=h).json()
    return {"subject": sub, "class": cls, "teacher": tea, "student": stu}


# --- Auth ---
class TestAuth:
    def test_login_admin(self, admin_token):
        assert isinstance(admin_token, str) and len(admin_token) > 20

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": "admin@school.com", "password": "wrong"})
        assert r.status_code == 401

    def test_register_new(self):
        email = f"TEST_reg_{uuid.uuid4().hex[:6]}@s.com"
        r = requests.post(f"{API}/auth/register",
                          json={"email": email, "password": "Pass@1234", "name": "Reg", "role": "student"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["email"] == email.lower() and d["role"] == "student" and "token" in d

    def test_me(self, admin_token):
        r = requests.get(f"{API}/auth/me", headers=H(admin_token))
        assert r.status_code == 200
        assert r.json()["email"] == "admin@school.com"
        assert r.json()["role"] == "admin"

    def test_me_unauth(self):
        assert requests.get(f"{API}/auth/me").status_code == 401


# --- Subjects CRUD ---
class TestSubjects:
    def test_create_list_update_delete(self, admin_token):
        h = H(admin_token)
        r = requests.post(f"{API}/subjects", json={"name": "علوم", "code": f"SCI{uuid.uuid4().hex[:4]}"}, headers=h)
        assert r.status_code == 200
        sid = r.json()["id"]
        # list
        lst = requests.get(f"{API}/subjects", headers=h).json()
        assert any(s["id"] == sid for s in lst)
        # update
        up = requests.put(f"{API}/subjects/{sid}", json={"name": "علوم محدث", "code": "SCI2"}, headers=h)
        assert up.status_code == 200 and up.json()["name"] == "علوم محدث"
        # delete
        assert requests.delete(f"{API}/subjects/{sid}", headers=h).status_code == 200

    def test_student_cannot_create_subject(self, student_token):
        r = requests.post(f"{API}/subjects", json={"name": "x", "code": "X"}, headers=H(student_token))
        assert r.status_code == 403


# --- Classes / Students / Teachers ---
class TestEntities:
    def test_classes_persisted(self, admin_token, ctx):
        lst = requests.get(f"{API}/classes", headers=H(admin_token)).json()
        assert any(c["id"] == ctx["class"]["id"] for c in lst)

    def test_students_persisted(self, admin_token, ctx):
        lst = requests.get(f"{API}/students", headers=H(admin_token)).json()
        assert any(s["id"] == ctx["student"]["id"] for s in lst)

    def test_teachers_persisted(self, admin_token, ctx):
        lst = requests.get(f"{API}/teachers", headers=H(admin_token)).json()
        assert any(t["id"] == ctx["teacher"]["id"] for t in lst)

    def test_student_cannot_create_class(self, student_token):
        r = requests.post(f"{API}/classes", json={"name": "x", "grade_level": "1"}, headers=H(student_token))
        assert r.status_code == 403


# --- Attendance / Grades / Schedule ---
class TestAcademic:
    def test_attendance(self, teacher_token, ctx):
        h = H(teacher_token)
        payload = {"class_id": ctx["class"]["id"], "date": "2026-01-15",
                   "records": [{"student_id": ctx["student"]["id"], "status": "present"}]}
        r = requests.post(f"{API}/attendance", json=payload, headers=h)
        assert r.status_code == 200, r.text
        # filter by student
        lst = requests.get(f"{API}/attendance", params={"student_id": ctx["student"]["id"]}, headers=h).json()
        assert any(it["status"] == "present" for it in lst)

    def test_grades(self, teacher_token, ctx):
        h = H(teacher_token)
        r = requests.post(f"{API}/grades", json={
            "student_id": ctx["student"]["id"], "subject_id": ctx["subject"]["id"],
            "class_id": ctx["class"]["id"], "exam_name": "اختبار 1", "score": 85, "max_score": 100,
        }, headers=h)
        assert r.status_code == 200, r.text
        gid = r.json()["id"]
        lst = requests.get(f"{API}/grades", params={"student_id": ctx["student"]["id"]}, headers=h).json()
        assert any(g["id"] == gid and g["score"] == 85 for g in lst)

    def test_schedule(self, admin_token, ctx):
        h = H(admin_token)
        r = requests.post(f"{API}/schedule", json={
            "class_id": ctx["class"]["id"], "day": "الأحد", "period": 1,
            "subject_id": ctx["subject"]["id"], "teacher_id": ctx["teacher"]["id"],
        }, headers=h)
        assert r.status_code == 200
        sid = r.json()["id"]
        lst = requests.get(f"{API}/schedule", params={"class_id": ctx["class"]["id"]}, headers=h).json()
        assert any(s["id"] == sid for s in lst)
        assert requests.delete(f"{API}/schedule/{sid}", headers=h).status_code == 200


# --- Dashboard / RBAC ---
class TestMisc:
    def test_dashboard_stats(self, admin_token):
        r = requests.get(f"{API}/dashboard/stats", headers=H(admin_token))
        assert r.status_code == 200
        d = r.json()
        for k in ["students_count", "teachers_count", "classes_count", "subjects_count"]:
            assert k in d and isinstance(d[k], int)

    def test_student_forbidden_on_admin_endpoint(self, student_token):
        r = requests.post(f"{API}/students", json={"name": "x"}, headers=H(student_token))
        assert r.status_code == 403


# --- AI ---
class TestAI:
    def test_ai_chat(self, teacher_token):
        r = requests.post(f"{API}/ai/chat",
                          json={"session_id": f"test-{uuid.uuid4().hex[:6]}",
                                "message": "اقترح فكرة درس قصيرة عن الكسور."},
                          headers=H(teacher_token), timeout=120)
        assert r.status_code == 200, r.text
        assert isinstance(r.json().get("reply"), str) and len(r.json()["reply"]) > 5

    def test_ai_chat_forbidden_for_student(self, student_token):
        r = requests.post(f"{API}/ai/chat", json={"session_id": "x", "message": "hi"},
                          headers=H(student_token))
        assert r.status_code == 403

    def test_ai_report(self, admin_token, ctx):
        r = requests.post(f"{API}/ai/report", json={"student_id": ctx["student"]["id"]},
                          headers=H(admin_token), timeout=180)
        assert r.status_code == 200, r.text
        d = r.json()
        assert isinstance(d.get("report"), str) and len(d["report"]) > 20
        assert d["student"]["id"] == ctx["student"]["id"]
