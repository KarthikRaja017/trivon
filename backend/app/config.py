import os
from datetime import timedelta

class Config:
    """Base Configuration class reading parameters from env variables."""
    SECRET_KEY = os.getenv("SECRET_KEY", "fallback-secret-key-1298371")
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "sqlite:///trivon.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # JWT Configuration
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "fallback-jwt-secret-key-1298371")
    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"
    
    # Token expiration defaults (read from env or fallback)
    jwt_access_expiry = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES", 3600))
    jwt_refresh_expiry = int(os.getenv("JWT_REFRESH_TOKEN_EXPIRES", 2592000))
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(seconds=jwt_access_expiry)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(seconds=jwt_refresh_expiry)

class DevelopmentConfig(Config):
    """Development settings."""
    DEBUG = True
    SQLALCHEMY_ECHO = True

class ProductionConfig(Config):
    """Production settings. Fails fast if secrets are not set via env."""
    DEBUG = False
    SQLALCHEMY_ECHO = False

    def __init__(self):
        missing = [k for k in ("SECRET_KEY", "JWT_SECRET_KEY") if not os.getenv(k)]
        if missing:
            raise RuntimeError(
                f"Production requires env vars: {', '.join(missing)} (see backend/.env.example)"
            )

class TestingConfig(Config):
    """Unit testing settings using standard in-memory SQLite."""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ECHO = False

config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig
}
