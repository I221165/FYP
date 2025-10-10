import requests
from .config import Config
from .database import db_manager
from .auth import update_user_stats, get_user_stats
from .translator import Translator

# Initialize translator
translator = Translator()

class ChatbotProcessor:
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
    def query_pdf(username, question):
        """Process PDF query using AI"""
        # Send question directly to AI (no translation)
        normalized_question = question

        # Get conversation history for context
        last_topic = None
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
        
        # Format conversation history
        conversation_history = db_manager.format_conversation_history(username)
        
        # AI Prompt
        prompt = f"""Answer using ONLY the following content from PDF '{metadata['filename']}': 

{combined_context} 

{conversation_history} 

Question: {normalized_question} 

Please provide a clear and accurate answer based only on the PDF content provided."""
        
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
