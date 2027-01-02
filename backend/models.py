
from sqlalchemy import Column, Integer, String, Text, Boolean, ForeignKey
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(String(50))

    businesses = relationship("Business", back_populates="owner")


class Business(Base):
    __tablename__ = "businesses"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    business_name = Column(String(150), nullable=False)
    category = Column(String(100))
    description = Column(Text)
    phone = Column(String(30))

    # Contact information
    email = Column(String(150))
    website = Column(String(255))

    # Business address
    address = Column(Text)
    city = Column(String(100))
    state = Column(String(100))
    pincode = Column(String(15))

    # Working hours
    working_days = Column(String(255))
    opening_time = Column(String(20))
    closing_time = Column(String(20))

    created_at = Column(String(50))

    owner = relationship("User", back_populates="businesses")

    agent = relationship(
        "AIAgent",
        back_populates="business",
        uselist=False,
        cascade="all, delete-orphan"
    )


class AIAgent(Base):
    __tablename__ = "ai_agents"

    id = Column(Integer, primary_key=True, index=True)

    business_id = Column(
        Integer,
        ForeignKey("businesses.id"),
        unique=True,
        nullable=False
    )

    language = Column(String(100), default="English")
    personality = Column(String(100), default="Friendly")
    voice_style = Column(String(100), default="Natural")

    inbound_enabled = Column(Boolean, default=True)
    outbound_enabled = Column(Boolean, default=False)

    instructions = Column(Text)

    business = relationship("Business", back_populates="agent")


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)

    business_id = Column(
        Integer,
        ForeignKey("businesses.id"),
        nullable=False
    )

    transcript = Column(Text, default="[]")
    started_at = Column(String(50))
    ended_at = Column(String(50))
    status = Column(String(30), default="completed")


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)

    business_id = Column(
        Integer,
        ForeignKey("businesses.id"),
        nullable=False
    )

    name = Column(String(150), nullable=False)
    phone = Column(String(20), nullable=False)
    email = Column(String(150), nullable=True)
    requirement = Column(Text, nullable=True)
    source = Column(String(50), default="manual")
    created_at = Column(String(50))


class CustomerActivity(Base):
    __tablename__ = "customer_activities"

    id = Column(Integer, primary_key=True, index=True)

    business_id = Column(
        Integer,
        ForeignKey("businesses.id"),
        nullable=False,
        index=True
    )

    customer_id = Column(Integer, nullable=False, index=True)

    customer_name = Column(String(150), nullable=False)

    activity_type = Column(String(50), nullable=False)

    description = Column(Text, nullable=False)

    created_at = Column(String(50), nullable=False)


class Lead(Base):
    __tablename__ = "leads"

    id = Column(Integer, primary_key=True, index=True)

    business_id = Column(
        Integer,
        ForeignKey("businesses.id"),
        nullable=False
    )

    name = Column(String(150), nullable=False)
    phone = Column(String(20), nullable=False)
    email = Column(String(150), nullable=True)
    requirement = Column(Text, nullable=True)

    status = Column(String(30), default="new")
    source = Column(String(50), default="voice_call")

    created_at = Column(String(50))
