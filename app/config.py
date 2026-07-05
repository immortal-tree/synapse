import os
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

# Cognee reads these for its internal enrichment calls. Cognee's LLMProvider
# enum doesn't have a native "groq" option (only openai/ollama/anthropic/
# custom/gemini/mistral/azure/bedrock/llama_cpp) — but Groq's API is
# OpenAI-compatible, so we use "custom" + point llm_endpoint at Groq directly.
COGNEE_LLM_API_KEY = os.getenv("LLM_API_KEY", GROQ_API_KEY)
COGNEE_LLM_PROVIDER = os.getenv("LLM_PROVIDER", "custom")
COGNEE_LLM_MODEL = os.getenv("LLM_MODEL", "openai/llama-3.3-70b-versatile")
COGNEE_LLM_ENDPOINT = os.getenv("LLM_ENDPOINT", "https://api.groq.com/openai/v1")

# Groq has no embeddings API, so embeddings run locally via fastembed —
# no API key needed, keeps this fully self-hosted (fits Open Source track).
COGNEE_EMBEDDING_PROVIDER = os.getenv("EMBEDDING_PROVIDER", "fastembed")
COGNEE_EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
COGNEE_EMBEDDING_DIMENSIONS = int(os.getenv("EMBEDDING_DIMENSIONS", "384"))

# File locations
DATA_DIR = os.getenv("DATA_DIR", "./data")
DEMO_EXPORT_FILE = os.path.join(DATA_DIR, "synthetic_conversations.json")

# Simple shared-secret gate for the deployed demo link (not real auth,
# just enough to stop randoms from poking at it if the form URL leaks)
DEMO_ACCESS_KEY = os.getenv("DEMO_ACCESS_KEY", "")