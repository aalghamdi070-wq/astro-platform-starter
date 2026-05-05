"""School Management API - e2e backend tests (multi-tenant refactor).

Covers:
- /api/auth/register-admin (+ duplicate email)
- /api/auth/login for admin/teacher/parent + /api/auth/me
- /api/school GET/PUT
- /api/parents CRUD + isolation on delete (unlink students)
- /api/students with parent_id and parent_email (auto-creates parent)
- /api/teachers auto-generated password
- Multi-tenancy isolation between two separate schools
- Parent role: /api/students and /api/grades filtered to their children only
- Role isolation: parent cannot create teacher
- AI endpoints restricted to admin/teacher
- Removed /api/auth/register endpoint (404)
- Parent with multiple children linked
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@school.com", "password": "Admin@123"}
TEACHER = {"email": "teacher@school.com", "password": "Teacher@123"}
PARENT = {"email": "parent@school.com", "password": "Parent@123"}


def H(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"login failed {creds['email']}: {r.status_code} {r.text}"
    return r.json()


# --------------- Fixtures ---------------
@pytest.fixture(scope="session")
def admin_auth():
    return _login(ADMIN)


@pytest.fixture(scope="session")
def admin_token(admin_auth):
    return admin_auth["token"]


@pytest.fixture(scope="session")
def teacher_token():
    return _login(TEACHER)["token"]


@pytest.fixture(scope="session")
def parent_token():
    return _login(PARENT)["token"]


@pytest.fixture(scope="session")
def second_school():
    """Register a fresh admin + school so we can verify tenant isolation."""
    suf = uuid.uuid4().hex[:6]
    email = f"TEST_admin_{suf}@s.com"
    payload = {
        "email": email, "password": "Pass@1234",
        "name": f"Admin {suf}", "phone": "0500000001",
        "school": {"name": f"TEST School {suf}", "address": "Jeddah", "phone": "0111111111"},
    }
    r = requests.post(f"{API}/auth/register-admin", json=payload, timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    return {"email": email, "password": "Pass@1234", **data}


# --------------- Auth ---------------
class TestAuth:
    def test_register_admin_creates_school(self, second_school):
        assert second_school["role"] == "admin"
        assert second_school["school_id"]
        assert second_school["school_name"].startswith("TEST School")
        assert isinstance(second_school["token"], str) and len(second_school["token"]) > 20

    def test_register_admin_duplicate_email(self, second_school):
        r = requests.post(f"{API}/auth/register-admin", json={
            "email": second_school["email"], "password": "Pass@1234",
            "name": "Dup", "school": {"name": "dup"},
        })
        assert r.status_code == 400

    def test_login_admin_returns_school(self, admin_auth):
        assert admin_auth["role"] == "admin"
        assert admin_auth["school_id"]
        assert admin_auth["school_name"] == "مدرسة النموذج التجريبية"

    def test_login_teacher_returns_school(self):
        d = _login(TEACHER)
        assert d["role"] == "teacher" and d["school_id"] and d["school_name"]

    def test_login_parent_returns_school(self):
        d = _login(PARENT)
        assert d["role"] == "parent" and d["school_id"] and d["school_name"]

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN["email"], "password": "wrong"})
        assert r.status_code == 401

    def test_me_has_school(self, admin_token):
        r = requests.get(f"{API}/auth/me", headers=H(admin_token))
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == ADMIN["email"] and d["role"] == "admin"
        assert d["school_id"] and d["school_name"]

    def test_me_unauth(self):
        assert requests.get(f"{API}/auth/me").status_code == 401

    def test_public_register_removed(self):
        r = requests.post(f"{API}/auth/register", json={
            "email": "x@x.com", "password": "Pass@1234", "name": "x", "role": "admin"})
        assert r.status_code in (404, 405), f"Public /auth/register should be removed, got {r.status_code}"


# --------------- School ---------------
class TestSchool:
    def test_get_school(self, admin_token):
        r = requests.get(f"{API}/school", headers=H(admin_token))
        assert r.status_code == 200
        d = r.json()
        assert d["name"] and "id" in d

    def test_update_school(self, second_school):
        tok = second_school["token"]
        new_name = f"TEST Updated {uuid.uuid4().hex[:4]}"
        r = requests.put(f"{API}/school",
                         json={"name": new_name, "address": "Mecca", "phone": "0222"},
                         headers=H(tok))
        assert r.status_code == 200, r.text
        assert r.json()["name"] == new_name
        # verify
        g = requests.get(f"{API}/school", headers=H(tok)).json()
        assert g["name"] == new_name and g["address"] == "Mecca"


# --------------- Parents CRUD + tenancy ---------------
class TestParents:
    def test_admin_create_list_parent(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        payload = {"name": f"TEST P {suf}", "email": f"TEST_p_{suf}@s.com",
                   "password": "Pass@1234", "phone": "0555"}
        r = requests.post(f"{API}/parents", json=payload, headers=H(admin_token))
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        lst = requests.get(f"{API}/parents", headers=H(admin_token)).json()
        assert any(p["id"] == pid for p in lst)
        # Ensure _id is NOT in response
        assert all("_id" not in p for p in lst)

    def test_parent_isolation_between_schools(self, admin_token, second_school):
        # Create a parent in school B
        suf = uuid.uuid4().hex[:6]
        tok_b = second_school["token"]
        r = requests.post(f"{API}/parents",
                          json={"name": f"B P {suf}", "email": f"TEST_bp_{suf}@s.com",
                                "password": "Pass@1234"},
                          headers=H(tok_b))
        assert r.status_code == 200, r.text
        b_pid = r.json()["id"]
        # Admin A should NOT see it
        lst_a = requests.get(f"{API}/parents", headers=H(admin_token)).json()
        assert not any(p["id"] == b_pid for p in lst_a)

    def test_delete_parent_unlinks_students(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        # create parent via student auto-create
        stu = requests.post(f"{API}/students", json={
            "name": f"TEST stu {suf}",
            "parent_email": f"TEST_pd_{suf}@s.com",
            "parent_name": "Parent Del",
        }, headers=H(admin_token)).json()
        pid = stu["parent_id"]
        assert pid
        # delete parent
        r = requests.delete(f"{API}/parents/{pid}", headers=H(admin_token))
        assert r.status_code == 200
        # student now has null parent_id
        students = requests.get(f"{API}/students", headers=H(admin_token)).json()
        target = next((s for s in students if s["id"] == stu["id"]), None)
        assert target is not None
        assert target["parent_id"] is None

    def test_parent_cannot_create_teacher(self, parent_token):
        r = requests.post(f"{API}/teachers",
                          json={"name": "x", "email": f"TEST_pt_{uuid.uuid4().hex[:4]}@s.com"},
                          headers=H(parent_token))
        assert r.status_code == 403


# --------------- Students + Parent auto-create ---------------
class TestStudents:
    def test_student_with_parent_id(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        p = requests.post(f"{API}/parents", json={
            "name": f"TEST P2 {suf}", "email": f"TEST_p2_{suf}@s.com", "password": "Pass@1234",
        }, headers=H(admin_token)).json()
        stu = requests.post(f"{API}/students", json={
            "name": f"TEST stu A {suf}", "parent_id": p["id"],
        }, headers=H(admin_token))
        assert stu.status_code == 200, stu.text
        d = stu.json()
        assert d["parent_id"] == p["id"]
        assert d["school_id"]

    def test_student_auto_create_parent(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        payload = {
            "name": f"TEST stu B {suf}",
            "parent_email": f"TEST_auto_{suf}@s.com",
            "parent_name": f"Auto P {suf}",
            "parent_phone": "0566",
        }
        r = requests.post(f"{API}/students", json=payload, headers=H(admin_token))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["parent_id"]
        assert d["generated_parent_password"] and len(d["generated_parent_password"]) >= 6
        assert d["parent_email"] == payload["parent_email"].lower()
        # login with new parent credentials
        login = requests.post(f"{API}/auth/login", json={
            "email": payload["parent_email"], "password": d["generated_parent_password"]})
        assert login.status_code == 200, login.text
        assert login.json()["role"] == "parent"

    def test_parent_with_multiple_children(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        pemail = f"TEST_multi_{suf}@s.com"
        # first child auto-creates parent
        c1 = requests.post(f"{API}/students", json={
            "name": f"Child1 {suf}", "parent_email": pemail, "parent_name": "MP", "parent_password": "Pass@1234",
        }, headers=H(admin_token)).json()
        # second child uses same parent email -> should resolve to same parent_id
        c2 = requests.post(f"{API}/students", json={
            "name": f"Child2 {suf}", "parent_email": pemail, "parent_name": "MP",
        }, headers=H(admin_token)).json()
        assert c1["parent_id"] == c2["parent_id"]
        # login parent and list children
        tok = requests.post(f"{API}/auth/login",
                            json={"email": pemail, "password": "Pass@1234"}).json()["token"]
        children = requests.get(f"{API}/students", headers=H(tok)).json()
        ids = {c["id"] for c in children}
        assert c1["id"] in ids and c2["id"] in ids
        # /parents/me/children alias
        alt = requests.get(f"{API}/parents/me/children", headers=H(tok)).json()
        assert len(alt) >= 2

    def test_student_tenant_isolation(self, admin_token, second_school):
        # Create student in school B
        suf = uuid.uuid4().hex[:6]
        tok_b = second_school["token"]
        s = requests.post(f"{API}/students", json={"name": f"B stu {suf}"}, headers=H(tok_b)).json()
        # Admin A shouldn't see it
        lst_a = requests.get(f"{API}/students", headers=H(admin_token)).json()
        assert not any(x["id"] == s["id"] for x in lst_a)


# --------------- Teachers ---------------
class TestTeachers:
    def test_teacher_auto_password(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        r = requests.post(f"{API}/teachers", json={
            "name": f"TEST T {suf}", "email": f"TEST_t_{suf}@s.com",
        }, headers=H(admin_token))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["generated_password"] and len(d["generated_password"]) >= 6
        # teacher can login
        login = requests.post(f"{API}/auth/login",
                              json={"email": d["email"], "password": d["generated_password"]})
        assert login.status_code == 200
        assert login.json()["role"] == "teacher"
        assert login.json()["school_id"] == d["school_id"]

    def test_teacher_tenant_isolation(self, admin_token, second_school):
        suf = uuid.uuid4().hex[:6]
        b = requests.post(f"{API}/teachers", json={
            "name": f"TEST BT {suf}", "email": f"TEST_bt_{suf}@s.com", "password": "Pass@1234",
        }, headers=H(second_school["token"])).json()
        lst_a = requests.get(f"{API}/teachers", headers=H(admin_token)).json()
        assert not any(t["id"] == b["id"] for t in lst_a)


# --------------- Subjects / Classes tenancy ---------------
class TestSubjectsClasses:
    def test_subject_class_have_school_id(self, admin_token, admin_auth):
        sub = requests.post(f"{API}/subjects",
                            json={"name": f"TEST Sub {uuid.uuid4().hex[:4]}", "code": f"S{uuid.uuid4().hex[:4]}"},
                            headers=H(admin_token)).json()
        cls = requests.post(f"{API}/classes",
                            json={"name": f"TEST C {uuid.uuid4().hex[:4]}", "grade_level": "1"},
                            headers=H(admin_token)).json()
        assert sub["school_id"] == admin_auth["school_id"]
        assert cls["school_id"] == admin_auth["school_id"]

    def test_subject_tenant_isolation(self, admin_token, second_school):
        sub_b = requests.post(f"{API}/subjects",
                              json={"name": f"TEST SB {uuid.uuid4().hex[:4]}", "code": f"B{uuid.uuid4().hex[:4]}"},
                              headers=H(second_school["token"])).json()
        lst_a = requests.get(f"{API}/subjects", headers=H(admin_token)).json()
        assert not any(s["id"] == sub_b["id"] for s in lst_a)


# --------------- Parent role data visibility ---------------
class TestParentRole:
    def test_parent_sees_only_own_children(self, admin_token):
        suf = uuid.uuid4().hex[:6]
        pemail = f"TEST_pv_{suf}@s.com"
        # Child for this parent
        mine = requests.post(f"{API}/students", json={
            "name": f"MyKid {suf}", "parent_email": pemail,
            "parent_name": "PV", "parent_password": "Pass@1234",
        }, headers=H(admin_token)).json()
        # Unrelated child (same school)
        other = requests.post(f"{API}/students", json={"name": f"OtherKid {suf}"},
                              headers=H(admin_token)).json()
        tok = requests.post(f"{API}/auth/login",
                            json={"email": pemail, "password": "Pass@1234"}).json()["token"]
        students = requests.get(f"{API}/students", headers=H(tok)).json()
        ids = {c["id"] for c in students}
        assert mine["id"] in ids
        assert other["id"] not in ids

    def test_parent_grades_only_children(self, admin_token, teacher_token):
        suf = uuid.uuid4().hex[:6]
        pemail = f"TEST_pg_{suf}@s.com"
        # Setup: class + subject
        sub = requests.post(f"{API}/subjects",
                            json={"name": f"TEST G {suf}", "code": f"G{suf}"},
                            headers=H(admin_token)).json()
        cls = requests.post(f"{API}/classes",
                            json={"name": f"TEST CG {suf}", "grade_level": "1"},
                            headers=H(admin_token)).json()
        # My child
        mine = requests.post(f"{API}/students", json={
            "name": f"GKid {suf}", "parent_email": pemail,
            "parent_name": "PG", "parent_password": "Pass@1234",
            "class_id": cls["id"],
        }, headers=H(admin_token)).json()
        other = requests.post(f"{API}/students",
                              json={"name": f"OtherG {suf}", "class_id": cls["id"]},
                              headers=H(admin_token)).json()
        # Grades for both
        g_mine = requests.post(f"{API}/grades", json={
            "student_id": mine["id"], "subject_id": sub["id"], "class_id": cls["id"],
            "exam_name": "Q1", "score": 90, "max_score": 100}, headers=H(teacher_token)).json()
        g_other = requests.post(f"{API}/grades", json={
            "student_id": other["id"], "subject_id": sub["id"], "class_id": cls["id"],
            "exam_name": "Q1", "score": 50, "max_score": 100}, headers=H(teacher_token)).json()
        tok = requests.post(f"{API}/auth/login",
                            json={"email": pemail, "password": "Pass@1234"}).json()["token"]
        grades = requests.get(f"{API}/grades", headers=H(tok)).json()
        ids = {g["id"] for g in grades}
        assert g_mine["id"] in ids
        assert g_other["id"] not in ids


# --------------- RBAC on AI ---------------
class TestAIRBAC:
    def test_ai_chat_forbidden_for_parent(self, parent_token):
        r = requests.post(f"{API}/ai/chat",
                          json={"session_id": "x", "message": "hi"},
                          headers=H(parent_token))
        assert r.status_code == 403

    def test_ai_chat_admin_allowed(self, admin_token):
        r = requests.post(f"{API}/ai/chat", json={
            "session_id": f"t-{uuid.uuid4().hex[:6]}",
            "message": "قل مرحبا بإيجاز"}, headers=H(admin_token), timeout=120)
        assert r.status_code == 200, r.text
        assert isinstance(r.json().get("reply"), str) and len(r.json()["reply"]) > 0
