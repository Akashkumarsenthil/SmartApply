import os
from dotenv import load_dotenv

load_dotenv()

NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
TAVILY_API_KEY = os.getenv("TAVILY_API_KEY", "")
NVIDIA_MODEL = os.getenv("NVIDIA_MODEL", "nvidia/llama-3.3-nemotron-super-49b-v1")

NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"


def get_llm_client_config() -> dict:
    """Return the base_url and api_key for the active LLM provider."""
    if NVIDIA_API_KEY:
        return {
            "base_url": NVIDIA_BASE_URL,
            "api_key": NVIDIA_API_KEY,
            "model": NVIDIA_MODEL,
        }
    if OPENROUTER_API_KEY:
        return {
            "base_url": OPENROUTER_BASE_URL,
            "api_key": OPENROUTER_API_KEY,
            "model": f"nvidia/{NVIDIA_MODEL}" if not NVIDIA_MODEL.startswith("nvidia/") else NVIDIA_MODEL,
        }
    raise RuntimeError(
        "No API key found. Set NVIDIA_API_KEY or OPENROUTER_API_KEY in your .env file."
    )
