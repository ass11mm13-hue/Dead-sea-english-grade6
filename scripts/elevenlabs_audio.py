#!/usr/bin/env python3
"""Replace the bundled pronunciation clips using the ElevenLabs text-to-speech API."""

import argparse
import base64
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


AUDIO_DECLARATION = re.compile(r"^const pronunciationAudio = (\{.*\});$", re.MULTILINE)
PROVIDER_DECLARATION = re.compile(r"^const PRONUNCIATION_PROVIDER = '[^']*';$", re.MULTILINE)
MAX_HTML_BYTES = 1_500_000


def synthesize(word, key, voice_id, model_id):
    url = (
        "https://api.elevenlabs.io/v1/text-to-speech/"
        f"{quote(voice_id, safe='')}?output_format=mp3_44100_64"
    )
    payload = {
        "text": word,
        "model_id": model_id,
        "language_code": "en",
        "voice_settings": {"stability": 0.75, "similarity_boost": 0.75, "speed": 0.85},
    }
    request = Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=40) as response:
            if response.headers.get_content_type() not in {"audio/mpeg", "audio/mp3"}:
                raise RuntimeError("ElevenLabs returned a response without MPEG audio.")
            audio = response.read(200_001)
    except HTTPError as exc:
        raise RuntimeError(f"ElevenLabs returned HTTP {exc.code} while generating {word!r}.") from None
    except (URLError, TimeoutError) as exc:
        raise RuntimeError(f"Could not reach ElevenLabs while generating {word!r}.") from None
    if not audio or len(audio) > 200_000:
        raise RuntimeError(f"Unexpected MP3 size while generating {word!r}.")
    return "data:audio/mpeg;base64," + base64.b64encode(audio).decode("ascii")


def generate(path, key, voice, model):
    html = path.read_text(encoding="utf-8")
    audio = AUDIO_DECLARATION.search(html)
    if not audio or not PROVIDER_DECLARATION.search(html):
        raise RuntimeError("Could not find the pronunciation model in index.html.")

    words = json.loads(audio[1])
    if not words:
        raise RuntimeError("The pronunciation model contains no words.")
    clips = {word: synthesize(word, key, voice, model) for word in words}
    result = html[:audio.start(1)] + json.dumps(clips, ensure_ascii=False) + html[audio.end(1):]
    result = PROVIDER_DECLARATION.sub("const PRONUNCIATION_PROVIDER = 'ElevenLabs';", result)
    if len(result.encode("utf-8")) >= MAX_HTML_BYTES:
        raise RuntimeError("The embedded clips would exceed the 1.5 MB HTML size limit.")

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, encoding="utf-8", delete=False) as temp:
            temp_path = Path(temp.name)
            temp.write(result)
        temp_path.chmod(path.stat().st_mode & 0o777)
        temp_path.replace(path)
    finally:
        if temp_path:
            temp_path.unlink(missing_ok=True)
    return len(clips)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html", type=Path, default=Path(__file__).resolve().parents[1] / "index.html")
    parser.add_argument("--voice", default=os.getenv("ELEVENLABS_VOICE_ID"))
    parser.add_argument("--model", default="eleven_flash_v2_5")
    args = parser.parse_args()
    key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    if not key or not args.voice:
        parser.error("Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in your secure environment.")
    try:
        count = generate(args.html, key, args.voice.strip(), args.model)
    except (RuntimeError, OSError, ValueError) as exc:
        parser.exit(1, f"{exc}\n")
    print(f"Embedded {count} ElevenLabs pronunciation clips in {args.html}.")


if __name__ == "__main__":
    main()
