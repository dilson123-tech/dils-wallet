from decimal import Decimal

from sqlalchemy import Column, Integer, String, Numeric
from ..database import Base

class Account(Base):
    __tablename__ = "accounts"
    id = Column(Integer, primary_key=True, index=True)
    owner = Column(String(100))
    balance = Column(Numeric(14, 2), default=Decimal("0.00"))
