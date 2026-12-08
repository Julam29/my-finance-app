import os
import tempfile
from pathlib import Path
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS

base_dir = Path(__file__).resolve().parent
load_dotenv(base_dir / ".env")
load_dotenv(base_dir.parent / ".env")

from analyzer import analyze_report
from data import get_pe_history
from db import init_db, save_report, list_reports, get_report_by_id, delete_report, get_company_trends, get_reports_by_ids

app = Flask(__name__)
CORS(app)
init_db()


@app.route("/api/analyze", methods=["POST"])
def analyze():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "Empty filename"}), 400

    ticker = request.form.get("ticker", "").strip().upper() or None

    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        temp_path = tmp.name
        file.save(temp_path)

    try:
        result = analyze_report(temp_path)
        if "error" in result:
            return jsonify(result), 400

        report_id = save_report(result, filename=file.filename, ticker=ticker)
        result["id"] = report_id
        result["ticker"] = ticker
        return jsonify(result), 200
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Analysis failed: {e}"}), 500
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


@app.route("/api/reports", methods=["GET"])
def get_reports():
    ticker = request.args.get("ticker")
    return jsonify(list_reports(ticker=ticker))


@app.route("/api/reports/<int:report_id>", methods=["GET"])
def get_report(report_id):
    report = get_report_by_id(report_id)
    if not report:
        return jsonify({"error": "Report not found"}), 404
    return jsonify(report)


@app.route("/api/reports/<int:report_id>", methods=["DELETE"])
def remove_report(report_id):
    if not delete_report(report_id):
        return jsonify({"error": "Report not found"}), 404
    return jsonify({"deleted": True})


@app.route("/api/pe-history/<ticker>", methods=["GET"])
def pe_history(ticker):
    chart_range = request.args.get("range", "1Y")
    try:
        return jsonify(get_pe_history(ticker, chart_range))
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/reports/trends", methods=["GET"])
def report_trends():
    ticker = request.args.get("ticker")
    company = request.args.get("company")
    if not ticker and not company:
        return jsonify({"error": "Provide ticker or company"}), 400
    return jsonify(get_company_trends(company=company, ticker=ticker))

@app.route("/api/reports/compare", methods=["GET"])
def compare_reports():
    raw_ids = request.args.get("ids", "")
    try:
        report_ids = [int(x.strip()) for x in raw_ids.split(",") if x.strip()]
    except ValueError:
        return jsonify({"error": "Invalid report IDs"}), 400

    if not report_ids:
        return jsonify([])
    return jsonify(get_reports_by_ids(report_ids))

if __name__ == "__main__":
    app.run(port=5000, debug=True)