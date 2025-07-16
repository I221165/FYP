import os
import json
from datetime import datetime
from chromadb import PersistentClient
from chromadb.config import Settings
from .config import Config

class DatabaseManager:
    def __init__(self):
        self.user_collections = self.load_user_data()
        self.conversation_history = self.load_conversation_history()
    
    @staticmethod
    def get_user_directory(username):
        """Get or create user directories"""
        user_dir = os.path.join(Config.BASE_USER_DIR, username)
        os.makedirs(user_dir, exist_ok=True)
        pdf_dir = os.path.join(user_dir, 'pdfs')
        db_dir = os.path.join(user_dir, 'chroma_db')
        os.makedirs(pdf_dir, exist_ok=True)
        os.makedirs(db_dir, exist_ok=True)
        return {'root': user_dir, 'pdfs': pdf_dir, 'db': db_dir}
    
    def get_user_collection(self, username):
        """Get or create ChromaDB collection for user"""
        user_dirs = self.get_user_directory(username)
        client = PersistentClient(
            path=user_dirs['db'], 
            settings=Settings(anonymized_telemetry=False)
        )
        name = f"user_collection_{username}"
        return client.get_or_create_collection(
            name=name, 
            metadata={"hnsw:space": "cosine", "username": username}
        )
    
    def load_user_data(self):
        """Load user collections data from JSON file"""
        if os.path.exists(Config.USER_DATA_FILE):
            with open(Config.USER_DATA_FILE) as f:
                return json.load(f)
        return {}
    
    def save_user_data(self, data):
        """Save user collections data to JSON file"""
        with open(Config.USER_DATA_FILE, 'w') as f:
            json.dump(data, f, indent=2)
    
    def load_conversation_history(self):
        """Load conversation history from JSON file"""
        if os.path.exists(Config.CONVERSATION_HISTORY_FILE):
            with open(Config.CONVERSATION_HISTORY_FILE) as f:
                return json.load(f)
        return {}
    
    def save_conversation_history(self, data):
        """Save conversation history to JSON file"""
        with open(Config.CONVERSATION_HISTORY_FILE, 'w') as f:
            json.dump(data, f, indent=2)
    
    def update_conversation_history(self, username, question, answer):
        """Update conversation history for a user"""
        self.conversation_history.setdefault(username, []).append({
            'question': question, 
            'answer': answer, 
            'timestamp': datetime.now().isoformat()
        })
        # Keep only last 5 conversations
        if len(self.conversation_history[username]) > 5:
            self.conversation_history[username] = self.conversation_history[username][-5:]
        self.save_conversation_history(self.conversation_history)
    
    def format_conversation_history(self, username):
        """Format conversation history for context"""
        if not self.conversation_history.get(username):
            return ""
        txt = "\nPrevious conversation history:\n"
        for conv in self.conversation_history[username]:
            txt += f"Q: {conv['question']}\nA: {conv['answer']}\n\n"
        return txt
    
    def delete_collection(self, username):
        """Delete user's ChromaDB collection"""
        user_dirs = self.get_user_directory(username)
        client = PersistentClient(
            path=user_dirs['db'], 
            settings=Settings(anonymized_telemetry=False)
        )
        collection_name = f"user_collection_{username}"
        try:
            client.delete_collection(name=collection_name)
        except Exception:
            pass
        
        if username in self.user_collections:
            self.user_collections[username].pop('collection_name', None)
            self.save_user_data(self.user_collections)
        
        if username in self.conversation_history:
            del self.conversation_history[username]
            self.save_conversation_history(self.conversation_history)
    
    def delete_user_data(self, username):
        """Delete all user data including files and collections"""
        import shutil
        
        # Delete user directory
        user_dirs = self.get_user_directory(username)
        if os.path.exists(user_dirs['root']):
            shutil.rmtree(user_dirs['root'])
        
        # Remove from collections and history
        if username in self.user_collections:
            del self.user_collections[username]
            self.save_user_data(self.user_collections)
        
        if username in self.conversation_history:
            del self.conversation_history[username]
            self.save_conversation_history(self.conversation_history)
    
    def delete_file(self, username, filename):
        """Delete a specific file for a user"""
        user_dirs = self.get_user_directory(username)
        filepath = os.path.join(user_dirs['pdfs'], filename)
        
        if os.path.exists(filepath):
            os.remove(filepath)
        
        # Remove from user collections
        if username in self.user_collections:
            self.user_collections[username]['files'] = [
                f for f in self.user_collections[username]['files'] 
                if f['filename'] != filename
            ]
            self.save_user_data(self.user_collections)
    
    def get_user_files(self, username):
        """Get list of user's PDF files"""
        if username not in self.user_collections:
            return []
        return self.user_collections[username].get('files', [])
    
    def add_file_to_collection(self, username, filename, metadata, chunks):
        """Add file to user's collection"""
        ids = [f"{filename}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_chunk_{i}" for i in range(len(chunks))]
        coll = self.get_user_collection(username)
        coll.add(
            documents=chunks, 
            ids=ids, 
            metadatas=[{**metadata, 'chunk_index': i} for i in range(len(chunks))]
        )
        
        self.user_collections.setdefault(username, {'collection_name': coll.name, 'files': []})
        self.user_collections[username]['files'].append({
            'filename': filename,
            'upload_time': metadata['upload_time'],
            'page_count': metadata['page_count'],
            'local_path': metadata['local_path']
        })
        self.save_user_data(self.user_collections)

# Global database manager instance
db_manager = DatabaseManager() 