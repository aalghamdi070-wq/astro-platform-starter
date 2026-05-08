from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import io
import uuid
import secrets
import string
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from openpyxl import load_workbook, Workbook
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

# Roles
ROLE_ADMIN = "admin"
ROLE_TEACHER = "teacher"
ROLE_PARENT = "parent"
ROLE_VICE = "vice_principal"
ROLE_COUNSELOR = "counselor"
ROLE_ACTIVITY = "activity_leader"
STAFF_ROLES = (ROLE_TEACHER, ROLE_VICE, ROLE_COUNSELOR, ROLE_ACTIVITY)
ALL_ROLES = (ROLE_ADMIN,) + STAFF_ROLES + (ROLE_PARENT,)

ROLE_LABEL_AR = {
    ROLE_ADMIN: "مدير", ROLE_TEACHER: "معلم", ROLE_PARENT: "ولي أمر",
    ROLE_VICE: "وكيل", ROLE_COUNSELOR: "موجه طلابي", ROLE_ACTIVITY: "رائد نشاط",
}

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
    alphabet = alphabet.replace("0", "").replace("O", "").replace("I", "").replace("1", "")
    return "".join(secrets.choice(alphabet) for _ in range(8))

async def ensure_invite_code(school: dict) -> dict:
    if not school.get("invite_code"):
        code = gen_invite_code()
        while await db.schools.find_one({"invite_code": code}):
            code = gen_invite_code()
        await db.schools.update_one({"id": school["id"]}, {"$set": {"invite_code": code}})
        school["invite_code"] = code
    return school

async def push_notification(school_id: str, recipient_user_id: str, title: str,
                            body: str, kind: str = "info", student_id: Optional[str] = None):
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "school_id": school_id,
        "recipient_user_id": recipient_user_id, "title": title, "body": body,
        "kind": kind, "student_id": student_id, "read": False,
        "created_at": now_iso(),
    })

# --- Models ---
Role = Literal["admin", "teacher", "parent", "vice_principal", "counselor", "activity_leader"]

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

class StaffIn(BaseModel):
    name: str
    email: EmailStr
    password: Optional[str] = None
    phone: Optional[str] = None
    role: Role = ROLE_TEACHER  # teacher|vice_principal|counselor|activity_leader
    national_id: Optional[str] = None
    subject_ids: List[str] = []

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
    parent_name: Optional[str] = None
    parent_email: Optional[EmailStr] = None
    parent_password: Optional[str] = None
    parent_phone: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    national_id: Optional[str] = None

class AttendanceIn(BaseModel):
    class_id: str
    date: str
    records: List[dict]

class ScheduleIn(BaseModel):
    class_id: str
    day: str
    period: int
    subject_id: str
    teacher_id: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None

class StudentRecordIn(BaseModel):
    student_id: str
    kind: Literal["behavior_positive", "behavior_negative", "homework", "participation", "motivational"]
    title: str
    notes: Optional[str] = None
    points: int = 0  # +ve for rewards, -ve for warnings

class TransferIn(BaseModel):
    student_id: str
    target_role: Literal["vice_principal", "counselor"]
    reason: str

class TransferResolveIn(BaseModel):
    resolution: str

class NewsIn(BaseModel):
    title: str
    body: str
    kind: Literal["news", "activity", "top_student"] = "news"
    image_url: Optional[str] = None
    student_id: Optional[str] = None  # for top_student

