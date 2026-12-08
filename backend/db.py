import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "finance.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    # SQLite disables foreign keys by default per connection — must enable!
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        with conn:
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS companies (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ticker TEXT UNIQUE,
                    name TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    company_id INTEGER NOT NULL,
                    period TEXT NOT NULL,
                    fiscal_year INTEGER,
                    fiscal_quarter INTEGER,
                    overall_grade REAL NOT NULL,
                    analysis TEXT NOT NULL,
                    filename TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS report_metrics (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_id INTEGER NOT NULL,
                    metric_key TEXT NOT NULL,
                    score REAL NOT NULL,
                    note TEXT NOT NULL,
                    UNIQUE (report_id, metric_key),
                    FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS report_points (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_id INTEGER NOT NULL,
                    point_type TEXT NOT NULL CHECK (point_type IN ('strength', 'red_flag')),
                    content TEXT NOT NULL,
                    FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS report_financials (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_id INTEGER NOT NULL UNIQUE,
                    currency TEXT DEFAULT 'USD',
                    revenue_millions REAL,
                    revenue_growth_yoy_pct REAL,
                    gross_margin_pct REAL,
                    operating_margin_pct REAL,
                    net_income_millions REAL,
                    free_cash_flow_millions REAL,
                    eps_diluted REAL,
                    FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_reports_company ON reports(company_id);
                CREATE INDEX IF NOT EXISTS idx_companies_ticker ON companies(ticker);
            """)

            cols = {row["name"] for row in conn.execute("PRAGMA table_info(reports)").fetchall()}
            if "fiscal_year" not in cols:
                conn.execute("ALTER TABLE reports ADD COLUMN fiscal_year INTEGER")
            if "fiscal_quarter" not in cols:
                conn.execute("ALTER TABLE reports ADD COLUMN fiscal_quarter INTEGER")
    finally:
        conn.close()


def _get_or_create_company(conn: sqlite3.Connection, name: str, ticker: str | None) -> int:
    clean_ticker = ticker.strip().upper() if ticker and ticker.strip() else None
    clean_name = name.strip()

    if clean_ticker:
        row = conn.execute(
            "SELECT id FROM companies WHERE ticker = ?", (clean_ticker,)
        ).fetchone()
        if row:
            return row["id"]

    row = conn.execute(
        "SELECT id, ticker FROM companies WHERE LOWER(name) = LOWER(?)", (clean_name,)
    ).fetchone()
    if row:
        if clean_ticker and not row["ticker"]:
            conn.execute(
                "UPDATE companies SET ticker = ? WHERE id = ?", (clean_ticker, row["id"])
            )
        return row["id"]

    cur = conn.execute(
        "INSERT INTO companies (ticker, name) VALUES (?, ?)", (clean_ticker, clean_name)
    )
    return cur.lastrowid


def save_report(data: dict, filename: str | None = None, ticker: str | None = None) -> int:
    conn = get_connection()
    try:
        with conn:
            company_id = _get_or_create_company(conn, data["company"], ticker)

            cur = conn.execute(
                """
                INSERT INTO reports (
                    company_id, period, fiscal_year, fiscal_quarter,
                    overall_grade, analysis, filename
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    company_id,
                    data.get("period", "Unknown"),
                    data.get("fiscal_year"),
                    data.get("fiscal_quarter"),
                    float(data.get("overall_grade", 0.0)),
                    data.get("analysis", ""),
                    filename,
                ),
            )
            report_id = cur.lastrowid

            fin = data.get("financials") or {}
            conn.execute(
                """
                INSERT INTO report_financials (
                    report_id, currency, revenue_millions, revenue_growth_yoy_pct,
                    gross_margin_pct, operating_margin_pct, net_income_millions,
                    free_cash_flow_millions, eps_diluted
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    report_id,
                    fin.get("currency", "USD"),
                    fin.get("revenue_millions"),
                    fin.get("revenue_growth_yoy_pct"),
                    fin.get("gross_margin_pct"),
                    fin.get("operating_margin_pct"),
                    fin.get("net_income_millions"),
                    fin.get("free_cash_flow_millions"),
                    fin.get("eps_diluted"),
                ),
            )

            metrics = data.get("metrics", {})
            conn.executemany(
                """
                INSERT INTO report_metrics (report_id, metric_key, score, note)
                VALUES (?, ?, ?, ?)
                """,
                [
                    (report_id, key, float(val.get("score", 0)), val.get("note", ""))
                    for key, val in metrics.items()
                ],
            )

            points = [
                (report_id, "strength", s) for s in data.get("strengths", [])
            ] + [
                (report_id, "red_flag", f) for f in data.get("red_flags", [])
            ]
            if points:
                conn.executemany(
                    "INSERT INTO report_points (report_id, point_type, content) VALUES (?, ?, ?)",
                    points,
                )

            return report_id
    finally:
        conn.close()


def list_reports(ticker: str | None = None) -> list[dict]:
    conn = get_connection()
    try:
        base_sql = """
            SELECT
                r.id,
                c.ticker,
                c.name AS company,
                r.period,
                r.fiscal_year,
                r.fiscal_quarter,
                r.overall_grade,
                r.filename,
                r.created_at
            FROM reports r
            JOIN companies c ON c.id = r.company_id
        """
        if ticker:
            rows = conn.execute(
                base_sql + " WHERE c.ticker = ? ORDER BY r.created_at DESC, r.id DESC",
                (ticker.strip().upper(),),
            ).fetchall()
        else:
            rows = conn.execute(
                base_sql + " ORDER BY r.created_at DESC, r.id DESC"
            ).fetchall()

        return [dict(row) for row in rows]
    finally:
        conn.close()


def get_report_by_id(report_id: int) -> dict | None:
    conn = get_connection()
    try:
        report = conn.execute(
            """
            SELECT
                r.id,
                c.ticker,
                c.name AS company,
                r.period,
                r.fiscal_year,
                r.fiscal_quarter,
                r.overall_grade,
                r.analysis,
                r.filename,
                r.created_at
            FROM reports r
            JOIN companies c ON c.id = r.company_id
            WHERE r.id = ?
            """,
            (report_id,),
        ).fetchone()

        if not report:
            return None

        metrics_rows = conn.execute(
            "SELECT metric_key, score, note FROM report_metrics WHERE report_id = ?",
            (report_id,),
        ).fetchall()

        point_rows = conn.execute(
            "SELECT point_type, content FROM report_points WHERE report_id = ? ORDER BY id",
            (report_id,),
        ).fetchall()

        fin_row = conn.execute(
            """
            SELECT
                currency, revenue_millions, revenue_growth_yoy_pct,
                gross_margin_pct, operating_margin_pct, net_income_millions,
                free_cash_flow_millions, eps_diluted
            FROM report_financials
            WHERE report_id = ?
            """,
            (report_id,),
        ).fetchone()

        return {
            "id": report["id"],
            "ticker": report["ticker"],
            "company": report["company"],
            "period": report["period"],
            "fiscal_year": report["fiscal_year"],
            "fiscal_quarter": report["fiscal_quarter"],
            "overall_grade": report["overall_grade"],
            "analysis": report["analysis"],
            "filename": report["filename"],
            "created_at": report["created_at"],
            "financials": dict(fin_row) if fin_row else None,
            "metrics": {
                row["metric_key"]: {"score": row["score"], "note": row["note"]}
                for row in metrics_rows
            },
            "strengths": [r["content"] for r in point_rows if r["point_type"] == "strength"],
            "red_flags": [r["content"] for r in point_rows if r["point_type"] == "red_flag"],
        }
    finally:
        conn.close()


def get_company_trends(company: str | None = None, ticker: str | None = None) -> list[dict]:
    clean_ticker = ticker.strip().upper() if ticker and ticker.strip() else None
    clean_company = company.strip() if company and company.strip() else None
    if not clean_ticker and not clean_company:
        return []

    conn = get_connection()
    try:
        conditions = []
        params = []
        if clean_ticker:
            conditions.append("c.ticker = ?")
            params.append(clean_ticker)
        if clean_company:
            conditions.append("LOWER(c.name) = LOWER(?)")
            params.append(clean_company)

        where_clause = " OR ".join(conditions)
        sql = f"""
            SELECT
                r.id,
                c.ticker,
                c.name AS company,
                r.period,
                r.fiscal_year,
                r.fiscal_quarter,
                r.overall_grade,
                f.currency,
                f.revenue_millions,
                f.revenue_growth_yoy_pct,
                f.gross_margin_pct,
                f.operating_margin_pct,
                f.net_income_millions,
                f.free_cash_flow_millions,
                f.eps_diluted
            FROM reports r
            JOIN companies c ON c.id = r.company_id
            LEFT JOIN report_financials f ON f.report_id = r.id
            WHERE ({where_clause})
            ORDER BY
                COALESCE(r.fiscal_year, 0) ASC,
                COALESCE(r.fiscal_quarter, 0) ASC,
                r.id ASC
        """
        rows = conn.execute(sql, params).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()

def get_reports_by_ids(report_ids: list[int]) -> list[dict]:
    clean_ids = [int(rid) for rid in report_ids]
    if not clean_ids:
        return []

    placeholders = ",".join("?" for _ in clean_ids)
    conn = get_connection()
    try:
        sql = f"""
            SELECT
                r.id,
                c.ticker,
                c.name AS company,
                r.period,
                r.fiscal_year,
                r.fiscal_quarter,
                r.overall_grade,
                f.currency,
                f.revenue_millions,
                f.revenue_growth_yoy_pct,
                f.gross_margin_pct,
                f.operating_margin_pct,
                f.net_income_millions,
                f.free_cash_flow_millions,
                f.eps_diluted
            FROM reports r
            JOIN companies c ON c.id = r.company_id
            LEFT JOIN report_financials f ON f.report_id = r.id
            WHERE r.id IN ({placeholders})
            ORDER BY
                COALESCE(r.fiscal_year, 0) ASC,
                COALESCE(r.fiscal_quarter, 0) ASC,
                r.id ASC
        """
        rows = conn.execute(sql, clean_ids).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()

def delete_report(report_id: int) -> bool:
    conn = get_connection()
    try:
        with conn:
            cur = conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
            return cur.rowcount > 0
    finally:
        conn.close()

