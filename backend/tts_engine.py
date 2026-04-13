from typing import Literal, Tuple, List
import re
import torch
import numpy as np
from transformers import VitsModel, AutoTokenizer

LangCode = Literal["en", "ur"]

_SENT_SPLIT = re.compile(r'(?<=[.!?۔؟।\n])\s+')
_CHUNK_LIMIT = 180  # max characters per synthesis call — keeps VITS fast


def _split_sentences(text: str) -> List[str]:
    """Split text into sentence-sized pieces."""
    parts = _SENT_SPLIT.split(text.strip())
    return [p.strip() for p in parts if p.strip()]


def _group_sentences(sentences: List[str], limit: int = _CHUNK_LIMIT) -> List[str]:
    """Merge consecutive sentences up to *limit* characters."""
    groups: List[str] = []
    buf = ""
    for s in sentences:
        if buf and len(buf) + len(s) + 1 > limit:
            groups.append(buf)
            buf = s
        else:
            buf = f"{buf} {s}".strip() if buf else s
    if buf:
        groups.append(buf)
    return groups


class BilingualTTSEngine:
    def __init__(self, device: str = "cpu"):
        self.device = torch.device(device)

        print("Loading English TTS model (facebook/mms-tts-eng)...")
        self.eng_model = VitsModel.from_pretrained("facebook/mms-tts-eng")
        self.eng_tokenizer = AutoTokenizer.from_pretrained("facebook/mms-tts-eng")
        self.eng_model.to(self.device)
        self.eng_model.eval()

        print("Loading Urdu TTS model (facebook/mms-tts-urd-script_arabic)...")
        self.urd_model = VitsModel.from_pretrained("facebook/mms-tts-urd-script_arabic")
        self.urd_tokenizer = AutoTokenizer.from_pretrained("facebook/mms-tts-urd-script_arabic")
        self.urd_model.to(self.device)
        self.urd_model.eval()

        print("TTS models loaded.")

    def _synth_chunk(self, text: str, model, tokenizer) -> np.ndarray:
        """Synthesize a short chunk and return the waveform array."""
        inputs = tokenizer(text, return_tensors="pt").to(self.device)
        with torch.no_grad():
            output = model(**inputs).waveform
        return output.squeeze().cpu().numpy().astype("float32")

    def synthesize(self, text: str, lang: LangCode) -> Tuple[int, np.ndarray]:
        """
        Generate speech audio for given text and language.

        Long text is split into sentence-sized chunks and synthesized
        individually, then concatenated. This prevents the VITS model from
        taking an extremely long time on large inputs.
        """
        if lang == "ur":
            model = self.urd_model
            tokenizer = self.urd_tokenizer
        else:
            model = self.eng_model
            tokenizer = self.eng_tokenizer

        sample_rate = model.config.sampling_rate
        chunks = _group_sentences(_split_sentences(text))
        if not chunks:
            chunks = [text]

        waveforms: List[np.ndarray] = []
        # ~0.15 s of silence between chunks
        silence = np.zeros(int(sample_rate * 0.15), dtype="float32")

        for chunk in chunks:
            w = self._synth_chunk(chunk, model, tokenizer)
            if w.size > 0:
                waveforms.append(w)
                waveforms.append(silence)

        if not waveforms:
            waveforms = [self._synth_chunk(text, model, tokenizer)]

        return sample_rate, np.concatenate(waveforms)








