import os
import re
from collections import OrderedDict

def vtt_timestamp_to_min_sec(timestamp):
    h, m, s_ms = timestamp.split(":")
    s, _ = s_ms.split(".")
    total_seconds = int(h) * 3600 + int(m) * 60 + int(s)
    minutes = total_seconds // 60
    seconds = total_seconds % 60
    return f"[{minutes:02}:{seconds:02}]"

def parse_clean_unique_lines(vtt_file):
    cleaned = OrderedDict()
    with open(vtt_file, 'r', encoding='utf-8') as file:
        lines = file.read().splitlines()

    i = 0
    while i < len(lines):
        if '-->' in lines[i]:
            timestamp = lines[i].split('-->')[0].strip()
            readable_time = vtt_timestamp_to_min_sec(timestamp)
            i += 1
            full_line = ''
            while i < len(lines) and lines[i].strip() and '-->' not in lines[i]:
                clean = re.sub(r'<.*?>', '', lines[i]).strip()
                full_line += clean + ' '
                i += 1
            if full_line.strip():  # Only add non-empty lines
                cleaned[readable_time] = full_line.strip()
        else:
            i += 1
    return [f"{ts} {text}" for ts, text in cleaned.items()]

def chunk_lines(lines, chunk_length=300):
    chunks = []
    current_chunk = []
    current_time = 0

    def extract_seconds(line):
        match = re.match(r"\[(\d+):(\d+)\]", line)
        if match:
            return int(match.group(1)) * 60 + int(match.group(2))
        return 0

    for line in lines:
        timestamp_sec = extract_seconds(line)
        if timestamp_sec < current_time + chunk_length:
            current_chunk.append(line)
        else:
            chunks.append(current_chunk)
            current_chunk = [line]
            current_time += chunk_length
    if current_chunk:
        chunks.append(current_chunk)
    return chunks

def save_chunks(chunks, video_id, output_dir="audio_chunks"):
    folder = os.path.join(output_dir, video_id)
    os.makedirs(folder, exist_ok=True)

    for i, chunk in enumerate(chunks, 1):
        file_path = os.path.join(folder, f"chunk{i}_transcript.txt")
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write("\n".join(chunk))
        print(f"✅ Saved: {file_path}")
