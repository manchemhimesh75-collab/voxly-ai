import os
import json
import re
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from httpx import HTTPError
from elevenlabs.core.api_error import ApiError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
import jwt
from jwt import InvalidTokenError
from pwdlib import PasswordHash

from database import Base, engine, SessionLocal
from elevenlabs_service import get_elevenlabs_signed_url
from models import (
    User,
    Business,
    AIAgent,
    Conversation,
    Customer,
    Lead,
    CustomerActivity
)

load_dotenv()

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")

JWT_SECRET = os.getenv("JWT_SECRET")

if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET is missing from the .env file")

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

password_hash = PasswordHash.recommended()
bearer_scheme = HTTPBearer()

Base.metadata.create_all(bind=engine)

# Migration: Add owner_id to businesses table
with engine.begin() as connection:
    columns = connection.exec_driver_sql(
        "PRAGMA table_info(businesses)"
    ).fetchall()

    column_names = [column[1] for column in columns]

    if "owner_id" not in column_names:
        connection.exec_driver_sql(
            """
            ALTER TABLE businesses
            ADD COLUMN owner_id INTEGER REFERENCES users(id)
            """
        )

    connection.exec_driver_sql(
        """
        CREATE INDEX IF NOT EXISTS idx_businesses_owner_id
        ON businesses(owner_id)
        """
    )

# Compatibility migration: existing users table used password_hash.
with engine.begin() as connection:
    user_columns = connection.exec_driver_sql(
        "PRAGMA table_info(users)"
    ).fetchall()
    user_column_names = [column[1] for column in user_columns]

    if "password_hash" in user_column_names and "hashed_password" in user_column_names:
        connection.exec_driver_sql(
            """
            CREATE TABLE users_new (
                id INTEGER PRIMARY KEY,
                email VARCHAR(255) NOT NULL,
                hashed_password VARCHAR(255) NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT 1,
                created_at VARCHAR(50)
            )
            """
        )
        connection.exec_driver_sql(
            """
            INSERT INTO users_new (id, email, hashed_password, is_active, created_at)
            SELECT
                id,
                email,
                COALESCE(hashed_password, password_hash, ''),
                COALESCE(is_active, 1),
                created_at
            FROM users
            """
        )
        connection.exec_driver_sql("DROP TABLE users")
        connection.exec_driver_sql("ALTER TABLE users_new RENAME TO users")
        connection.exec_driver_sql(
            "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users(email)"
        )

    elif "hashed_password" not in user_column_names:
        connection.exec_driver_sql(
            "ALTER TABLE users ADD COLUMN hashed_password VARCHAR(255)"
        )

        if "password_hash" in user_column_names:
            connection.exec_driver_sql(
                "UPDATE users SET hashed_password = password_hash "
                "WHERE hashed_password IS NULL"
            )

# Add new business profile columns to existing databases
with engine.begin() as connection:
    existing_columns = {
        row[1]
        for row in connection.exec_driver_sql(
            "PRAGMA table_info(businesses)"
        ).fetchall()
    }

    new_columns = {
        "email": "VARCHAR(150)",
        "website": "VARCHAR(255)",
        "address": "TEXT",
        "city": "VARCHAR(100)",
        "state": "VARCHAR(100)",
        "pincode": "VARCHAR(15)",
        "working_days": "VARCHAR(255)",
        "opening_time": "VARCHAR(20)",
        "closing_time": "VARCHAR(20)",
    }

    for column_name, column_type in new_columns.items():
        if column_name not in existing_columns:
            connection.exec_driver_sql(
                f"ALTER TABLE businesses ADD COLUMN {column_name} {column_type}"
            )

# Add requirement column to existing customers table
with engine.begin() as connection:
    existing_columns = {
        row[1]
        for row in connection.exec_driver_sql(
            "PRAGMA table_info(customers)"
        ).fetchall()
    }

    if "requirement" not in existing_columns:
        connection.exec_driver_sql(
            "ALTER TABLE customers ADD COLUMN requirement TEXT"
        )

    if "source" not in existing_columns:
        connection.exec_driver_sql(
            "ALTER TABLE customers ADD COLUMN source VARCHAR(50) DEFAULT 'manual'"
        )

app = FastAPI(title="Voxly AI Business Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_access_token(user_id: int):
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "exp": expires_at
    }

    return jwt.encode(
        payload,
        JWT_SECRET,
        algorithm=JWT_ALGORITHM
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db)
):
    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = int(payload.get("sub"))

    except (InvalidTokenError, TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token"
        )

    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="User account not found or inactive"
        )

    return user


