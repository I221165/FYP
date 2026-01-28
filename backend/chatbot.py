import requests
import re
from .config import Config
from .database import db_manager
from .auth import update_user_stats, get_user_stats
from .translator import Translator

# Initialize translator
translator = Translator()

class ChatbotProcessor:
    @staticmethod
    def _is_urdu_dominant(text: str) -> bool:
        urdu_chars = 0
        total_letters = 0
        for ch in text:
            code = ord(ch)
            if (
                (0x0600 <= code <= 0x06FF)  # Arabic
                or (0x0750 <= code <= 0x077F)  # Arabic Supplement
                or (0x08A0 <= code <= 0x08FF)  # Arabic Extended-A
                or (0xFB50 <= code <= 0xFDFF)  # Arabic Presentation Forms-A
                or (0xFE70 <= code <= 0xFEFF)  # Arabic Presentation Forms-B
            ):
                urdu_chars += 1
                total_letters += 1
            elif ch.isalpha():
                total_letters += 1
        if total_letters == 0:
            return False
        return (urdu_chars / total_letters) >= 0.5

    @staticmethod
    def sanitize_urdu_dominant_answer(text: str) -> str:
        if not text:
            return text
        if not ChatbotProcessor._is_urdu_dominant(text):
            return text
        # Remove ALL Latin/English letters and digits
        cleaned = re.sub(r"[A-Za-z0-9]+", "", text)
        # Remove English punctuation and special characters, but keep Urdu characters, spaces, and basic punctuation
        # Keep: space (0x20), basic punctuation that works with Urdu (,.:;?!)
        cleaned = re.sub(r"[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s.,،؛:;?؟!!]", "", cleaned)
        # Collapse extra whitespace
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        return cleaned
    @staticmethod
    def extract_topic(question):
        """Extract topic from question for context"""
        q = question.lower()
        stop_words = ['what', 'who', 'where', 'when', 'why', 'how', 'is', 'are', 'was', 'were']
        for word in stop_words:
            q = q.replace(word, '').strip()
        words = q.split()
        return ' '.join(words[:3]) if len(words) > 3 else ' '.join(words)
    
    @staticmethod
    def uses_pronouns(text):
        """Check if text uses pronouns that need context"""
        pronouns = ['it', 'its', 'they', 'their', 'them', 'this', 'that', 'these', 'those']
        return any(pronoun in text.lower().split() for pronoun in pronouns)
    
    @staticmethod
    def query_pdf_with_session(username, question, session_id):
        """Process PDF query using AI with session-based context"""
        # Send question directly to AI (no translation)
        normalized_question = question
        is_urdu_question = ChatbotProcessor._is_urdu_dominant(normalized_question)

        # Get conversation history for context from specific session
        last_topic = None
        if db_manager.use_mongodb:
            try:
                # Get recent messages from session for context
                session_messages = db_manager.get_session_context(session_id, limit=5)
                if session_messages and len(session_messages) > 0:
                    last_topic = ChatbotProcessor.extract_topic(session_messages[-1]['question'])
            except Exception as e:
                print(f"Error getting session context from MongoDB: {e}")
        else:
            # Fallback to JSON
            if db_manager.conversation_history.get(username):
                last_topic = ChatbotProcessor.extract_topic(
                    db_manager.conversation_history[username][-1]['question']
                )
        
        # Add context if pronouns used
        if ChatbotProcessor.uses_pronouns(normalized_question) and last_topic:
            normalized_question += f" (about {last_topic})"
        
        # Query ChromaDB collection
        collection = db_manager.get_user_collection(username)
        results = collection.query(
            query_texts=[normalized_question], 
            n_results=4, 
            include=['metadatas', 'distances', 'documents']
        )
        
        documents = results['documents'][0]
        metadatas = results['metadatas'][0]
        distances = results['distances'][0]
        
        if not documents:
            return {
                'answer': 'No relevant information found in your PDFs.',
                'context': None
            }
        
        if distances[0] > 0.95:
            return {
                'answer': 'No sufficiently relevant information found in your PDFs.',
                'metadata': metadatas[0],
                'relevance_score': 1 - distances[0]
            }
        
        # Prepare context for AI
        combined_context = '\n\n---\n\n'.join(documents[:3])
        metadata = metadatas[0]
        
        # Format conversation history from session (last 5 messages)
        conversation_history = ChatbotProcessor.format_session_history(session_id)
        
        # AI Prompt
        language_directive = (
            "Respond in Urdu only. Avoid English words unless they are part of names or unavoidable technical terms."
            if is_urdu_question
            else "Respond in English."
        )
        prompt = f"""Answer using ONLY the following content from PDF '{metadata['filename']}': 

{combined_context} 

{conversation_history if conversation_history else "No previous conversation history."}

Current Question: {normalized_question} 

Language: {language_directive}

Please provide a clear and accurate answer based on the PDF content provided. Use the conversation history as context to understand references to previous questions or topics."""
        
        try:
            response = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": prompt},
                        {"role": "user", "content": normalized_question}
                    ]
                },
                headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
                timeout=30
            )
            response.raise_for_status()
            
            answer = response.json()['choices'][0]['message']['content']
            if is_urdu_question:
                answer = ChatbotProcessor.sanitize_urdu_dominant_answer(answer)
            
            # Update user query stats
            user_stats = get_user_stats(username)
            if user_stats:
                current_queries = user_stats.get('total_queries', 0) + 1
                update_user_stats(username, query_count=current_queries)
            
            return {
                'answer': answer,
                'metadata': metadata,
                'relevance_score': 1 - distances[0]
            }
            
        except requests.exceptions.RequestException as e:
            raise Exception(f"Failed to get AI response: {str(e)}")
        except Exception as e:
            raise Exception(f"Error processing query: {str(e)}")
    
    @staticmethod
    def format_session_history(session_id):
        """Format conversation history for context from session (last 5 messages)"""
        if db_manager.use_mongodb:
            try:
                session_messages = db_manager.get_session_context(session_id, limit=5)
                if not session_messages:
                    return ""
                
                txt = "\nPrevious conversation history (last 5 exchanges):\n"
                for i, msg in enumerate(session_messages, 1):
                    txt += f"[{i}] Q: {msg['question']}\n   A: {msg['answer']}\n\n"
                return txt
            except Exception as e:
                print(f"Error formatting session history: {e}")
                return ""
        else:
            # Fallback to JSON
            return db_manager.format_conversation_history("")
    
    @staticmethod
    def query_pdf(username, question):
        """Process PDF query using AI"""
        # Send question directly to AI (no translation)
        normalized_question = question
        is_urdu_question = ChatbotProcessor._is_urdu_dominant(normalized_question)

        # Get conversation history for context
        last_topic = None
        if db_manager.use_mongodb:
            try:
                # Get conversations from MongoDB
                doc = db_manager.conversations_collection.find_one({'username': username})
                if doc and doc.get('conversations') and len(doc['conversations']) > 0:
                    last_topic = ChatbotProcessor.extract_topic(
                        doc['conversations'][-1]['question']
                    )
            except Exception as e:
                print(f"Error getting conversation history from MongoDB: {e}")
        else:
            # Fallback to JSON
            if db_manager.conversation_history.get(username):
                last_topic = ChatbotProcessor.extract_topic(
                    db_manager.conversation_history[username][-1]['question']
                )
        
        # Add context if pronouns used
        if ChatbotProcessor.uses_pronouns(normalized_question) and last_topic:
            normalized_question += f" (about {last_topic})"
        
        # Query ChromaDB collection
        collection = db_manager.get_user_collection(username)
        results = collection.query(
            query_texts=[normalized_question], 
            n_results=4, 
            include=['metadatas', 'distances', 'documents']
        )
        
        documents = results['documents'][0]
        metadatas = results['metadatas'][0]
        distances = results['distances'][0]
        
        if not documents:
            return {
                'answer': 'No relevant information found in your PDFs.',
                'context': None
            }
        
        if distances[0] > 0.95:
            return {
                'answer': 'No sufficiently relevant information found in your PDFs.',
                'metadata': metadatas[0],
                'relevance_score': 1 - distances[0]
            }
        
        # Prepare context for AI
        combined_context = '\n\n---\n\n'.join(documents[:3])
        metadata = metadatas[0]
        
        # Format conversation history (last 5 conversations)
        conversation_history = db_manager.format_conversation_history(username)
        
        # AI Prompt
        language_directive = (
            "Respond in Urdu only. Avoid English words unless they are part of names or unavoidable technical terms."
            if is_urdu_question
            else "Respond in English."
        )
        prompt = f"""Answer using ONLY the following content from PDF '{metadata['filename']}': 

{combined_context} 

{conversation_history if conversation_history else "No previous conversation history."}

Current Question: {normalized_question} 

Language: {language_directive}

Please provide a clear and accurate answer based on the PDF content provided. Use the conversation history as context to understand references to previous questions or topics."""
        
        try:
            response = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": [
                        {"role": "system", "content": prompt},
                        {"role": "user", "content": normalized_question}
                    ]
                },
                headers={"Authorization": f"Bearer {Config.GROQ_API_KEY}"},
                timeout=30
            )
            response.raise_for_status()
            
            answer = response.json()['choices'][0]['message']['content']
            if is_urdu_question:
                answer = ChatbotProcessor.sanitize_urdu_dominant_answer(answer)
            
            # Update history
            db_manager.update_conversation_history(username, question, answer)
            
            # Update user query stats
            user_stats = get_user_stats(username)
            if user_stats:
                current_queries = user_stats.get('total_queries', 0) + 1
                update_user_stats(username, query_count=current_queries)
            
            return {
                'answer': answer,
                'metadata': metadata,
                'relevance_score': 1 - distances[0]
            }
            
        except requests.exceptions.RequestException as e:
            raise Exception(f"Failed to get AI response: {str(e)}")
        except Exception as e:
            raise Exception(f"Error processing query: {str(e)}")
