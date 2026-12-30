import os
import json
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from httpx import HTTPError
from elevenlabs.core.api_error import ApiError
from sqlalchemy.orm import Session

from database import Base, engine, SessionLocal
from elevenlabs_service import get_elevenlabs_signed_url
from models import Business, AIAgent, Conversation, Customer

load_dotenv()

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")

Base.metadata.create_all(bind=engine)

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
            "phone": b.phone,
            "agent": {
                "language": b.agent.language,
                "personality": b.agent.personality,
                "inbound_enabled": b.agent.inbound_enabled,
                "outbound_enabled": b.agent.outbound_enabled
            } if b.agent else None
        }
        for b in businesses
    ]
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
        raise HTTPException(status_code=404, detail="Business not found")

    agent = business.agent

    if not agent:
        raise HTTPException(status_code=404, detail="AI Agent not found")

    return {
        "language": agent.language,
        "personality": agent.personality,
        "voice_style": agent.voice_style,
        "inbound_enabled": agent.inbound_enabled,
        "outbound_enabled": agent.outbound_enabled,
        "instructions": agent.instructions or ""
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