import sys
import os
sys.path.insert(0, r"d:\orynez\backend")

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty

app = create_app()
with app.app_context():
    owners = User.query.filter_by(role='owner', deleted_at=None).all()
    for o in owners:
        print(o.name, o.email)
        pg_count = PGProperty.query.filter_by(owner_id=o.id, deleted_at=None).count()
        print("PG Count:", pg_count)
