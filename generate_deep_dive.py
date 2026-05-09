from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    HRFlowable, PageBreak, KeepTogether
)
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.platypus import ListFlowable, ListItem

OUTPUT = "WarungAI_Technical_Deep_Dive.pdf"

# ── Colour palette ──────────────────────────────────────────────────────────
VIOLET   = colors.HexColor("#7C3AED")
VIOLET_L = colors.HexColor("#EDE9FE")
CYAN     = colors.HexColor("#0891B2")
CYAN_L   = colors.HexColor("#CFFAFE")
GREEN    = colors.HexColor("#059669")
GREEN_L  = colors.HexColor("#D1FAE5")
RED      = colors.HexColor("#DC2626")
RED_L    = colors.HexColor("#FEE2E2")
ORANGE   = colors.HexColor("#D97706")
ORANGE_L = colors.HexColor("#FEF3C7")
DARK     = colors.HexColor("#111827")
GREY     = colors.HexColor("#6B7280")
LIGHT    = colors.HexColor("#F9FAFB")
WHITE    = colors.white
BORDER   = colors.HexColor("#E5E7EB")

# ── Document setup ───────────────────────────────────────────────────────────
doc = SimpleDocTemplate(
    OUTPUT,
    pagesize=A4,
    leftMargin=2*cm, rightMargin=2*cm,
    topMargin=2.2*cm, bottomMargin=2.2*cm,
    title="WarungAI — Technical Deep Dive",
    author="WarungAI Team",
)

W, H = A4
CONTENT_W = W - 4*cm

# ── Styles ───────────────────────────────────────────────────────────────────
base = getSampleStyleSheet()

def S(name, **kw):
    return ParagraphStyle(name, **kw)

sTitle = S("sTitle", fontSize=28, leading=34, textColor=WHITE,
           fontName="Helvetica-Bold", alignment=TA_CENTER, spaceAfter=4)
sSubtitle = S("sSubtitle", fontSize=13, leading=18, textColor=VIOLET_L,
              fontName="Helvetica", alignment=TA_CENTER, spaceAfter=2)
sTagline = S("sTagline", fontSize=10, leading=14, textColor=CYAN_L,
             fontName="Helvetica-Oblique", alignment=TA_CENTER)

sH1 = S("sH1", fontSize=17, leading=22, textColor=VIOLET,
        fontName="Helvetica-Bold", spaceBefore=18, spaceAfter=6,
        borderPad=4)
sH2 = S("sH2", fontSize=13, leading=18, textColor=DARK,
        fontName="Helvetica-Bold", spaceBefore=12, spaceAfter=4)
sH3 = S("sH3", fontSize=11, leading=15, textColor=CYAN,
        fontName="Helvetica-Bold", spaceBefore=8, spaceAfter=3)

sBody = S("sBody", fontSize=9.5, leading=15, textColor=DARK,
          fontName="Helvetica", spaceAfter=6, alignment=TA_JUSTIFY)
sBullet = S("sBullet", fontSize=9.5, leading=15, textColor=DARK,
            fontName="Helvetica", spaceAfter=3, leftIndent=14,
            bulletIndent=4)
sCode = S("sCode", fontSize=8, leading=12, textColor=colors.HexColor("#1E293B"),
          fontName="Courier", backColor=colors.HexColor("#F1F5F9"),
          spaceAfter=6, leftIndent=8, rightIndent=8,
          borderPad=6, borderColor=BORDER, borderWidth=0.5,
          borderRadius=3)
sQ = S("sQ", fontSize=10, leading=15, textColor=RED,
       fontName="Helvetica-Bold", spaceBefore=10, spaceAfter=3)
sA = S("sA", fontSize=9.5, leading=15, textColor=DARK,
       fontName="Helvetica", spaceAfter=8, alignment=TA_JUSTIFY)
sCaption = S("sCaption", fontSize=8, leading=11, textColor=GREY,
             fontName="Helvetica-Oblique", alignment=TA_CENTER, spaceAfter=4)
sNote = S("sNote", fontSize=8.5, leading=13, textColor=DARK,
          fontName="Helvetica-Oblique", leftIndent=10)
sTOC = S("sTOC", fontSize=10, leading=18, textColor=DARK,
         fontName="Helvetica", leftIndent=16)
sTOCH = S("sTOCH", fontSize=11, leading=20, textColor=VIOLET,
          fontName="Helvetica-Bold")
sFooter = S("sFooter", fontSize=7.5, leading=10, textColor=GREY,
            fontName="Helvetica", alignment=TA_CENTER)
sBadge = S("sBadge", fontSize=8, leading=11, textColor=WHITE,
           fontName="Helvetica-Bold", alignment=TA_CENTER)
sChip = S("sChip", fontSize=8.5, leading=12, textColor=VIOLET,
          fontName="Helvetica-Bold")

def hr(color=BORDER, thickness=0.8):
    return HRFlowable(width="100%", thickness=thickness, color=color,
                      spaceAfter=8, spaceBefore=4)

def space(h=6):
    return Spacer(1, h)

def colored_box(paragraphs, bg=VIOLET_L, border=VIOLET, pad=10):
    data = [[p] for p in paragraphs]
    t = Table([[Paragraph("", sBody)] + [p for p in paragraphs]],
              colWidths=[0, CONTENT_W])
    # simpler approach: wrap in a 1-col table
    inner = [[p] for p in paragraphs]
    tbl = Table(inner, colWidths=[CONTENT_W])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,-1), bg),
        ("BOX", (0,0), (-1,-1), 1, border),
        ("TOPPADDING", (0,0), (-1,-1), pad),
        ("BOTTOMPADDING", (0,0), (-1,-1), pad),
        ("LEFTPADDING", (0,0), (-1,-1), pad+2),
        ("RIGHTPADDING", (0,0), (-1,-1), pad),
        ("ROUNDEDCORNERS", [4,4,4,4]),
    ]))
    return tbl

def badge_row(items):
    cells = []
    for text, bg in items:
        p = Paragraph(text, sBadge)
        cells.append(p)
    col_w = CONTENT_W / len(items)
    tbl = Table([cells], colWidths=[col_w]*len(items))
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (i,0), (i,0), bg) for i, (_, bg) in enumerate(items)
    ] + [
        ("TOPPADDING", (0,0), (-1,-1), 5),
        ("BOTTOMPADDING", (0,0), (-1,-1), 5),
        ("LEFTPADDING", (0,0), (-1,-1), 4),
        ("RIGHTPADDING", (0,0), (-1,-1), 4),
        ("ROUNDEDCORNERS", [4,4,4,4]),
        ("INNERGRID", (0,0), (-1,-1), 0.5, WHITE),
    ]))
    return tbl

# ─────────────────────────────────────────────────────────────────────────────
story = []

# ══════════════════════════════════════════════════════════════════════════════
# COVER PAGE
# ══════════════════════════════════════════════════════════════════════════════
cover_bg = Table(
    [[Paragraph("", sBody)]],
    colWidths=[CONTENT_W], rowHeights=[4*cm]
)
cover_bg.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,-1), VIOLET),
    ("TOPPADDING", (0,0), (-1,-1), 0),
    ("BOTTOMPADDING", (0,0), (-1,-1), 0),
]))

header_tbl = Table(
    [[Paragraph("WARUNGAI", sTitle)],
     [Paragraph("Technical Deep-Dive: Agentic AI Architecture", sSubtitle)],
     [Paragraph("For Senior AI / ML Engineers &amp; Analysts", sTagline)]],
    colWidths=[CONTENT_W]
)
header_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,-1), VIOLET),
    ("TOPPADDING", (0,0), (-1,-1), 22),
    ("BOTTOMPADDING", (0,0), (-1,-1), 8),
    ("LEFTPADDING", (0,0), (-1,-1), 16),
    ("RIGHTPADDING", (0,0), (-1,-1), 16),
]))
story.append(header_tbl)
story.append(space(12))

# Tagline box
tl = colored_box([
    Paragraph(
        "An autonomous multi-agent AI system that manages a Malaysian kedai runcit — "
        "monitoring inventory, fetching live government pricing, comparing suppliers, "
        "assessing cashflow, and delivering actionable alerts via Telegram — "
        "entirely without human intervention.",
        S("tl", fontSize=10.5, leading=16, textColor=DARK,
          fontName="Helvetica-Oblique", alignment=TA_JUSTIFY)
    )
], bg=VIOLET_L, border=VIOLET)
story.append(tl)
story.append(space(14))

