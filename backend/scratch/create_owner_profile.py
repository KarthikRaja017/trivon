import sys
import os
sys.path.insert(0, r"d:\orynez\backend")

from app import create_app
from app.extensions import db

app = create_app()
with app.app_context():
    print("Creating new tables...")
    db.create_all()
    print("Done!")
