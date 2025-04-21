import os
from flask import Flask, request, send_file, jsonify
import pyttsx3
import requests
import uuid
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)

# Read GROQ API Key
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

# Correct audio folder path
AUDIO_FOLDER = os.path.join(os.path.dirname(__file__), 'audio')
os.makedirs(AUDIO_FOLDER, exist_ok=True)

@app.route('/')
def home():
    return send_file('whisper_frontend.html')

@app.route('/tts', methods=['POST'])
def tts():
    text = request.form.get('text')
    if not text:
        return jsonify({"error": "No text provided."}), 400

    output_filename = os.path.join(AUDIO_FOLDER, f"tts_output_{uuid.uuid4().hex}.wav")
    engine = pyttsx3.init()
    engine.save_to_file(text, output_filename)
    engine.runAndWait()

    return send_file(output_filename, mimetype="audio/wav", as_attachment=False)

@app.route('/stt', methods=['POST'])
def stt():
    audio_file = request.files.get('audio')
    if not audio_file:
        return jsonify({"error": "No audio file received."}), 400

    temp_filename = os.path.join(AUDIO_FOLDER, f"recorded_{uuid.uuid4().hex}.wav")
    audio_file.save(temp_filename)

    try:
        transcription_text = groq_transcribe(temp_filename)
        os.remove(temp_filename)
        return jsonify({"transcription": transcription_text})
    except Exception as e:
        os.remove(temp_filename)
        return jsonify({"error": str(e)}), 500

def groq_transcribe(wav_path):
    url = "https://api.groq.com/openai/v1/audio/transcriptions"
    headers = {"Authorization": f"Bearer {GROQ_API_KEY}"}
    files = {"file": open(wav_path, "rb")}
    data = {"model": "distil-whisper-large-v3-en"}

    response = requests.post(url, headers=headers, files=files, data=data)
    if response.status_code == 200:
        result = response.json()
        return result.get("text", "")
    else:
        raise Exception(f"Groq Error {response.status_code}: {response.text}")

if __name__ == '__main__':
    app.run(debug=True, port=5050)