def get_owned_business(
    business_id: int,
    current_user: User,
    db: Session
):
    business = db.query(Business).filter(
        Business.id == business_id,
        Business.owner_id == current_user.id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

    return business


@app.post("/auth/register")
def register_user(data: dict, db: Session = Depends(get_db)):
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if not email or "@" not in email:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid email address"
        )

    if len(password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 8 characters"
        )

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists"
        )

    user = User(
        email=email,
        hashed_password=password_hash.hash(password),
        is_active=True,
        created_at=datetime.now(timezone.utc).isoformat()
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists"
        )

    access_token = create_access_token(user.id)

    return {
        "message": "Account created successfully",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email
        }
    }


@app.post("/auth/login")
def login_user(data: dict, db: Session = Depends(get_db)):
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    user = db.query(User).filter(
        User.email == email
    ).first()

    if not user or not password_hash.verify(
        password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="This account is inactive"
        )

    access_token = create_access_token(user.id)

    return {
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email
        }
    }


@app.get("/auth/me")
def get_my_profile(
    current_user: User = Depends(get_current_user)
):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "is_active": current_user.is_active,
        "created_at": current_user.created_at
    }


@app.get("/")
def home():
    return {"message": "Voxly AI Backend is running!"}


@app.post("/business")
def create_business(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    name = str(data.get("business_name") or "").strip()

    if not name:
        raise HTTPException(400, "Business name is required")

    business = Business(
        business_name=name,
        owner_id=current_user.id,
        category=data.get("category"),
        description=data.get("description"),
        phone=data.get("phone"),
        email=data.get("email"),
        website=data.get("website"),
        address=data.get("address"),
        city=data.get("city"),
        state=data.get("state"),
        pincode=data.get("pincode"),
        working_days=data.get("working_days"),
        opening_time=data.get("opening_time"),
        closing_time=data.get("closing_time"),
        created_at=datetime.now(timezone.utc).isoformat()
    )

    db.add(business)
    db.flush()

    agent = AIAgent(
        business_id=business.id,
        language=data.get("language", "English"),
        personality=data.get("personality", "Friendly"),
        voice_style=data.get("voice_style", "Natural"),
        inbound_enabled=data.get("inbound_enabled", True),
        outbound_enabled=data.get("outbound_enabled", False),
        instructions=data.get("instructions", "")
    )

    db.add(agent)
    db.commit()
    db.refresh(business)

    return {
        "message": "Business and AI agent created successfully",
        "business_id": business.id,
        "business_name": business.business_name
    }


@app.get("/businesses")
def get_businesses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    businesses = db.query(Business).filter(
        Business.owner_id == current_user.id
    ).all()

    return [
        {
            "id": b.id,
            "business_name": b.business_name,
            "category": b.category,
            "description": b.description,
            "phone": b.phone,
            "email": b.email,
            "website": b.website,
            "address": b.address,
            "city": b.city,
            "state": b.state,
            "pincode": b.pincode,
            "working_days": b.working_days,
            "opening_time": b.opening_time,
            "closing_time": b.closing_time,
            "agent": {
                "language": b.agent.language,
                "personality": b.agent.personality,
                "inbound_enabled": b.agent.inbound_enabled,
                "outbound_enabled": b.agent.outbound_enabled
            } if b.agent else None
        }
        for b in businesses
    ]


@app.put("/business/{business_id}")
def update_business(
    business_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    business = get_owned_business(
        business_id,
        current_user,
        db
    )

    allowed_fields = [
        "business_name",
        "category",
        "description",
        "phone",
        "email",
        "website",
        "address",
        "city",
        "state",
        "pincode",
        "working_days",
        "opening_time",
        "closing_time"
    ]

    for field in allowed_fields:
        if field in data:
            value = data[field]

            if field == "business_name":
                value = value.strip() if isinstance(value, str) else ""

                if not value:
                    raise HTTPException(
                        400,
                        "Business name cannot be empty"
                    )

            setattr(business, field, value)

    db.commit()
    db.refresh(business)

    return {
        "message": "Business profile updated successfully",
        "business_id": business.id
    }


@app.delete("/business/{business_id}")
def delete_business(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(
        business_id,
        current_user,
        db
    )

    raise HTTPException(
        status_code=409,
        detail="Business deletion is temporarily disabled to protect associated records."
    )


def build_business_context(business):
    details = []

    fields = {
        "Business name": business.business_name,
        "Business category": business.category,
        "Description": business.description,
        "Phone number": business.phone,
        "Email": business.email,
        "Website": business.website,
        "Street address": business.address,
        "City": business.city,
        "State": business.state,
        "PIN code": business.pincode,
        "Working days": business.working_days,
        "Opening time": business.opening_time,
        "Closing time": business.closing_time,
    }

    for label, value in fields.items():
        if value and str(value).strip():
            details.append(f"{label}: {value}")

    context = "\n".join(details)

    return f"""
BUSINESS KNOWLEDGE

{context}

IMPORTANT RESPONSE RULES

1. Answer business questions using only the information provided above.
2. Never invent prices, services, addresses, timings, or contact details.
3. If information is unavailable, politely tell the customer that you
   do not have that information and suggest contacting the business.
4. Do not claim that an appointment or order is confirmed unless
   the booking or order system confirms it.
5. Keep responses friendly, concise, and professional.
6. Only use information belonging to this business.
""".strip()


def log_customer_activity(
    db,
    business_id,
    customer_id,
    customer_name,
    activity_type,
    description
):
    activity = CustomerActivity(
        business_id=business_id,
        customer_id=customer_id,
        customer_name=customer_name,
        activity_type=activity_type,
        description=description,
        created_at=datetime.now(timezone.utc).isoformat()
    )

    db.add(activity)


def normalize_phone(phone):
    digits = "".join(
        character for character in str(phone or "")
        if character.isdigit()
    )

    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]

    return digits


def find_duplicate_customer(
    db,
    business_id,
    phone,
    exclude_customer_id=None
):
    normalized_phone = normalize_phone(phone)

    customers = db.query(Customer).filter(
        Customer.business_id == business_id
    ).all()

    for customer in customers:
        if exclude_customer_id and customer.id == exclude_customer_id:
            continue

        if normalize_phone(customer.phone) == normalized_phone:
            return customer

    return None


@app.put("/business/{business_id}/agent")
def update_agent(
    business_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    business = get_owned_business(business_id, current_user, db)

    agent = business.agent

    if not agent:
        raise HTTPException(status_code=404, detail="AI Agent not found")

    allowed_fields = [
        "language",
        "personality",
        "voice_style",
        "inbound_enabled",
        "outbound_enabled",
        "instructions",
    ]

    for field in allowed_fields:
        if field in data:
            setattr(agent, field, data[field])

    db.commit()
    db.refresh(agent)

    return {
        "message": "AI Agent settings saved successfully",
        "business_id": business_id
    }


@app.get("/business/{business_id}/agent")
def get_agent_settings(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    business = get_owned_business(business_id, current_user, db)

    agent = business.agent

    if not agent:
        raise HTTPException(
            status_code=404,
            detail="AI Agent not found"
        )

    return {
        "language": agent.language,
        "personality": agent.personality,
        "voice_style": agent.voice_style,
        "inbound_enabled": agent.inbound_enabled,
        "outbound_enabled": agent.outbound_enabled,
        "instructions": agent.instructions or "",
        "business_context": build_business_context(business)
    }


@app.get("/business/{business_id}/elevenlabs/signed-url")
def get_signed_url(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    business = get_owned_business(
        business_id,
        current_user,
        db
    )

    agent = business.agent

    if not agent:
        raise HTTPException(
            status_code=404,
            detail="AI Agent not found"
        )

    if not agent.inbound_enabled:
        raise HTTPException(
            status_code=403,
            detail="Inbound voice agent is disabled"
        )

    try:
        signed_url = get_elevenlabs_signed_url()

        return {
            "signed_url": signed_url,
            "voice_id": os.getenv("ELEVENLABS_VOICE_ID"),
            "business_id": business_id
        }

    except (RuntimeError, ApiError, HTTPError):
        raise HTTPException(
            status_code=502,
            detail="Unable to connect to ElevenLabs"
        )


@app.post("/business/{business_id}/conversations")
def save_conversation(
    business_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    transcript = data.get("transcript", [])

    if not isinstance(transcript, list):
        raise HTTPException(
            status_code=400,
            detail="Transcript must be a list"
        )

    conversation = Conversation(
        business_id=business_id,
        transcript=json.dumps(transcript),
        started_at=data.get("started_at") or datetime.now(timezone.utc).isoformat(),
        ended_at=datetime.now(timezone.utc).isoformat(),
        status="completed"
    )

    db.add(conversation)
    db.commit()
    db.refresh(conversation)

    return {
        "message": "Conversation saved successfully",
        "conversation_id": conversation.id,
        "business_id": business_id
    }


@app.get("/business/{business_id}/conversations")
def get_conversations(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    conversations = db.query(Conversation).filter(
        Conversation.business_id == business_id
    ).order_by(Conversation.id.desc()).all()

    return [
        {
            "id": conversation.id,
            "business_id": conversation.business_id,
            "transcript": json.loads(conversation.transcript),
            "started_at": conversation.started_at,
            "ended_at": conversation.ended_at,
            "status": conversation.status
        }
        for conversation in conversations
    ]


@app.post("/business/{business_id}/customers")
def create_customer(
    business_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    name = data.get("name")
    phone = data.get("phone")

    if not name or not str(name).strip() or not phone:
        raise HTTPException(
            status_code=400,
            detail="Customer name and phone are required"
        )

    normalized_phone = normalize_phone(phone)

    if len(normalized_phone) != 10:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid 10-digit Indian phone number"
        )

    duplicate = find_duplicate_customer(
        db,
        business_id,
        phone
    )

    if duplicate:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "A customer with this phone number already exists.",
                "customer_id": duplicate.id
            }
        )

    customer = Customer(
        business_id=business_id,
        name=name.strip(),
        phone=phone,
        email=data.get("email"),
        requirement=data.get("requirement"),
        source=data.get("source", "manual"),
        created_at=datetime.now(timezone.utc).isoformat()
    )

    try:
        db.add(customer)
        db.flush()

        log_customer_activity(
            db,
            business_id,
            customer.id,
            customer.name,
            "created",
            "Customer was added manually."
        )

        db.commit()
        db.refresh(customer)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create customer"
        )

    return {
        "message": "Customer created successfully",
        "customer_id": customer.id,
        "business_id": business_id
    }


@app.post("/business/{business_id}/leads/{lead_id}/convert")
def convert_lead_to_customer(
    business_id: int,
    lead_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    lead = db.query(Lead).filter(
        Lead.id == lead_id,
        Lead.business_id == business_id
    ).first()

    if not lead:
        raise HTTPException(
            status_code=404,
            detail="Lead not found"
        )

    if lead.status == "converted":
        raise HTTPException(
            status_code=400,
            detail="Lead is already converted"
        )

    normalized_phone = normalize_phone(lead.phone)

    if len(normalized_phone) != 10:
        raise HTTPException(
            status_code=400,
            detail="Lead does not have a valid 10-digit Indian phone number"
        )

    duplicate = find_duplicate_customer(
        db,
        business_id,
        lead.phone
    )

    if duplicate:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "A customer with this phone number already exists.",
                "customer_id": duplicate.id
            }
        )

    customer = Customer(
        business_id=business_id,
        name=lead.name,
        phone=lead.phone,
        email=lead.email,
        requirement=lead.requirement,
        source=lead.source or "voice_call",
        created_at=datetime.now(timezone.utc).isoformat()
    )

    db.add(customer)
    db.flush()

    log_customer_activity(
        db,
        business_id,
        customer.id,
        customer.name,
        "converted",
        f"Customer was created by converting Lead #{lead.id}."
    )

    lead.status = "converted"

    try:
        db.commit()
        db.refresh(customer)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to convert lead into customer"
        )

    return {
        "message": "Lead successfully converted into customer",
        "lead_id": lead.id,
        "customer_id": customer.id,
        "business_id": business_id
    }


@app.get("/business/{business_id}/customers")
def get_customers(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    customers = db.query(Customer).filter(
        Customer.business_id == business_id
    ).order_by(Customer.id.desc()).all()

    return [
        {
            "id": customer.id,
            "business_id": customer.business_id,
            "name": customer.name,
            "phone": customer.phone,
            "email": customer.email,
            "requirement": customer.requirement,
            "source": customer.source or "manual",
            "created_at": customer.created_at
        }
        for customer in customers
    ]


@app.delete("/business/{business_id}/customers/{customer_id}")
def delete_customer(
    business_id: int,
    customer_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.business_id == business_id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    log_customer_activity(
        db,
        business_id,
        customer.id,
        customer.name,
        "deleted",
        "Customer was deleted from the customer directory."
    )

    db.delete(customer)
    db.commit()

    return {
        "message": "Customer deleted successfully",
        "customer_id": customer_id
    }


@app.put("/business/{business_id}/customers/{customer_id}")
def update_customer(
    business_id: int,
    customer_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.business_id == business_id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    name = data.get("name")
    phone = data.get("phone")

    if not name or not phone:
        raise HTTPException(
            status_code=400,
            detail="Customer name and phone are required"
        )

    normalized_phone = normalize_phone(phone)

    if len(normalized_phone) != 10:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid 10-digit Indian phone number"
        )

    duplicate = find_duplicate_customer(
        db,
        business_id,
        phone,
        exclude_customer_id=customer.id
    )

    if duplicate:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "Another customer with this phone number already exists.",
                "customer_id": duplicate.id
            }
        )

    customer.name = name
    customer.phone = phone
    customer.email = data.get("email")

    log_customer_activity(
        db,
        business_id,
        customer.id,
        customer.name,
        "updated",
        "Customer details were updated."
    )

    db.commit()
    db.refresh(customer)

    return {
        "message": "Customer updated successfully",
        "customer_id": customer.id,
        "business_id": business_id,
        "name": customer.name,
        "phone": customer.phone,
        "email": customer.email
    }


@app.get("/business/{business_id}/customers/{customer_id}/activities")
def get_customer_activities(
    business_id: int,
    customer_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    activities = db.query(CustomerActivity).filter(
        CustomerActivity.business_id == business_id,
        CustomerActivity.customer_id == customer_id
    ).order_by(
        CustomerActivity.id.desc()
    ).all()

    return [
        {
            "id": activity.id,
            "business_id": activity.business_id,
            "customer_id": activity.customer_id,
            "customer_name": activity.customer_name,
            "activity_type": activity.activity_type,
            "description": activity.description,
            "created_at": activity.created_at
        }
        for activity in activities
    ]


@app.post("/business/{business_id}/leads")
def create_lead(
    business_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    name = data.get("name")
    phone = data.get("phone")

    if not name or not phone:
        raise HTTPException(
            status_code=400,
            detail="Lead name and phone are required"
        )

    normalized_phone = re.sub(r"\D", "", phone)
    if normalized_phone.startswith("91") and len(normalized_phone) == 12:
        normalized_phone = normalized_phone[2:]

    if len(normalized_phone) != 10 or normalized_phone[0] not in "6789":
        raise HTTPException(
            status_code=400,
            detail="Please provide a valid Indian mobile number"
        )

    existing_leads = db.query(Lead).filter(
        Lead.business_id == business_id
    ).all()

    for existing_lead in existing_leads:
        existing_phone = re.sub(r"\D", "", existing_lead.phone)
        if existing_phone.startswith("91") and len(existing_phone) == 12:
            existing_phone = existing_phone[2:]

        if existing_phone == normalized_phone:
            return {
                "message": "Lead already exists",
                "lead_id": existing_lead.id,
                "business_id": business_id,
                "duplicate": True
            }

    lead = Lead(
        business_id=business_id,
        name=name,
        phone=normalized_phone,
        email=data.get("email"),
        requirement=data.get("requirement"),
        status="new",
        source=data.get("source", "manual"),
        created_at=datetime.now(timezone.utc).isoformat()
    )

    db.add(lead)
    db.commit()
    db.refresh(lead)

    return {
        "message": "Lead created successfully",
        "lead_id": lead.id,
        "business_id": business_id,
        "duplicate": False
    }


@app.get("/business/{business_id}/leads")
def get_leads(
    business_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    leads = db.query(Lead).filter(
        Lead.business_id == business_id
    ).order_by(Lead.id.desc()).all()

    return [
        {
            "id": lead.id,
            "business_id": lead.business_id,
            "name": lead.name,
            "phone": lead.phone,
            "email": lead.email,
            "requirement": lead.requirement,
            "status": lead.status,
            "source": lead.source,
            "created_at": lead.created_at
        }
        for lead in leads
    ]


@app.put("/business/{business_id}/leads/{lead_id}")
def update_lead(
    business_id: int,
    lead_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    get_owned_business(business_id, current_user, db)

    lead = db.query(Lead).filter(
        Lead.id == lead_id,
        Lead.business_id == business_id
    ).first()

    if not lead:
        raise HTTPException(
            status_code=404,
            detail="Lead not found"
        )

    # A converted lead cannot be changed again.
    if lead.status == "converted":
        raise HTTPException(
            status_code=400,
            detail="Converted leads cannot be modified."
        )

    allowed_statuses = [
        "new",
        "contacted",
        "lost"
    ]

    status = data.get("status")

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid lead status. Use the conversion endpoint to convert a lead."
        )

    lead.status = status

    db.commit()
    db.refresh(lead)

    return {
        "message": "Lead status updated successfully",
        "lead_id": lead.id,
        "status": lead.status
    }