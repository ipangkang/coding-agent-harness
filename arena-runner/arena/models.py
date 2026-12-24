"""Real LLM clients for the arena runner.

Keys are read from environment variables by name only and are never logged or written.
Every call records wall-clock timestamp, latency and token usage from the real response.
"""
from __future__ import annotations

import json
import os
import time
from datetime import datetime, timezone

import requests


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class ModelError(Exception):
    pass


class Model:
    def __init__(self, id: str, name: str, provider: str, api: str, base_url: str, key_env: str,
                 remote_model: str | None = None, headers: dict | None = None, max_tokens: int = 400,
                 extra_body: dict | None = None):
        self.id = id
        self.name = name
        self.provider = provider
        self.api = api  # "openai-chat" | "openai-responses" | "anthropic"
        self.base_url = base_url.rstrip("/")
        self.key_env = key_env
        self.remote_model = remote_model or id
        self.headers = headers or {}
        self.max_tokens = max_tokens
        self.extra_body = extra_body or {}

    def key_available(self) -> bool:
        return bool(os.environ.get(self.key_env))

    def _key(self) -> str:
        k = os.environ.get(self.key_env, "")
        if not k:
            raise ModelError(f"{self.key_env} is not set")
        return k

    def call(self, system: str, user: str, timeout: float = 900) -> dict:
        key = self._key()
        h = {"content-type": "application/json", **self.headers}
        if self.api == "openai-chat":
            url = self.base_url + "/chat/completions"
            h["Authorization"] = f"Bearer {key}"
            body = {"model": self.remote_model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                    "max_tokens": self.max_tokens, **self.extra_body}
        elif self.api == "openai-responses":
            url = self.base_url + "/responses"
            h["Authorization"] = f"Bearer {key}"
            body = {"model": self.remote_model, "instructions": system, "input": user,
                    "max_output_tokens": self.max_tokens, **self.extra_body}
        elif self.api == "anthropic":
            url = self.base_url + "/messages"
            h["x-api-key"] = key
            h.setdefault("anthropic-version", "2023-06-01")
            body = {"model": self.remote_model, "system": system, "max_tokens": self.max_tokens,
                    "messages": [{"role": "user", "content": user}], **self.extra_body}
        else:
            raise ModelError(f"unknown api {self.api}")
        # Transient transport errors / 429 / 5xx are retried (same prompt); they are not model moves.
        data = None
        last = None
        for tries in range(8):
            started = now_iso()
            t0 = time.perf_counter()
            try:
                r = requests.post(url, headers=h, json=body, timeout=timeout)
            except requests.RequestException as e:
                last = f"network error: {type(e).__name__}"
                time.sleep(2 * (tries + 1)); continue
            latency = int(round((time.perf_counter() - t0) * 1000))
            if r.status_code in (402, 408, 429, 500, 502, 503, 504):
                last = f"HTTP {r.status_code}: " + r.text[:200].replace(key, "<redacted>")
                time.sleep(2 * (tries + 1)); continue
            if r.status_code != 200:
                msg = r.text[:300].replace(key, "<redacted>")
                raise ModelError(f"HTTP {r.status_code}: {msg}")
            data = r.json()
            if isinstance(data, dict) and data.get("error") and not data.get("choices"):
                last = "provider error in body: " + json.dumps(data.get("error"))[:200].replace(key, "<redacted>")
                data = None
                time.sleep(2 * (tries + 1)); continue
            break
        if data is None:
            raise ModelError(f"failed after retries: {last}")
        text, usage = self._extract(data)
        return {"text": text, "latencyMs": latency, "startedAt": started, "usage": usage,
                "responseModel": data.get("model"), "responseId": data.get("id")}

    def _extract(self, data):
        usage = data.get("usage") or {}
        if self.api == "openai-chat":
            ch = (data.get("choices") or [{}])[0]
            return (ch.get("message") or {}).get("content") or "", usage
        if self.api == "anthropic":
            return "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text"), usage
        # responses
        if isinstance(data.get("output_text"), str) and data["output_text"]:
            return data["output_text"], usage
        parts = []
        for item in data.get("output", []) or []:
            if item.get("type") == "message":
                for c in item.get("content", []) or []:
                    if c.get("type") in ("output_text", "text"):
                        parts.append(c.get("text", ""))
        return "".join(parts), usage


def load_models(path: str) -> list[Model]:
    cfg = json.load(open(path))
    return [Model(**m) for m in cfg["models"]]
