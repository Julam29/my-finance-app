import os
import re
import json
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq
import pdfplumber
from groq import Groq, RateLimitError

ANALYZER_MODELS = [
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
]

base_dir = Path(__file__).resolve().parent
load_dotenv(base_dir / ".env")
load_dotenv(base_dir.parent / ".env")

client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

financial_terms = [
    # Income statement terms
    "revenue", "net income", "net loss", "earnings per share",
    "operating income", "gross profit", "ebitda", "sales",

    # Balance sheet terms
    "total assets", "total liabilities", "shareholders equity",
    "cash and cash equivalents", "long term debt", "working capital",

    # Cash flow terms
    "cash flow", "capital expenditure", "free cash flow",
    "operating activities", "investing activities",

    # General financial terms
    "financial highlights", "results of operations",
    "management discussion", "quarterly results",
    "year over year", "profit margin", "return on equity",

    # Forward looking / production indicators
    "production", "production guidance", "output",
    "tonnes processed", "ounces produced", "barrels produced",
    "guidance", "forecast", "outlook", "next quarter",
    "reserves", "reserve replacement",
    "order backlog", "pipeline",
    "capital projects", "expansion",

    "total debt", "long-term debt", "short-term debt",
    "notes payable", "debt obligations", "borrowings",
    "credit facility", "senior notes"
]


def extract_relevant_pages(filepath: str) -> str:
    with pdfplumber.open(filepath) as pdf:
        pages_text = []
        for i, page in enumerate(pdf.pages):
            extracted = page.extract_text()
            if not extracted:
                continue
            # Always keep page 1 (contains company title, quarter, and year)
            if i == 0 or any(term in extracted.lower() for term in financial_terms):
                pages_text.append(extracted)
        return "\n".join(pages_text)


def extract_relevant_paragraphs(text: str, keywords: list[str]) -> str:
    lines = text.split("\n")
    relevant = []

    for idx, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue
        has_date_header = bool(
            re.search(r"\b(Q[1-4]|20\d{2}|quarter ended|months ended)\b", stripped, re.IGNORECASE)
        )
        if idx < 20 or has_date_header or any(term in stripped.lower() for term in keywords):
            relevant.append(stripped)

    return "\n".join(relevant)


