import os
from datetime import timedelta


def _database_uri():
    """DATABASE_URL from env, normalised for SQLAlchemy.

    Supabase/Render hand out ``postgresql://`` (older strings use
    ``postgres://``, which SQLAlchemy 2 rejects), so rewrite the scheme.
    """
    uri = os.getenv("DATABASE_URL", "sqlite:///trivon.db").strip()
    if uri.startswith("postgres://"):
        uri = "postgresql://" + uri[len("postgres://"):]
    # Driver installed is psycopg2-binary; normalise any psycopg (v3)
    # or bare postgresql scheme to psycopg2 so startup never depends
    # on which dialect the dashboard value happened to use.
    if uri.startswith("postgresql+psycopg://"):
        uri = "postgresql+psycopg2://" + uri[len("postgresql+psycopg://"):]
    elif uri.startswith("postgresql://"):
        uri = "postgresql+psycopg2://" + uri[len("postgresql://"):]
    return uri


class Config:
    """Base Configuration class reading parameters from env variables."""
    SECRET_KEY = os.getenv("SECRET_KEY", "fallback-secret-key-1298371")
    SQLALCHEMY_DATABASE_URI = _database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    # Survive Render free-tier sleep + Supabase pooler idle disconnects:
    # test pooled connections before use and recycle them periodically.
    # (Postgres only — SQLite pools reject these options.)
    SQLALCHEMY_ENGINE_OPTIONS = (
        {"pool_pre_ping": True, "pool_recycle": 300}
        if SQLALCHEMY_DATABASE_URI.startswith("postgresql")
        else {}
    )
    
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
        # DATABASE_URL is required too: without it production would
        # silently fall back to an ephemeral local SQLite file.
        missing = [k for k in ("SECRET_KEY", "JWT_SECRET_KEY", "DATABASE_URL")
                   if not os.getenv(k)]
        if missing:
            raise RuntimeError(
                f"Production requires env vars: {', '.join(missing)} (see backend/.env.example)"
            )

class TestingConfig(Config):
    """Unit testing settings using standard in-memory SQLite."""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}
    SQLALCHEMY_ECHO = False

config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig
}
