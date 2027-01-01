import os
import json
import re
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from httpx import HTTPError
from elevenlabs.core.api_error import ApiError
from sqlalchemy.orm import Session

from database import Base, engine, SessionLocal
from elevenlabs_service import get_elevenlabs_signed_url
from models import Business, AIAgent, Conversation, Customer, Lead

load_dotenv()

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")

Base.metadata.create_all(bind=engine)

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


@app.get("/")
def home():
    return {"message": "Voxly AI Backend is running!"}


@app.post("/business")
def create_business(data: dict, db: Session = Depends(get_db)):
    name = data.get("business_name", "").strip()

    if not name:
        raise HTTPException(400, "Business name is required")

    business = Business(
        business_name=name,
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
    db.commit()
    db.refresh(business)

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

    return {
        "message": "Business and AI agent created successfully",
        "business_id": business.id,
        "business_name": business.business_name
    }


@app.get("/businesses")
def get_businesses(db: Session = Depends(get_db)):
    businesses = db.query(Business).all()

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
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(404, "Business not found")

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
        "business_id": business.id,
        "business_name": business.business_name
    }
@app.delete("/business/{business_id}")
def delete_business(business_id: int, db: Session = Depends(get_db)):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    db.delete(business)
    db.commit()

    return {
        "message": "Business deleted successfully",
        "business_id": business_id
    }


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


@app.put("/business/{business_id}/agent")
def update_agent(business_id: int, data: dict, db: Session = Depends(get_db)):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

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
def get_agent_settings(business_id: int, db: Session = Depends(get_db)):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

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


@app.get("/elevenlabs/signed-url")
def get_signed_url():
    try:
        signed_url = get_elevenlabs_signed_url()
        return {
            "signed_url": signed_url,
            "voice_id": os.getenv("ELEVENLABS_VOICE_ID")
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
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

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
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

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
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

    name = data.get("name")
    phone = data.get("phone")

    if not name or not phone:
        raise HTTPException(
            status_code=400,
            detail="Customer name and phone are required"
        )

    customer = Customer(
        business_id=business_id,
        name=name,
        phone=phone,
        email=data.get("email"),
        created_at=datetime.now(timezone.utc).isoformat()
    )

    db.add(customer)
    db.commit()
    db.refresh(customer)

    return {
        "message": "Customer created successfully",
        "customer_id": customer.id,
        "business_id": business_id
    }


@app.post("/business/{business_id}/leads/{lead_id}/convert")
def convert_lead_to_customer(
    business_id: int,
    lead_id: int,
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(404, "Business not found")

    lead = db.query(Lead).filter(
        Lead.id == lead_id,
        Lead.business_id == business_id
    ).first()

    if not lead:
        raise HTTPException(404, "Lead not found")

    if lead.status == "converted":
        raise HTTPException(400, "Lead is already converted")

    def normalize_phone(phone):
        digits = "".join(
            character for character in str(phone)
            if character.isdigit()
        )

        if len(digits) == 12 and digits.startswith("91"):
            digits = digits[2:]

        return digits

    lead_phone = normalize_phone(lead.phone)

    existing_customers = db.query(Customer).filter(
        Customer.business_id == business_id
    ).all()

    for customer in existing_customers:
        if normalize_phone(customer.phone) == lead_phone:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": "A customer with this phone number already exists.",
                    "customer_id": customer.id
                }
            )

    customer = Customer(
        business_id=business_id,
        name=lead.name,
        phone=lead.phone,
        email=lead.email,
        requirement=lead.requirement,
        created_at=datetime.now(timezone.utc).isoformat()
    )

    try:
        db.add(customer)

        lead.status = "converted"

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
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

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
            "created_at": customer.created_at
        }
        for customer in customers
    ]


@app.delete("/business/{business_id}/customers/{customer_id}")
def delete_customer(
    business_id: int,
    customer_id: int,
    db: Session = Depends(get_db)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.business_id == business_id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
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
    db: Session = Depends(get_db)
):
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

    customer.name = name
    customer.phone = phone
    customer.email = data.get("email")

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


@app.post("/business/{business_id}/leads")
def create_lead(
    business_id: int,
    data: dict,
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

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
    db: Session = Depends(get_db)
):
    business = db.query(Business).filter(
        Business.id == business_id
    ).first()

    if not business:
        raise HTTPException(
            status_code=404,
            detail="Business not found"
        )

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
    db: Session = Depends(get_db)
):
    lead = db.query(Lead).filter(
        Lead.id == lead_id,
        Lead.business_id == business_id
    ).first()

    if not lead:
        raise HTTPException(
            status_code=404,
            detail="Lead not found"
        )

    allowed_statuses = [
        "new",
        "contacted",
        "converted",
        "lost"
    ]

    status = data.get("status")

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid lead status"
        )

    lead.status = status

    db.commit()
    db.refresh(lead)

    return {
        "message": "Lead status updated successfully",
        "lead_id": lead.id,
        "status": lead.status
    }