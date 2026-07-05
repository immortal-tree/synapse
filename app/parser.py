"""
Parses a Claude.ai-style conversations.json export into a flat list of
thread objects ready for summarization + Cognee ingestion.

Expected input shape (per conversation):
{
  "uuid": str,
  "name": str,
  "created_at": ISO8601 str,
  "updated_at": ISO8601 str,
  "chat_messages": [
    {"uuid": str, "sender": "human"|"assistant", "text": str, "created_at": ISO8601 str},
    ...
  ]
}
"""

import json
import zipfile
import os
from dataclasses import dataclass, field
from typing import List


@dataclass
class Thread:
    thread_id: str
    title: str
    created_at: str
    updated_at: str
    messages: List[dict] = field(default_factory=list)

    def as_text_block(self) -> str:
        """Flattens the thread into plain text for summarization/ingestion."""
        lines = [f"Conversation: {self.title}", f"Started: {self.created_at}", ""]
        for msg in self.messages:
            role = "User" if msg["sender"] == "human" else "Assistant"
            lines.append(f"{role}: {msg['text']}")
        return "\n".join(lines)


def _load_json_from_zip(zip_path: str) -> list:
    """
    Extracts and parses the conversations JSON from inside a Claude-style
    export zip. Looks for any top-level .json file (real Claude exports name
    it conversations.json, but we don't hard-require that exact name in case
    the zip was repackaged).
    """
    with zipfile.ZipFile(zip_path, "r") as zf:
        json_names = [n for n in zf.namelist() if n.lower().endswith(".json")]
        if not json_names:
            raise ValueError(f"No .json file found inside zip: {zip_path}")
        # Prefer a file literally called conversations.json if present
        target = next(
            (n for n in json_names if os.path.basename(n).lower() == "conversations.json"),
            json_names[0],
        )
        with zf.open(target) as f:
            return json.load(f)


def parse_export(file_path: str) -> List[Thread]:
    """
    Reads a Claude export and returns a list of Thread objects.
    Accepts either:
      - a .zip file (as downloaded from Claude's Settings > Privacy > Export data)
      - a raw .json file (e.g. our synthetic demo data)
    """
    if file_path.lower().endswith(".zip"):
        raw = _load_json_from_zip(file_path)
    else:
        with open(file_path, "r", encoding="utf-8") as f:
            raw = json.load(f)

    threads = []
    for conv in raw:
        thread = Thread(
            thread_id=conv["uuid"],
            title=conv.get("name", "Untitled conversation"),
            created_at=conv.get("created_at", ""),
            updated_at=conv.get("updated_at", ""),
            messages=conv.get("chat_messages", []),
        )
        threads.append(thread)

    return threads


if __name__ == "__main__":
    # Quick standalone sanity check before wiring into the pipeline
    threads = parse_export("../data/synthetic_conversations.json")
    print(f"Parsed {len(threads)} threads\n")
    for t in threads:
        print(f"- [{t.thread_id}] {t.title} ({len(t.messages)} messages)")