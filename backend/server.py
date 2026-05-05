from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import secrets
import string
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from emergentintegrations.llm.chat import LlmChat, UserMessage

# --- Setup ---
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = "HS256"
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("school")

app = FastAPI(title="School Management API")
api = APIRouter(prefix="/api")

# --- Helpers ---
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False

def create_access_token(uid: str, email: str, role: str, school_id: Optional[str]) -> str:
    payload = {"sub": uid, "email": email, "role": role, "sid": school_id,
               "exp": datetime.now(timezone.utc) + timedelta(hours=12), "type": "access"}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def set_auth_cookie(resp: Response, token: str):
    resp.set_cookie("access_token", token, httponly=True, secure=False,
                    samesite="lax", max_age=12*3600, path="/")

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(401, "غير مصرح")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(401, "المستخدم غير موجود")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "انتهت الجلسة")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "رمز غير صالح")

def require_roles(*roles):
    async def dep(user: dict = Depends(get_current_user)):
        if user["role"] not in roles:
            raise HTTPException(403, "ليس لديك الصلاحية")
        return user
    return dep

def school_filter(user: dict) -> dict:
    sid = user.get("school_id")
    return {"school_id": sid} if sid else {"school_id": None}

def now_iso():
    return datetime.now(timezone.utc).isoformat()

def gen_invite_code() -> str:
    alphabet = string.ascii_uppercase + string.digits
    # No 0/O/I/1 to avoid confusion
    alphabet = alphabet.replace("0", "").replace("O", "").replace("I", "").replace("1", "")
    return "".join(secrets.choice(alphabet) for _ in range(8))

async def ensure_invite_code(school: dict) -> dict:
    if not school.get("invite_code"):
        code = gen_invite_code()
        # ensure uniqueness
        while await db.schools.find_one({"invite_code": code}):
            code = gen_invite_code()
        await db.schools.update_one({"id": school["id"]}, {"$set": {"invite_code": code}})
        school["invite_code"] = code
    return school

# --- Models ---
Role = Literal["admin", "teacher", "parent"]

class SchoolIn(BaseModel):
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None

class AdminRegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    phone: Optional[str] = None
    school: SchoolIn

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class ClassIn(BaseModel):
    name: str
    grade_level: str
    homeroom_teacher_id: Optional[str] = None

class SubjectIn(BaseModel):
    name: str
    code: str
    description: Optional[str] = None

class StudentIn(BaseModel):
    name: str
    class_id: Optional[str] = None
    parent_id: Optional[str] = None
    parent_name: Optional[str] = None       # used to auto-create parent
    parent_email: Optional[EmailStr] = None
    parent_password: Optional[str] = None
    parent_phone: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None

class TeacherIn(BaseModel):
    name: str
    email: EmailStr
    password: Optional[str] = None
    subject_ids: List[str] = []
    phone: Optional[str] = None

class ParentIn(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    phone: Optional[str] = None

class ParentSelfRegisterIn(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    phone: Optional[str] = None
    invite_code: str

class AttendanceIn(BaseModel):
    class_id: str
    date: str
    records: List[dict]

class GradeIn(BaseModel):
    student_id: str
    subject_id: str
    class_id: str
    exam_name: str
    score: float
    max_score: float = 100
    term: Optional[str] = "الفصل الأول"

class ScheduleIn(BaseModel):
    class_id: str
    day: str
    period: int
    subject_id: str
    teacher_id: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None

class ChatIn(BaseModel):
    session_id: str
    message: str

class ReportIn(BaseModel):
    student_id: str

# --- Auth ---
@api.post("/auth/register-admin")
async def register_admin(data: AdminRegisterIn, response: Response):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد الإلكتروني مستخدم")
    school_id = str(uuid.uuid4())
    code = gen_invite_code()
    while await db.schools.find_one({"invite_code": code}):
        code = gen_invite_code()
    await db.schools.insert_one({
        "id": school_id, "name": data.school.name, "address": data.school.address,
        "phone": data.school.phone, "invite_code": code, "created_at": now_iso(),
    })
    uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": uid, "email": email, "name": data.name, "role": "admin",
        "school_id": school_id, "phone": data.phone,
        "password_hash": hash_password(data.password), "created_at": now_iso(),
    })
    token = create_access_token(uid, email, "admin", school_id)
    set_auth_cookie(response, token)
    return {"id": uid, "email": email, "name": data.name, "role": "admin",
            "school_id": school_id, "school_name": data.school.name, "token": token}

