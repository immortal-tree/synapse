import asyncio
from app.memory import search_chunks

async def test():
    print("--- Raw scored search: 'RBC interview prep' ---")
    results = await search_chunks("RBC interview prep", top_k=5)
    for r in results:
        print(r)
        print()

asyncio.run(test())