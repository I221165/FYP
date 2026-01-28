import gradio as gr

from .tts_engine import BilingualTTSEngine
from .language_detection import detect_lang


# Load models once when the app starts
engine = BilingualTTSEngine(device="cpu")


def tts_interface(text: str, lang_choice: str):
    text = (text or "").strip()
    if not text:
        return None  # Gradio will show empty

    # Decide language
    if lang_choice == "auto":
        lang = detect_lang(text)
    else:
        lang = lang_choice  # 'en' or 'ur'

    print(f"Text: {text}")
    print(f"Selected language: {lang} (choice: {lang_choice})")

    sr, audio = engine.synthesize(text, lang)
    # Gradio expects (sample_rate, np.array)
    return (sr, audio)


def build_ui():
    with gr.Blocks(title="Bilingual TTS (English + Urdu)") as demo:
        gr.Markdown(
            """
            # Bilingual TTS (English + Urdu) 🎙️
            - Type or paste **English** or **Urdu (Arabic script)** text.
            - Choose language or leave as **Auto**.
            - Click **Generate Audio** to hear the result.
            """
        )

        with gr.Row():
            text_input = gr.Textbox(
                lines=4,
                label="Input Text",
                placeholder="Type English or Urdu text here..."
            )

        lang_dropdown = gr.Radio(
            choices=["auto", "en", "ur"],
            value="auto",
            label="Language",
            info="auto = detect from text"
        )

        generate_btn = gr.Button("Generate Audio 🔊")

        audio_output = gr.Audio(
            label="Output Audio",
            type="numpy"  # (sample_rate, np.array)
        )

        generate_btn.click(
            fn=tts_interface,
            inputs=[text_input, lang_dropdown],
            outputs=audio_output,
        )

    return demo


if __name__ == "__main__":
    demo = build_ui()
    # share=False keeps it local
    demo.launch(share=False)