@api.post("/auth/register-parent")
async def register_parent(data: ParentSelfRegisterIn, response: Response):
    code = data.invite_code.strip().upper()
    school = await db.schools.find_one({"invite_code": code})
    if not school:
        raise HTTPException(404, "رمز المدرسة غير صحيح")
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد الإلكتروني مستخدم")
    uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": uid, "email": email, "name": data.name, "role": "parent",
        "school_id": school["id"], "phone": data.phone,
        "password_hash": hash_password(data.password), "created_at": now_iso(),
    })
    token = create_access_token(uid, email, "parent", school["id"])
    set_auth_cookie(response, token)
    return {"id": uid, "email": email, "name": data.name, "role": "parent",
            "school_id": school["id"], "school_name": school["name"], "token": token}

@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(401, "بيانات الدخول غير صحيحة")
    token = create_access_token(user["id"], email, user["role"], user.get("school_id"))
    set_auth_cookie(response, token)
    school = None
    if user.get("school_id"):
        school = await db.schools.find_one({"id": user["school_id"]}, {"_id": 0})
    return {"id": user["id"], "email": email, "name": user["name"],
            "role": user["role"], "school_id": user.get("school_id"),
            "school_name": school["name"] if school else None,
            "phone": user.get("phone"), "token": token}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    school = None
    if user.get("school_id"):
        school = await db.schools.find_one({"id": user["school_id"]}, {"_id": 0})
    return {**user, "school_name": school["name"] if school else None}

# --- School ---
@api.get("/school")
async def get_school(user: dict = Depends(get_current_user)):
    sid = user.get("school_id")
    if not sid:
        raise HTTPException(404, "لا توجد مدرسة")
    school = await db.schools.find_one({"id": sid}, {"_id": 0})
    school = await ensure_invite_code(school)
    # Hide invite code from non-admins
    if user["role"] != "admin":
        school.pop("invite_code", None)
    return school

@api.put("/school")
async def update_school(data: SchoolIn, user: dict = Depends(require_roles("admin"))):
    sid = user["school_id"]
    await db.schools.update_one({"id": sid}, {"$set": data.model_dump(exclude_unset=True)})
    return await db.schools.find_one({"id": sid}, {"_id": 0})

@api.post("/school/regenerate-code")
async def regenerate_invite_code(user: dict = Depends(require_roles("admin"))):
    code = gen_invite_code()
    while await db.schools.find_one({"invite_code": code}):
        code = gen_invite_code()
    await db.schools.update_one({"id": user["school_id"]}, {"$set": {"invite_code": code}})
    return {"invite_code": code}

# --- Subjects ---
@api.get("/subjects")
async def list_subjects(user: dict = Depends(get_current_user)):
    return await db.subjects.find(school_filter(user), {"_id": 0}).to_list(1000)

@api.post("/subjects")
async def create_subject(data: SubjectIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "created_at": now_iso()}
    await db.subjects.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/subjects/{sid}")
async def update_subject(sid: str, data: SubjectIn, user: dict = Depends(require_roles("admin"))):
    await db.subjects.update_one({"id": sid, "school_id": user["school_id"]}, {"$set": data.model_dump()})
    return await db.subjects.find_one({"id": sid}, {"_id": 0})