# Key stats row
stats = [
    ("5", "Specialized\nAI Agents"),
    ("3", "Claude API\nModels Used"),
    ("4", "Human\nLanguages"),
    ("3", "Autonomous\nScheduled Jobs"),
    ("10+", "Grounded\nTools"),
]
cells = [[Paragraph(v, S("sv", fontSize=22, leading=26, textColor=VIOLET,
                         fontName="Helvetica-Bold", alignment=TA_CENTER)),
          Paragraph(l, S("sl", fontSize=8, leading=11, textColor=GREY,
                         fontName="Helvetica", alignment=TA_CENTER))]
         for v, l in stats]
flat_cells = [item for pair in cells for item in pair]
stat_tbl = Table(
    [flat_cells[:5], flat_cells[5:]],
    colWidths=[CONTENT_W/5]*5
)
stat_tbl.setStyle(TableStyle([
    ("ALIGN", (0,0), (-1,-1), "CENTER"),
    ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
    ("TOPPADDING", (0,0), (-1,-1), 8),
    ("BOTTOMPADDING", (0,0), (-1,-1), 8),
    ("BOX", (0,0), (-1,-1), 0.8, BORDER),
    ("INNERGRID", (0,0), (-1,-1), 0.5, BORDER),
    ("BACKGROUND", (0,0), (-1,-1), LIGHT),
]))
story.append(stat_tbl)
story.append(space(20))

# TOC
story.append(Paragraph("TABLE OF CONTENTS", sH2))
story.append(hr())
toc_items = [
    ("1", "What Is Agentic AI? — Core Concepts"),
    ("2", "Why WarungAI Is a True Agentic System"),
    ("3", "The Five-Agent Architecture"),
    ("4", "How Claude Tool Use Works (Deep Dive)"),
    ("5", "Agent-to-Agent Data Flow"),
    ("6", "Real-Time Event Streaming"),
    ("7", "Data Sources & Grounding"),
    ("8", "Model Selection Strategy"),
    ("9", "Resilience & Production Patterns"),
    ("10", "Scheduler & Autonomous Operation"),
    ("11", "Frontend Architecture"),
    ("12", "KILLER Q&A — Senior Engineer Edition"),
]
for num, title in toc_items:
    story.append(Paragraph(
        f"<font color='#7C3AED'><b>{num}.</b></font>  {title}",
        sTOC
    ))
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 1 — WHAT IS AGENTIC AI
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("1. What Is Agentic AI? — Core Concepts", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "Before explaining WarungAI, it's critical to establish precise definitions — "
    "senior engineers will immediately test whether you understand the foundational theory.",
    sBody
))
story.append(space(6))

story.append(Paragraph("1.1 The Formal Definition", sH2))
story.append(Paragraph(
    "An <b>AI agent</b> is a system that perceives its environment, reasons about it, "
    "takes actions to achieve a goal, and observes the result of those actions — "
    "repeating this loop autonomously. The key word is <b>autonomous</b>: the system "
    "decides WHAT to do, not just HOW to do something it was explicitly told.",
    sBody
))

defn_tbl = colored_box([
    Paragraph("<b>Formal Definition (Russell &amp; Norvig, 2021):</b>", sH3),
    Paragraph(
        "An agent is anything that can be viewed as perceiving its environment through "
        "sensors and acting upon that environment through actuators. A rational agent "
        "acts to maximize its expected performance measure.",
        sBody
    ),
    Paragraph(
        "<b>In practice for LLM-based systems:</b> An AI agent is an LLM that is given "
        "tools (functions it can call), a goal, and the autonomy to decide which tools "
        "to call, in what order, and when to stop — without a human dictating each step.",
        sBody
    ),
], bg=VIOLET_L, border=VIOLET)
story.append(defn_tbl)
story.append(space(10))

story.append(Paragraph("1.2 The Four Properties That Make Something 'Agentic'", sH2))

props = [
    ("Autonomy", "Acts without step-by-step human instruction. The system decides the sequence of actions."),
    ("Reactivity", "Perceives and responds to environment state — e.g. stock levels, prices, cashflow."),
    ("Proactivity", "Goal-directed behavior. Pursues objectives (restock, save money) not just responses."),
    ("Tool Use", "Executes real actions in the world — DB queries, API calls, sending messages."),
]
for name, desc in props:
    row_tbl = Table(
        [[Paragraph(f"<b>{name}</b>", S("pn", fontSize=9.5, leading=13,
                                        textColor=WHITE, fontName="Helvetica-Bold",
                                        alignment=TA_CENTER)),
          Paragraph(desc, sBody)]],
        colWidths=[3*cm, CONTENT_W - 3*cm]
    )
    row_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (0,0), VIOLET),
        ("BACKGROUND", (1,0), (1,0), LIGHT),
        ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
        ("TOPPADDING", (0,0), (-1,-1), 7),
        ("BOTTOMPADDING", (0,0), (-1,-1), 7),
        ("LEFTPADDING", (0,0), (-1,-1), 8),
        ("BOX", (0,0), (-1,-1), 0.5, BORDER),
    ]))
    story.append(row_tbl)
    story.append(space(3))

story.append(space(8))
story.append(Paragraph("1.3 The Spectrum: Automation vs Agentic AI vs AGI", sH2))
story.append(Paragraph(
    "A common interview trap is conflating 'automation' with 'agentic AI'. They are different:",
    sBody
))

spectrum = [
    ["Level", "Description", "Example", "WarungAI?"],
    ["Scripted\nAutomation", "Fixed rule: IF stock < X THEN order", "if/else cron job", "No"],
    ["AI-Assisted", "Human decides, AI suggests", "Copilot, ChatGPT", "Partially"],
    ["Agentic AI", "AI decides sequence, uses tools, pursues goals", "WarungAI", "YES"],
    ["Multi-Agent AI", "Multiple AIs with specialised roles, structured handoff", "WarungAI", "YES"],
    ["AGI", "Human-level autonomous reasoning across all domains", "Hypothetical", "No"],
]
spec_tbl = Table(spectrum, colWidths=[2.8*cm, 5.5*cm, 3.5*cm, 2.2*cm])
spec_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8.5),
    ("LEADING", (0,0), (-1,-1), 13),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("BACKGROUND", (0,3), (-1,4), GREEN_L),
    ("TEXTCOLOR", (3,3), (3,4), GREEN),
    ("FONTNAME", (3,3), (3,4), "Helvetica-Bold"),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
    ("TOPPADDING", (0,0), (-1,-1), 6),
    ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ("LEFTPADDING", (0,0), (-1,-1), 8),
]))
story.append(spec_tbl)
story.append(space(8))

story.append(Paragraph("1.4 What Makes an LLM an 'Agent' vs a 'Chatbot'", sH2))
compare = [
    ["Dimension", "Chatbot", "AI Agent (WarungAI)"],
    ["Goal", "Answer one question", "Achieve multi-step objective"],
    ["Memory", "Conversation history only", "Persistent DB + structured state"],
    ["Actions", "Text output only", "Tool calls: DB, API, Telegram"],
    ["Loop", "Single turn", "Reasoning loop until goal met"],
    ["Trigger", "Always user-initiated", "Autonomous (scheduler) or user"],
    ["Decision-making", "Responds to prompt", "Decides WHAT to do next"],
    ["Failure handling", "Hallucinate or refuse", "Retry, fallback, graceful degrade"],
]
cmp_tbl = Table(compare, colWidths=[3.5*cm, 5*cm, 5.5*cm])
cmp_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8.5),
    ("LEADING", (0,0), (-1,-1), 13),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("BACKGROUND", (2,1), (2,-1), GREEN_L),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
    ("TOPPADDING", (0,0), (-1,-1), 6),
    ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ("LEFTPADDING", (0,0), (-1,-1), 8),
]))
story.append(cmp_tbl)
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 2 — WHY WARUNGAI IS AGENTIC
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("2. Why WarungAI Is a True Agentic System", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "There are systems that call themselves 'agentic' but are just scripted pipelines with "
    "an LLM in the middle. Here is exactly why WarungAI qualifies — and how to defend it.",
    sBody
))
story.append(space(6))

