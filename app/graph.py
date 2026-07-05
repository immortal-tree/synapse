"""
Builds node/edge graph data for the frontend visualization.

Note on design: Cognee's internal graph (NetworkX by default) models
entity-level relationships extracted from text, not our own thread_id
concept directly. For a legible demo visualization — one node per
conversation thread, clustered by topic, with forgotten threads visibly
greyed out — we build this view from our own thread registry rather
than trying to reverse-engineer Cognee's internal entity graph. The
actual remember/recall/memify/forget calls are all real Cognee calls;
this endpoint is purely the presentation layer on top of that.
"""


def build_graph_data(threads: dict) -> dict:
    """
    threads: dict of thread_id -> {title, topic, status, summary, created_at, data_id}

    Returns {"nodes": [...], "edges": [...]} shaped for a force-graph
    style frontend (react-force-graph or similar).
    """
    nodes = []
    topic_groups: dict[str, list[str]] = {}

    for thread_id, data in threads.items():
        status = data.get("status", "active")
        topic = data.get("topic", "General")

        nodes.append({
            "id": thread_id,
            "label": data.get("title", thread_id),
            "topic": topic,
            "status": status,
            "summary": data.get("summary", ""),
            "created_at": data.get("created_at", ""),
            # Forgotten nodes render greyed-out/dimmed in the frontend
            "dimmed": status in ("forgotten", "superseded"),
        })

        topic_groups.setdefault(topic, []).append(thread_id)

    # Simple clustering heuristic for the demo: threads sharing the same
    # topic label get connected. This is a presentation-layer stand-in for
    # Cognee's actual graph traversal, which happens inside recall()/memify().
    edges = []
    for topic, thread_ids in topic_groups.items():
        for i in range(len(thread_ids)):
            for j in range(i + 1, len(thread_ids)):
                edges.append({
                    "source": thread_ids[i],
                    "target": thread_ids[j],
                    "relation": "same_topic",
                    "topic": topic,
                })

    return {"nodes": nodes, "edges": edges}