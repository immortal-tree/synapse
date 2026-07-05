"""
MCP server exposing `search` and `fetch` tools backed by our Cognee memory
layer. Lets Claude Code / Claude Desktop pull relevant past chat context
directly, mirroring the Cortex demo's MCP integration.

Run standalone:
    uv run python mcp_server.py

Then point Claude Code / Desktop's MCP config at this process (stdio).
"""

import asyncio
import json
from mcp.server import Server
from mcp.server.stdio import stdio_server
from mcp.types import Tool, TextContent

from app.memory import recall_query
from app.main import THREADS  # shared in-memory registry from main.py

server = Server("cortex-memory")


@server.list_tools()
async def list_tools() -> list[Tool]:
    return [
        Tool(
            name="search",
            description=(
                "Search the user's remembered chat history for relevant past "
                "conversations using Cognee's hybrid semantic + graph search. "
                "Use this before answering questions where past context "
                "(previous decisions, past projects, prior plans) might help."
            ),
            inputSchema={
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Natural language search query"},
                    "top_k": {"type": "integer", "description": "Max results to return", "default": 5},
                },
                "required": ["query"],
            },
        ),
        Tool(
            name="fetch",
            description=(
                "Fetch the compact summary and metadata for a specific "
                "remembered thread by its thread_id (returned by search)."
            ),
            inputSchema={
                "type": "object",
                "properties": {
                    "thread_id": {"type": "string", "description": "Thread ID from a prior search result"},
                },
                "required": ["thread_id"],
            },
        ),
    ]


@server.call_tool()
async def call_tool(name: str, arguments: dict) -> list[TextContent]:
    if name == "search":
        query = arguments["query"]
        top_k = arguments.get("top_k", 5)
        results = await recall_query(query, top_k=top_k)
        return [TextContent(type="text", text=json.dumps(results, default=str, indent=2))]

    if name == "fetch":
        thread_id = arguments["thread_id"]
        thread = THREADS.get(thread_id)
        if not thread:
            return [TextContent(type="text", text=json.dumps({"error": "thread not found"}))]
        # Only return the compact summary, not full raw messages —
        # keeps injected context small and relevant, mirroring how the
        # Cortex reference demo scopes what gets pulled into the model.
        compact = {
            "thread_id": thread["thread_id"],
            "title": thread["title"],
            "summary": thread["summary"],
            "topic": thread["topic"],
            "status": thread["status"],
        }
        return [TextContent(type="text", text=json.dumps(compact, indent=2))]

    return [TextContent(type="text", text=json.dumps({"error": f"unknown tool: {name}"}))]


async def main():
    async with stdio_server() as (read_stream, write_stream):
        await server.run(read_stream, write_stream, server.create_initialization_options())


if __name__ == "__main__":
    asyncio.run(main())