@api.delete("/subjects/{sid}")
async def delete_subject(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.subjects.delete_one({"id": sid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Classes ---
@api.get("/classes")
async def list_classes(user: dict = Depends(get_current_user)):
    return await db.classes.find(school_filter(user), {"_id": 0}).to_list(1000)

@api.post("/classes")
async def create_class(data: ClassIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "created_at": now_iso()}
    await db.classes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/classes/{cid}")
async def update_class(cid: str, data: ClassIn, user: dict = Depends(require_roles("admin"))):
    await db.classes.update_one({"id": cid, "school_id": user["school_id"]}, {"$set": data.model_dump()})
    return await db.classes.find_one({"id": cid}, {"_id": 0})

@api.delete("/classes/{cid}")
async def delete_class(cid: str, user: dict = Depends(require_roles("admin"))):
    await db.classes.delete_one({"id": cid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Teachers ---
@api.get("/teachers")
async def list_teachers(user: dict = Depends(get_current_user)):
    return await db.teachers.find(school_filter(user), {"_id": 0}).to_list(1000)

@api.post("/teachers")
async def create_teacher(data: TeacherIn, user: dict = Depends(require_roles("admin"))):
    sid = user["school_id"]
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد مستخدم مسبقاً")
    pwd = data.password or uuid.uuid4().hex[:8]
    user_id = str(uuid.uuid4())
    await db.users.insert_one({
        "id": user_id, "email": email, "name": data.name, "role": "teacher",
        "school_id": sid, "phone": data.phone,
        "password_hash": hash_password(pwd), "created_at": now_iso(),
    })
    tid = str(uuid.uuid4())
    doc = {"id": tid, "user_id": user_id, "school_id": sid, "name": data.name,
           "email": email, "subject_ids": data.subject_ids, "phone": data.phone,
           "created_at": now_iso()}
    await db.teachers.insert_one(doc)
    doc.pop("_id", None)
    return {**doc, "generated_password": pwd}

@api.put("/teachers/{tid}")
async def update_teacher(tid: str, data: TeacherIn, user: dict = Depends(require_roles("admin"))):
    upd = {"name": data.name, "subject_ids": data.subject_ids, "phone": data.phone}
    await db.teachers.update_one({"id": tid, "school_id": user["school_id"]}, {"$set": upd})
    teacher = await db.teachers.find_one({"id": tid}, {"_id": 0})
    if teacher and teacher.get("user_id"):
        u_upd = {"name": data.name, "phone": data.phone}
        if data.password:
            u_upd["password_hash"] = hash_password(data.password)
        await db.users.update_one({"id": teacher["user_id"]}, {"$set": u_upd})
    return teacher

@api.delete("/teachers/{tid}")
async def delete_teacher(tid: str, user: dict = Depends(require_roles("admin"))):
    teacher = await db.teachers.find_one({"id": tid, "school_id": user["school_id"]})
    if teacher and teacher.get("user_id"):
        await db.users.delete_one({"id": teacher["user_id"]})
    await db.teachers.delete_one({"id": tid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Parents (admin manages) ---
@api.get("/parents")
async def list_parents(user: dict = Depends(require_roles("admin"))):
    return await db.users.find(
        {"role": "parent", "school_id": user["school_id"]},
        {"_id": 0, "password_hash": 0},
    ).to_list(2000)

@api.post("/parents")
async def create_parent(data: ParentIn, user: dict = Depends(require_roles("admin"))):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد مستخدم مسبقاً")
    uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": uid, "email": email, "name": data.name, "role": "parent",
        "school_id": user["school_id"], "phone": data.phone,
        "password_hash": hash_password(data.password), "created_at": now_iso(),
    })
    return {"id": uid, "email": email, "name": data.name, "phone": data.phone,
            "school_id": user["school_id"], "role": "parent",
            "generated_password": data.password}

@api.delete("/parents/{pid}")
async def delete_parent(pid: str, user: dict = Depends(require_roles("admin"))):
    # Unlink students first
    await db.students.update_many({"parent_id": pid}, {"$set": {"parent_id": None}})
    await db.users.delete_one({"id": pid, "role": "parent", "school_id": user["school_id"]})
    return {"ok": True}

# --- Students ---
@api.get("/students")
async def list_students(user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if user["role"] == "parent":
        q["parent_id"] = user["id"]
    return await db.students.find(q, {"_id": 0}).to_list(2000)

@api.post("/students")
async def create_student(data: StudentIn, user: dict = Depends(require_roles("admin"))):
    sid_school = user["school_id"]
    parent_id = data.parent_id
    generated_pw = None
    # Auto create parent if email provided
    if data.parent_email and not parent_id:
        pemail = data.parent_email.lower()
        existing = await db.users.find_one({"email": pemail})
        if existing:
            if existing.get("school_id") != sid_school or existing.get("role") != "parent":
                raise HTTPException(400, "البريد مستخدم لحساب آخر")
            parent_id = existing["id"]
        else:
            parent_id = str(uuid.uuid4())
            generated_pw = data.parent_password or uuid.uuid4().hex[:8]
            await db.users.insert_one({
                "id": parent_id, "email": pemail, "name": data.parent_name or "ولي أمر",
                "role": "parent", "school_id": sid_school, "phone": data.parent_phone,
                "password_hash": hash_password(generated_pw), "created_at": now_iso(),
            })
    sid = str(uuid.uuid4())
    doc = {
        "id": sid, "school_id": sid_school, "name": data.name,
        "class_id": data.class_id, "parent_id": parent_id,
        "date_of_birth": data.date_of_birth, "gender": data.gender,
        "created_at": now_iso(),
    }
    await db.students.insert_one(doc)
    doc.pop("_id", None)
    return {**doc, "generated_parent_password": generated_pw,
            "parent_email": data.parent_email.lower() if data.parent_email else None}

@api.put("/students/{sid}")
async def update_student(sid: str, data: StudentIn, user: dict = Depends(require_roles("admin"))):
    upd = {"name": data.name, "class_id": data.class_id,
           "parent_id": data.parent_id, "date_of_birth": data.date_of_birth,
           "gender": data.gender}
    await db.students.update_one({"id": sid, "school_id": user["school_id"]}, {"$set": upd})
    return await db.students.find_one({"id": sid}, {"_id": 0})

@api.delete("/students/{sid}")
async def delete_student(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.students.delete_one({"id": sid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Attendance ---
@api.post("/attendance")
async def mark_attendance(data: AttendanceIn, user: dict = Depends(require_roles("admin", "teacher"))):
    doc = {
        "id": str(uuid.uuid4()), "school_id": user["school_id"],
        "class_id": data.class_id, "date": data.date,
        "records": data.records, "marked_by": user["id"], "created_at": now_iso(),
    }
    await db.attendance.update_one(
        {"class_id": data.class_id, "date": data.date, "school_id": user["school_id"]},
        {"$set": doc}, upsert=True,
    )
    return await db.attendance.find_one(
        {"class_id": data.class_id, "date": data.date, "school_id": user["school_id"]},
        {"_id": 0},
    )

@api.get("/attendance")
async def list_attendance(class_id: Optional[str] = None, student_id: Optional[str] = None,
                          user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if class_id:
        q["class_id"] = class_id
    items = await db.attendance.find(q, {"_id": 0}).to_list(5000)
    if student_id:
        out = []
        for it in items:
            rec = next((r for r in it.get("records", []) if r.get("student_id") == student_id), None)
            if rec:
                out.append({"date": it["date"], "class_id": it["class_id"], "status": rec.get("status")})
        return out
    return items

# --- Grades ---
@api.get("/grades")
async def list_grades(student_id: Optional[str] = None, class_id: Optional[str] = None,
                      user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if student_id:
        q["student_id"] = student_id
    if class_id:
        q["class_id"] = class_id
    if user["role"] == "parent" and not student_id:
        children = await db.students.find({"parent_id": user["id"]}, {"_id": 0, "id": 1}).to_list(50)
        ids = [c["id"] for c in children]
        q["student_id"] = {"$in": ids} if ids else "_none_"
    return await db.grades.find(q, {"_id": 0}).to_list(5000)

@api.post("/grades")
async def create_grade(data: GradeIn, user: dict = Depends(require_roles("admin", "teacher"))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "graded_by": user["id"], "created_at": now_iso()}
    await db.grades.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/grades/{gid}")
async def delete_grade(gid: str, user: dict = Depends(require_roles("admin", "teacher"))):
    await db.grades.delete_one({"id": gid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Schedule ---
@api.get("/schedule")
async def list_schedule(class_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if class_id:
        q["class_id"] = class_id
    return await db.schedule.find(q, {"_id": 0}).sort([("day", 1), ("period", 1)]).to_list(5000)

@api.post("/schedule")
async def create_schedule(data: ScheduleIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "created_at": now_iso()}
    await db.schedule.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/schedule/{sid}")
async def delete_schedule(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.schedule.delete_one({"id": sid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Dashboard ---
@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    f = school_filter(user)
    students_count = await db.students.count_documents(f)
    teachers_count = await db.teachers.count_documents(f)
    classes_count = await db.classes.count_documents(f)
    subjects_count = await db.subjects.count_documents(f)
    parents_count = await db.users.count_documents({**f, "role": "parent"})
    recent_att = await db.attendance.find(f, {"_id": 0}).sort([("date", -1)]).limit(5).to_list(5)
    return {
        "students_count": students_count, "teachers_count": teachers_count,
        "classes_count": classes_count, "subjects_count": subjects_count,
        "parents_count": parents_count, "recent_attendance": recent_att,
    }

@api.get("/parents/me/children")
async def my_children(user: dict = Depends(require_roles("parent"))):
    return await db.students.find({"parent_id": user["id"]}, {"_id": 0}).to_list(100)

# --- AI ---
@api.post("/ai/chat")
async def ai_chat(data: ChatIn, user: dict = Depends(require_roles("admin", "teacher"))):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "مفتاح الذكاء الاصطناعي غير مهيأ")
    system = (
        "أنت مساعد ذكي للمعلمين في تطبيق إدارة المدرسة. "
        "أجب باللغة العربية. ساعد المعلمين في تخطيط الدروس، "
        "تقييم الطلاب، إعداد الاختبارات، وتقديم نصائح تربوية."
    )
    chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=data.session_id,
                   system_message=system).with_model("anthropic", "claude-sonnet-4-5-20250929")
    try:
        reply = await chat.send_message(UserMessage(text=data.message))
    except Exception as e:
        logger.error(f"AI chat error: {e}")
        raise HTTPException(500, f"خطأ في الذكاء الاصطناعي: {str(e)}")
    await db.ai_messages.insert_many([
        {"id": str(uuid.uuid4()), "session_id": data.session_id, "user_id": user["id"],
         "role": "user", "content": data.message, "created_at": now_iso()},
        {"id": str(uuid.uuid4()), "session_id": data.session_id, "user_id": user["id"],
         "role": "assistant", "content": reply, "created_at": now_iso()},
    ])
    return {"reply": reply}

@api.get("/ai/history/{session_id}")
async def ai_history(session_id: str, user: dict = Depends(require_roles("admin", "teacher"))):
    return await db.ai_messages.find({"session_id": session_id, "user_id": user["id"]},
                                     {"_id": 0}).sort([("created_at", 1)]).to_list(1000)

@api.post("/ai/report")
async def ai_report(data: ReportIn, user: dict = Depends(require_roles("admin", "teacher"))):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "مفتاح الذكاء الاصطناعي غير مهيأ")
    student = await db.students.find_one(
        {"id": data.student_id, "school_id": user["school_id"]}, {"_id": 0})
    if not student:
        raise HTTPException(404, "الطالب غير موجود")
    grades = await db.grades.find({"student_id": data.student_id}, {"_id": 0}).to_list(500)
    att_items = await db.attendance.find({"school_id": user["school_id"]}, {"_id": 0}).to_list(2000)
    present = absent = late = 0
    for it in att_items:
        for r in it.get("records", []):
            if r.get("student_id") == data.student_id:
                s = r.get("status")
                if s == "present": present += 1
                elif s == "absent": absent += 1
                elif s == "late": late += 1
    subjects = await db.subjects.find({"school_id": user["school_id"]}, {"_id": 0}).to_list(500)
    smap = {s["id"]: s["name"] for s in subjects}
    grade_lines = "\n".join(
        f"- {smap.get(g['subject_id'], 'مادة')}: {g['exam_name']} - {g['score']}/{g['max_score']}"
        for g in grades
    ) or "لا توجد درجات بعد"
    prompt = f"""
أنشئ تقريراً تربوياً شاملاً للطالب التالي باللغة العربية:

الاسم: {student.get('name')}
الحضور: {present} أيام حضور، {absent} غياب، {late} تأخير
الدرجات:
{grade_lines}

اكتب التقرير بأقسام واضحة:
1) ملخص الأداء العام
2) نقاط القوة
3) المجالات التي تحتاج تحسين
4) توصيات للمعلمين وأولياء الأمور
"""
    chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=f"report-{data.student_id}",
                   system_message="أنت مستشار تربوي خبير.").with_model("anthropic", "claude-sonnet-4-5-20250929")
    try:
        report = await chat.send_message(UserMessage(text=prompt))
    except Exception as e:
        logger.error(f"AI report error: {e}")
        raise HTTPException(500, f"خطأ في توليد التقرير: {str(e)}")
    return {"report": report, "student": student}

# --- Mount + CORS ---
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Startup ---
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index([("school_id", 1), ("role", 1)])
    await db.students.create_index("id", unique=True)
    await db.teachers.create_index("id", unique=True)
    await db.classes.create_index("id", unique=True)
    await db.subjects.create_index("id", unique=True)
    await db.schools.create_index("id", unique=True)

    # Demo seed: school + admin + teacher + parent + students
    demo_email = os.environ.get("ADMIN_EMAIL", "admin@school.com").lower()
    demo_pw = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    existing = await db.users.find_one({"email": demo_email})
    if not existing:
        school_id = str(uuid.uuid4())
        await db.schools.insert_one({
            "id": school_id, "name": "مدرسة النموذج التجريبية",
            "address": "الرياض", "phone": "0500000000", "created_at": now_iso(),
        })
        admin_uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": admin_uid, "email": demo_email, "name": "المدير",
            "role": "admin", "school_id": school_id,
            "password_hash": hash_password(demo_pw), "created_at": now_iso(),
        })
        # Teacher
        teacher_uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": teacher_uid, "email": "teacher@school.com", "name": "أ. سامي",
            "role": "teacher", "school_id": school_id,
            "password_hash": hash_password("Teacher@123"), "created_at": now_iso(),
        })
        await db.teachers.insert_one({
            "id": str(uuid.uuid4()), "user_id": teacher_uid, "school_id": school_id,
            "name": "أ. سامي", "email": "teacher@school.com",
            "subject_ids": [], "phone": None, "created_at": now_iso(),
        })
        # Parent
        parent_uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": parent_uid, "email": "parent@school.com", "name": "أبو محمد",
            "role": "parent", "school_id": school_id,
            "password_hash": hash_password("Parent@123"), "created_at": now_iso(),
        })
        logger.info(f"Seeded demo school + accounts (admin/teacher/parent)")

@app.on_event("shutdown")
async def shutdown():
    client.close()
