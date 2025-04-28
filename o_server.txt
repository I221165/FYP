from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
from dotenv import load_dotenv
import requests
import pdfplumber
from chromadb import Client
from chromadb.config import Settings
from datetime import datetime
import re
import json

# Load environment variables
load_dotenv()

# Initialize Flask app
app = Flask(__name__)

# Enable CORS
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:5173"],
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

# File upload settings
app.config['UPLOAD_FOLDER'] = 'app/uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max
app.config['ALLOWED_EXTENSIONS'] = {'pdf'}

# Create necessary folders
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs('db', exist_ok=True)

# Load API key
API_KEY = os.getenv('GROQ_API_KEY')
if not API_KEY:
    raise ValueError("GROQ_API_KEY not found in environment variables")

# Initialize ChromaDB client
chroma_client = Client(Settings(
    persist_directory="chroma_db",
    anonymized_telemetry=False
))

# User data persistence
USER_DATA_FILE = 'user_collections.json'
CONVERSATION_HISTORY_FILE = 'conversation_history.json'

def load_user_data():
    if os.path.exists(USER_DATA_FILE):
        with open(USER_DATA_FILE, 'r') as f:
            return json.load(f)
    return {}

def save_user_data(data):
    with open(USER_DATA_FILE, 'w') as f:
        json.dump(data, f, indent=2)

def load_conversation_history():
    if os.path.exists(CONVERSATION_HISTORY_FILE):
        with open(CONVERSATION_HISTORY_FILE, 'r') as f:
            return json.load(f)
    return {}

def save_conversation_history(data):
    with open(CONVERSATION_HISTORY_FILE, 'w') as f:
        json.dump(data, f, indent=2)

# Load existing user data and conversation history
user_collections = load_user_data()
conversation_history = load_conversation_history()

# Helper: is PDF allowed
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']

# Helper: text chunker
def split_text_into_chunks(text, chunk_size=1000, overlap=200):
    text = re.sub(r'\s+', ' ', text).strip()
    chunks = []
    start = 0
    text_length = len(text)
    while start < text_length:
        end = start + chunk_size
        if start > 0:
            start = start - overlap
        if end >= text_length:
            chunks.append(text[start:])
            break
        last_space = text.rfind(' ', start, end)
        if last_space != -1:
            end = last_space
        chunks.append(text[start:end])
        start = end
    return chunks

# Helper: Update conversation history
def update_conversation_history(username, question, answer):
    if username not in conversation_history:
        conversation_history[username] = []
    
    # Add new Q&A pair
    conversation_history[username].append({
        "question": question,
        "answer": answer,
        "timestamp": datetime.now().isoformat()
    })
    
    # Keep only last 5 conversations
    if len(conversation_history[username]) > 5:
        conversation_history[username] = conversation_history[username][-5:]
    
    save_conversation_history(conversation_history)

# Helper: Format conversation history for prompt
def format_conversation_history(username):
    if username not in conversation_history or not conversation_history[username]:
        return ""
    
    history_text = "\nPrevious conversation history:\n"
    for conv in conversation_history[username]:
        history_text += f"Q: {conv['question']}\n"
        history_text += f"A: {conv['answer']}\n\n"
    return history_text