class ChatIn(BaseModel):
    session_id: str
    message: str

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
        "id": uid, "email": email, "name": data.name, "role": ROLE_ADMIN,
        "school_id": school_id, "phone": data.phone,
        "password_hash": hash_password(data.password), "created_at": now_iso(),
    })
    token = create_access_token(uid, email, ROLE_ADMIN, school_id)
    set_auth_cookie(response, token)
    return {"id": uid, "email": email, "name": data.name, "role": ROLE_ADMIN,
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
        "id": uid, "email": email, "name": data.name, "role": ROLE_PARENT,
        "school_id": school["id"], "phone": data.phone,
        "password_hash": hash_password(data.password), "created_at": now_iso(),
    })
    token = create_access_token(uid, email, ROLE_PARENT, school["id"])
    set_auth_cookie(response, token)
    return {"id": uid, "email": email, "name": data.name, "role": ROLE_PARENT,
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

class ChangePasswordIn(BaseModel):
    current_password: Optional[str] = None
    new_password: str = Field(min_length=6)

@api.post("/auth/change-password")
async def change_password(data: ChangePasswordIn, user: dict = Depends(get_current_user)):
    full = await db.users.find_one({"id": user["id"]})
    if data.current_password is not None and not verify_password(data.current_password, full["password_hash"]):
        raise HTTPException(400, "كلمة المرور الحالية غير صحيحة")
    await db.users.update_one({"id": user["id"]},
                              {"$set": {"password_hash": hash_password(data.new_password)}})
    return {"ok": True}

# --- School ---
@api.get("/school")
async def get_school(user: dict = Depends(get_current_user)):
    sid = user.get("school_id")
    if not sid:
        raise HTTPException(404, "لا توجد مدرسة")
    school = await db.schools.find_one({"id": sid}, {"_id": 0})
    school = await ensure_invite_code(school)
    if user["role"] != ROLE_ADMIN:
        school.pop("invite_code", None)
    return school

@api.put("/school")
async def update_school(data: SchoolIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    sid = user["school_id"]
    await db.schools.update_one({"id": sid}, {"$set": data.model_dump(exclude_unset=True)})
    return await db.schools.find_one({"id": sid}, {"_id": 0})

@api.post("/school/regenerate-code")
async def regenerate_invite_code(user: dict = Depends(require_roles(ROLE_ADMIN))):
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
async def create_subject(data: SubjectIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "created_at": now_iso()}
    await db.subjects.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/subjects/{sid}")
async def update_subject(sid: str, data: SubjectIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.subjects.update_one({"id": sid, "school_id": user["school_id"]}, {"$set": data.model_dump()})
    return await db.subjects.find_one({"id": sid}, {"_id": 0})

@api.delete("/subjects/{sid}")
async def delete_subject(sid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.subjects.delete_one({"id": sid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Classes ---
@api.get("/classes")
async def list_classes(user: dict = Depends(get_current_user)):
    return await db.classes.find(school_filter(user), {"_id": 0}).to_list(1000)

@api.post("/classes")
async def create_class(data: ClassIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "created_at": now_iso()}
    await db.classes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/classes/{cid}")
async def update_class(cid: str, data: ClassIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.classes.update_one({"id": cid, "school_id": user["school_id"]}, {"$set": data.model_dump()})
    return await db.classes.find_one({"id": cid}, {"_id": 0})

@api.delete("/classes/{cid}")
async def delete_class(cid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.classes.delete_one({"id": cid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Staff (Teachers + Vice + Counselor + Activity Leader) ---
@api.get("/staff")
async def list_staff(role: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = {"school_id": user["school_id"]}
    if role:
        q["role"] = role
    else:
        q["role"] = {"$in": list(STAFF_ROLES)}
    return await db.users.find(q, {"_id": 0, "password_hash": 0}).to_list(2000)

@api.get("/teachers")
async def list_teachers(user: dict = Depends(get_current_user)):
    teachers = await db.users.find(
        {"school_id": user["school_id"], "role": ROLE_TEACHER},
        {"_id": 0, "password_hash": 0},
    ).to_list(2000)
    # attach subject_ids stored on user document if any
    return teachers

@api.post("/staff")
async def create_staff(data: StaffIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    if data.role not in STAFF_ROLES:
        raise HTTPException(400, "دور غير صالح")
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد مستخدم مسبقاً")
    pwd = data.password or uuid.uuid4().hex[:8]
    uid = str(uuid.uuid4())
    doc = {
        "id": uid, "email": email, "name": data.name, "role": data.role,
        "school_id": user["school_id"], "phone": data.phone,
        "national_id": data.national_id, "subject_ids": data.subject_ids,
        "password_hash": hash_password(pwd), "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    out = {k: v for k, v in doc.items() if k not in ("password_hash", "_id")}
    out["generated_password"] = pwd
    return out

@api.put("/staff/{uid}")
async def update_staff(uid: str, data: StaffIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    upd = {"name": data.name, "phone": data.phone, "subject_ids": data.subject_ids,
           "national_id": data.national_id}
    if data.role in STAFF_ROLES:
        upd["role"] = data.role
    if data.password:
        upd["password_hash"] = hash_password(data.password)
    await db.users.update_one({"id": uid, "school_id": user["school_id"]}, {"$set": upd})
    return await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})

@api.delete("/staff/{uid}")
async def delete_staff(uid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.users.delete_one({"id": uid, "school_id": user["school_id"],
                               "role": {"$in": list(STAFF_ROLES)}})
    return {"ok": True}

@api.post("/staff/{uid}/reset-password")
async def reset_staff_password(uid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    target = await db.users.find_one({"id": uid, "school_id": user["school_id"]},
                                     {"_id": 0, "password_hash": 0})
    if not target:
        raise HTTPException(404, "غير موجود")
    new_pw = uuid.uuid4().hex[:8]
    await db.users.update_one({"id": uid}, {"$set": {"password_hash": hash_password(new_pw)}})
    return {"id": uid, "name": target["name"], "email": target["email"],
            "phone": target.get("phone"), "role": target["role"], "password": new_pw}

@api.post("/parents/{uid}/reset-password")
async def reset_parent_password(uid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    target = await db.users.find_one(
        {"id": uid, "school_id": user["school_id"], "role": ROLE_PARENT},
        {"_id": 0, "password_hash": 0},
    )
    if not target:
        raise HTTPException(404, "غير موجود")
    new_pw = uuid.uuid4().hex[:8]
    await db.users.update_one({"id": uid}, {"$set": {"password_hash": hash_password(new_pw)}})
    return {"id": uid, "name": target["name"], "email": target["email"],
            "phone": target.get("phone"), "role": ROLE_PARENT, "password": new_pw}

# Backward-compat: keep /teachers POST as alias for staff teacher
@api.post("/teachers")
async def create_teacher_alias(data: StaffIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    data.role = ROLE_TEACHER
    return await create_staff(data, user)

@api.delete("/teachers/{uid}")
async def delete_teacher_alias(uid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    return await delete_staff(uid, user)

# --- Parents ---
@api.get("/parents")
async def list_parents(user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_VICE, ROLE_COUNSELOR))):
    return await db.users.find(
        {"role": ROLE_PARENT, "school_id": user["school_id"]},
        {"_id": 0, "password_hash": 0},
    ).to_list(2000)

@api.post("/parents")
async def create_parent(data: ParentIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "البريد مستخدم مسبقاً")
    uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": uid, "email": email, "name": data.name, "role": ROLE_PARENT,
        "school_id": user["school_id"], "phone": data.phone,
        "password_hash": hash_password(data.password), "created_at": now_iso(),
    })
    return {"id": uid, "email": email, "name": data.name, "phone": data.phone,
            "school_id": user["school_id"], "role": ROLE_PARENT}

@api.delete("/parents/{pid}")
async def delete_parent(pid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.students.update_many({"parent_id": pid, "school_id": user["school_id"]},
                                  {"$set": {"parent_id": None}})
    await db.users.delete_one({"id": pid, "role": ROLE_PARENT, "school_id": user["school_id"]})
    return {"ok": True}

# --- Students ---
@api.get("/students")
async def list_students(user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if user["role"] == ROLE_PARENT:
        q["parent_id"] = user["id"]
    return await db.students.find(q, {"_id": 0}).to_list(2000)

@api.post("/students")
async def create_student(data: StudentIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    sid_school = user["school_id"]
    parent_id = data.parent_id
    generated_pw = None
    if data.parent_email and not parent_id:
        pemail = data.parent_email.lower()
        existing = await db.users.find_one({"email": pemail})
        if existing:
            if existing.get("school_id") != sid_school or existing.get("role") != ROLE_PARENT:
                raise HTTPException(400, "البريد مستخدم لحساب آخر")
            parent_id = existing["id"]
        else:
            parent_id = str(uuid.uuid4())
            generated_pw = data.parent_password or uuid.uuid4().hex[:8]
            await db.users.insert_one({
                "id": parent_id, "email": pemail, "name": data.parent_name or "ولي أمر",
                "role": ROLE_PARENT, "school_id": sid_school, "phone": data.parent_phone,
                "password_hash": hash_password(generated_pw), "created_at": now_iso(),
            })
    sid = str(uuid.uuid4())
    doc = {
        "id": sid, "school_id": sid_school, "name": data.name,
        "class_id": data.class_id, "parent_id": parent_id,
        "date_of_birth": data.date_of_birth, "gender": data.gender,
        "national_id": data.national_id, "created_at": now_iso(),
    }
    await db.students.insert_one(doc)
    doc.pop("_id", None)
    return {**doc, "generated_parent_password": generated_pw,
            "parent_email": data.parent_email.lower() if data.parent_email else None}

@api.put("/students/{sid}")
async def update_student(sid: str, data: StudentIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    upd = {"name": data.name, "class_id": data.class_id,
           "parent_id": data.parent_id, "date_of_birth": data.date_of_birth,
           "gender": data.gender, "national_id": data.national_id}
    await db.students.update_one({"id": sid, "school_id": user["school_id"]}, {"$set": upd})
    return await db.students.find_one({"id": sid}, {"_id": 0})

@api.delete("/students/{sid}")
async def delete_student(sid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.students.delete_one({"id": sid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Attendance ---
@api.post("/attendance")
async def mark_attendance(data: AttendanceIn,
                          user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_TEACHER))):
    doc = {
        "id": str(uuid.uuid4()), "school_id": user["school_id"],
        "class_id": data.class_id, "date": data.date,
        "records": data.records, "marked_by": user["id"], "created_at": now_iso(),
    }
    await db.attendance.update_one(
        {"class_id": data.class_id, "date": data.date, "school_id": user["school_id"]},
        {"$set": doc}, upsert=True,
    )
    # notify parents of absent/late
    students = await db.students.find({"school_id": user["school_id"], "class_id": data.class_id},
                                      {"_id": 0}).to_list(500)
    smap = {s["id"]: s for s in students}
    for r in data.records:
        st = smap.get(r.get("student_id"))
        status = r.get("status")
        if not st or not st.get("parent_id") or status == "present":
            continue
        title = "تسجيل غياب" if status == "absent" else "تسجيل تأخر"
        await push_notification(user["school_id"], st["parent_id"],
                                title, f"{st['name']} في {data.date}",
                                kind="attendance", student_id=st["id"])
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

# --- Schedule ---
@api.get("/schedule")
async def list_schedule(class_id: Optional[str] = None, teacher_id: Optional[str] = None,
                        user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if class_id:
        q["class_id"] = class_id
    if teacher_id:
        q["teacher_id"] = teacher_id
    return await db.schedule.find(q, {"_id": 0}).sort([("day", 1), ("period", 1)]).to_list(5000)

@api.post("/schedule")
async def create_schedule(data: ScheduleIn, user: dict = Depends(require_roles(ROLE_ADMIN))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "created_at": now_iso()}
    await db.schedule.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/schedule/{sid}")
async def delete_schedule(sid: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    await db.schedule.delete_one({"id": sid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Student Records (behavior, homework, motivational, participation) ---
@api.post("/student-records")
async def add_student_record(data: StudentRecordIn,
                             user: dict = Depends(require_roles(ROLE_TEACHER, ROLE_ADMIN))):
    student = await db.students.find_one({"id": data.student_id, "school_id": user["school_id"]},
                                         {"_id": 0})
    if not student:
        raise HTTPException(404, "الطالب غير موجود")
    doc = {
        "id": str(uuid.uuid4()), "school_id": user["school_id"],
        "student_id": data.student_id, "kind": data.kind, "title": data.title,
        "notes": data.notes, "points": data.points,
        "created_by": user["id"], "created_by_name": user["name"],
        "created_at": now_iso(),
    }
    await db.student_records.insert_one(doc)
    doc.pop("_id", None)
    if student.get("parent_id"):
        kind_label = {
            "behavior_positive": "سلوك إيجابي", "behavior_negative": "سلوك سلبي",
            "homework": "متابعة واجب", "participation": "مشاركة صفية",
            "motivational": "نقاط تحفيزية",
        }.get(data.kind, "متابعة")
        await push_notification(user["school_id"], student["parent_id"],
                                f"{kind_label} — {student['name']}",
                                data.title + (f" — {data.notes}" if data.notes else ""),
                                kind=data.kind, student_id=student["id"])
    return doc

@api.get("/student-records")
async def list_student_records(student_id: Optional[str] = None,
                               class_id: Optional[str] = None,
                               user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if student_id:
        q["student_id"] = student_id
    if user["role"] == ROLE_PARENT:
        kids = await db.students.find({"parent_id": user["id"]}, {"_id": 0, "id": 1}).to_list(50)
        ids = [k["id"] for k in kids]
        q["student_id"] = {"$in": ids} if ids else "_none_"
    if class_id and not student_id:
        kids = await db.students.find({"school_id": user["school_id"], "class_id": class_id},
                                      {"_id": 0, "id": 1}).to_list(500)
        q["student_id"] = {"$in": [k["id"] for k in kids]}
    return await db.student_records.find(q, {"_id": 0}).sort([("created_at", -1)]).to_list(2000)

@api.delete("/student-records/{rid}")
async def delete_record(rid: str, user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_TEACHER))):
    await db.student_records.delete_one({"id": rid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Transfers (student → vice/counselor) ---
@api.post("/transfers")
async def create_transfer(data: TransferIn,
                          user: dict = Depends(require_roles(ROLE_TEACHER, ROLE_ADMIN))):
    student = await db.students.find_one({"id": data.student_id, "school_id": user["school_id"]},
                                         {"_id": 0})
    if not student:
        raise HTTPException(404, "الطالب غير موجود")
    doc = {
        "id": str(uuid.uuid4()), "school_id": user["school_id"],
        "student_id": data.student_id, "student_name": student["name"],
        "target_role": data.target_role, "reason": data.reason,
        "status": "open", "from_user_id": user["id"], "from_user_name": user["name"],
        "created_at": now_iso(),
    }
    await db.transfers.insert_one(doc)
    doc.pop("_id", None)
    # notify all users of target role
    targets = await db.users.find(
        {"school_id": user["school_id"], "role": data.target_role}, {"_id": 0, "id": 1}
    ).to_list(50)
    for t in targets:
        await push_notification(user["school_id"], t["id"],
                                f"تحويل جديد — {student['name']}", data.reason,
                                kind="transfer", student_id=student["id"])
    if student.get("parent_id"):
        await push_notification(user["school_id"], student["parent_id"],
                                f"تحويل {student['name']}",
                                f"تم تحويل ابنك إلى {ROLE_LABEL_AR[data.target_role]} — {data.reason}",
                                kind="transfer", student_id=student["id"])
    return doc

@api.get("/transfers")
async def list_transfers(status: Optional[str] = None,
                         user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if status:
        q["status"] = status
    if user["role"] == ROLE_VICE:
        q["target_role"] = ROLE_VICE
    elif user["role"] == ROLE_COUNSELOR:
        q["target_role"] = ROLE_COUNSELOR
    elif user["role"] == ROLE_TEACHER:
        q["from_user_id"] = user["id"]
    return await db.transfers.find(q, {"_id": 0}).sort([("created_at", -1)]).to_list(2000)

@api.put("/transfers/{tid}/resolve")
async def resolve_transfer(tid: str, data: TransferResolveIn,
                           user: dict = Depends(require_roles(ROLE_VICE, ROLE_COUNSELOR, ROLE_ADMIN))):
    t = await db.transfers.find_one({"id": tid, "school_id": user["school_id"]})
    if not t:
        raise HTTPException(404, "غير موجود")
    await db.transfers.update_one({"id": tid}, {"$set": {
        "status": "resolved", "resolution": data.resolution,
        "resolved_by": user["id"], "resolved_by_name": user["name"],
        "resolved_at": now_iso(),
    }})
    # notify originator
    await push_notification(user["school_id"], t["from_user_id"],
                            f"تم معالجة تحويل {t['student_name']}",
                            data.resolution, kind="transfer_resolved",
                            student_id=t["student_id"])
    return await db.transfers.find_one({"id": tid}, {"_id": 0})

# --- News / Activities / Top Students ---
@api.post("/news")
async def create_news(data: NewsIn,
                      user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_ACTIVITY))):
    doc = {"id": str(uuid.uuid4()), "school_id": user["school_id"],
           **data.model_dump(), "author_id": user["id"], "author_name": user["name"],
           "created_at": now_iso()}
    await db.news.insert_one(doc)
    doc.pop("_id", None)
    # broadcast to all parents
    parents = await db.users.find({"school_id": user["school_id"], "role": ROLE_PARENT},
                                  {"_id": 0, "id": 1}).to_list(2000)
    for p in parents:
        await push_notification(user["school_id"], p["id"],
                                f"جديد: {data.title}", data.body[:200],
                                kind=data.kind)
    return doc

@api.get("/news")
async def list_news(kind: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = school_filter(user)
    if kind:
        q["kind"] = kind
    return await db.news.find(q, {"_id": 0}).sort([("created_at", -1)]).to_list(500)

@api.delete("/news/{nid}")
async def delete_news(nid: str,
                      user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_ACTIVITY))):
    await db.news.delete_one({"id": nid, "school_id": user["school_id"]})
    return {"ok": True}

# --- Notifications ---
@api.get("/notifications/me")
async def my_notifications(user: dict = Depends(get_current_user)):
    return await db.notifications.find(
        {"recipient_user_id": user["id"]}, {"_id": 0},
    ).sort([("created_at", -1)]).to_list(500)

@api.post("/notifications/{nid}/read")
async def mark_notification_read(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one(
        {"id": nid, "recipient_user_id": user["id"]}, {"$set": {"read": True}}
    )
    return {"ok": True}

@api.post("/notifications/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"recipient_user_id": user["id"], "read": False}, {"$set": {"read": True}}
    )
    return {"ok": True}

# --- Dashboard ---
@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    f = school_filter(user)
    students_count = await db.students.count_documents(f)
    teachers_count = await db.users.count_documents({**f, "role": ROLE_TEACHER})
    classes_count = await db.classes.count_documents(f)
    parents_count = await db.users.count_documents({**f, "role": ROLE_PARENT})
    open_transfers = await db.transfers.count_documents({**f, "status": "open"})
    news_count = await db.news.count_documents(f)
    recent_records = await db.student_records.find(f, {"_id": 0}).sort([("created_at", -1)]).limit(8).to_list(8)
    recent_att = await db.attendance.find(f, {"_id": 0}).sort([("date", -1)]).limit(5).to_list(5)
    return {
        "students_count": students_count, "teachers_count": teachers_count,
        "classes_count": classes_count, "parents_count": parents_count,
        "open_transfers": open_transfers, "news_count": news_count,
        "recent_attendance": recent_att, "recent_records": recent_records,
    }

@api.get("/parents/me/children")
async def my_children(user: dict = Depends(require_roles(ROLE_PARENT))):
    return await db.students.find({"parent_id": user["id"]}, {"_id": 0}).to_list(100)

# --- AI Chat (kept for teachers) ---
@api.post("/ai/chat")
async def ai_chat(data: ChatIn, user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_TEACHER))):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "مفتاح الذكاء الاصطناعي غير مهيأ")
    system = (
        "أنت مساعد ذكي للمعلمين في تطبيق إدارة المدرسة. "
        "أجب باللغة العربية. ساعد المعلمين في تخطيط الدروس، "
        "إعداد الأنشطة، التعامل مع السلوكيات، وتقديم نصائح تربوية."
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
async def ai_history(session_id: str, user: dict = Depends(require_roles(ROLE_ADMIN, ROLE_TEACHER))):
    return await db.ai_messages.find({"session_id": session_id, "user_id": user["id"]},
                                     {"_id": 0}).sort([("created_at", 1)]).to_list(1000)

# ==================== EXCEL IMPORT / TEMPLATES ====================

def _ws_rows(file_bytes: bytes):
    wb = load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return [], []
    headers = [str(h).strip() if h is not None else "" for h in rows[0]]
    body = []
    for r in rows[1:]:
        if all(c is None or str(c).strip() == "" for c in r):
            continue
        d = {}
        for i, h in enumerate(headers):
            if i < len(r):
                v = r[i]
                d[h] = str(v).strip() if v is not None else ""
        body.append(d)
    return headers, body

def _build_template_xlsx(headers: List[str], example_row: List[str]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.append(headers)
    if example_row:
        ws.append(example_row)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()

from fastapi.responses import StreamingResponse

TEMPLATES = {
    "teachers": (
        ["الاسم", "البريد الإلكتروني", "الجوال", "رقم الهوية", "كلمة المرور"],
        ["محمد أحمد", "teacher1@school.com", "0501234567", "1234567890", "Pass123"],
    ),
    "students": (
        ["اسم الطالب", "الفصل", "الجنس", "تاريخ الميلاد", "رقم الهوية",
         "اسم ولي الأمر", "بريد ولي الأمر", "كلمة مرور ولي الأمر", "جوال ولي الأمر"],
        ["خالد محمد", "1-أ", "ذكر", "2015-03-01", "1098765432",
         "أبو خالد", "abukhalid@school.com", "Pass123", "0509876543"],
    ),
    "classes": (
        ["اسم الفصل", "المرحلة الدراسية"],
        ["1-أ", "الأول الابتدائي"],
    ),
    "parents": (
        ["الاسم", "البريد الإلكتروني", "الجوال", "كلمة المرور"],
        ["أبو محمد", "abu.muhammad@school.com", "0500000000", "Pass123"],
    ),
    "schedule": (
        ["اليوم", "الحصة", "الفصل", "المادة", "بريد المعلم"],
        ["الأحد", "1", "1-أ", "الرياضيات", "teacher1@school.com"],
    ),
}

@api.get("/templates/{kind}")
async def download_template(kind: str, user: dict = Depends(require_roles(ROLE_ADMIN))):
    if kind not in TEMPLATES:
        raise HTTPException(404, "قالب غير موجود")
    headers, example = TEMPLATES[kind]
    data = _build_template_xlsx(headers, example)
    return StreamingResponse(
        io.BytesIO(data),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="template-{kind}.xlsx"'},
    )

@api.post("/import/teachers")
async def import_teachers(file: UploadFile = File(...),
                          user: dict = Depends(require_roles(ROLE_ADMIN))):
    body = await file.read()
    _, rows = _ws_rows(body)
    created, skipped = [], []
    for r in rows:
        name = r.get("الاسم")
        email = (r.get("البريد الإلكتروني") or "").lower()
        if not name or not email:
            skipped.append({"row": r, "reason": "بيانات ناقصة"}); continue
        if await db.users.find_one({"email": email}):
            skipped.append({"email": email, "reason": "موجود مسبقاً"}); continue
        pwd = r.get("كلمة المرور") or uuid.uuid4().hex[:8]
        uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": uid, "email": email, "name": name, "role": ROLE_TEACHER,
            "school_id": user["school_id"], "phone": r.get("الجوال"),
            "national_id": r.get("رقم الهوية"),
            "password_hash": hash_password(pwd), "created_at": now_iso(),
        })
        created.append({"name": name, "email": email, "password": pwd})
    return {"created_count": len(created), "skipped_count": len(skipped),
            "created": created, "skipped": skipped}

@api.post("/import/classes")
async def import_classes(file: UploadFile = File(...),
                         user: dict = Depends(require_roles(ROLE_ADMIN))):
    body = await file.read()
    _, rows = _ws_rows(body)
    created, skipped = [], []
    for r in rows:
        name = r.get("اسم الفصل")
        grade = r.get("المرحلة الدراسية")
        if not name:
            skipped.append({"row": r, "reason": "اسم مفقود"}); continue
        if await db.classes.find_one({"name": name, "school_id": user["school_id"]}):
            skipped.append({"name": name, "reason": "موجود"}); continue
        cid = str(uuid.uuid4())
        await db.classes.insert_one({
            "id": cid, "school_id": user["school_id"], "name": name,
            "grade_level": grade or "", "homeroom_teacher_id": None,
            "created_at": now_iso(),
        })
        created.append({"id": cid, "name": name})
    return {"created_count": len(created), "skipped_count": len(skipped),
            "created": created, "skipped": skipped}

@api.post("/import/parents")
async def import_parents(file: UploadFile = File(...),
                         user: dict = Depends(require_roles(ROLE_ADMIN))):
    body = await file.read()
    _, rows = _ws_rows(body)
    created, skipped = [], []
    for r in rows:
        name = r.get("الاسم")
        email = (r.get("البريد الإلكتروني") or "").lower()
        if not name or not email:
            skipped.append({"row": r, "reason": "بيانات ناقصة"}); continue
        if await db.users.find_one({"email": email}):
            skipped.append({"email": email, "reason": "موجود"}); continue
        pwd = r.get("كلمة المرور") or uuid.uuid4().hex[:8]
        uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": uid, "email": email, "name": name, "role": ROLE_PARENT,
            "school_id": user["school_id"], "phone": r.get("الجوال"),
            "password_hash": hash_password(pwd), "created_at": now_iso(),
        })
        created.append({"name": name, "email": email, "password": pwd})
    return {"created_count": len(created), "skipped_count": len(skipped),
            "created": created, "skipped": skipped}

@api.post("/import/students")
async def import_students(file: UploadFile = File(...),
                          user: dict = Depends(require_roles(ROLE_ADMIN))):
    body = await file.read()
    _, rows = _ws_rows(body)
    classes = await db.classes.find({"school_id": user["school_id"]},
                                    {"_id": 0}).to_list(2000)
    cls_by_name = {c["name"]: c["id"] for c in classes}
    created, skipped, parents_created = [], [], []
    for r in rows:
        name = r.get("اسم الطالب")
        if not name:
            skipped.append({"row": r, "reason": "الاسم مفقود"}); continue
        cls_name = r.get("الفصل")
        class_id = cls_by_name.get(cls_name) if cls_name else None
        # Parent handling
        parent_id = None
        pemail = (r.get("بريد ولي الأمر") or "").lower()
        pname = r.get("اسم ولي الأمر")
        if pemail:
            existing = await db.users.find_one({"email": pemail})
            if existing and existing.get("school_id") == user["school_id"] and existing.get("role") == ROLE_PARENT:
                parent_id = existing["id"]
            elif not existing:
                parent_id = str(uuid.uuid4())
                ppwd = r.get("كلمة مرور ولي الأمر") or uuid.uuid4().hex[:8]
                await db.users.insert_one({
                    "id": parent_id, "email": pemail, "name": pname or "ولي أمر",
                    "role": ROLE_PARENT, "school_id": user["school_id"],
                    "phone": r.get("جوال ولي الأمر"),
                    "password_hash": hash_password(ppwd), "created_at": now_iso(),
                })
                parents_created.append({"name": pname, "email": pemail, "password": ppwd})
        sid = str(uuid.uuid4())
        await db.students.insert_one({
            "id": sid, "school_id": user["school_id"], "name": name,
            "class_id": class_id, "parent_id": parent_id,
            "date_of_birth": r.get("تاريخ الميلاد"),
            "gender": r.get("الجنس"),
            "national_id": r.get("رقم الهوية"),
            "created_at": now_iso(),
        })
        created.append({"id": sid, "name": name})
    return {"created_count": len(created), "skipped_count": len(skipped),
            "parents_created": parents_created,
            "created": created, "skipped": skipped}

@api.post("/import/schedule")
async def import_schedule(file: UploadFile = File(...),
                          user: dict = Depends(require_roles(ROLE_ADMIN))):
    body = await file.read()
    _, rows = _ws_rows(body)
    classes = await db.classes.find({"school_id": user["school_id"]}, {"_id": 0}).to_list(2000)
    subjects = await db.subjects.find({"school_id": user["school_id"]}, {"_id": 0}).to_list(2000)
    teachers = await db.users.find(
        {"school_id": user["school_id"], "role": ROLE_TEACHER},
        {"_id": 0, "id": 1, "email": 1},
    ).to_list(2000)
    cmap = {c["name"]: c["id"] for c in classes}
    smap = {s["name"]: s["id"] for s in subjects}
    tmap = {t["email"]: t["id"] for t in teachers if t.get("email")}
    created, skipped = [], []
    for r in rows:
        cls = r.get("الفصل"); subj = r.get("المادة"); day = r.get("اليوم")
        period = r.get("الحصة"); temail = (r.get("بريد المعلم") or "").lower()
        if not (cls and subj and day and period):
            skipped.append({"row": r, "reason": "بيانات ناقصة"}); continue
        cid = cmap.get(cls)
        if not cid:
            skipped.append({"row": r, "reason": f"الفصل {cls} غير موجود"}); continue
        # auto-create subject if missing
        sid = smap.get(subj)
        if not sid:
            sid = str(uuid.uuid4())
            await db.subjects.insert_one({
                "id": sid, "school_id": user["school_id"], "name": subj,
                "code": subj[:6], "description": None, "created_at": now_iso(),
            })
            smap[subj] = sid
        try:
            period_int = int(float(period))
        except Exception:
            skipped.append({"row": r, "reason": "حصة غير رقمية"}); continue
        await db.schedule.insert_one({
            "id": str(uuid.uuid4()), "school_id": user["school_id"],
            "class_id": cid, "subject_id": sid, "day": day, "period": period_int,
            "teacher_id": tmap.get(temail), "start_time": None, "end_time": None,
            "created_at": now_iso(),
        })
        created.append({"class": cls, "subject": subj, "day": day, "period": period_int})
    return {"created_count": len(created), "skipped_count": len(skipped),
            "created": created, "skipped": skipped}

# --- Mount + CORS ---
app.include_router(api)
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_credentials=False,
    allow_methods=["*"], allow_headers=["*"],
)

# --- Startup ---
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index([("school_id", 1), ("role", 1)])
    await db.students.create_index("id", unique=True)
    await db.classes.create_index("id", unique=True)
    await db.subjects.create_index("id", unique=True)
    await db.schools.create_index("id", unique=True)
    await db.notifications.create_index([("recipient_user_id", 1), ("created_at", -1)])
    await db.transfers.create_index([("school_id", 1), ("status", 1)])
    await db.student_records.create_index([("school_id", 1), ("student_id", 1)])
    await db.news.create_index([("school_id", 1), ("created_at", -1)])

    demo_email = os.environ.get("ADMIN_EMAIL", "admin@school.com").lower()
    demo_pw = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    if not await db.users.find_one({"email": demo_email}):
        school_id = str(uuid.uuid4())
        code = gen_invite_code()
        await db.schools.insert_one({
            "id": school_id, "name": "مدرسة النموذج التجريبية",
            "address": "الرياض", "phone": "0500000000",
            "invite_code": code, "created_at": now_iso(),
        })
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "email": demo_email, "name": "المدير",
            "role": ROLE_ADMIN, "school_id": school_id,
            "password_hash": hash_password(demo_pw), "created_at": now_iso(),
        })
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "email": "teacher@school.com", "name": "أ. سامي",
            "role": ROLE_TEACHER, "school_id": school_id,
            "password_hash": hash_password("Teacher@123"), "created_at": now_iso(),
        })
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "email": "parent@school.com", "name": "أبو محمد",
            "role": ROLE_PARENT, "school_id": school_id,
            "password_hash": hash_password("Parent@123"), "created_at": now_iso(),
        })
        logger.info("Seeded demo school + accounts (admin/teacher/parent)")

@app.on_event("shutdown")
async def shutdown():
    client.close()
