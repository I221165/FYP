import os
from datetime import datetime, timezone
from chromadb import PersistentClient
from chromadb.config import Settings
from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.errors import ServerSelectionTimeoutError
from bson.objectid import ObjectId
from config import Config
import logging
import json

class DatabaseManager:
    def __init__(self):
        # Initialize MongoDB connection
        self.mongo_uri = os.getenv('MONGO_URI', 'mongodb+srv://hamza:j31ZUjWLAvYW0xa6@cluster0.qtwdupq.mongodb.net/FYP?retryWrites=true&w=majority&appName=Cluster0')
        try:
            self.mongo_client = MongoClient(self.mongo_uri)
            self.db = self.mongo_client['FYP']
            self.conversations_collection = self.db['conversations']
            self.user_collections_collection = self.db['user_collections']
            self.chat_sessions_collection = self.db['chat_sessions']
            # Test connection
            self.mongo_client.admin.command('ping')
            print("[OK] MongoDB DatabaseManager connected successfully!")
            self.use_mongodb = True
            # Initialize empty collections for compatibility
            self.user_collections = {}
            self.conversation_history = {}
        except Exception as e:
            print(f"[ERROR] MongoDB connection failed: {e}")
            self.mongo_client = None
            self.use_mongodb = False
            # Fallback to JSON files
            self.user_collections = self.load_user_data()
            self.conversation_history = self.load_conversation_history()
    
    def get_user_directory(self, username):
        """Get or create user directories"""
        user_dir = os.path.join(Config.BASE_USER_DIR, username)
        os.makedirs(user_dir, exist_ok=True)
        pdf_dir = os.path.join(user_dir, 'pdfs')
        db_dir = os.path.join(user_dir, 'chroma_db')
        os.makedirs(pdf_dir, exist_ok=True)
        os.makedirs(db_dir, exist_ok=True)
        return {'root': user_dir, 'pdfs': pdf_dir, 'db': db_dir}
    
    def _sanitize_collection_name(self, name: str) -> str:
        """
        Sanitize username to meet ChromaDB collection name requirements:
        - 3-512 chars
        - Alphanumeric, underscores, hyphens
        - Starts/ends with alphanumeric
        - No two consecutive periods (if periods were allowed)
        """
        import re
        # Replace invalid chars with underscore
        sanitized = re.sub(r'[^a-zA-Z0-9_-]', '_', name)
        # Ensure it starts and ends with alphanumeric
        sanitized = re.sub(r'^[^a-zA-Z0-9]+', '', sanitized)
        sanitized = re.sub(r'[^a-zA-Z0-9]+$', '', sanitized)
        # Ensure it's not empty and at least 3 chars, fallback to a default if so
        if not sanitized or len(sanitized) < 3:
            sanitized = f"user_{sanitized}" if sanitized else "user_default"
        return sanitized

    def get_global_collection(self):
        """Get or create the global ChromaDB collection for platform-wide documents."""
        global_db_dir = os.path.join(Config.BASE_USER_DIR, "global_db")
        os.makedirs(global_db_dir, exist_ok=True)
        client = PersistentClient(
            path=global_db_dir, 
            settings=Settings(anonymized_telemetry=False)
        )
        return client.get_or_create_collection(
            name="global_collection", 
            metadata={"hnsw:space": "cosine", "scope": "global"}
        )

    def _get_ids_for_filename(self, collection, filename):
        """Get vector IDs for a specific filename from a Chroma collection."""
        try:
            results = collection.get(
                where={"$eq": ["filename", filename]},
                include=['metadatas']
            )
            return results.get('ids', []) if results else []
        except Exception:
            try:
                all_results = collection.get(include=['metadatas'])
                if all_results and all_results.get('metadatas'):
                    matching_ids = []
                    for i, metadata in enumerate(all_results['metadatas']):
                        if metadata and metadata.get('filename') == filename:
                            matching_ids.append(all_results['ids'][i])
                    return matching_ids
            except Exception:
                return []
        return []

    def delete_chunks_by_filename(self, collection, filename):
        """Delete all chunks belonging to a specific filename in a collection."""
        ids = self._get_ids_for_filename(collection, filename)
        if ids:
            collection.delete(ids=ids)
        return len(ids)

    def get_global_indexed_filenames(self):
        """Return a set of filenames currently indexed in global collection."""
        names = set()
        collection = self.get_global_collection()
        try:
            results = collection.get(include=['metadatas'])
            if results and results.get('metadatas'):
                for metadata in results['metadatas']:
                    if metadata and metadata.get('filename'):
                        names.add(metadata['filename'])
        except Exception:
            return set()
        return names

    def get_user_collection(self, username):
        """Get or create ChromaDB collection for user"""
        user_dirs = self.get_user_directory(username)
        client = PersistentClient(
            path=user_dirs['db'], 
            settings=Settings(anonymized_telemetry=False)
        )
        sanitized_username = self._sanitize_collection_name(username)
        name = f"user_collection_{sanitized_username}"
        return client.get_or_create_collection(
            name=name, 
            metadata={"hnsw:space": "cosine", "username": username}
        )
    
    def load_user_data(self):
        """Load user collections data from MongoDB or JSON file (fallback)"""
        if self.use_mongodb:
            try:
                data = {}
                for user_doc in self.user_collections_collection.find():
                    data[user_doc['username']] = user_doc['data']
                return data
            except Exception as e:
                print(f"Error loading user data from MongoDB: {e}")
                return {}
        else:
            # Fallback to JSON
            if os.path.exists(Config.USER_DATA_FILE):
                with open(Config.USER_DATA_FILE) as f:
                    return json.load(f)
            return {}
    
    def save_user_data(self, data):
        """Save user collections data to MongoDB or JSON file (fallback)"""
        if self.use_mongodb:
            try:
                # Clear existing data and insert new data
                self.user_collections_collection.delete_many({})
                for username, user_data in data.items():
                    self.user_collections_collection.insert_one({
                        'username': username,
                        'data': user_data,
                        'updated_at': datetime.now()
                    })
            except Exception as e:
                print(f"Error saving user data to MongoDB: {e}")
        else:
            # Fallback to JSON
            with open(Config.USER_DATA_FILE, 'w') as f:
                json.dump(data, f, indent=2)
    
    def load_conversation_history(self):
        """Load conversation history from MongoDB or JSON file (fallback)"""
        if self.use_mongodb:
            try:
                data = {}
                for conv_doc in self.conversations_collection.find():
                    data[conv_doc['username']] = conv_doc['conversations']
                return data
            except Exception as e:
                print(f"Error loading conversation history from MongoDB: {e}")
                return {}
        else:
            # Fallback to JSON
            if os.path.exists(Config.CONVERSATION_HISTORY_FILE):
                with open(Config.CONVERSATION_HISTORY_FILE) as f:
                    return json.load(f)
            return {}
    
    def save_conversation_history(self, data):
        """Save conversation history to MongoDB or JSON file (fallback)"""
        if self.use_mongodb:
            try:
                # Clear existing data and insert new data
                self.conversations_collection.delete_many({})
                for username, conversations in data.items():
                    self.conversations_collection.insert_one({
                        'username': username,
                        'conversations': conversations,
                        'updated_at': datetime.now()
                    })
            except Exception as e:
                print(f"Error saving conversation history to MongoDB: {e}")
        else:
            # Fallback to JSON
            with open(Config.CONVERSATION_HISTORY_FILE, 'w') as f:
                json.dump(data, f, indent=2)
    
    def update_conversation_history(self, username, question, answer):
        """Update conversation history for a user"""
        if self.use_mongodb:
            try:
                # Add new conversation to MongoDB
                conversation_entry = {
                    'question': question,
                    'answer': answer,
                    'timestamp': datetime.now().isoformat()
                }
                
                # Get existing conversations for this user
                existing_doc = self.conversations_collection.find_one({'username': username})
                if existing_doc:
                    conversations = existing_doc['conversations']
                    conversations.append(conversation_entry)
                    # Keep only last 5 conversations
                    if len(conversations) > 5:
                        conversations = conversations[-5:]
                    
                    # Update the document
                    self.conversations_collection.update_one(
                        {'username': username},
                        {
                            '$set': {
                                'conversations': conversations,
                                'updated_at': datetime.now()
                            }
                        }
                    )
                else:
                    # Create new document
                    self.conversations_collection.insert_one({
                        'username': username,
                        'conversations': [conversation_entry],
                        'updated_at': datetime.now()
                    })
            except Exception as e:
                print(f"Error updating conversation history in MongoDB: {e}")
        else:
            # Fallback to JSON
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
        """Format conversation history for context (last 5 conversations)"""
        if self.use_mongodb:
            try:
                # Get conversations from MongoDB
                doc = self.conversations_collection.find_one({'username': username})
                if not doc or not doc.get('conversations'):
                    return ""
                
                # Get last 5 conversations (they're already limited to 5 when saved, but be explicit)
                conversations = doc['conversations'][-5:]
                
                if not conversations:
                    return ""
                
                txt = "\nPrevious conversation history (last 5 exchanges):\n"
                for i, conv in enumerate(conversations, 1):
                    txt += f"[{i}] Q: {conv['question']}\n   A: {conv['answer']}\n\n"
                return txt
            except Exception as e:
                print(f"Error formatting conversation history from MongoDB: {e}")
                return ""
        else:
            # Fallback to JSON
            if not self.conversation_history.get(username):
                return ""
            
            # Get last 5 conversations (they're already limited to 5 when saved, but be explicit)
            conversations = self.conversation_history[username][-5:]
            
            if not conversations:
                return ""
            
            txt = "\nPrevious conversation history (last 5 exchanges):\n"
            for i, conv in enumerate(conversations, 1):
                txt += f"[{i}] Q: {conv['question']}\n   A: {conv['answer']}\n\n"
            return txt
    
    def delete_collection(self, username):
        """Delete user's ChromaDB collection"""
        user_dirs = self.get_user_directory(username)
        client = PersistentClient(
            path=user_dirs['db'], 
            settings=Settings(anonymized_telemetry=False)
        )
        sanitized_username = self._sanitize_collection_name(username)
        collection_name = f"user_collection_{sanitized_username}"
        try:
            client.delete_collection(name=collection_name)
        except Exception:
            pass
        
        # Remove from user collections
        if self.use_mongodb:
            try:
                self.user_collections_collection.delete_one({'username': username})
                self.conversations_collection.delete_one({'username': username})
            except Exception as e:
                print(f"Error deleting user data from MongoDB: {e}")
        else:
            # Fallback to JSON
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
        if self.use_mongodb:
            try:
                self.user_collections_collection.delete_one({'username': username})
                self.conversations_collection.delete_one({'username': username})
            except Exception as e:
                print(f"Error deleting user data from MongoDB: {e}")
        else:
            # Fallback to JSON
            if username in self.user_collections:
                del self.user_collections[username]
                self.save_user_data(self.user_collections)
            
            if username in self.conversation_history:
                del self.conversation_history[username]
                self.save_conversation_history(self.conversation_history)
    
    def delete_file(self, username, filename):
        """Delete a specific file for a user - removes from filesystem, ChromaDB, and database"""
        user_dirs = self.get_user_directory(username)
        filepath = os.path.join(user_dirs['pdfs'], filename)
        
        # 1. Delete physical file from filesystem
        if os.path.exists(filepath):
            try:
                os.remove(filepath)
                print(f"✅ Deleted file from filesystem: {filepath}")
            except Exception as e:
                print(f"⚠️ Error deleting file from filesystem: {e}")
        
        # 2. Remove from ChromaDB (delete all chunks for this file)
        try:
            collection = self.get_user_collection(username)
            deleted_count = self.delete_chunks_by_filename(collection, filename)
            if deleted_count > 0:
                print(f"✅ Deleted {deleted_count} chunks from ChromaDB for file: {filename}")
            else:
                print(f"ℹ️ No chunks found in ChromaDB for file: {filename}")
        except Exception as e:
            print(f"⚠️ Error deleting from ChromaDB: {e}")
            import traceback
            traceback.print_exc()
        
        # 3. Remove from user collections (MongoDB or JSON)
        if self.use_mongodb:
            try:
                # Get current user data
                user_doc = self.user_collections_collection.find_one({'username': username})
                if user_doc:
                    user_data = user_doc['data']
                    if 'files' in user_data:
                        user_data['files'] = [
                            f for f in user_data['files'] 
                            if f.get('filename') != filename
                        ]
                        # Update the document
                        self.user_collections_collection.update_one(
                            {'username': username},
                            {
                                '$set': {
                                    'data': user_data,
                                    'updated_at': datetime.now().isoformat()
                                }
                            }
                        )
                        print(f"✅ Removed file from MongoDB collections: {filename}")

                # Also remove from all chat session attachments for this user.
                self.chat_sessions_collection.update_many(
                    {'username': username},
                    {
                        '$pull': {'attached_docs': filename},
                        '$set': {'updated_at': datetime.now(timezone.utc)}
                    }
                )
            except Exception as e:
                print(f"⚠️ Error updating user collections in MongoDB: {e}")
        else:
            # Fallback to JSON
            if username in self.user_collections:
                self.user_collections[username]['files'] = [
                    f for f in self.user_collections[username]['files'] 
                    if f.get('filename') != filename
                ]
                self.save_user_data(self.user_collections)
                print(f"✅ Removed file from JSON collections: {filename}")
        
        print(f"✅ Complete deletion finished for file: {filename}")
    
    def get_user_files(self, username):
        """Get list of user's PDF files"""
        if self.use_mongodb:
            try:
                user_doc = self.user_collections_collection.find_one({'username': username})
                if user_doc and 'data' in user_doc:
                    return user_doc['data'].get('files', [])
                return []
            except Exception as e:
                print(f"Error getting user files from MongoDB: {e}")
                return []
        else:
            # Fallback to JSON
            if username not in self.user_collections:
                return []
            return self.user_collections[username].get('files', [])
    
    def add_file_to_collection(self, username, filename, metadata, chunks, embeddings=None, chunk_pages=None):
        """Add file to user's collection"""
        coll = self.get_user_collection(username)
        # Idempotent indexing: remove previous chunks for the same filename.
        self.delete_chunks_by_filename(coll, filename)
        ids = [f"{filename}_chunk_{i}" for i in range(len(chunks))]

        per_chunk_metas = []
        for i in range(len(chunks)):
            m = {**metadata, 'chunk_index': i}
            if chunk_pages and i < len(chunk_pages) and chunk_pages[i] is not None:
                m['start_page'] = chunk_pages[i]
            per_chunk_metas.append(m)

        add_kwargs = {
            "documents": chunks,
            "ids": ids,
            "metadatas": per_chunk_metas,
        }
        if embeddings is not None:
            add_kwargs["embeddings"] = embeddings
            
        coll.add(**add_kwargs)
        
        # Update user collections
        if self.use_mongodb:
            try:
                # Get existing user data or create new
                user_doc = self.user_collections_collection.find_one({'username': username})
                if user_doc:
                    user_data = user_doc['data']
                    if 'files' not in user_data:
                        user_data['files'] = []
                    user_data['files'] = [
                        f for f in user_data['files']
                        if f.get('filename') != filename
                    ]
                    user_data['files'].append({
                        'filename': filename,
                        'upload_time': metadata['upload_time'],
                        'page_count': metadata['page_count'],
                        'local_path': metadata['local_path']
                    })
                    user_data['collection_name'] = coll.name
                    
                    # Update the document
                    self.user_collections_collection.update_one(
                        {'username': username},
                        {
                            '$set': {
                                'data': user_data,
                                'updated_at': datetime.now()
                            }
                        }
                    )
                else:
                    # Create new document
                    user_data = {
                        'collection_name': coll.name,
                        'files': [{
                            'filename': filename,
                            'upload_time': metadata['upload_time'],
                            'page_count': metadata['page_count'],
                            'local_path': metadata['local_path']
                        }]
                    }
                    self.user_collections_collection.insert_one({
                        'username': username,
                        'data': user_data,
                        'updated_at': datetime.now()
                    })
            except Exception as e:
                print(f"Error updating user collections in MongoDB: {e}")
        else:
            # Fallback to JSON
            self.user_collections.setdefault(username, {'collection_name': coll.name, 'files': []})
            self.user_collections[username]['files'] = [
                f for f in self.user_collections[username]['files']
                if f.get('filename') != filename
            ]
            self.user_collections[username]['files'].append({
                'filename': filename,
                'upload_time': metadata['upload_time'],
                'page_count': metadata['page_count'],
                'local_path': metadata['local_path']
            })
            self.save_user_data(self.user_collections)

    # ===== CHAT SESSION MANAGEMENT =====
    
    def create_chat_session(self, username, session_name="New Chat"):
        """Create a new chat session for a user"""
        if self.use_mongodb:
            try:
                session_id = f"{username}_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
                session_doc = {
                    'session_id': session_id,
                    'username': username,
                    'session_name': session_name,
                    'created_at': datetime.now(),
                    'updated_at': datetime.now(),
                    'messages': [],
                    'message_count': 0,
                    'attached_docs': []
                }
                self.chat_sessions_collection.insert_one(session_doc)
                return session_doc
            except Exception as e:
                print(f"Error creating chat session: {e}")
                return None
        return None
    
    def get_user_chat_sessions(self, username):
        """Get all chat sessions for a user"""
        if self.use_mongodb:
            try:
                sessions = []
                for session in self.chat_sessions_collection.find({'username': username}).sort('updated_at', -1):
                    sessions.append({
                        'session_id': session['session_id'],
                        'session_name': session['session_name'],
                        'created_at': session['created_at'].isoformat(),
                        'updated_at': session['updated_at'].isoformat(),
                        'message_count': session.get('message_count', 0)
                    })
                return sessions
            except Exception as e:
                print(f"Error getting chat sessions: {e}")
                return []
        return []
    
    def get_chat_session(self, session_id):
        """Get a specific chat session"""
        if self.use_mongodb:
            try:
                return self.chat_sessions_collection.find_one({'session_id': session_id})
            except Exception as e:
                print(f"Error getting chat session: {e}")
                return None
        return None
    
    def update_chat_session_name(self, session_id, new_name):
        """Update chat session name"""
        if self.use_mongodb:
            try:
                self.chat_sessions_collection.update_one(
                    {'session_id': session_id},
                    {
                        '$set': {
                            'session_name': new_name,
                            'updated_at': datetime.now()
                        }
                    }
                )
                return True
            except Exception as e:
                print(f"Error updating chat session name: {e}")
                return False
        return False
    
    def rename_chat_session(self, session_id, new_name):
        """Rename an existing chat session"""
        if self.use_mongodb:
            try:
                result = self.chat_sessions_collection.update_one(
                    {'session_id': session_id},
                    {
                        '$set': {
                            'session_name': new_name,
                            'updated_at': datetime.now(timezone.utc)
                        }
                    }
                )
                return result.modified_count > 0
            except Exception as e:
                print(f"Error renaming chat session: {e}")
                return False
        return False

    def delete_chat_session(self, session_id):
        """Delete a chat session"""
        if self.use_mongodb:
            try:
                self.chat_sessions_collection.delete_one({'session_id': session_id})
                return True
            except Exception as e:
                print(f"Error deleting chat session: {e}")
                return False
        return False
        
    def attach_docs_to_chat_session(self, session_id, docs: list):
        """Attach a list of document filenames securely to a chat session"""
        if self.use_mongodb:
            try:
                # Use $addToSet with $each to ensure no duplicates
                self.chat_sessions_collection.update_one(
                    {'session_id': session_id},
                    {
                        '$addToSet': {
                            'attached_docs': {'$each': docs}
                        },
                        '$set': {'updated_at': datetime.now()}
                    }
                )
                return True
            except Exception as e:
                print(f"Error attaching docs to session: {e}")
                return False
        return False

    def detach_doc_from_chat_session(self, session_id, filename):
        """Detach a document filename securely from a chat session"""
        if self.use_mongodb:
            try:
                result = self.chat_sessions_collection.update_one(
                    {'session_id': session_id},
                    {
                        '$pull': {
                            'attached_docs': filename
                        },
                        '$set': {'updated_at': datetime.now(timezone.utc)}
                    }
                )
                return result.modified_count > 0
            except Exception as e:
                print(f"Error detaching document from chat session: {e}")
                return False
        return False
    
    def add_message_to_session(self, session_id, question, answer, citations=None):
        """Add a message to a chat session"""
        if self.use_mongodb:
            try:
                message = {
                    'question': question,
                    'answer': answer,
                    'timestamp': datetime.now(),
                    'citations': citations or [],
                }
                
                # Add message to session
                self.chat_sessions_collection.update_one(
                    {'session_id': session_id},
                    {
                        '$push': {'messages': message},
                        '$set': {'updated_at': datetime.now()},
                        '$inc': {'message_count': 1}
                    }
                )
                return True
            except Exception as e:
                print(f"Error adding message to session: {e}")
                return False
        return False
    
    def get_session_messages(self, session_id, limit=None):
        """Get messages from a chat session"""
        if self.use_mongodb:
            try:
                session = self.chat_sessions_collection.find_one({'session_id': session_id})
                if session and 'messages' in session:
                    messages = session['messages']
                    if limit:
                        messages = messages[-limit:]
                    return messages
                return []
            except Exception as e:
                print(f"Error getting session messages: {e}")
                return []
        return []
    
    def get_session_context(self, session_id, limit=5):
        """Get recent messages for context (last N messages)"""
        return self.get_session_messages(session_id, limit)

# Global database manager instance
db_manager = DatabaseManager() 