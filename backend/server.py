from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from fastapi.responses import JSONResponse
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

def create_access_token(uid: str, email: str, role: str) -> str:
    payload = {"sub": uid, "email": email, "role": role,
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

def now_iso():
    return datetime.now(timezone.utc).isoformat()

# --- Models ---
Role = Literal["admin", "teacher", "student", "parent"]

class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    role: Role = "student"
    phone: Optional[str] = None

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str
    phone: Optional[str] = None

class ClassIn(BaseModel):
    name: str
    grade_level: str
    homeroom_teacher_id: Optional[str] = None

class SubjectIn(BaseModel):
    name: str
    code: str
    description: Optional[str] = None

class StudentIn(BaseModel):
    user_id: Optional[str] = None
    name: str
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    class_id: Optional[str] = None
    parent_id: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None

class TeacherIn(BaseModel):
    user_id: Optional[str] = None
    name: str
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    subject_ids: List[str] = []
    phone: Optional[str] = None

class AttendanceIn(BaseModel):
    class_id: str
    date: str  # ISO date
    records: List[dict]  # [{student_id, status: present|absent|late}]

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
    day: str  # 'الأحد', 'الاثنين', ...
    period: int  # 1..8
    subject_id: str
    teacher_id: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None

class ChatIn(BaseModel):
    session_id: str
    message: str

class ReportIn(BaseModel):
    student_id: str

# --- Auth Routes ---
@api.post("/auth/register")
async def register(data: RegisterIn, response: Response):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد الإلكتروني مستخدم")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid, "email": email, "name": data.name, "role": data.role,
        "phone": data.phone, "password_hash": hash_password(data.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(uid, email, data.role)
    set_auth_cookie(response, token)
    return {"id": uid, "email": email, "name": data.name, "role": data.role, "phone": data.phone, "token": token}

@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(401, "بيانات الدخول غير صحيحة")
    token = create_access_token(user["id"], email, user["role"])
    set_auth_cookie(response, token)
    return {"id": user["id"], "email": email, "name": user["name"],
            "role": user["role"], "phone": user.get("phone"), "token": token}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user

# --- Classes ---
@api.get("/classes")
async def list_classes(user: dict = Depends(get_current_user)):
    items = await db.classes.find({}, {"_id": 0}).to_list(1000)
    return items

@api.post("/classes")
async def create_class(data: ClassIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(), "created_at": now_iso()}
    await db.classes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/classes/{cid}")
async def update_class(cid: str, data: ClassIn, user: dict = Depends(require_roles("admin"))):
    await db.classes.update_one({"id": cid}, {"$set": data.model_dump()})
    return await db.classes.find_one({"id": cid}, {"_id": 0})

@api.delete("/classes/{cid}")
async def delete_class(cid: str, user: dict = Depends(require_roles("admin"))):
    await db.classes.delete_one({"id": cid})
    return {"ok": True}

# --- Subjects ---
@api.get("/subjects")
async def list_subjects(user: dict = Depends(get_current_user)):
    return await db.subjects.find({}, {"_id": 0}).to_list(1000)

@api.post("/subjects")
async def create_subject(data: SubjectIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(), "created_at": now_iso()}
    await db.subjects.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/subjects/{sid}")
async def update_subject(sid: str, data: SubjectIn, user: dict = Depends(require_roles("admin"))):
    await db.subjects.update_one({"id": sid}, {"$set": data.model_dump()})
    return await db.subjects.find_one({"id": sid}, {"_id": 0})

@api.delete("/subjects/{sid}")
async def delete_subject(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.subjects.delete_one({"id": sid})
    return {"ok": True}

# --- Students ---
@api.get("/students")
async def list_students(user: dict = Depends(get_current_user)):
    q = {}
    if user["role"] == "parent":
        q = {"parent_id": user["id"]}
    elif user["role"] == "student":
        q = {"user_id": user["id"]}
    return await db.students.find(q, {"_id": 0}).to_list(2000)

@api.post("/students")
async def create_student(data: StudentIn, user: dict = Depends(require_roles("admin"))):
    sid = str(uuid.uuid4())
    user_id = data.user_id
    # Optionally auto-create user account
    if data.email and data.password and not user_id:
        if await db.users.find_one({"email": data.email.lower()}):
            raise HTTPException(400, "البريد مستخدم مسبقاً")
        user_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": user_id, "email": data.email.lower(), "name": data.name,
            "role": "student", "password_hash": hash_password(data.password),
            "created_at": now_iso(),
        })
    doc = {
        "id": sid, "user_id": user_id, "name": data.name, "email": data.email,
        "class_id": data.class_id, "parent_id": data.parent_id,
        "date_of_birth": data.date_of_birth, "gender": data.gender,
        "created_at": now_iso(),
    }
    await db.students.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/students/{sid}")
async def update_student(sid: str, data: StudentIn, user: dict = Depends(require_roles("admin"))):
    upd = data.model_dump(exclude={"password"})
    await db.students.update_one({"id": sid}, {"$set": upd})
    return await db.students.find_one({"id": sid}, {"_id": 0})

@api.delete("/students/{sid}")
async def delete_student(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.students.delete_one({"id": sid})
    return {"ok": True}

# --- Teachers ---
@api.get("/teachers")
async def list_teachers(user: dict = Depends(get_current_user)):
    return await db.teachers.find({}, {"_id": 0}).to_list(1000)

@api.post("/teachers")
async def create_teacher(data: TeacherIn, user: dict = Depends(require_roles("admin"))):
    tid = str(uuid.uuid4())
    user_id = data.user_id
    if data.email and data.password and not user_id:
        if await db.users.find_one({"email": data.email.lower()}):
            raise HTTPException(400, "البريد مستخدم مسبقاً")
        user_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": user_id, "email": data.email.lower(), "name": data.name,
            "role": "teacher", "phone": data.phone,
            "password_hash": hash_password(data.password), "created_at": now_iso(),
        })
    doc = {"id": tid, "user_id": user_id, "name": data.name, "email": data.email,
           "subject_ids": data.subject_ids, "phone": data.phone, "created_at": now_iso()}
    await db.teachers.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/teachers/{tid}")
