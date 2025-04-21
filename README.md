This scrapping module consists of two main Python scripts designed to automate the process of downloading audio from YouTube and transcribing it into Urdu.

**Scripts Description

**main_pipline.py
Scrapes only the audio from YouTube links listed in **video_links.txt.

Saves the downloaded audio files to the directory path you provide.

** directtranscribe.py
Reads audio files from a specified input directory.

Transcribes each audio file to Urdu.

Saves the transcriptions as text files in the output directory you provide.

** Note
Make sure to:

Provide valid paths for both audio storage and transcription output.

Ensure the input audio format is compatible with your transcription model.