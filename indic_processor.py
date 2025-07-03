# indic_processor.py

class IndicProcessor:
    def __init__(self, inference=True):
        self.inference = inference

    def preprocess_batch(self, sentences, src_lang):
        """
        Prepend only the source language tag (NO <2ur_Arab>) to each sentence.
        """
        return [f"{src_lang} {sentence.strip()}" for sentence in sentences]

    def postprocess_batch(self, outputs):
        return [text.strip() for text in outputs]
