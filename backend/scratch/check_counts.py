import sys
import os
sys.path.append(os.path.abspath('d:\\orynez\\backend'))

from app import create_app
from app.extensions import db
from app.models.room import Room
from app.models.resident import ResidentProfile

app = create_app()

with app.app_context():
    rooms = Room.query.count()
    residents = ResidentProfile.query.count()
    print(f"Total Rooms: {rooms}")
    print(f"Total Residents: {residents}")
