"""
Checks and balances for Warung AI.

Two layers:
  1. Security filter  — blocks obviously wrong AI outputs before they touch the DB
  2. Approval gate    — flags high-risk decisions for human sign-off before action is taken
"""

# ── Security filter thresholds ────────────────────────────────────────────────

PRICE_MIN_RM = 0.10       # anything below this is clearly a bad AI response
PRICE_MAX_RM = 500.0      # above this is unrealistic for a warung item
MAX_RATIO_VS_SUPPLIER = 3.5  # AI price > 3.5× supplier = suspicious
MIN_RATIO_VS_SUPPLIER = 0.15  # AI price < 15% of supplier = suspicious

# ── Approval gate thresholds ──────────────────────────────────────────────────

AUTO_APPROVE_MAX_RM = 500.0   # orders below this can auto-send Telegram
MAX_CRITICAL_AUTO   = 2       # more than this many critical items → require human eyes


# ── Layer 1: Security filter ──────────────────────────────────────────────────

def validate_price(item_name: str, ai_price: float,
                   supplier_price: float | None = None) -> tuple[bool, str]:
    """
    Check if an AI-researched price is plausible before writing it to the DB.
    Returns (is_valid, reason).
    """
    try:
        ai_price = float(ai_price)
    except (TypeError, ValueError):
        return False, f"Non-numeric price returned by AI: {ai_price!r}"

    if ai_price <= 0:
        return False, f"AI returned non-positive price {ai_price} for {item_name!r}"

    if ai_price < PRICE_MIN_RM:
        return False, (
            f"RM{ai_price:.2f} for {item_name!r} is below minimum RM{PRICE_MIN_RM:.2f} "
            f"— AI likely hallucinated"
        )

    if ai_price > PRICE_MAX_RM:
        return False, (
            f"RM{ai_price:.2f} for {item_name!r} exceeds maximum RM{PRICE_MAX_RM:.2f} "
            f"— AI likely hallucinated"
        )

    if supplier_price and supplier_price > 0:
        ratio = ai_price / supplier_price
        if ratio > MAX_RATIO_VS_SUPPLIER:
            return False, (
                f"AI price RM{ai_price:.2f} is {ratio:.1f}× supplier price RM{supplier_price:.2f} "
                f"for {item_name!r} — exceeds {MAX_RATIO_VS_SUPPLIER}× safety threshold"
            )
        if ratio < MIN_RATIO_VS_SUPPLIER:
            return False, (
                f"AI price RM{ai_price:.2f} is only {ratio*100:.0f}% of supplier price "
                f"RM{supplier_price:.2f} for {item_name!r} — suspiciously low"
            )

    return True, "ok"


# ── Layer 2: Approval gate ────────────────────────────────────────────────────

def needs_approval(finance: dict, stock_insights: list) -> tuple[bool, list[str]]:
    """
    Decide whether this AI decision needs a human to approve before sending the alert.
    Returns (requires_approval, reasons).

    Reasons are shown to the owner in the dashboard so they understand why approval
    is needed.
    """
    reasons: list[str] = []

    total_cost = finance.get('total_cost', 0)
    cash = finance.get('cash_on_hand', 0)

    if total_cost > AUTO_APPROVE_MAX_RM:
        reasons.append(
            f"Order total RM{total_cost:.2f} exceeds auto-approve limit "
            f"RM{AUTO_APPROVE_MAX_RM:.2f} — please review before sending"
        )

    if not finance.get('can_afford'):
        reasons.append(
            f"Insufficient cash: RM{cash:.2f} on hand vs RM{total_cost:.2f} order — "
            f"AI must not commit to an order the warung cannot afford"
        )

    critical_count = sum(1 for i in stock_insights if i.get('urgency') == 'critical')
    if critical_count > MAX_CRITICAL_AUTO:
        reasons.append(
            f"{critical_count} items flagged as CRITICAL simultaneously — "
            f"unusual pattern, human verification recommended"
        )

    return bool(reasons), reasons
