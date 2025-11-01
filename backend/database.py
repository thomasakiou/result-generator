"""
Database configuration for FastAPI with SQLAlchemy and PostgreSQL
"""
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from config import config
import os

# Get configuration
env = os.environ.get('APP_ENV', 'development')
app_config = config[env]

# Create SQLAlchemy engine
engine = create_engine(
    app_config.DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=300,
    echo=app_config.DEBUG  # Enable SQL logging in debug mode
)

# Create SessionLocal class
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Create Base class
Base = declarative_base()

# Dependency to get database session
def get_db_session() -> Session:
    """Get database session for dependency injection"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_database():
    """Initialize database tables"""
    # Import models to register them
    from models_and_processors.models import School, Student, Subject, Result, Score
    
    # Create all tables
    Base.metadata.create_all(bind=engine)