async def update_teacher(tid: str, data: TeacherIn, user: dict = Depends(require_roles("admin"))):
    upd = data.model_dump(exclude={"password"})
    await db.teachers.update_one({"id": tid}, {"$set": upd})
    return await db.teachers.find_one({"id": tid}, {"_id": 0})

@api.delete("/teachers/{tid}")
async def delete_teacher(tid: str, user: dict = Depends(require_roles("admin"))):
    await db.teachers.delete_one({"id": tid})
    return {"ok": True}

# --- Attendance ---
@api.post("/attendance")
async def mark_attendance(data: AttendanceIn, user: dict = Depends(require_roles("admin", "teacher"))):
    # Upsert by (class_id, date)
    doc = {
        "id": str(uuid.uuid4()), "class_id": data.class_id, "date": data.date,
        "records": data.records, "marked_by": user["id"], "created_at": now_iso(),
    }
    await db.attendance.update_one(
        {"class_id": data.class_id, "date": data.date},
        {"$set": doc}, upsert=True,
    )
    res = await db.attendance.find_one({"class_id": data.class_id, "date": data.date}, {"_id": 0})
    return res

@api.get("/attendance")
async def list_attendance(class_id: Optional[str] = None, student_id: Optional[str] = None,
                          user: dict = Depends(get_current_user)):
    q = {}
    if class_id:
        q["class_id"] = class_id
    items = await db.attendance.find(q, {"_id": 0}).to_list(5000)
    if student_id:
        # filter only this student's record per attendance entry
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
    q = {}
    if student_id:
        q["student_id"] = student_id
    if class_id:
        q["class_id"] = class_id
    if user["role"] == "student":
        sid = await db.students.find_one({"user_id": user["id"]}, {"_id": 0, "id": 1})
        q["student_id"] = sid["id"] if sid else "_none_"
    return await db.grades.find(q, {"_id": 0}).to_list(5000)

