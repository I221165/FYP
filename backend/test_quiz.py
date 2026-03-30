import sys
sys.stdout.reconfigure(encoding='utf-8')
import asyncio
import json
from services.quiz_service import generate_quiz_stream
from database import db_manager

async def test():
    # We will just test with context="" or a dummy doc_id
    # We need a username that exists, try 'abc' from the screenshot logs previously
    print("Starting stream generation...")
    async for chunk in generate_quiz_stream("ahmad21", ["Lecture 05 Intents-IntentFilters-DataPassing.pdf"], 5, False):
        print("CHUNK:", chunk)

if __name__ == "__main__":
    asyncio.run(test())
