"""Bed-integrity helpers shared by residents + rooms modules.

Canonical resident statuses stay legacy (`notice_period`, `checked_out`);
the UI displays them as on-notice / vacated. A bed is held by any resident
profile in the room whose status is not `checked_out` and not soft-deleted.
`Room.occupied_beds` is always re-derived from profiles via `sync_room`.
"""
import datetime

from app.extensions import db
from app.models.resident import ResidentProfile
from app.models.document import ResidentDocument

ACTIVE_STATUSES = ("active", "notice_period", "on_leave")


def bed_labels(room):
    """Canonical bed labels for a room: A, B, C… (numbers past 26 beds)."""
    n = max(int(room.total_beds or 0), 0)
    if n <= 26:
        return [chr(ord("A") + i) for i in range(n)]
    return [str(i + 1) for i in range(n)]


def norm_bed(bed):
    return str(bed or "").strip().upper()


def room_residents(room):
    return (ResidentProfile.query
            .filter(ResidentProfile.room_id == room.id,
                    ResidentProfile.deleted_at.is_(None),
                    ResidentProfile.status != "checked_out")
            .all())


def bed_occupant(room, bed, exclude_profile_id=None):
    bed = norm_bed(bed)
    for prof in room_residents(room):
        if exclude_profile_id and prof.id == exclude_profile_id:
            continue
        if norm_bed(prof.bed_number) == bed:
            return prof
    return None


def maintenance_beds(room):
    return [norm_bed(b) for b in (room.maintenance_beds or [])]


def check_bed_available(room, bed, exclude_profile_id=None):
    """Return (ok, message). Double-allotment / maintenance / full => not ok."""
    bed = norm_bed(bed)
    if not bed:
        return False, "Bed number is required"
    if room.status == "maintenance":
        return False, f"Room {room.room_number} is under maintenance and cannot be allotted"
    if bed in maintenance_beds(room):
        return False, f"Bed {bed} in room {room.room_number} is under maintenance"
    occupant = bed_occupant(room, bed, exclude_profile_id)
    if occupant:
        name = occupant.user.name if occupant.user else "another resident"
        return False, f"Bed {bed} in room {room.room_number} is already allotted to {name}"
    others = [p for p in room_residents(room) if p.id != exclude_profile_id]
    if len(others) >= int(room.total_beds or 0):
        return False, f"Room {room.room_number} is fully occupied ({room.total_beds} beds)"
    return True, ""


def sync_room(room):
    """Re-derive occupied_beds + status from resident profiles. No commit."""
    if room is None:
        return None
    occupied = len(room_residents(room))
    room.occupied_beds = occupied
    if room.status not in ("maintenance", "reserved"):
        room.status = "fully_occupied" if occupied >= int(room.total_beds or 0) and room.total_beds else "available"
    db.session.add(room)
    return room


def bed_map_for_room(room):
    """Visual bed map: one chip per bed with state + resident summary."""
    residents = room_residents(room)
    by_bed = {norm_bed(p.bed_number): p for p in residents}
    maint = set(maintenance_beds(room))
    labels = bed_labels(room)
    for label in list(by_bed) + list(maint):  # keep legacy/non-canonical labels visible
        if label and label not in labels:
            labels.append(label)
    beds = []
    for label in labels:
        prof = by_bed.get(label)
        if prof:
            state = "on_notice" if prof.status == "notice_period" else "occupied"
            beds.append({
                "bed_number": label, "state": state,
                "resident_id": prof.id, "resident_user_id": prof.user_id,
                "resident_name": prof.user.name if prof.user else None,
                "resident_status": prof.status,
                "notice_date": prof.notice_date.isoformat() if prof.notice_date else None,
                "expected_vacate_date": prof.expected_vacate_date.isoformat() if prof.expected_vacate_date else None,
            })
        elif label in maint or room.status == "maintenance":
            beds.append({"bed_number": label, "state": "maintenance", "resident_id": None, "resident_name": None})
        else:
            beds.append({"bed_number": label, "state": "vacant", "resident_id": None, "resident_name": None})
    vacant = [b["bed_number"] for b in beds if b["state"] == "vacant"]
    return beds, vacant


