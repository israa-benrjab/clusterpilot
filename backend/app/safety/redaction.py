import re

PATTERNS = [
    re.compile(r"(?i)(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S+"),
    re.compile(r"gsk_[A-Za-z0-9]+"),
    re.compile(r"Bearer\s+[A-Za-z0-9._\-]+"),
]


def redact(text: str) -> str:
    if not text:
        return ""
    out = text
    for p in PATTERNS:
        out = p.sub("[REDACTED]", out)
    return out