def grade_report(text: str) -> str:
    if not text:
        raise ValueError("Could not extract text — PDF may be a scanned image")

    print(f"Sending {len(text.split())} words to model")
    # print(f"Text preview:\n{text[:500].encode('ascii', errors='replace').decode('ascii')}")

    last_err = None
    for model_name in ANALYZER_MODELS:
        try:
            response = client.chat.completions.create(
                model=model_name,
                temperature=0.1,
                max_completion_tokens=4096,
                reasoning_effort="low",
                response_format={"type": "json_object"},
                messages=[
                    {
                        "role": "system",
                        "content": """You are a financial analyst. Analyze the financial statement and return ONLY a valid JSON object.
                        No markdown, no backticks, no extra text — just raw JSON.

                        ### Grading Scale (1-10)
                        1-2: Catastrophic — bankruptcy risk, massive losses, dividend suspended, large layoffs
                        3-4: Poor — missing expectations significantly, declining revenue, net losses
                        5: Below average — barely meeting expectations, weak margins, concerning debt
                        6: Average — meeting expectations, stable but unexciting metrics
                        7: Good — beating expectations moderately, healthy margins and growth
                        8: Strong — beating expectations clearly, strong cash flow, positive outlook
                        9: Excellent — significantly exceeding expectations across all metrics
                        10: Exceptional — record-breaking results, dominant market position

                        Return this exact JSON structure:
                        {
                            "company": "<company name here>",
                            "period": "<quarter and year stated in document>",
                            "fiscal_year": <4-digit integer year from document>,
                            "fiscal_quarter": <integer 1, 2, 3, or 4, or 0 if annual>,
                            "analysis": "<concise 3-5 sentence narrative analysis>",
                            "red_flags": ["flag 1", "flag 2"],
                            "strengths": ["strength 1", "strength 2"],
                            "financials": {
                                "currency": "USD",
                                "revenue_millions": 0.0,
                                "revenue_growth_yoy_pct": 0.0,
                                "gross_margin_pct": 0.0,
                                "operating_margin_pct": 0.0,
                                "net_income_millions": 0.0,
                                "free_cash_flow_millions": 0.0,
                                "eps_diluted": 0.0
                            },
                            "metrics": {
                                "revenue_growth":       {"score": 0, "note": "<1 concise sentence>"},
                                "gross_profit_margin":  {"score": 0, "note": "<1 concise sentence>"},
                                "cash_flow":            {"score": 0, "note": "<1 concise sentence>"},
                                "debt_levels":          {"score": 0, "note": "<1 concise sentence>"},
                                "production_growth":    {"score": 0, "note": "N/A if not applicable"},
                                "guidance_outlook":     {"score": 0, "note": "<1 concise sentence>"},
                                "eps_growth":           {"score": 0, "note": "<1 concise sentence>"}
                            },
                            "overall_grade": 0.0
                        }

                        ### Rules for scoring:
                        - Extract the EXACT reporting period and 4-digit year stated in the report title/header (e.g., if the document is for 2026, output 2026 — never change it to an earlier year).
                        - Keep "analysis" to 3-5 concise sentences and each metric "note" to 1 short sentence.
                        - If your note mentions a decline, concern, or missing data, score cannot exceed 6
                        - Missing data = score 5 or below
                        - Guidance and Outlook is weighted 2x vs other metrics
                        - EPS driven by buybacks or tax changes caps that score at 6
                        - For financial services companies, use transaction margin for gross profit margin
                        - Revenue growth that MISSED analyst estimates cannot score above 5, even if it's positive growth
                        - A score of 7 means you are beating expectations moderately, not just growing — if you are missing estimates, your score cannot be above 5 if the company missed ANY key metric
                        - Beating lowered expectations does NOT override poor YoY performance
                        - Missing your own guidance is more bearish than missing analyst estimates
                        - For EPS Growth, always use:
                            - Non-GAAP diluted EPS for the current quarter vs same quarter last year
                            - Never use full year EPS when analyzing a quarterly report
                            - If both GAAP and non-GAAP are available, use non-GAAP but note the GAAP figure
                        - When scoring debt levels, always consider debt relative to
                            - free cash flow and revenue — not as an absolute number.
                            - Debt below 2x annual free cash flow should score 7 or above.
                        For EPS extraction:
                            - Search for "diluted earnings per share", "adjusted EPS", "non-GAAP EPS"
                            - For fintechs, also look for "adjusted net income per share"
                            - If GAAP EPS is found but non-GAAP is not, use GAAP and note it
                            - NEVER score EPS as 5 simply because non-GAAP label is missing — if any EPS figure exists, use it
                            - SoFi specifically reports adjusted EPS in their earnings release
                        For cash flow assessment:
                            - If free cash flow is not explicitly labeled, look for:
                                - Operating cash flow
                                - Net income as a cash flow proxy
                                - EBITDA as a cash generation indicator
                            - NEVER score cash flow below 6 solely because FCF isn't labeled — if EBITDA margin is above 25% and net income is positive, cash flow score should be at least 7
                            - Missing FCF label ≠ poor cash flow generation
                        - For "financials", normalize ALL dollar totals to MILLIONS (e.g., $2.4B = 2400.0, $850M = 850.0, $500K = 0.5). Use null if a figure is not reported in the text.
                        - Use fiscal_quarter = 1, 2, 3, or 4 (or 0 if full-year annual report).
                        """
                        """
                        For bank and fintech companies like SoFi, Nubank, Chime, Robinhood:
                        - NEVER use debt-to-revenue to assess leverage — this is incorrect for banks
                        - Debt includes customer deposits and lending capital which are core business
                        operations, not corporate leverage
                        - Instead assess debt using:
                            - Tangible book value growth (SoFi: +56% YoY = strong)
                            - Net interest margin (SoFi: 5.98% = healthy for a bank)
                            - Deposit growth (SoFi: $5.3B added = strong)
                            - Tier 1 capital ratio if available
                        - Debt levels score should be 7+ if tangible book value is growing and
                        net interest margin is above 4%
                        - Member/customer growth is a PRIMARY metric alongside revenue growth
                        — 35% YoY member growth is exceptional for a financial institution
                        - For growth-stage fintechs, flat EBITDA guidance alongside raised revenue
                        guidance signals intentional reinvestment, NOT weakness — do not penalize
                        - EPS: use adjusted diluted EPS; for banks non-GAAP adjusted figures are
                        standard practice
                        - Weight guidance_outlook 3x instead of 2x for high-growth companies
                        growing revenue >25% YoY
                        """
                    },
                    {
                        "role": "user",
                        "content": text
                    }
                ]
            )
            print(f"Used model: {model_name} | Finish reason: {response.choices[0].finish_reason}")
            return response.choices[0].message.content
        except RateLimitError as e:
            print(f"Rate limited on {model_name}, trying next model...")
            last_err = e
    raise last_err