criteria = [
    ("Autonomous Decision-Making",
     "Claude decides WHICH products need stockout prediction after calling check_stock_levels(). "
     "The code does not hardcode a list of products to analyze. Claude reasons from the tool "
     "output and decides which tool to call next — predict_stockout(product_id=7), not "
     "predict_stockout(product_id=all). This is autonomous decision-making.",
     GREEN),
    ("Reactive to Environment",
     "Every run reads live data: current_stock from Supabase, live prices from the Malaysian "
     "government PriceCatcher API, cash_on_hand from cashflow table. The agent reacts to "
     "what is actually true right now — not a cached summary.",
     CYAN),
    ("Goal-Directed Proactivity",
     "The system runs at 8am every morning even if no user is present. It has a persistent "
     "goal: ensure the shop owner never runs out of stock and always buys at the cheapest price. "
     "It pursues that goal autonomously.",
     VIOLET),
    ("Grounded Tool Execution",
     "The agents call 10+ real tools: database queries, government REST APIs, Claude Haiku "
     "web research, Telegram Bot API delivery. These are not hallucinated — they execute "
     "real side effects in the real world.",
     ORANGE),
    ("Multi-Step Reasoning Loop",
     "The single-agent path uses a while True loop: Claude calls tools, gets results, reasons "
     "about them, calls more tools, and only terminates when stop_reason == 'end_turn'. "
     "This is the canonical agentic loop — perception, reasoning, action, observation.",
     RED),
]

for title, desc, color in criteria:
    box = colored_box([
        Paragraph(f"<b>{title}</b>",
                  S("ct", fontSize=10, leading=14, textColor=color,
                    fontName="Helvetica-Bold")),
        Paragraph(desc, sBody),
    ], bg=LIGHT, border=color)
    story.append(box)
    story.append(space(6))

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 3 — FIVE AGENT ARCHITECTURE
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("3. The Five-Agent Architecture", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "WarungAI uses a <b>sequential orchestrated multi-agent pipeline</b>. Each agent is a "
    "discrete Python class with a single responsibility, its own Claude API call (or tool "
    "dispatch), and structured output that becomes the input to the next agent.",
    sBody
))
story.append(space(8))

# Pipeline diagram as table
pipeline_rows = [
    ["TRIGGER", "User button / APScheduler (8am daily / every 6h)"],
    ["", ""],
    ["STOCK AGENT", "Tools: check_stock_levels(), predict_stockout(id)\nOutputs: [{name, current_stock, days_left, avg_daily_sales, urgency}]"],
    ["", ""],
    ["PRICE AGENT", "Tools: PriceCatcher API, compare_supplier_prices(id), search_market_price(name)\nOutputs: [{product, market_price, supplier_price, savings, buy_from_market}]"],
    ["", ""],
    ["FINANCIAL AGENT", "Tools: calculate_cashflow_risk(total)\nOutputs: {cash_on_hand, total_cost, risk_level, can_afford, remaining}"],
    ["", ""],
    ["ORCHESTRATOR", "Model: claude-sonnet-4-6\nInputs: ALL three agent outputs as JSON\nOutputs: Plain-text actionable decision"],
    ["", ""],
    ["TELEGRAM AGENT", "Model: claude-sonnet-4-6\nInputs: Orchestrator decision + raw stock + price data\nOutputs: HTML-formatted Telegram message → delivered"],
]

