import os
from yt_dlp import YoutubeDL
from pydub import AudioSegment

def download_audio_from_youtube(url, output_dir="audio_chunks"):
    # yt-dlp config for best audio only
    ydl_opts = {
        'format': 'bestaudio/best',
        'outtmpl': os.path.join(output_dir, '%(id)s/audio.%(ext)s'),
        'postprocessors': [{
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'wav',
            'preferredquality': '192',
        }],
        'quiet': False
    }

    with YoutubeDL(ydl_opts) as ydl:
        info_dict = ydl.extract_info(url, download=True)
        video_id = info_dict.get("id")
        title = info_dict.get("title")
        print(f"Downloaded: {title}")
        return video_id, os.path.join(output_dir, video_id, "audio.wav")

def split_audio_into_chunks(audio_path, chunk_length_ms=5*60*1000):
    audio = AudioSegment.from_wav(audio_path)
    duration = len(audio)
    base_dir = os.path.dirname(audio_path)

    for i in range(0, duration, chunk_length_ms):
        chunk = audio[i:i + chunk_length_ms]
        chunk_filename = f"chunk{i//chunk_length_ms + 1}_audio.wav"
        chunk.export(os.path.join(base_dir, chunk_filename), format="wav")
        print(f"Saved {chunk_filename}")

    print("✅ All chunks saved.")

# ------------------------------
# 🎯 TEST MODULE 1
# ------------------------------
if __name__ == "__main__":
    youtube_url = input("Enter YouTube URL: ").strip()
    vid_id, audio_file = download_audio_from_youtube(youtube_url)
    split_audio_into_chunks(audio_file)
