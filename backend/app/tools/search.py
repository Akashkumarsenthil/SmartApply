"""Web search tool using Tavily."""

import os
import httpx

TAVILY_API_KEY = os.getenv("TAVILY_API_KEY", "")


async def web_search(query: str, max_results: int = 5) -> str:
    """Search the web and return summarised results."""
    if TAVILY_API_KEY:
        return await _tavily_search(query, max_results)
    return (
        f"[Web search unavailable — set TAVILY_API_KEY in .env]\n"
        f"Simulated results for: {query}\n\n"
        f"1. CDL Truck Driver - FedEx Freight - San Jose, CA - $28-35/hr\n"
        f"2. Delivery Driver - Amazon DSP - Milpitas, CA - $22-26/hr\n"
        f"3. Route Driver - UPS - Santa Clara, CA - $30-38/hr\n"
        f"4. Local Truck Driver - Sysco - San Jose, CA - $25-32/hr\n"
        f"5. Warehouse Associate/Driver - Home Depot - Sunnyvale, CA - $20-25/hr\n"
    )


async def _tavily_search(query: str, max_results: int) -> str:
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            "https://api.tavily.com/search",
            json={
                "api_key": TAVILY_API_KEY,
                "query": query,
                "max_results": max_results,
                "search_depth": "basic",
            },
        )
        resp.raise_for_status()
        data = resp.json()
    results = data.get("results", [])
    formatted = []
    for r in results:
        formatted.append(f"**{r['title']}**\n{r['url']}\n{r.get('content', '')}\n")
    return "\n---\n".join(formatted) if formatted else "No results found."


TOOL_SCHEMA = {
    "type": "function",
    "function": {
        "name": "web_search",
        "description": (
            "Search the web for job listings, salary info, company details, "
            "or any current information needed. Use specific queries like "
            "'truck driver jobs San Jose CA 2026' for best results."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "The search query.",
                },
            },
            "required": ["query"],
        },
    },
}

TOOL_MAP = {"web_search": web_search}