def safe_optional_float(val):
    if val is None or val == "":
        return None
    try:
        return float(val)
    except (ValueError, TypeError):
        return None


def safe_year_int(val) -> int | None:
    if val is None or val == "":
        return None
    match = re.search(r"(20\d{2})", str(val))
    if match:
        return int(match.group(1))
    try:
        yr = int(val)
        return yr + 2000 if yr < 100 else yr
    except (ValueError, TypeError):
        return None


def safe_quarter_int(val) -> int | None:
    if val is None or val == "":
        return None
    if isinstance(val, int):
        return val if 0 <= val <= 4 else None
    match = re.search(r"([0-4])", str(val))
    return int(match.group(1)) if match else None


def normalize_period_fields(data: dict) -> dict:
    fiscal_year = safe_year_int(data.get("fiscal_year"))
    fiscal_quarter = safe_quarter_int(data.get("fiscal_quarter"))

    # Fallback: parse from "period" string like "Q2 2026" if missing
    if fiscal_year is None or fiscal_quarter is None:
        match = re.search(r"Q([1-4])\s*'?(\d{2,4})", data.get("period", ""), re.IGNORECASE)
        if match:
            if fiscal_quarter is None:
                fiscal_quarter = int(match.group(1))
            if fiscal_year is None:
                yr = int(match.group(2))
                fiscal_year = yr + 2000 if yr < 100 else yr

    data["fiscal_year"] = fiscal_year
    data["fiscal_quarter"] = fiscal_quarter

    raw_fin = data.get("financials") or {}
    data["financials"] = {
        "currency": raw_fin.get("currency") or "USD",
        "revenue_millions": safe_optional_float(raw_fin.get("revenue_millions")),
        "revenue_growth_yoy_pct": safe_optional_float(raw_fin.get("revenue_growth_yoy_pct")),
        "gross_margin_pct": safe_optional_float(raw_fin.get("gross_margin_pct")),
        "operating_margin_pct": safe_optional_float(raw_fin.get("operating_margin_pct")),
        "net_income_millions": safe_optional_float(raw_fin.get("net_income_millions")),
        "free_cash_flow_millions": safe_optional_float(raw_fin.get("free_cash_flow_millions")),
        "eps_diluted": safe_optional_float(raw_fin.get("eps_diluted")),
    }
    return data


def safe_score(val) -> float:
    try:
        return float(val)
    except (ValueError, TypeError):
        return 0.0