pipe_tbl = Table(pipeline_rows, colWidths=[4*cm, CONTENT_W - 4*cm])
pipe_style = [
    ("FONTNAME", (0,0), (-1,-1), "Helvetica"),
    ("FONTSIZE", (0,0), (-1,-1), 8.5),
    ("LEADING", (0,0), (-1,-1), 13),
    ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
    ("TOPPADDING", (0,0), (-1,-1), 7),
    ("BOTTOMPADDING", (0,0), (-1,-1), 7),
    ("LEFTPADDING", (0,0), (-1,-1), 8),
    ("RIGHTPADDING", (0,0), (-1,-1), 8),
]
# colour the agent rows
agent_rows = [0, 2, 4, 6, 8, 10]
agent_colors = [ORANGE, GREEN, CYAN, VIOLET, RED]
for i, row_idx in enumerate([0, 2, 4, 6, 8, 10]):
    c = agent_colors[min(i, len(agent_colors)-1)] if i < 5 else ORANGE
    if row_idx == 0:
        pipe_style += [
            ("BACKGROUND", (0,row_idx), (-1,row_idx), DARK),
            ("TEXTCOLOR", (0,row_idx), (-1,row_idx), WHITE),
            ("FONTNAME", (0,row_idx), (-1,row_idx), "Helvetica-Bold"),
        ]
    elif row_idx % 2 == 0:
        c = agent_colors[(row_idx//2)-1] if (row_idx//2)-1 < len(agent_colors) else VIOLET
        pipe_style += [
            ("BACKGROUND", (0,row_idx), (0,row_idx), c),
            ("TEXTCOLOR", (0,row_idx), (0,row_idx), WHITE),
            ("FONTNAME", (0,row_idx), (0,row_idx), "Helvetica-Bold"),
            ("BACKGROUND", (1,row_idx), (1,row_idx), LIGHT),
            ("BOX", (0,row_idx), (-1,row_idx), 0.8, c),
        ]
    else:
        pipe_style += [
            ("BACKGROUND", (0,row_idx), (-1,row_idx), WHITE),
            ("TEXTCOLOR", (0,row_idx), (-1,row_idx), VIOLET),
            ("FONTNAME", (0,row_idx), (-1,row_idx), "Helvetica-Bold"),
            ("FONTSIZE", (0,row_idx), (-1,row_idx), 16),
            ("ALIGN", (0,row_idx), (-1,row_idx), "CENTER"),
        ]

pipe_style += [("GRID", (0,0), (-1,-1), 0.3, BORDER)]
pipe_tbl.setStyle(TableStyle(pipe_style))
story.append(pipe_tbl)
story.append(space(14))

# Agent detail cards
agents_detail = [
    {
        "name": "Stock Agent",
        "color": GREEN,
        "bg": GREEN_L,
        "model": "No LLM call — pure Python tool dispatch",
        "tools": ["check_stock_levels() — SELECT * FROM products WHERE current_stock <= reorder_point",
                  "predict_stockout(product_id) — 14-day sales rolling average"],
        "logic": "days_left = current_stock / avg_daily_sales(last 14 days). "
                 "urgency = 'critical' if days_left < 3 else 'low'.",
        "output": "List of dicts: {product_id, name, current_stock, days_left, avg_daily_sales, urgency, assessment}",
        "why": "Separating stock intelligence from pricing keeps prompts clean and allows independent retries.",
    },
    {
        "name": "Price Agent",
        "color": CYAN,
        "bg": CYAN_L,
        "model": "Claude Haiku 4.5 (web price extraction only)",
        "tools": ["PriceCatcher OpenDOSM REST API — Penang premises, 10 SKU codes",
                  "compare_supplier_prices(id) — JOIN supplier_prices + suppliers",
                  "search_market_price(name) — Haiku web research, returns JSON {price, store, district}"],
        "logic": "3-tier lookup: govt API → supplier DB → AI web research. "
                 "savings = (supplier_price - market_price) × reorder_qty.",
        "output": "price_reports[]: {product, market_price, supplier_price, top_stores[], buy_from_market, saving_per_unit, saving_per_order}",
        "why": "Using Haiku (not Sonnet) for price extraction is a deliberate cost/speed optimisation — "
               "JSON extraction doesn't require heavy reasoning.",
    },
    {
        "name": "Financial Agent",
        "color": ORANGE,
        "bg": ORANGE_L,
        "model": "No LLM call — deterministic calculation",
        "tools": ["calculate_cashflow_risk(total) — SELECT cash_on_hand FROM cashflow ORDER BY recorded_at DESC LIMIT 1"],
        "logic": "risk = 'low' if cash >= total*2, 'medium' if cash >= total, 'high' otherwise. "
                 "remaining = cash_on_hand - total_order_cost.",
        "output": "{total_cost, cash_on_hand, risk_level, can_afford, remaining_after_order}",
        "why": "Financial risk is deterministic — no need for probabilistic reasoning. "
               "LLM would add latency and cost with no accuracy gain here.",
    },
    {
        "name": "Orchestrator Agent",
        "color": VIOLET,
        "bg": VIOLET_L,
        "model": "claude-sonnet-4-6 (max_tokens=1024)",
        "tools": ["Receives all prior agent outputs as structured JSON in the user message"],
        "logic": "System prompt: 'Be decisive. What to order, from where, quantity, why. "
                 "Prioritise critical. If cashflow tight, say what to skip. Plain text, no markdown.'",
        "output": "Single plain-text actionable recommendation string — logged to agent_logs table",
        "why": "Synthesis requires true reasoning — weighing urgency vs cost vs cashflow. "
               "Only Claude can do this. Sonnet used here (not Haiku) because the decision quality matters.",
    },
    {
        "name": "Telegram Agent",
        "color": RED,
        "bg": RED_L,
        "model": "claude-sonnet-4-6 (max_tokens=2500)",
        "tools": ["send_telegram_alert(message) — POST https://api.telegram.org/bot{token}/sendMessage"],
        "logic": "Claude receives the Orchestrator decision + raw stock/price data + card template + "
                 "language instruction (ms/en/zh/ta). Composes HTML with Unicode box-drawing cards.",
        "output": "Telegram HTML message delivered to owner's phone",
        "why": "Natural language generation in 4 languages with structured card layout is a "
               "reasoning task. Sonnet ensures the message is human-friendly and accurate.",
    },
]

for ag in agents_detail:
    elems = [
        Paragraph(f"<b>{ag['name']}</b>",
                  S("an", fontSize=12, leading=16, textColor=ag["color"],
                    fontName="Helvetica-Bold")),
        Paragraph(f"<b>Model:</b> {ag['model']}", sBody),
        Paragraph("<b>Tools / Data Sources:</b>", sBody),
    ]
    for t in ag["tools"]:
        elems.append(Paragraph(f"• {t}", sBullet))
    elems += [
        Paragraph(f"<b>Logic:</b> {ag['logic']}", sBody),
        Paragraph(f"<b>Output:</b> {ag['output']}", sBody),
        Paragraph(f"<b>Design Rationale:</b> {ag['why']}",
                  S("dr", fontSize=8.5, leading=13, textColor=GREY,
                    fontName="Helvetica-Oblique")),
    ]
    box = colored_box(elems, bg=ag["bg"], border=ag["color"])
    story.append(KeepTogether([box, space(8)]))

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 4 — TOOL USE DEEP DIVE
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("4. How Claude Tool Use Works (Deep Dive)", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "This section covers the exact mechanism of Claude's tool-use API — the core of "
    "what makes this system agentic rather than scripted.",
    sBody
))
story.append(space(6))

story.append(Paragraph("4.1 What Is Tool Use?", sH2))
story.append(Paragraph(
    "In a standard LLM call, you send a prompt and get text back. With tool use (also called "
    "function calling), you additionally define a list of <b>tool schemas</b> — JSON objects "
    "describing available functions with their names, descriptions, and parameter types. "
    "Claude can respond with a <b>tool_use block</b> instead of text, specifying which "
    "function to call and with what arguments. Your application executes the function and "
    "returns the result as a <b>tool_result</b> message. Claude then continues reasoning.",
    sBody
))
story.append(space(6))

story.append(Paragraph("4.2 Example Tool Schema", sH2))
story.append(Paragraph(
    "Here is the actual predict_stockout tool definition used in WarungAI:",
    sBody
))
story.append(Paragraph(
    "{\n"
    "  'name': 'predict_stockout',\n"
    "  'description': 'Predict days until stockout based on 14-day sales history',\n"
    "  'input_schema': {\n"
    "    'type': 'object',\n"
    "    'properties': {\n"
    "      'product_id': {'type': 'integer', 'description': 'Product DB id'}\n"
    "    },\n"
    "    'required': ['product_id']\n"
    "  }\n"
    "}",
    sCode
))
story.append(space(4))
story.append(Paragraph(
    "The description field is critical — Claude uses it to decide WHEN to call this tool "
    "and with what argument. Poor descriptions cause missed or wrong tool calls.",
    sNote
))
story.append(space(8))

story.append(Paragraph("4.3 The Agentic Loop — Exact Code Flow", sH2))
story.append(Paragraph(
    "The single-agent path in agent.py implements the canonical agentic loop. "
    "The multi-agent path (agents.py) uses the same pattern per agent:",
    sBody
))
story.append(Paragraph(
    "messages = [{'role': 'user', 'content': 'Run full inventory check'}]\n\n"
    "while True:\n"
    "    response = client.messages.create(\n"
    "        model='claude-sonnet-4-6',\n"
    "        max_tokens=4096,\n"
    "        system=system_prompt,\n"
    "        tools=TOOLS,\n"
    "        messages=messages\n"
    "    )\n\n"
    "    # Did Claude finish? Return the text.\n"
    "    if response.stop_reason == 'end_turn':\n"
    "        return response.content[0].text\n\n"
    "    # Claude wants to call tools — dispatch each one\n"
    "    tool_results = []\n"
    "    for tb in response.content:\n"
    "        if tb.type == 'tool_use':\n"
    "            result = dispatch_tool(tb.name, tb.input)\n"
    "            tool_results.append({\n"
    "                'type': 'tool_result',\n"
    "                'tool_use_id': tb.id,\n"
    "                'content': json.dumps(result)\n"
    "            })\n\n"
    "    # Append Claude's response + tool results, loop again\n"
    "    messages.append({'role': 'assistant', 'content': response.content})\n"
    "    messages.append({'role': 'user', 'content': tool_results})",
    sCode
))
story.append(space(6))

story.append(Paragraph("4.4 Why This Is Genuinely Agentic", sH2))
points = [
    ("Claude decides the order of tool calls",
     "The code does not say 'call check_stock_levels, then for each item call predict_stockout'. "
     "Claude decides this after seeing check_stock_levels output. It could decide to call "
     "predict_stockout for only the 2 most critical items, not all 10."),
    ("Claude decides when to STOP",
     "stop_reason == 'end_turn' means Claude determined it has enough information to give a "
     "final answer. It controls loop termination, not the application."),
    ("Claude can call tools in parallel",
     "In a single response, Claude can return multiple tool_use blocks — e.g. predict_stockout "
     "for 5 products simultaneously. The application dispatches all of them before the next loop."),
    ("Claude reasons about tool results",
     "After seeing that Milo has 1.8 days left and Gula has 4.2 days, Claude reasons that "
     "Milo is critical (needs supplier comparison today) and Gula is low (can wait). "
     "This contextual reasoning cannot be replicated with if/else logic."),
]
for title, desc in points:
    story.append(Paragraph(f"<b>{title}:</b> {desc}", sBullet))
    story.append(space(3))

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 5 — DATA FLOW
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("5. Agent-to-Agent Data Flow (Explicit Handoff)", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "A critical design choice in WarungAI is <b>explicit structured handoff</b> — not a "
    "shared blackboard, not message passing through a broker, not shared memory. Each agent "
    "returns a typed Python dict/list that is passed as a function argument to the next agent. "
    "This is deterministic, debuggable, and easily logged.",
    sBody
))
story.append(space(8))

flow_steps = [
    ("Step 1 — Trigger",
     "POST /api/agent/start → creates run_id = uuid4()[:8], spawns background thread calling\nrun_multi_agent(run_id, owner_name, language, morning_mode=False)",
     DARK),
    ("Step 2 — StockAgent.run(run_id) returns:",
     "stock_insights = [\n  {product_id: 7, name: 'Milo 400g', current_stock: 8,\n   days_left: 1.8, avg_daily_sales: 4.4, urgency: 'critical',\n   assessment: 'Runs out tomorrow morning'},\n  {product_id: 3, name: 'Gula 1kg', current_stock: 12,\n   days_left: 4.2, avg_daily_sales: 2.9, urgency: 'low', ...}\n]",
     GREEN),
    ("Step 3 — PriceAgent.run(run_id, stock_insights) returns:",
     "price_reports = [\n  {product_id: 7, product_name: 'Milo 400g', reorder_qty: 48,\n   supplier_price: 9.20, supplier_name: 'KL Fresh Supply',\n   market_price: 8.50, market_store: 'Tesco Penang',\n   top_stores: [{premise:'Tesco',price:8.50},{premise:'Aeon',price:8.75}],\n   buy_from_market: True, saving_per_unit: 0.70, saving_per_order: 33.60}\n]",
     CYAN),
    ("Step 4 — FinancialAgent.run(run_id, price_reports) returns:",
     "financial = {\n  total_cost: 458.00, cash_on_hand: 300.00,\n  risk_level: 'high', can_afford: False,\n  remaining_after_order: -158.00\n}",
     ORANGE),
    ("Step 5 — OrchestratorAgent.run(run_id, stock_insights, price_reports, financial, owner_name):",
     "Claude receives JSON bundle of all above. Returns plain-text decision:\n\"CRITICAL — Order Milo 400g: 48 tin from Tesco = RM408.00 (saves RM33.60).\nFinancial risk HIGH — defer Gula order. Remaining cash after Milo: -RM108. Consider partial order of 24 tin.\"",
     VIOLET),
    ("Step 6 — TelegramAgent.run(run_id, decision, financial, owner, language, stock_insights, price_reports):",
     "Claude composes HTML card message in owner's language.\nsend_telegram_alert(message) → POST api.telegram.org → delivered to phone.",
     RED),
]

