import whisper

model = whisper.load_model("medium")  # or small if low resources

def transcribe_audio(audio_path, language="ur"):
    result = model.transcribe(audio_path, language=language)
    return result['text']
