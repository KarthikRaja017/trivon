import sys
import os
sys.path.append(os.path.abspath('d:\\orynez\\backend'))

from app import create_app
from app.extensions import db
from app.models.pg_property import PGProperty

app = create_app()

with app.app_context():
    # Let's see the first few PGs
    pgs = PGProperty.query.all()
    print("PGs:")
    for p in pgs:
        print(f"Name: {p.name}, Owner: {p.owner_id}, ID: {p.id}")