for title, content, color in flow_steps:
    step_tbl = Table(
        [[Paragraph(title, S("ft", fontSize=9, leading=13, textColor=WHITE,
                             fontName="Helvetica-Bold")),
          Paragraph(content, sCode)]],
        colWidths=[3.8*cm, CONTENT_W - 3.8*cm]
    )
    step_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (0,0), color),
        ("BACKGROUND", (1,0), (1,0), LIGHT),
        ("VALIGN", (0,0), (-1,-1), "TOP"),
        ("TOPPADDING", (0,0), (-1,-1), 8),
        ("BOTTOMPADDING", (0,0), (-1,-1), 8),
        ("LEFTPADDING", (0,0), (-1,-1), 8),
        ("BOX", (0,0), (-1,-1), 0.8, color),
    ]))
    story.append(step_tbl)
    story.append(space(5))

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 6 — REAL TIME STREAMING
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("6. Real-Time Event Streaming", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "The frontend shows a live agent event feed that updates as the pipeline runs. "
    "This is implemented as a simple polling pattern — not WebSockets, not SSE — "
    "because it requires zero persistent connections and works across any deployment.",
    sBody
))
story.append(space(6))

story.append(Paragraph("6.1 Event Storage (Backend)", sH2))
story.append(Paragraph(
    "_runs: dict[str, dict] = {}\n"
    "# Structure:\n"
    "# 'abc123': {\n"
    "#   'events': [\n"
    "#     {'timestamp':'14:35:22', 'agent':'Stock Agent',\n"
    "#      'icon':'📦', 'type':'alert', 'message':'Milo 400g — 8 tin, 1.8 days'}\n"
    "#   ],\n"
    "#   'done': False,\n"
    "#   'result': None\n"
    "# }\n\n"
    "_lock = threading.Lock()\n\n"
    "def emit(run_id, agent, icon, event_type, message):\n"
    "    with _lock:  # thread-safe\n"
    "        if run_id in _runs:\n"
    "            _runs[run_id]['events'].append({\n"
    "                'timestamp': datetime.now().strftime('%H:%M:%S'),\n"
    "                'agent': agent, 'icon': icon,\n"
    "                'type': event_type, 'message': message\n"
    "            })",
    sCode
))
story.append(space(6))

story.append(Paragraph("6.2 Frontend Polling (React)", sH2))
story.append(Paragraph(
    "// After POST /api/agent/start returns run_id:\n"
    "const poll = async () => {\n"
    "  const r = await axios.get(\n"
    "    `/api/agent/events/${runId}?offset=${pollOffset.current}`\n"
    "  )\n"
    "  setEvents(prev => [...prev, ...r.data.events])\n"
    "  pollOffset.current += r.data.events.length\n"
    "  if (r.data.done) { setAgentDone(true); return }\n"
    "  setTimeout(poll, 500)  // re-poll every 500ms\n"
    "}\n"
    "poll()",
    sCode
))
story.append(space(6))

story.append(Paragraph(
    "The offset parameter means each poll only fetches NEW events since the last poll — "
    "no duplicate rendering, no full list re-fetch. Events are typed (alert, thinking, "
    "result, insight, warning, decision, done) and each type renders with a different "
    "colour in the frontend feed.",
    sBody
))
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 7 — DATA SOURCES
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("7. Data Sources & Grounding", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "'Grounding' means the AI's outputs are based on real, verifiable external data — not "
    "hallucinated. WarungAI grounds every decision in three categories of data.",
    sBody
))
story.append(space(8))

sources = [
    ["Source", "Type", "API / Method", "What It Provides", "Fallback"],
    ["PriceCatcher\n(OpenDOSM)", "Government API", "data.gov.my REST\nitem_code filter\nPenang only",
     "Daily retail prices for\n10 essential SKUs from\nsupermarkets in Penang", "Monthly CSV\ndownload + local cache"],
    ["Supabase\n(PostgreSQL)", "Internal DB", "supabase-py\nclient library",
     "Products, sales history,\nsuppliers, prices, cashflow,\norders, settings, logs", "None — critical dependency"],
    ["Claude Haiku\nWeb Research", "AI + Web", "claude-haiku-4-5\nwith web search tool",
     "Retail prices for products\nnot in PriceCatcher SKU list\n(non-essential items)", "Skip price comparison\nfor that item"],
    ["Telegram\nBot API", "Messaging", "api.telegram.org\n/sendMessage POST",
     "Delivery channel for\nalerts to owner's phone", "Log failure, skip send"],
    ["Registered\nSuppliers", "Internal DB", "supplier_prices\nJOIN suppliers",
     "Contracted supplier prices\nfor each product + MOQ", "Market-only comparison"],
]

src_tbl = Table(sources, colWidths=[2.5*cm, 2*cm, 3*cm, 4*cm, 2.5*cm])
src_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 7.5),
    ("LEADING", (0,0), (-1,-1), 12),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "TOP"),
    ("TOPPADDING", (0,0), (-1,-1), 6),
    ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ("LEFTPADDING", (0,0), (-1,-1), 6),
]))
story.append(src_tbl)
story.append(space(12))

story.append(Paragraph("7.1 Why Penang Only?", sH2))
story.append(Paragraph(
    "PriceCatcher data quality varies significantly by state. Penang has the most complete "
    "coverage of retail premises in the government dataset, making it the most reliable "
    "for price comparisons. The system is architected to extend to other states — the "
    "filter is a single constant PENANG_NAMES in pricecatcher.py.",
    sBody
))

story.append(Paragraph("7.2 The 10 Hardcoded SKUs", sH2))
skus = [
    ["SKU Code", "Item", "gov item_code"],
    ["GULA1KG", "Sugar 1kg", "1589"],
    ["SOSCILI", "Chilli Sauce", "1070"],
    ["SOSTIRAM", "Oyster Sauce", "1138"],
    ["SOSTOMAT", "Tomato Sauce", "217"],
    ["KICAP-KU", "Soy Sauce", "214"],
    ["MINYAK2KG", "Cooking Oil 2kg", "1938"],
    ["KRIMER", "Creamer", "883"],
    ["100PLUS", "100Plus", "1355"],
    ["NESC3IN1", "Nescafe 3in1", "2019"],
    ["DLSUSU", "Condensed Milk", "1619"],
]
sku_tbl = Table(skus, colWidths=[3*cm, 5*cm, 3*cm])
sku_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8.5),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("TOPPADDING", (0,0), (-1,-1), 6),
    ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ("LEFTPADDING", (0,0), (-1,-1), 8),
]))
story.append(sku_tbl)
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 8 — MODEL SELECTION
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("8. Model Selection Strategy", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "Using the most capable model for every task is a common mistake. WarungAI uses "
    "different Claude models based on task complexity — balancing cost, speed, and quality.",
    sBody
))
story.append(space(8))

model_rows = [
    ["Agent / Task", "Model Used", "Why This Model", "Typical Tokens"],
    ["StockAgent", "No LLM", "Pure deterministic math. LLM adds latency, cost, no accuracy gain.", "0"],
    ["FinancialAgent", "No LLM", "Cash comparison is arithmetic. LLM would be overkill.", "0"],
    ["PriceAgent\n(web lookup)", "claude-haiku-4-5\n(Haiku)", "JSON extraction only. Haiku is 3-5x cheaper and faster than Sonnet. "
     "No complex reasoning needed.", "~200 in/out"],
    ["OrchestratorAgent", "claude-sonnet-4-6\n(Sonnet)", "Synthesising multi-domain data requires strong contextual reasoning. "
     "Sonnet quality directly impacts recommendation accuracy.", "~800 in, 400 out"],
    ["TelegramAgent", "claude-sonnet-4-6\n(Sonnet)", "Multi-language generation, structured card layout, "
     "tone matching for non-technical shop owner. Quality matters.", "~1200 in, 600 out"],
]
mdl_tbl = Table(model_rows, colWidths=[2.8*cm, 3*cm, 7.2*cm, 1.5*cm])
mdl_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8),
    ("LEADING", (0,0), (-1,-1), 13),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("BACKGROUND", (0,3), (-1,3), CYAN_L),
    ("BACKGROUND", (0,4), (-1,5), VIOLET_L),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "TOP"),
    ("TOPPADDING", (0,0), (-1,-1), 7),
    ("BOTTOMPADDING", (0,0), (-1,-1), 7),
    ("LEFTPADDING", (0,0), (-1,-1), 7),
]))
story.append(mdl_tbl)
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 9 — RESILIENCE
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("9. Resilience & Production Patterns", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph("9.1 Claude API Overload Retry (HTTP 529)", sH2))
story.append(Paragraph(
    "def _claude(**kwargs):\n"
    "    for attempt in range(4):\n"
    "        try:\n"
    "            return client.messages.create(**kwargs)\n"
    "        except Exception as e:\n"
    "            if ('529' in str(e) or 'overloaded' in str(e).lower()) and attempt < 3:\n"
    "                time.sleep(2 ** attempt)  # 1s → 2s → 4s (exponential backoff)\n"
    "                continue\n"
    "            raise  # other errors propagate immediately",
    sCode
))
story.append(space(4))

