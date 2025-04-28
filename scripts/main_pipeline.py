import os
import sys
import time
import yt_dlp

# === Setup paths ===
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
AUDIO_DIR = "E:/YouTubeData/audios"
os.makedirs(AUDIO_DIR, exist_ok=True)

def download_audio_only(video_url):
    video_id = video_url.split('v=')[-1].split('&')[0]  # Clean video ID
    output_path = os.path.join(AUDIO_DIR, f"{video_id}.mp3")

    if os.path.exists(output_path):
        # Check file size
        if os.path.getsize(output_path) < 500 * 1024:  # Less than 500 KB? Possibly broken
            print(f"[⚠️] Incomplete file found, re-downloading: {video_id}")
            try_redownload = True
        else:
            print(f"[🔵] Audio already exists (good), skipping: {video_id}")
            return
    else:
        try_redownload = False

    print(f"[⬇️] Downloading: {video_id}")
    ydl_opts = {
        'format': 'bestaudio/best',
        'outtmpl': output_path,
        'postprocessors': [{
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'mp3',
            'preferredquality': '192',
        }],
        'noplaylist': True,
        'quiet': True,
        'no_warnings': True,
        'continuedl': True,           # ✅ Resume partial downloads
        'force_overwrites': try_redownload,  # ✅ Overwrite only if needed
        'max_retries': 5,              # More retries
        'sleep_interval_requests': 1,  # Sleep between requests
        'throttled_rate': 500 * 1024,   # Smooth speed
    }
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([video_url])
        print(f"[✅] Successfully downloaded: {video_id}")
    except Exception as e:
        print(f"[❌] Download failed for {video_url} ({e})")

def main():
    with open("video_links.txt", "r", encoding="utf-8") as f:
        links = [line.strip() for line in f if line.strip()]

    print(f"\n📋 Found {len(links)} video links to process.\n")

    for idx, link in enumerate(links, start=1):
        print(f"🎯 Processing {idx}/{len(links)}...")
        download_audio_only(link)
        time.sleep(1)  # Sleep 1 second between downloads

    print("\n🏁 All audios processed successfully!")

if __name__ == "__main__":
    main()
