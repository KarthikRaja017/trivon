"""Subscription plan/status derivation (single source for superadmin).

Plans live on ``pg_properties.subscription_plan`` (per property). Prices are
the proposal prices in docs/HOW-TRIVON-WORKS.md. Status is derived, never
stored: ``expired`` when the end date has passed, ``trial`` for free/trial/
unset plans (30-day free trial, no card), otherwise ``active``. Enterprise
is custom-priced, so it contributes 0 to the MRR *estimate*.
"""
from datetime import datetime

PLAN_PRICES = {          # monthly INR; None = custom / not billable here
    "starter": 1499,
    "professional": 3499,
    "enterprise": None,
    "free": 0,
    "trial": 0,
}
_PLAN_RANK = {"enterprise": 4, "professional": 3, "starter": 2,
              "trial": 1, "free": 0}


def normalise_plan(plan):
    return (plan or "free").strip().lower() or "free"


def subscription_status(pg, now=None):
    now = now or datetime.utcnow()
    if pg is None:
        return "trial"
    if pg.subscription_end_date and pg.subscription_end_date < now:
        return "expired"
    if normalise_plan(pg.subscription_plan) in ("free", "trial"):
        return "trial"
    return "active"


def primary_property(properties):
    """The property that represents an owner's plan: highest tier, then
    most recently created."""
    if not properties:
        return None
    return max(properties, key=lambda p: (
        _PLAN_RANK.get(normalise_plan(p.subscription_plan), 0),
        p.created_at or datetime.min))


def owner_plan_and_status(properties, now=None):
    pg = primary_property(properties)
    if pg is None:
        return None, "trial"
    return normalise_plan(pg.subscription_plan), subscription_status(pg, now)