story.append(Paragraph("9.2 Supabase Transient Error Retry (Cloudflare 1101)", sH2))
story.append(Paragraph(
    "def _db(fn, *args, retries=3, delay=2.0, **kwargs):\n"
    "    for attempt in range(retries):\n"
    "        try:\n"
    "            return fn(*args, **kwargs)\n"
    "        except Exception as e:\n"
    "            if attempt < retries - 1:\n"
    "                time.sleep(delay * (attempt + 1))  # 2s, 4s, 6s (linear backoff)\n"
    "            else:\n"
    "                raise",
    sCode
))
story.append(space(4))

story.append(Paragraph("9.3 Chunked Bulk Inserts (PriceCatcher Data)", sH2))
story.append(Paragraph(
    "PriceCatcher monthly CSV has 1M+ rows. Inserting in one call times out Supabase's "
    "PostgREST worker. Solution: chunked insertion with size 200.",
    sBody
))
story.append(Paragraph(
    "def save_market_prices_bulk(records):\n"
    "    chunk_size = 200\n"
    "    for i in range(0, len(rows), chunk_size):\n"
    "        chunk = rows[i:i + chunk_size]\n"
    "        _db(lambda c=chunk: sb.table('market_prices').insert(c).execute())",
    sCode
))
story.append(space(4))

story.append(Paragraph("9.4 In-Memory Price Cache (ILIKE Avoidance)", sH2))
story.append(Paragraph(
    "ILIKE queries on large tables crash PostgREST (Cloudflare 1101 error). "
    "Solution: maintain a daily in-memory dict of cached web prices, refreshed at midnight.",
    sBody
))
story.append(Paragraph(
    "_web_price_cache: dict[str, str] = {}  # item_key → fetched_date\n\n"
    "def get_web_price_date(item_name: str) -> str | None:\n"
    "    global _web_price_cache, _web_price_cache_date\n"
    "    if _web_price_cache_date != date.today().isoformat():\n"
    "        _web_price_cache = {}  # expire daily\n"
    "    return _web_price_cache.get(_web_cache_key(item_name))",
    sCode
))
story.append(space(4))

story.append(Paragraph("9.5 Thread-Safe Event Emission", sH2))
story.append(Paragraph(
    "The agent pipeline runs in a background thread. Multiple concurrent runs (rare but "
    "possible) would cause race conditions on the shared _runs dict. A threading.Lock() "
    "protects all writes. Reads on the polling endpoint do not need locks because Python's "
    "GIL protects simple dict reads.",
    sBody
))
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 10 — SCHEDULER
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("10. Scheduler & Autonomous Operation", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph(
    "The system is designed to operate with zero daily human interaction. "
    "APScheduler runs three background jobs:",
    sBody
))
story.append(space(8))

sched_rows = [
    ["Time", "Job", "What It Does"],
    ["07:00 daily", "fetch_prices_job()", "Downloads today's PriceCatcher data from OpenDOSM API.\nSaves to market_prices table (chunked 200/batch).\nDeletes yesterday's records to control table size."],
    ["08:00 daily", "morning_alert_job()", "Calls refresh_web_prices_job() for critical items not in PriceCatcher.\nRuns full run_multi_agent(..., morning_mode=True).\nSends morning briefing to Telegram even if no critical items."],
    ["Every 6h", "scheduled_run()", "Full run_multi_agent() pipeline.\nSaves insights to agent_insights table.\nSends Telegram alert if any critical/low stock."],
]
sched_tbl = Table(sched_rows, colWidths=[2.8*cm, 3.5*cm, 8.2*cm])
sched_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8.5),
    ("LEADING", (0,0), (-1,-1), 13),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "TOP"),
    ("TOPPADDING", (0,0), (-1,-1), 8),
    ("BOTTOMPADDING", (0,0), (-1,-1), 8),
    ("LEFTPADDING", (0,0), (-1,-1), 8),
]))
story.append(sched_tbl)
story.append(space(10))

story.append(colored_box([
    Paragraph("<b>Why APScheduler, not Celery or cron?</b>", sH3),
    Paragraph(
        "APScheduler runs in-process — no separate worker, no Redis, no broker. "
        "For a single-server deployment serving one shop, this is the right tool. "
        "Celery would add significant operational overhead (Redis, worker management) "
        "with no benefit. External cron can't access the FastAPI process's in-memory state. "
        "APScheduler is the pragmatic choice for this scale.",
        sBody
    )
], bg=ORANGE_L, border=ORANGE))
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 11 — FRONTEND
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("11. Frontend Architecture", sH1))
story.append(hr(VIOLET, 1.5))

story.append(Paragraph("11.1 SPA Shell — Why No Next.js Router?", sH2))
story.append(Paragraph(
    "The dashboard has a 120-second countdown timer that must persist while the user "
    "navigates between tabs (Inventory, Logs, Settings, etc.). Next.js's file-based router "
    "unmounts and remounts pages on navigation — this would reset the countdown timer. "
    "Solution: ClientShell.tsx mounts ALL five pages simultaneously in the DOM, toggling "
    "visibility with CSS `hidden` class. Navigation updates the URL with window.history.pushState() "
    "but never triggers a remount.",
    sBody
))
story.append(space(6))

story.append(Paragraph("11.2 Multilingual System", sH2))
story.append(Paragraph(
    "LanguageContext.tsx provides a React context with translations for four languages: "
    "Bahasa Malaysia, English, Mandarin Chinese, Tamil. Every UI string is accessed via "
    "t.key_name — e.g. t.dash_title, t.inv_col_market_price. The selected language is "
    "also passed to the backend on every agent run and chat request, instructing Claude "
    "to compose all outputs (Telegram message, chat response) in that language. "
    "Language preference is persisted in Supabase settings table.",
    sBody
))
story.append(space(6))

story.append(Paragraph("11.3 API Route Map", sH2))
api_rows = [
    ["Method", "Endpoint", "Purpose"],
    ["POST", "/api/agent/start", "Async: start pipeline, returns run_id"],
    ["GET", "/api/agent/events/{run_id}", "Poll events with offset for live feed"],
    ["GET", "/api/inventory", "All products + latest AI insights merged"],
    ["GET", "/api/market-prices", "Today's cached PriceCatcher prices"],
    ["POST", "/api/market-prices/fetch", "Trigger fresh PriceCatcher download"],
    ["GET", "/api/cashflow", "7-day revenue/expense trend"],
    ["GET", "/api/alerts", "Active stock/price alert objects"],
    ["GET", "/api/logs", "Agent decision audit trail"],
    ["POST", "/api/chat", "Conversational chat with inventory context"],
    ["POST", "/api/simulate?days=3", "Demo: burn stock by N days of sales"],
    ["POST", "/api/inventory/reset", "Demo: refill all products to 30+ units"],
    ["POST", "/api/telegram/config", "Save Telegram chat_id"],
    ["POST", "/api/telegram/test", "Send test message to verify connection"],
]
api_tbl = Table(api_rows, colWidths=[1.8*cm, 5.5*cm, CONTENT_W - 7.3*cm])
api_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8),
    ("LEADING", (0,0), (-1,-1), 13),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "TOP"),
    ("TOPPADDING", (0,0), (-1,-1), 6),
    ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ("LEFTPADDING", (0,0), (-1,-1), 7),
]))
story.append(api_tbl)
story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# SECTION 12 — KILLER Q&A
# ══════════════════════════════════════════════════════════════════════════════
story.append(Paragraph("12. KILLER Q&A — Senior AI Engineer Edition", sH1))
story.append(hr(RED, 2))
story.append(Paragraph(
    "These are the hardest, most probing questions a senior AI/ML engineer or analyst "
    "would ask — and the exact answers to give. Know these cold.",
    sBody
))
story.append(space(10))

