from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

# Load NLLB model and tokenizer
model_name = "facebook/nllb-200-distilled-600M"
tokenizer = AutoTokenizer.from_pretrained(model_name)
model = AutoModelForSeq2SeqLM.from_pretrained(model_name)

# Set language codes
src_lang = "hin_Deva"   # Hindi (Devanagari)
tgt_lang = "urd_Arab"   # Urdu (Arabic)

# Set tokenizer source language
tokenizer.src_lang = src_lang

# Translate function
def translate_hi_to_ur(sentence):
    inputs = tokenizer(sentence, return_tensors="pt", padding=True)
    forced_bos_token_id = tokenizer.convert_tokens_to_ids(tgt_lang)
    output = model.generate(**inputs, forced_bos_token_id=forced_bos_token_id, max_length=256)
    return tokenizer.batch_decode(output, skip_special_tokens=True)[0]

# ✅ Example
print("📘 Translated:", translate_hi_to_ur("मेरा नाम अबूबक्र है।"))
