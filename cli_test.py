import sys
import os
import scipy.io.wavfile as wav

from app.tts_engine import BilingualTTSEngine
from app.language_detection import detect_lang


def main():
    if len(sys.argv) < 2:
        print("Usage: python cli_test.py \"Some text\" [en|ur|auto]")
        sys.exit(1)

    text = sys.argv[1]
    lang_choice = sys.argv[2] if len(sys.argv) >= 3 else "auto"

    if lang_choice == "auto":
        lang = detect_lang(text)
    else:
        if lang_choice not in ("en", "ur"):
            print("lang must be 'en', 'ur', or 'auto'")
            sys.exit(1)
        lang = lang_choice

    print(f"Text: {text}")
    print(f"Language: {lang}")

    engine = BilingualTTSEngine(device="cpu")
    sr, audio = engine.synthesize(text, lang)

    out_path = "cli_output.wav"
    wav.write(out_path, sr, audio)
    print(f"✅ Saved audio to {os.path.abspath(out_path)}")


if __name__ == "__main__":
    main()