qa_pairs = [
    # FOUNDATIONAL
    ("CATEGORY: AGENTIC AI FUNDAMENTALS", None, DARK),

    ("Why do you call this 'agentic'? Couldn't it just be a scripted pipeline?",
     "A scripted pipeline has a fixed execution sequence: A → B → C → D, always. "
     "An agentic system has Claude deciding the sequence. After calling check_stock_levels(), "
     "Claude decides WHICH products warrant predict_stockout() — it may call it for 3 of 10 "
     "products based on reasoning, not for all. It decides when to stop the tool-use loop. "
     "It decides whether the financial data warrants a warning in the final message. "
     "The decision logic lives in Claude, not in the application code.",
     None),

    ("What's the difference between your system and just chaining prompts?",
     "Prompt chaining means: output of prompt A becomes input of prompt B — fixed, linear, "
     "no reasoning about what to do next. WarungAI's agents use tool use: Claude sees "
     "real-world data (stock levels, prices, cashflow), reasons about it, and decides what "
     "actions to take. The Orchestrator agent receives all prior agent outputs as structured "
     "data and synthesises them — it's not just passing text through a chain, it's reasoning "
     "across multiple data domains simultaneously.",
     None),

    ("Is this really 'multi-agent' or just multiple API calls?",
     "Multiple API calls would be: call Claude 5 times with different prompts. Multi-agent "
     "means: multiple agents with distinct responsibilities, specialised tools, and structured "
     "output interfaces, operating as part of a coordinated system. Each WarungAI agent "
     "has: (1) a defined role, (2) specific tools it can call, (3) a typed output contract, "
     "(4) its own system prompt tuned for its task. The Orchestrator is specifically designed "
     "to synthesise outputs from sub-agents — that's the multi-agent pattern.",
     None),

    ("Why not use a single agent with all tools?",
     "Three reasons. First, prompt quality: a single system prompt trying to describe stock "
     "analysis, price comparison, financial assessment, and Telegram formatting becomes "
     "incoherent — Claude performs worse. Second, model selection: we can use Haiku for "
     "price extraction (cheap) and Sonnet for synthesis (accurate). A single agent must use "
     "one model for everything. Third, independent retries: if the Telegram agent fails, "
     "we can retry just that step without re-running the stock analysis.",
     None),

    # TOOL USE
    ("CATEGORY: TOOL USE & CLAUDE API", None, DARK),

    ("How does tool use actually work at the API level?",
     "You send a messages array and a tools array to the Claude API. Each tool has a name, "
     "description, and input_schema (JSON Schema). Claude responds with either text (stop_reason "
     "= 'end_turn') or a tool_use block containing: id, name, and input dict. Your application "
     "executes the tool, then appends the assistant message (containing the tool_use block) and "
     "a new user message (containing a tool_result block with tool_use_id and the result). "
     "Claude then continues reasoning. This loop repeats until stop_reason = 'end_turn'.",
     None),

    ("How does Claude decide which tool to call?",
     "Claude uses the tool's description field and its input_schema to decide when and how "
     "to call it. It's semantic reasoning — Claude understands that 'predict days until "
     "stockout based on 14-day sales history' is relevant after it sees a product with "
     "current_stock below reorder_point. This is why description quality matters enormously. "
     "Poor descriptions cause tool calling failures — Claude either won't call the tool or "
     "will call it with wrong arguments.",
     None),

    ("What happens if Claude hallucinates a tool name or wrong parameter?",
     "The Anthropic API validates tool_use blocks against the tool schemas before returning "
     "them. If Claude tries to call a tool that doesn't exist or passes a parameter of the "
     "wrong type, the API returns a validation error — not a successful response. Our "
     "dispatch_tool() function also has a fallback that returns an error message for unknown "
     "tool names, which Claude can then reason about.",
     None),

    ("Can Claude call multiple tools in one response?",
     "Yes. Claude can return multiple tool_use blocks in a single response — for example, "
     "calling predict_stockout for 5 products simultaneously. The application dispatches "
     "all of them and returns all results in a single user message with multiple tool_result "
     "blocks. This is important for parallelism — the StockAgent doesn't call predict_stockout "
     "sequentially; Claude can batch them.",
     None),

    # ARCHITECTURE
    ("CATEGORY: ARCHITECTURE DECISIONS", None, DARK),

    ("Why Supabase and not a local PostgreSQL?",
     "Supabase provides managed PostgreSQL with a REST API (PostgREST) and real-time "
     "subscriptions. For a shop owner running this as a service, zero-ops database management "
     "is critical. The trade-off is PostgREST's limitations — it doesn't handle ILIKE on "
     "large tables well (crashes with Cloudflare 1101). We mitigate this with in-memory "
     "caching for web price lookups. A local PostgreSQL would be faster but requires DevOps.",
     None),

    ("Why polling every 500ms for events instead of WebSockets or SSE?",
     "WebSockets require a persistent connection, which is problematic on serverless platforms "
     "(Vercel functions, AWS Lambda). SSE requires the HTTP response to stay open. Both have "
     "operational complexity. Polling with an offset parameter is stateless, works on any "
     "deployment, and 500ms latency is imperceptible for a 3-5 second pipeline. The offset "
     "ensures we only fetch new events each poll — no re-processing, no duplicates.",
     None),

    ("Why APScheduler and not an external job queue?",
     "For a single-server deployment, APScheduler runs in-process. No Redis, no Celery, "
     "no external broker. The scheduled jobs (price fetch, morning alert, 6h check) are "
     "not CPU-intensive and don't need distributed execution. If this scaled to 1000 shops, "
     "we'd move to Celery Beat + Redis. But premature scaling infrastructure is a maintenance "
     "burden — APScheduler is the right tool for current scale.",
     None),

    ("Why is the frontend a SPA shell instead of using Next.js routing?",
     "Next.js file-based routing unmounts page components on navigation. This resets all "
     "React state — including the 120-second countdown timer on the dashboard. The timer "
     "must persist while the user browses inventory, logs, or settings. CSS-toggling "
     "all pages in DOM preserves state. The trade-off is slightly higher initial load "
     "(all pages load upfront) but since this is an internal tool with no SEO requirements, "
     "that's acceptable.",
     None),

    # DATA / PRICING
    ("CATEGORY: DATA & PRICING INTELLIGENCE", None, DARK),

    ("How accurate is the PriceCatcher data?",
     "PriceCatcher is the Malaysian government's official retail price monitoring programme "
     "under KPDNK (Ministry of Domestic Trade). Prices are collected daily from registered "
     "premises. Accuracy varies by premise — urban Penang is very well covered. The data "
     "reflects observed retail prices, not supplier prices. There is a known lag: prices "
     "are typically 1-2 days behind for physical store visits. For the use case (compare "
     "market price vs contracted supplier price), this accuracy is sufficient.",
     None),

    ("What if the Claude Haiku web price search returns a wrong price?",
     "Three safeguards. First, the prompt asks for JSON-only output with a specific structure "
     "— non-JSON responses are caught and logged as failures. Second, the returned price is "
     "labelled as source: 'ai_research' in the market_prices table — the Orchestrator's "
     "system prompt is aware that web-researched prices are estimates. Third, the cache "
     "stores the fetched_date — if a price is from today, it won't be re-fetched, but "
     "the Orchestrator is instructed to caveat AI-sourced prices when making recommendations.",
     None),

    # PRODUCTION / SAFETY
    ("CATEGORY: PRODUCTION & SAFETY", None, DARK),

    ("What happens if the Claude API is down?",
     "The _claude() wrapper retries 4 times with exponential backoff for HTTP 529 "
     "(overloaded). For genuine outages (network errors, 500s), the exception propagates "
     "to the agent's run() method, which catches it, emits an error event to the frontend "
     "feed, marks the run as done with an error status, and returns. The scheduled job "
     "will retry at the next interval (6 hours). The system degrades gracefully — "
     "no crashes, no data loss.",
     None),

    ("Could this system make a bad recommendation that costs the owner money?",
     "Yes — any autonomous system can be wrong. Mitigations: (1) The Orchestrator's prompt "
     "explicitly says 'be specific about quantities and sources — be wrong in a conservative "
     "direction if uncertain'. (2) All recommendations are sent as Telegram messages — the "
     "owner reads them and decides whether to act. We are not auto-placing orders. "
     "(3) The Financial Agent explicitly warns about cashflow risk and suggests deferring "
     "items if can_afford is False. The system recommends; the human decides.",
     None),

    ("What's the system's biggest technical limitation right now?",
     "Three honest limitations. First, the 10-SKU PriceCatcher constraint — non-essential "
     "products rely on Haiku web search which has lower accuracy. Second, sales history "
     "depends on manual entry — if a shop owner doesn't log sales, the predict_stockout "
     "algorithm has no data and defaults to days_left=999 (safe but useless). Third, "
     "the in-memory event store (_runs dict) is not persisted — if the server restarts "
     "mid-run, events are lost. For production, these would move to Redis or the DB.",
     None),

    ("How do you prevent prompt injection in the conversational chat?",
     "The /api/chat endpoint receives user input and inserts it into the user message. "
     "The system prompt is set server-side and cannot be overridden by user input. "
     "Claude's architecture makes prompt injection from user content into system prompt "
     "impossible — the system prompt and user messages are separate API fields. "
     "The risk is jailbreaking the response (not injection), which is mitigated by "
     "Claude's built-in safety training and the narrow scope of the system prompt.",
     None),

    # SCALING
    ("CATEGORY: SCALING & FUTURE", None, DARK),

    ("How would you scale this to 1000 shops?",
     "Four changes. First, multi-tenant DB: add shop_id to all tables, row-level security "
     "in Supabase. Second, distributed job queue: Celery + Redis Beat, one scheduled_run "
     "job per shop_id. Third, persistent event store: Redis pub/sub instead of in-memory "
     "_runs dict. Fourth, API rate limits: the current system makes 3-5 Claude API calls "
     "per run — at 1000 shops × 4 runs/day = 16,000+ calls/day, which requires Anthropic "
     "enterprise rate limits and billing planning.",
     None),

    ("Why not use LangChain or LangGraph for the agent orchestration?",
     "Deliberate choice. LangChain adds abstraction layers that obscure what's actually "
     "happening — debugging becomes harder. LangGraph is powerful for complex DAG-based "
     "workflows but adds significant complexity for a sequential pipeline. Using the raw "
     "Anthropic SDK means: full control over the message structure, clear visibility into "
     "every API call, no version dependency issues, and easier debugging. For a system "
     "with 5 agents in a known sequence, the framework overhead is not justified.",
     None),

    ("What would you add next to make this more genuinely agentic?",
     "Three high-value additions. First, memory: store past recommendations and their "
     "outcomes — did the owner follow the advice? Did stock recover? Claude could learn "
     "shop-specific patterns. Second, auto-ordering: integrate with supplier APIs to "
     "automatically place orders for critical items below a safety threshold, with human "
     "approval via Telegram reply. Third, demand forecasting: replace the 14-day rolling "
     "average with a time-series model (Prophet or even a simple ARIMA) trained on the "
     "shop's full sales history — more accurate stockout predictions especially for "
     "seasonal items like Hari Raya or CNY.",
     None),
]

