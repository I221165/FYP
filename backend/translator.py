import re
from transformers import MarianMTModel, MarianTokenizer

class Translator:
    def __init__(self):
        # Urdu → English model
        model_name_ur_en = "Helsinki-NLP/opus-mt-ur-en"
        self.tokenizer_ur_en = MarianTokenizer.from_pretrained(model_name_ur_en)
        self.model_ur_en = MarianMTModel.from_pretrained(model_name_ur_en)
        
        # English → Urdu model
        model_name_en_ur = "Helsinki-NLP/opus-mt-en-ur"
        self.tokenizer_en_ur = MarianTokenizer.from_pretrained(model_name_en_ur)
        self.model_en_ur = MarianMTModel.from_pretrained(model_name_en_ur)

        # Simple Roman Urdu → Urdu dictionary
        self.roman_to_urdu_map = {
            "kitab": "کتاب",
            "school": "سکول",
            "talib": "طالب",
            "ustad": "استاد",
            "hai": "ہے",
            "kia": "کیا",
            "ap": "آپ",
            "tum": "تم",
            "krna": "کرنا",
        }

    def urdu_to_english(self, text: str) -> str:
        """Translate Urdu script → English"""
        tokens = self.tokenizer_ur_en(text, return_tensors="pt", padding=True, truncation=True)
        translated = self.model_ur_en.generate(**tokens)
        return self.tokenizer_ur_en.decode(translated[0], skip_special_tokens=True)
    
    def english_to_urdu(self, text: str) -> str:
        """Translate English → Urdu script"""
        tokens = self.tokenizer_en_ur(text, return_tensors="pt", padding=True, truncation=True)
        translated = self.model_en_ur.generate(**tokens)
        return self.tokenizer_en_ur.decode(translated[0], skip_special_tokens=True)

    def roman_urdu_to_english(self, text: str) -> str:
        """Convert Roman Urdu → Urdu → English"""
        for roman, urdu in self.roman_to_urdu_map.items():
            text = re.sub(rf"\b{roman}\b", urdu, text, flags=re.IGNORECASE)
        return self.urdu_to_english(text)

    def english_to_english(self, text: str) -> str:
        """Keep English as is (optional: add grammar correction later)"""
        return text

    def normalize_input(self, text: str) -> str:
        """Detect script and normalize to English"""
        if any("\u0600" <= ch <= "\u06FF" for ch in text):  # Urdu script
            return self.urdu_to_english(text)
        elif re.search(r"[a-zA-Z]", text) and not re.search(r"[آ-ے]", text):
            # Roman Urdu vs English heuristic
            if any(word in text.lower() for word in ["hai", "kia", "ap", "tum", "krna"]):
                return self.roman_urdu_to_english(text)
            else:
                return self.english_to_english(text)
        return text