@api.post("/grades")
async def create_grade(data: GradeIn, user: dict = Depends(require_roles("admin", "teacher"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(),
           "graded_by": user["id"], "created_at": now_iso()}
    await db.grades.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/grades/{gid}")
async def delete_grade(gid: str, user: dict = Depends(require_roles("admin", "teacher"))):
    await db.grades.delete_one({"id": gid})
    return {"ok": True}

# --- Schedule ---
@api.get("/schedule")
async def list_schedule(class_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = {}
    if class_id:
        q["class_id"] = class_id
    return await db.schedule.find(q, {"_id": 0}).sort([("day", 1), ("period", 1)]).to_list(5000)

@api.post("/schedule")
async def create_schedule(data: ScheduleIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(), "created_at": now_iso()}
    await db.schedule.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/schedule/{sid}")
async def delete_schedule(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.schedule.delete_one({"id": sid})
    return {"ok": True}

# --- Dashboard Stats ---
@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    students_count = await db.students.count_documents({})
    teachers_count = await db.teachers.count_documents({})
    classes_count = await db.classes.count_documents({})
    subjects_count = await db.subjects.count_documents({})
    # Recent attendance summary
    recent_att = await db.attendance.find({}, {"_id": 0}).sort([("date", -1)]).limit(5).to_list(5)
    return {
        "students_count": students_count,
        "teachers_count": teachers_count,
        "classes_count": classes_count,
        "subjects_count": subjects_count,
        "recent_attendance": recent_att,
    }

# --- Parent: list children ---
@api.get("/parents/me/children")
async def my_children(user: dict = Depends(require_roles("parent"))):
    return await db.students.find({"parent_id": user["id"]}, {"_id": 0}).to_list(100)

# --- AI Chat ---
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
    # store
    await db.ai_messages.insert_many([
        {"id": str(uuid.uuid4()), "session_id": data.session_id, "user_id": user["id"],
         "role": "user", "content": data.message, "created_at": now_iso()},
        {"id": str(uuid.uuid4()), "session_id": data.session_id, "user_id": user["id"],
         "role": "assistant", "content": reply, "created_at": now_iso()},
    ])
    return {"reply": reply}

@api.get("/ai/history/{session_id}")
async def ai_history(session_id: str, user: dict = Depends(require_roles("admin", "teacher"))):
    msgs = await db.ai_messages.find({"session_id": session_id, "user_id": user["id"]},
                                     {"_id": 0}).sort([("created_at", 1)]).to_list(1000)
    return msgs

@api.post("/ai/report")
async def ai_report(data: ReportIn, user: dict = Depends(require_roles("admin", "teacher"))):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "مفتاح الذكاء الاصطناعي غير مهيأ")
    student = await db.students.find_one({"id": data.student_id}, {"_id": 0})
    if not student:
        raise HTTPException(404, "الطالب غير موجود")
    grades = await db.grades.find({"student_id": data.student_id}, {"_id": 0}).to_list(500)
    # attendance summary
    att_items = await db.attendance.find({}, {"_id": 0}).to_list(2000)
    present = absent = late = 0
    for it in att_items:
        for r in it.get("records", []):
            if r.get("student_id") == data.student_id:
                s = r.get("status")
                if s == "present": present += 1
                elif s == "absent": absent += 1
                elif s == "late": late += 1
    # Subject map
    subjects = await db.subjects.find({}, {"_id": 0}).to_list(500)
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

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("school")

# --- Startup: seed admin + indexes ---
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.students.create_index("id", unique=True)
    await db.teachers.create_index("id", unique=True)
    await db.classes.create_index("id", unique=True)
    await db.subjects.create_index("id", unique=True)

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@school.com").lower()
    admin_pw = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": uid, "email": admin_email, "name": "المدير",
            "role": "admin", "password_hash": hash_password(admin_pw),
            "created_at": now_iso(),
        })
        logger.info(f"Seeded admin: {admin_email}")
    elif not verify_password(admin_pw, existing["password_hash"]):
        await db.users.update_one({"email": admin_email},
                                  {"$set": {"password_hash": hash_password(admin_pw)}})
    # Seed test users (teacher/student/parent) if absent
    for em, pw, role, name in [
        ("teacher@school.com", "Teacher@123", "teacher", "أ. سامي"),
        ("student@school.com", "Student@123", "student", "محمد علي"),
        ("parent@school.com", "Parent@123", "parent", "ولي الأمر"),
    ]:
        if not await db.users.find_one({"email": em}):
            await db.users.insert_one({
                "id": str(uuid.uuid4()), "email": em, "name": name, "role": role,
                "password_hash": hash_password(pw), "created_at": now_iso(),
            })

@app.on_event("shutdown")
async def shutdown():
    client.close()
