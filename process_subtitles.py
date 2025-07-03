import os
from yt_subtitle_downloader import download_hindi_subtitles
from subtitle_clean_chunk import parse_clean_unique_lines, chunk_lines, save_chunks

def extract_video_id(url):
    import re
    match = re.search(r"(?:v=|\/)([0-9A-Za-z_-]{11}).*", url)
    return match.group(1) if match else None

if __name__ == "__main__":
    url = input("Enter YouTube video URL: ").strip()
    video_id = extract_video_id(url)

    # Step 1: Download .vtt
    download_hindi_subtitles(url)

    # Step 2: Parse & Clean
    vtt_path = f"{video_id}.hi.vtt"
    if os.path.exists(vtt_path):
        lines = parse_clean_unique_lines(vtt_path)
        chunks = chunk_lines(lines)
        save_chunks(chunks, video_id)
    else:
        print("❌ VTT file not found.")
