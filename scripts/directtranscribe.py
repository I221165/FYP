import os
import whisper
from mutagen.mp3 import MP3
from datetime import timedelta
import time

# Setup folders
AUDIO_DIR = "E:/YouTubeData/audios"
SUBS_DIR = "E:/YouTubeData/subs"
os.makedirs(SUBS_DIR, exist_ok=True)

# Load Whisper model once
print("🔁 Initializing Whisper Medium model for Urdu transcription...")
model = whisper.load_model("medium")
print("✅ Whisper model loaded successfully!\n")

# Track total processed time
total_audio_seconds = 0

def get_audio_duration(audio_path):
    try:
        audio = MP3(audio_path)
        return audio.info.length
    except Exception:
        return 0

def format_duration(seconds):
    return str(timedelta(seconds=int(seconds)))

def transcribe_audio(audio_path, current, total):
    global total_audio_seconds

    video_id = os.path.splitext(os.path.basename(audio_path))[0]
    output_path = os.path.join(SUBS_DIR, f"{video_id}.srt")

    if os.path.exists(output_path):
        duration = get_audio_duration(audio_path)
        total_audio_seconds += duration
        percent = (current / total) * 100
        print(f"[🟡 {current}/{total} | {percent:.1f}%] Already transcribed: {video_id} | Skipping | Duration: {format_duration(duration)}")
        return

    print(f"[⏳ {current}/{total}] Transcribing: {video_id}...")

    try:
        start = time.time()
        result = model.transcribe(audio_path, language="ur")
        end = time.time()
        text = result["text"]

        with open(output_path, "w", encoding="utf-8") as f:
            f.write(text)

        duration = get_audio_duration(audio_path)
        total_audio_seconds += duration
        percent = (current / total) * 100

        print(f"[✅ {current}/{total} | {percent:.1f}%] Done: {video_id} | Audio Length: {format_duration(duration)} | Took: {round(end - start, 1)}s | Total so far: {format_duration(total_audio_seconds)}\n")
    except Exception as e:
        print(f"[❌ {current}/{total}] Failed: {video_id} | Error: {e}")

def main():
    audio_files = sorted([os.path.join(AUDIO_DIR, f) for f in os.listdir(AUDIO_DIR) if f.endswith(".mp3")])
    total_files = len(audio_files)

    print(f"📁 Found {total_files} audio files.\n")

    for idx, audio in enumerate(audio_files, start=1):
        transcribe_audio(audio, idx, total_files)

    print(f"\n🏁 All files processed.")
    print(f"🎯 FINAL REPORT: Total Audio Transcribed: {format_duration(total_audio_seconds)}")

if __name__ == "__main__":
    main()
