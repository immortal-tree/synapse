"""
Tests the full /ingest/upload flow (including auto-forget + memify),
not just the standalone memory.py functions — this exercises the
actual endpoint logic in main.py.
"""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# Always reset first via the app's own endpoint — this clears Cognee's
# data AND our own THREADS/AUDIT_LOG registry + persisted file. Calling
# memory.forget_all() directly would only wipe Cognee's side, leaving
# stale THREADS/audit entries behind.
print("--- Resetting memory ---")
reset_result = client.post("/memory/reset").json()
print(reset_result)
print()

with open("data/synthetic_export.zip", "rb") as f:
    response = client.post(
        "/ingest/upload",
        files={"file": ("synthetic_export.zip", f, "application/zip")},
    )

print("--- Ingest response ---")
print(response.status_code)
result = response.json()
for t in result["threads"]:
    print(f"{t['thread_id']}: status={t['status']}, topic={t['topic']}")

print()
print("--- Audit log ---")
audit = client.get("/memory/audit").json()
for entry in audit["audit_log"]:
    print(entry)

print()
print("--- Query: current RBC status ---")
query_result = client.post("/query", json={"query": "what is the current status of RBC interview prep?"})
print(query_result.json())