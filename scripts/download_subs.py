import yt_dlp

def download_subtitles(video_url, output_folder):
    ydl_opts = {
        'writesubtitles': True,
        'writeautomaticsub': True,
        'subtitleslangs': ['ur', 'en'],
        'skip_download': True,
        'outtmpl': f'{output_folder}/%(id)s',
        'quiet': True,
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        ydl.download([video_url])