# Upload Endpoint
@app.route('/upload', methods=['POST'])
def upload_file():
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file uploaded'}), 400
        
        if 'username' not in request.form:
            return jsonify({'error': 'Username is required'}), 400
            
        username = request.form['username'].strip()
        if not username:
            return jsonify({'error': 'Username cannot be empty'}), 400

        file = request.files['file']
        if file.filename == '' or not allowed_file(file.filename):
            return jsonify({'error': 'Invalid or no file selected'}), 400

        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)

        text = ""
        metadata = {
            "filename": filename,
            "page_count": 0,
            "upload_time": datetime.now().isoformat(),
            "username": username
        }

        with pdfplumber.open(filepath) as pdf:
            metadata["page_count"] = len(pdf.pages)
            pages_text = [f"[Page {i+1}] {page.extract_text() or ''}" for i, page in enumerate(pdf.pages)]
            text = "\n\n".join(pages_text)

        if not text.strip():
            return jsonify({'error': 'No text could be extracted from the PDF'}), 400

        chunks = split_text_into_chunks(text, chunk_size=1000, overlap=200)
        chunk_ids = [f"{filename}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_chunk_{i}" for i in range(len(chunks))]

        # Create or get user's collection
        collection_name = f"user_collection_{username}"
        try:
            collection = chroma_client.get_collection(collection_name)
        except:
            collection = chroma_client.create_collection(
                name=collection_name,
                metadata={"hnsw:space": "cosine", "username": username}
            )

        # Add new chunks to the collection
        collection.add(
            documents=chunks,
            ids=chunk_ids,
            metadatas=[{**metadata, "chunk_index": i} for i in range(len(chunks))]
        )

        # Update user collections data
        if username not in user_collections:
            user_collections[username] = {
                'collection_name': collection_name,
                'files': []
            }
        
        # Add new file info
        user_collections[username]['files'].append({
            'filename': filename,
            'upload_time': metadata['upload_time'],
            'page_count': metadata['page_count']
        })
        
        # Save updated user data
        save_user_data(user_collections)

        return jsonify({
            'message': 'PDF processed successfully',
            'collection': collection_name,
            'metadata': metadata,
            'text_length': len(text),
            'chunks_count': len(chunks)
        })

    except Exception as error:
        return jsonify({'error': f'Failed to process PDF: {str(error)}'}), 500
    finally:
        if filepath and os.path.exists(filepath):
            try:
                os.remove(filepath)
            except:
                pass

# Query Endpoint
@app.route('/query', methods=['POST'])
def query_pdf():
    try:
        data = request.get_json()
        if not data or not data.get('question') or not data.get('username'):
            return jsonify({'error': 'Question and username are required'}), 400

        username = data['username'].strip()
        question = data['question']

        if username not in user_collections:
            return jsonify({'error': 'No documents found for this user'}), 400

        collection_name = f"user_collection_{username}"

        print(f"\nReceived question: {question}")
        print(f"Using collection: {collection_name}")

        try:
            collection = chroma_client.get_collection(collection_name)
        except:
            return jsonify({'error': 'No documents found for this user'}), 400

        results = collection.query(
            query_texts=[question],
            n_results=4,
            include=['metadatas', 'distances', 'documents']
        )

        documents = results.get('documents', [[]])[0]
        metadatas = results.get('metadatas', [[]])[0]
        distances = results.get('distances', [[]])[0]

        if not documents:
            return jsonify({'answer': 'No relevant information found', 'context': None})

        SIMILARITY_THRESHOLD = 0.95
        if distances[0] > SIMILARITY_THRESHOLD:
            return jsonify({
                'answer': 'No sufficiently relevant information found',
                'metadata': metadatas[0],
                'relevance_score': 1 - distances[0]
            })

        top_chunks = documents[:3]
        combined_text = "\n\n---\n\n".join(top_chunks)
        metadata = metadatas[0]
        relevance_score = 1 - distances[0]

        # Get conversation history
        conversation_context = format_conversation_history(username)

        # System prompt including relevant PDF content and conversation history
        system_prompt = f"""Answer the question using ONLY the following content.\n
Content from PDF '{metadata.get('filename', 'unknown')}' (uploaded by {metadata.get('username', 'unknown')} on {metadata.get('upload_time', 'unknown')}):\n
{combined_text}\n\n
{conversation_context}
Try your best to answer based on the above content. If the answer truly cannot be found, say so."""

        # Call Groq API
        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": question}
                ],
                "temperature": 0.1
            },
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json"
            },
            timeout=30
        )

        response.raise_for_status()
        response_data = response.json()

        assistant_reply = response_data['choices'][0]['message']['content']

        # Update conversation history
        update_conversation_history(username, question, assistant_reply)

        return jsonify({
            'answer': assistant_reply,
            'metadata': metadata,
            'relevance_score': relevance_score
        })

    except Exception as error:
        return jsonify({'error': f'Failed to query PDF: {str(error)}'}), 500

# Get User Collections Endpoint
@app.route('/collections/<username>', methods=['GET'])
def get_user_collections(username):
    if username not in user_collections:
        return jsonify({'files': []})
    return jsonify({'files': user_collections[username]['files']})

# Run server
if __name__ == '__main__':
    app.run(port=5050, debug=True)