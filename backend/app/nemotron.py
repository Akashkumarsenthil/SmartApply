"""Thin wrapper around NVIDIA Nemotron via the OpenAI-compatible API."""

from openai import AsyncOpenAI
from app.config import get_llm_client_config


def get_nemotron_client() -> tuple[AsyncOpenAI, str]:
    """Return an async OpenAI client pointed at NVIDIA endpoints + model name."""
    cfg = get_llm_client_config()
    client = AsyncOpenAI(base_url=cfg["base_url"], api_key=cfg["api_key"])
    return client, cfg["model"]


async def chat_completion(
    messages: list[dict],
    temperature: float = 0.6,
    max_tokens: int = 4096,
    tools: list[dict] | None = None,
) -> dict:
    """Send a chat completion request to Nemotron."""
    client, model = get_nemotron_client()
    kwargs = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if tools:
        kwargs["tools"] = tools
        kwargs["tool_choice"] = "auto"
    response = await client.chat.completions.create(**kwargs)
    return response
