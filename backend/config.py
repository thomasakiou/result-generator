import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    """Base configuration for FastAPI."""
    # File upload settings
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB max file size
    UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'uploads')
    SIGNATURES_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'signatures')
    LOGOS_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'logos')
    PASSPORTS_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'passports')
    
    # CORS settings - Allow common development origins
    CORS_ORIGINS = [
        'http://localhost:3000', 
        'http://127.0.0.1:3000', 
        'http://localhost:8080',
        'http://127.0.0.1:8080',
        'http://localhost:5500',  # Live Server default port
        'http://127.0.0.1:5500',
        'file://',  # Allow file:// protocol for local HTML files
        '*'  # Allow all origins for development (remove in production)
    ]

class DevelopmentConfig(Config):
    """Development configuration."""
    DEBUG = True
    DATABASE_URL = os.environ.get('DATABASE_URL') or \
        'postgresql://postgres:ebimobowei81@localhost:5432/result_generator_db'

class ProductionConfig(Config):
    """Production configuration."""
    DEBUG = False
    DATABASE_URL = os.environ.get('DATABASE_URL') or \
        'postgresql://postgres:ebimobowei81@localhost:5432/result_generator_db'
    if DATABASE_URL and DATABASE_URL.startswith('postgres://'):
        DATABASE_URL = DATABASE_URL.replace('postgres://', 'postgresql://', 1)

class TestingConfig(Config):
    """Testing configuration."""
    TESTING = True
    DATABASE_URL = os.environ.get('TEST_DATABASE_URL') or \
        'postgresql://postgres:ebimobowei81@localhost:5432/result_generator_db'

config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig
}