def room_dict(room, with_beds=False):
    data = room.to_dict()
    data["maintenance_beds"] = maintenance_beds(room)
    beds, vacant = bed_map_for_room(room)
    data["vacant_beds"] = vacant
    data["vacant_bed_count"] = len(vacant)
    if with_beds:
        data["beds"] = beds
    return data


def derive_kyc_status(profile):
    docs = profile.documents.all() if hasattr(profile.documents, "all") else list(profile.documents)
    id_docs = [d for d in docs if d.document_type == "id_proof"] or docs
    if any(getattr(d, "verification_status", None) == "verified" or d.is_verified for d in id_docs):
        return "verified"
    if id_docs and all(getattr(d, "verification_status", "pending") == "rejected" for d in id_docs):
        return "rejected"
    return "pending"


def sync_kyc(profile):
    profile.kyc_status = derive_kyc_status(profile)
    db.session.add(profile)
    return profile.kyc_status


def outstanding_dues(profile):
    """Unpaid invoice balance (total - payments) + uninvoiced other charges."""
    from app.models.financials import RentInvoice, RentPayment, OtherCharge
    invoices = (RentInvoice.query
                .filter(RentInvoice.resident_id == profile.id,
                        RentInvoice.deleted_at.is_(None),
                        RentInvoice.status.in_(["sent", "overdue", "partially_paid", "draft"]))
                .all())
    total = 0.0
    detail = []
    for inv in invoices:
        paid = sum(float(p.amount_paid) for p in
                   RentPayment.query.filter_by(invoice_id=inv.id, deleted_at=None).all())
        balance = max(float(inv.total_amount) - paid, 0.0)
        if balance > 0:
            total += balance
            detail.append({"invoice_id": inv.id, "invoice_number": inv.invoice_number,
                           "status": inv.status, "total_amount": float(inv.total_amount),
                           "paid_amount": paid, "balance": balance,
                           "due_date": inv.due_date.isoformat() if inv.due_date else None})
    uninvoiced = (OtherCharge.query
                  .filter(OtherCharge.resident_id == profile.id,
                          OtherCharge.invoice_id.is_(None),
                          OtherCharge.deleted_at.is_(None)).all())
    charges_total = sum(float(c.amount) for c in uninvoiced)
    return {
        "invoice_balance": round(total, 2),
        "uninvoiced_charges": round(charges_total, 2),
        "total_dues": round(total + charges_total, 2),
        "unpaid_invoices": detail,
    }


def current_month_payment_status(profile, today=None):
    """paid | partially_paid | overdue | due | no_invoice for this month."""
    from app.models.financials import RentInvoice, RentPayment
    today = today or datetime.date.today()
    inv = (RentInvoice.query
           .filter_by(resident_id=profile.id, billing_month=today.month,
                      billing_year=today.year, deleted_at=None)
           .filter(RentInvoice.status != "cancelled")
           .order_by(RentInvoice.created_at.desc()).first())
    if not inv:
        return {"payment_status": "no_invoice", "invoice_id": None, "balance": None}
    paid = sum(float(p.amount_paid) for p in
               RentPayment.query.filter_by(invoice_id=inv.id, deleted_at=None).all())
    balance = max(float(inv.total_amount) - paid, 0.0)
    if inv.status in ("paid", "waived") or balance <= 0:
        status = "paid"
    elif inv.due_date and inv.due_date < today:
        status = "overdue"
    elif paid > 0:
        status = "partially_paid"
    else:
        status = "due"
    return {"payment_status": status, "invoice_id": inv.id,
            "invoice_number": inv.invoice_number, "balance": round(balance, 2),
            "due_date": inv.due_date.isoformat() if inv.due_date else None}


def notice_countdown(profile, today=None):
    today = today or datetime.date.today()
    if profile.status != "notice_period":
        return None
    end = profile.expected_vacate_date
    if not end and profile.notice_date:
        end = profile.notice_date + datetime.timedelta(days=profile.notice_period_days or 30)
    if not end:
        return None
    return {"expected_vacate_date": end.isoformat(), "days_remaining": (end - today).days}
