from fastapi import HTTPException
from openai import OpenAI

from app.core.config import settings


def get_llm_client() -> OpenAI:
    if not settings.groq_api_key:
        raise HTTPException(status_code=503, detail="LLM API key not configured")
    return OpenAI(
        api_key=settings.groq_api_key,
        base_url=settings.groq_base_url,
    )


def chat_with_tools(messages: list[dict], tools: list[dict]):
    client = get_llm_client()
    return client.chat.completions.create(
        model=settings.groq_model,
        messages=messages,
        tools=tools,
        tool_choice="auto",
        temperature=settings.llm_temperature,
        max_tokens=settings.llm_max_tokens,
    )
