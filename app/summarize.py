"""
Groq-based summarization: takes a flattened thread text block and returns
a short summary + topic tag. Used at ingestion time before a thread goes
into Cognee's remember(), and to label nodes for the graph view.
"""

import json
from groq import Groq

from app.config import GROQ_API_KEY, GROQ_MODEL

_client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

SUMMARY_SYSTEM_PROMPT = """You summarize chat conversation threads for a memory system.
Given a conversation, return ONLY a JSON object with these fields, nothing else:
{
  "summary": "1-2 sentence summary of what this thread was about and any decision/outcome",
  "topic": "a short, STABLE topic label naming the overarching subject — e.g. company or
             project name, like 'RBC recruitment' or 'Forge3 hackathon'. Use the SAME label
             for every thread about the same underlying subject, even if the specific angle
             changes (e.g. prep, rejection, and pivot threads about RBC should all use the
             same 'RBC recruitment' label) — this label is used to link related threads.",
  "status": "active" or "superseded" — mark 'superseded' only if the thread text itself
             indicates the plan/goal discussed is no longer relevant (e.g. rejected,
             deprioritized, replaced by something else)"
}
Do not include any preamble, explanation, or markdown formatting — JSON only."""


def summarize_thread(text_block: str) -> dict:
    """
    Calls Groq to produce a structured summary for one thread.
    Falls back to a naive summary if no Groq key is configured yet or on API error.
    """
    if _client is None:
        return _fallback_summary(text_block)

    try:
        response = _client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {"role": "system", "content": SUMMARY_SYSTEM_PROMPT},
                {"role": "user", "content": text_block},
            ],
            temperature=0.2,
            max_tokens=200,
        )

        raw = response.choices[0].message.content.strip()
        raw = raw.removeprefix("```json").removeprefix("```").removesuffix("```").strip()

        parsed = json.loads(raw)
        return {
            "summary": parsed.get("summary", ""),
            "topic": parsed.get("topic", "General"),
            "status": parsed.get("status", "active"),
        }
    except Exception as e:
        print(f"Warning: summarize_thread encountered error ({e}), using fallback summary.")
        return _fallback_summary(text_block)


def _fallback_summary(text_block: str, raw_response: str | None = None) -> dict:
    """Naive fallback so ingestion doesn't hard-fail without a Groq key."""
    first_line = text_block.strip().split("\n")[0].replace("Conversation: ", "")
    return {
        "summary": f"[no LLM summary available] {first_line}",
        "topic": first_line[:40],
        "status": "active",
        "raw_response": raw_response,
    }


if __name__ == "__main__":
    from app.parser import parse_export

    threads = parse_export("data/synthetic_conversations.json")
    # Test against the pivot thread (conv-003) — should detect "superseded" intent
    pivot = next(t for t in threads if t.thread_id == "conv-003")
    result = summarize_thread(pivot.as_text_block())
    print(json.dumps(result, indent=2))