
from datetime import datetime, timezone

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from database import Base, engine, SessionLocal
from models import Business, AIAgent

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