for item in qa_pairs:
    if item[1] is None:
        # Category header
        cat_tbl = Table(
            [[Paragraph(item[0], S("ch", fontSize=10, leading=14, textColor=WHITE,
                                   fontName="Helvetica-Bold", alignment=TA_CENTER))]],
            colWidths=[CONTENT_W]
        )
        cat_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (-1,-1), item[2]),
            ("TOPPADDING", (0,0), (-1,-1), 8),
            ("BOTTOMPADDING", (0,0), (-1,-1), 8),
        ]))
        story.append(space(8))
        story.append(cat_tbl)
        story.append(space(6))
    else:
        q, a, _ = item
        q_tbl = Table(
            [[Paragraph("Q", S("ql", fontSize=10, leading=13, textColor=WHITE,
                               fontName="Helvetica-Bold", alignment=TA_CENTER)),
              Paragraph(q, S("qq", fontSize=9.5, leading=14, textColor=RED,
                             fontName="Helvetica-Bold"))]],
            colWidths=[0.8*cm, CONTENT_W - 0.8*cm]
        )
        q_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (0,0), RED),
            ("BACKGROUND", (1,0), (1,0), RED_L),
            ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
            ("TOPPADDING", (0,0), (-1,-1), 7),
            ("BOTTOMPADDING", (0,0), (-1,-1), 7),
            ("LEFTPADDING", (0,0), (-1,-1), 7),
            ("BOX", (0,0), (-1,-1), 0.5, RED),
        ]))
        a_tbl = Table(
            [[Paragraph("A", S("al", fontSize=10, leading=13, textColor=WHITE,
                               fontName="Helvetica-Bold", alignment=TA_CENTER)),
              Paragraph(a, sA)]],
            colWidths=[0.8*cm, CONTENT_W - 0.8*cm]
        )
        a_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (0,0), GREEN),
            ("BACKGROUND", (1,0), (1,0), LIGHT),
            ("VALIGN", (0,0), (-1,-1), "TOP"),
            ("TOPPADDING", (0,0), (-1,-1), 7),
            ("BOTTOMPADDING", (0,0), (-1,-1), 7),
            ("LEFTPADDING", (0,0), (-1,-1), 7),
            ("BOX", (0,0), (-1,-1), 0.5, BORDER),
        ]))
        story.append(q_tbl)
        story.append(a_tbl)
        story.append(space(6))

# ══════════════════════════════════════════════════════════════════════════════
# FINAL PAGE — CHEAT SHEET
# ══════════════════════════════════════════════════════════════════════════════
story.append(PageBreak())

cheat_header = Table(
    [[Paragraph("QUICK REFERENCE CHEAT SHEET", S("cs", fontSize=16, leading=20,
                textColor=WHITE, fontName="Helvetica-Bold", alignment=TA_CENTER))]],
    colWidths=[CONTENT_W]
)
cheat_header.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,-1), VIOLET),
    ("TOPPADDING", (0,0), (-1,-1), 14),
    ("BOTTOMPADDING", (0,0), (-1,-1), 14),
]))
story.append(cheat_header)
story.append(space(12))

cheat_rows = [
    ["QUESTION", "ONE-LINE ANSWER"],
    ["What type of AI system is this?", "Sequential orchestrated multi-agent AI pipeline using Claude native tool use"],
    ["What model(s)?", "Sonnet 4.6 (reasoning), Haiku 4.5 (price extraction), No LLM (stock math, financial calc)"],
    ["How do agents communicate?", "Explicit structured handoff — Python dict passed as function argument, no shared state"],
    ["How does tool use work?", "Claude returns tool_use blocks → app dispatches → tool_result injected → Claude reasons → loop"],
    ["Where does price data come from?", "3 tiers: Malaysian govt PriceCatcher API → registered supplier DB → Claude Haiku web research"],
    ["How is it real-time?", "Background thread + HTTP polling every 500ms on /api/agent/events/{run_id} with offset"],
    ["How does it handle failures?", "Exponential backoff on 529, linear backoff on DB errors, graceful skip if no price found"],
    ["Is it fully autonomous?", "Yes — APScheduler: 7am price fetch, 8am morning alert, every 6h stock check"],
    ["Why 5 agents not 1?", "Separation of concern + model selection per task + cleaner prompts + independent retries"],
    ["Why not LangChain?", "Raw SDK = full control, easier debugging, no abstraction overhead for a known-sequence pipeline"],
    ["What DB?", "Supabase (managed PostgreSQL) — 9 tables: products, sales, suppliers, market_prices, cashflow, agent_logs..."],
    ["Can it make wrong decisions?", "Yes — mitigated by: conservative prompting, human approval via Telegram (no auto-order), cashflow guardrail"],
    ["Biggest limitation?", "10-SKU PriceCatcher constraint, sales history requires manual entry, in-memory events not persisted"],
    ["How to scale to 1000 shops?", "Multi-tenant DB + Celery/Redis job queue + Redis event store + Anthropic enterprise limits"],
]
cheat_tbl = Table(cheat_rows, colWidths=[5.5*cm, CONTENT_W - 5.5*cm])
cheat_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,0), DARK),
    ("TEXTCOLOR", (0,0), (-1,0), WHITE),
    ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE", (0,0), (-1,-1), 8),
    ("LEADING", (0,0), (-1,-1), 13),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [LIGHT, WHITE]),
    ("GRID", (0,0), (-1,-1), 0.5, BORDER),
    ("VALIGN", (0,0), (-1,-1), "TOP"),
    ("TOPPADDING", (0,0), (-1,-1), 6),
    ("BOTTOMPADDING", (0,0), (-1,-1), 6),
    ("LEFTPADDING", (0,0), (-1,-1), 7),
]))
story.append(cheat_tbl)
story.append(space(16))

footer_tbl = Table(
    [[Paragraph(
        "WarungAI — Autonomous Multi-Agent AI for Malaysian Kedai Runcit | "
        "Built on Claude (Anthropic) | Powered by PriceCatcher (OpenDOSM) | "
        "Supabase + FastAPI + Next.js",
        sFooter
    )]],
    colWidths=[CONTENT_W]
)
footer_tbl.setStyle(TableStyle([
    ("BACKGROUND", (0,0), (-1,-1), LIGHT),
    ("BOX", (0,0), (-1,-1), 0.5, BORDER),
    ("TOPPADDING", (0,0), (-1,-1), 8),
    ("BOTTOMPADDING", (0,0), (-1,-1), 8),
]))
story.append(footer_tbl)

# ── Build ─────────────────────────────────────────────────────────────────────
doc.build(story)
print(f"PDF saved: {OUTPUT}")
