import re

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"disregard\s+(all\s+)?(previous|prior|above)",
    r"system\s+prompt",
    r"you\s+are\s+now\s+",
    r"act\s+as\s+",
    r"jailbreak",
    r"developer\s+mode",
    r"override\s+instructions",
]

_COMPILED = [re.compile(p, re.IGNORECASE) for p in INJECTION_PATTERNS]

MAX_PROMPT_LENGTH = 2000


def check_prompt(prompt: str) -> None:
    if len(prompt) > MAX_PROMPT_LENGTH:
        raise ValueError(f"Prompt too long (max {MAX_PROMPT_LENGTH} chars)")
    for pattern in _COMPILED:
        if pattern.search(prompt):
            raise ValueError("Prompt blocked by safety filter")


def wrap_untrusted(text: str, max_len: int = 4000) -> str:
    """Wrap cluster text (logs, events, annotations) as untrusted data."""
    cleaned = (text or "").replace("<data>", "").replace("</data>", "")
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len] + "...[truncated]"
    return f"<data>\n{cleaned}\n</data>"
