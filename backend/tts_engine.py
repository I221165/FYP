from typing import Literal, Tuple
import torch
import numpy as np
from transformers import VitsModel, AutoTokenizer

LangCode = Literal["en", "ur"]


class BilingualTTSEngine:
    def __init__(self, device: str = "cpu"):
        self.device = torch.device(device)

        # English TTS model
        print("🔊 Loading English TTS model (facebook/mms-tts-eng)...")
        self.eng_model = VitsModel.from_pretrained("facebook/mms-tts-eng")
        self.eng_tokenizer = AutoTokenizer.from_pretrained("facebook/mms-tts-eng")
        self.eng_model.to(self.device)
        self.eng_model.eval()

        # Urdu TTS model (Arabic script)
        print("🔊 Loading Urdu TTS model (facebook/mms-tts-urd-script_arabic)...")
        self.urd_model = VitsModel.from_pretrained("facebook/mms-tts-urd-script_arabic")
        self.urd_tokenizer = AutoTokenizer.from_pretrained("facebook/mms-tts-urd-script_arabic")
        self.urd_model.to(self.device)
        self.urd_model.eval()

        print("✅ TTS models loaded.")

    def synthesize(self, text: str, lang: LangCode) -> Tuple[int, np.ndarray]:
        """
        Generate speech audio for given text and language.
        Returns: (sample_rate, waveform_np_array)
        """
        if lang == "ur":
            model = self.urd_model
            tokenizer = self.urd_tokenizer
            print("🟢 Using Urdu TTS model")
        else:
            model = self.eng_model
            tokenizer = self.eng_tokenizer
            print("🟢 Using English TTS model")

        inputs = tokenizer(text, return_tensors="pt").to(self.device)

        with torch.no_grad():
            output = model(**inputs).waveform  # [batch, channel, time]

        waveform = output.squeeze().cpu().numpy().astype("float32")  # [time]
        sample_rate = model.config.sampling_rate

        return sample_rate, waveform








