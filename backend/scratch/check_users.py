import sys
import os
sys.path.append(os.path.abspath('d:\\orynez\\backend'))

from app import create_app
from app.extensions import db
from app.models.user import User

app = create_app()

with app.app_context():
    # Let's see the first few users
    users = User.query.all()
    for u in users:
        print(f"User: {u.name}, Role: {u.role}, PG_ID: {u.pg_id}, ID: {u.id}")