def enforce_rules(data: dict) -> dict:
    metrics = data.get('metrics', {})
    data['overall_grade'] = safe_score(data.get('overall_grade'))
    data.setdefault('red_flags', [])

    reasons = []

    # Rule — missing data in note caps score at 5
    for key, val in metrics.items():
        note = val.get('note', '').lower()
        score = safe_score(val.get('score'))
        if any(phrase in note for phrase in ["not provided", "details not provided",
                                             "not available", "insufficient"]):
            if score > 5:
                metrics[key]['score'] = 5
                reasons.append(f"Capped {key}: missing data cannot score above 5")

    # Rule — EPS driven by non-GAAP or one-time items caps at 5
    if 'eps_growth' in metrics:
        eps_note = metrics['eps_growth'].get('note', '').lower()
        if any(phrase in eps_note for phrase in ["non-recurring", "one-time", "buyback",
                                                 "tax", "investment gain"]):
            if safe_score(metrics['eps_growth'].get('score')) > 5:
                metrics['eps_growth']['score'] = 5
                reasons.append("Capped EPS: driven by non-operational factors")

    # Rule — guidance mentioning declines caps guidance score at 4
    if 'guidance_outlook' in metrics:
        guidance_note = metrics['guidance_outlook'].get('note', '').lower()
        if any(phrase in guidance_note for phrase in ["decline", "lower", "offset",
                                                      "headwind", "decrease"]):
            if safe_score(metrics['guidance_outlook'].get('score')) > 4:
                metrics['guidance_outlook']['score'] = 4
                reasons.append("Capped guidance: note mentions declines or headwinds")

    scores = [safe_score(m.get('score')) for m in metrics.values() if safe_score(m.get('score')) > 0]

    low_metrics = [k for k, v in metrics.items() if 0 < safe_score(v.get('score')) <= 4]
    if low_metrics:
        data['overall_grade'] = min(data['overall_grade'], 4.0)
        reasons.append(f"Capped: low metric scores in {', '.join(low_metrics)}")

    if scores:
        average = sum(scores) / len(scores)
        if data['overall_grade'] > average + 1.5:
            data['overall_grade'] = round(average, 1)
            reasons.append(f"Corrected: grade exceeded metric average of {round(average, 1)}")

    data['red_flags'].extend(reasons)
    return data


def display_result(data: dict) -> None:
    grade = data['overall_grade']

    if grade >= 8:   emoji = "🟢"
    elif grade >= 6: emoji = "🟡"
    elif grade >= 4: emoji = "🟠"
    else:            emoji = "🔴"

    print(f"\n{'='*55}")
    print(f"  {data['company']} — {data['period']}")
    print(f"  {emoji} OVERALL GRADE: {grade}/10")
    print(f"{'='*55}")

    print(f"\nANALYSIS:\n{data['analysis']}")

    print("\nMETRIC BREAKDOWN:")
    for metric, values in data['metrics'].items():
        label = metric.replace('_', ' ').title()
        if values['note'].lower() == 'n/a if not applicable' or values['score'] == 0:
            print(f"  {label:<25} N/A")
        else:
            print(f"  {label:<25} {values['score']}/10 — {values['note']}")

    if data['strengths']:
        print("\nSTRENGTHS:")
        for s in data['strengths']:
            print(f"  ✓ {s}")

    if data['red_flags']:
        print("\nRED FLAGS:")
        for f in data['red_flags']:
            print(f"  ✗ {f}")

    print(f"\n{'='*55}\n")


def analyze_report(filepath: str, filename: str | None = None) -> dict:
    text = extract_relevant_pages(filepath)
    text = extract_relevant_paragraphs(text, financial_terms)

    if filename:
        text = f"Source filename: {filename}\n\n{text}"

    words = text.split()
    if len(words) > 3000:
        text = ' '.join(words[:3000])

    raw = grade_report(text)

    clean = raw.strip().replace("```json", "").replace("```", "").strip()
    clean = re.sub(r'<think>[\s\S]*?</think>', '', clean).strip()

    try:
        data = json.loads(clean)
        data = enforce_rules(data)
        data = normalize_period_fields(data)
        display_result(data)
        return data
    except json.JSONDecodeError:
        print("=== RAW MODEL OUTPUT ===")
        print(raw)
        print("=== END RAW OUTPUT ===")
        return {"error": "Failed to parse response"}


if __name__ == "__main__":
    pass