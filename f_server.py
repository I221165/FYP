from flask import Flask, request, jsonify  # ======= Flask App Setup =======
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
from dotenv import load_dotenv
import requests
import pdfplumber
from chromadb.config import Settings
from datetime import datetime
import re
import json
import shutil
from auth import token_required, register_user, login_user

# ======= Load environment variables =======
load_dotenv()

# ======= Initialize Flask app & CORS =======
app = Flask(__name__)
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:5173"],
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

# ======= Authentication Endpoints =======
@app.route('/register', methods=['POST'])
def register():
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        username = data.get('username', '').strip()
        password = data.get('password', '')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        success, message = register_user(username, password)
        if success:
            return jsonify({'message': message}), 201
        else:
            return jsonify({'error': message}), 400
    except Exception as e:
        return jsonify({'error': f'Registration failed: {str(e)}'}), 500

@app.route('/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        username = data.get('username', '').strip()
        password = data.get('password', '')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        success, result = login_user(username, password)
        if success:
            return jsonify({
                'message': 'Login successful',
                'token': result,
                'username': username
            }), 200
        else:
            return jsonify({'error': result}), 401
    except Exception as e:
        return jsonify({'error': f'Login failed: {str(e)}'}), 500

@app.route('/verify-token', methods=['POST'])
@token_required
def verify_token_endpoint():
    return jsonify({
        'message': 'Token is valid',
        'username': request.current_user
    }), 200

# ======= Base directories & settings =======
BASE_USER_DIR = 'users'
os.makedirs(BASE_USER_DIR, exist_ok=True)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max
app.config['ALLOWED_EXTENSIONS'] = {'pdf'}

# ======= API Key Validation =======
API_KEY = os.getenv('GROQ_API_KEY')
if not API_KEY:
    raise ValueError("GROQ_API_KEY not found in environment variables")

# ======= Persistence Files =======
USER_DATA_FILE = 'user_collections.json'
CONVERSATION_HISTORY_FILE = 'conversation_history.json'

# ======= Helper: Get or create user directories =======
def get_user_directory(username):
    user_dir = os.path.join(BASE_USER_DIR, username)
    os.makedirs(user_dir, exist_ok=True)
    pdf_dir = os.path.join(user_dir, 'pdfs')
    db_dir = os.path.join(user_dir, 'chroma_db')
    os.makedirs(pdf_dir, exist_ok=True)
    os.makedirs(db_dir, exist_ok=True)
    return {'root': user_dir, 'pdfs': pdf_dir, 'db': db_dir}

# ======= Helper: Persistent ChromaDB client & collection loader =======
from chromadb import PersistentClient
@app.route('/list-pdfs/<username>', methods=['GET'])
@token_required
def list_pdfs(username):  # ======= List PDFs Endpoint =======
    # Verify that the authenticated user is requesting their own files
    if request.current_user != username:
        return jsonify({'error': 'Unauthorized access'}), 403
    
    user_dirs = get_user_directory(username)
    pdf_dir = user_dirs['pdfs']
    files = []
    for fn in os.listdir(pdf_dir):
        if allowed_file(fn):
            full_path = os.path.join(pdf_dir, fn)
            mtime = datetime.fromtimestamp(os.path.getmtime(full_path)).isoformat()
            files.append({'filename': fn, 'upload_time': mtime})
    return jsonify({'files': files})

@app.route('/delete-collection', methods=['POST'])
@token_required
def delete_collection():  # ======= Delete Collection Endpoint =======
    data = request.get_json()
    if not data or not data.get('username'):
        return jsonify({'error': 'Username is required'}), 400
    username = data['username'].strip()
    
    # Verify that the authenticated user is deleting their own collection
    if request.current_user != username:
        return jsonify({'error': 'Unauthorized access'}), 403
    
    user_dirs = get_user_directory(username)
    client = PersistentClient(path=user_dirs['db'], settings=Settings(anonymized_telemetry=False))
    collection_name = f"user_collection_{username}"
    try:
        client.delete_collection(name=collection_name)
    except Exception:
        pass
    if username in user_collections:
        user_collections[username].pop('collection_name', None)
        save_user_data(user_collections)
    if username in conversation_history:
        del conversation_history[username]
        save_conversation_history(conversation_history)
    return jsonify({'message': 'Collection deleted successfully'})

# ======= Helper: Get or create collection =======
def get_user_collection(username):
    user_dirs = get_user_directory(username)
    client = PersistentClient(path=user_dirs['db'], settings=Settings(anonymized_telemetry=False))
    name = f"user_collection_{username}"
    return client.get_or_create_collection(name=name, metadata={"hnsw:space": "cosine", "username": username})

# ======= Persistence load/save helpers =======
def load_user_data():
    if os.path.exists(USER_DATA_FILE):
        with open(USER_DATA_FILE) as f:
            return json.load(f)
    return {}
def save_user_data(data):
    with open(USER_DATA_FILE, 'w') as f:
        json.dump(data, f, indent=2)
def load_conversation_history():
    if os.path.exists(CONVERSATION_HISTORY_FILE):
        with open(CONVERSATION_HISTORY_FILE) as f:
            return json.load(f)
    return {}
def save_conversation_history(data):
    with open(CONVERSATION_HISTORY_FILE, 'w') as f:
        json.dump(data, f, indent=2)

# Load persisted data
user_collections = load_user_data()
conversation_history = load_conversation_history()

# ======= Helper: File validation & text chunking =======
def allowed_file(filename): return '.' in filename and filename.rsplit('.',1)[1].lower() in app.config['ALLOWED_EXTENSIONS']
def split_text_into_chunks(text, chunk_size=1000, overlap=200):
    text = re.sub(r"\s+", ' ', text).strip()
    chunks, start = [], 0
    while start < len(text):
        end = start + chunk_size
        if start > 0: start -= overlap
        if end >= len(text): chunks.append(text[start:]); break
        last_space = text.rfind(' ', start, end)
        if last_space != -1: end = last_space
        chunks.append(text[start:end]); start = end
    return chunks

# ======= Conversation History Helpers =======
def update_conversation_history(username, question, answer):
    conversation_history.setdefault(username, []).append({'question': question, 'answer': answer, 'timestamp': datetime.now().isoformat()})
    if len(conversation_history[username]) > 5: conversation_history[username] = conversation_history[username][-5:]
    save_conversation_history(conversation_history)
def format_conversation_history(username):
    if not conversation_history.get(username): return ""
    txt = "\nPrevious conversation history:\n"
    for conv in conversation_history[username]: txt += f"Q: {conv['question']}\nA: {conv['answer']}\n\n"
    return txt
def extract_topic(question):
    q = question.lower()
    for w in ['what','who','where','when','why','how','is','are','was','were']: q = q.replace(w, '').strip()
    ws = q.split()
    return ' '.join(ws[:3]) if len(ws) > 3 else ' '.join(ws)
def uses_pronouns(text): return any(p in text.lower().split() for p in ['it','its','they','their','them','this','that','these','those'])

# ======= Upload PDF Endpoint =======
@app.route('/upload', methods=['POST'])
@token_required
def upload_file():
    try:
        if 'file' not in request.files: return jsonify({'error':'No file uploaded'}),400
        if 'username' not in request.form: return jsonify({'error':'Username is required'}),400
        username = request.form['username'].strip()
        if not username: return jsonify({'error':'Username cannot be empty'}),400
        
        # Verify that the authenticated user is uploading to their own account
        if request.current_user != username:
            return jsonify({'error': 'Unauthorized access'}), 403
        
        file = request.files['file']
        if not file.filename or not allowed_file(file.filename): return jsonify({'error':'Invalid file'}),400
        user_dirs = get_user_directory(username)
        filename = secure_filename(file.filename)
        filepath = os.path.join(user_dirs['pdfs'], filename)
        file.save(filepath)
        with pdfplumber.open(filepath) as pdf:
            metadata = {'filename':filename,'page_count':len(pdf.pages),'upload_time':datetime.now().isoformat(),'username':username,'local_path':filepath}
            text = '\n\n'.join(f"[Page {i+1}] {page.extract_text() or ''}" for i,page in enumerate(pdf.pages))
        if not text.strip(): return jsonify({'error':'No text'}),400
        chunks = split_text_into_chunks(text)
        ids = [f"{filename}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_chunk_{i}" for i in range(len(chunks))]
        coll = get_user_collection(username)
        coll.add(documents=chunks, ids=ids, metadatas=[{**metadata,'chunk_index':i} for i in range(len(chunks))])
        user_collections.setdefault(username, {'collection_name':coll.name,'files':[]})['files'].append({'filename':filename,'upload_time':metadata['upload_time'],'page_count':metadata['page_count'],'local_path':filepath})
        save_user_data(user_collections)
        return jsonify({'message':'PDF processed','collection':coll.name,'metadata':metadata,'text_length':len(text),'chunks_count':len(chunks)})
    except Exception as e:
        return jsonify({'error':f'Failed to process PDF: {e}'}),500

# ======= Query Endpoint =======
@app.route('/query', methods=['POST'])
@token_required
def query_pdf():
    try:
        data = request.get_json() or {}
        username, question = data.get('username','').strip(), data.get('question','')
        if not username or not question: return jsonify({'error':'Question and username required'}),400
        
        # Verify that the authenticated user is querying their own data
        if request.current_user != username:
            return jsonify({'error': 'Unauthorized access'}), 403
        
        last_topic = extract_topic(conversation_history[username][-1]['question']) if conversation_history.get(username) else None
        if uses_pronouns(question) and last_topic: question += f" (about {last_topic})"
        coll = get_user_collection(username)
        res = coll.query(query_texts=[question], n_results=4, include=['metadatas','distances','documents'])
        docs, metas, dists = res['documents'][0], res['metadatas'][0], res['distances'][0]
        if not docs: return jsonify({'answer':'No relevant information found','context':None})
        if dists[0] > 0.95: return jsonify({'answer':'No sufficiently relevant information found','metadata':metas[0],'relevance_score':1-dists[0]})
        combined = '\n\n---\n\n'.join(docs[:3]); meta=metas[0]
        prompt = f"Answer using ONLY:\nContent from PDF '{meta['filename']}'...\n{combined}\n{format_conversation_history(username)}"
        resp = requests.post("https://api.groq.com/openai/v1/chat/completions", json={"model":"llama-3.3-70b-versatile","messages":[{"role":"system","content":prompt},{"role":"user","content":question}]}, headers={"Authorization":f"Bearer {API_KEY}"}, timeout=30)
        resp.raise_for_status(); reply=resp.json()['choices'][0]['message']['content']
        update_conversation_history(username, question, reply)
        return jsonify({'answer':reply,'metadata':meta,'relevance_score':1-dists[0]})
    except Exception as e:
        return jsonify({'error':f'Failed to query PDF: {e}'}),500

# ======= Legacy Collections Endpoint =======
@app.route('/collections/<username>', methods=['GET'])
@token_required
def get_user_collections(username):
    # Verify that the authenticated user is requesting their own collections
    if request.current_user != username:
        return jsonify({'error': 'Unauthorized access'}), 403
    
    if username not in user_collections:
        return jsonify({'files': []})
    return jsonify({'files': user_collections[username].get('files', [])})

# ======= Delete File Endpoint =======
@app.route('/delete-file', methods=['POST'])
@token_required
def delete_file():
    try:
        data = request.get_json()
        if not data or not data.get('username') or not data.get('filename'):
            return jsonify({'error': 'Username and filename are required'}), 400
        
        username = data['username'].strip()
        filename = data['filename']
        
        # Verify that the authenticated user is deleting their own file
        if request.current_user != username:
            return jsonify({'error': 'Unauthorized access'}), 403
        
        user_dirs = get_user_directory(username)
        filepath = os.path.join(user_dirs['pdfs'], filename)
        
        if os.path.exists(filepath):
            os.remove(filepath)
        
        # Remove from user collections
        if username in user_collections:
            user_collections[username]['files'] = [
                f for f in user_collections[username]['files'] 
                if f['filename'] != filename
            ]
            save_user_data(user_collections)
        
        return jsonify({'message': f'File {filename} deleted successfully'})
    except Exception as e:
        return jsonify({'error': f'Failed to delete file: {str(e)}'}), 500

# ======= Delete User Data Endpoint =======
@app.route('/delete-user-data', methods=['POST'])
@token_required
def delete_user_data():
    try:
        data = request.get_json()
        if not data or not data.get('username'):
            return jsonify({'error': 'Username is required'}), 400
        
        username = data['username'].strip()
        
        # Verify that the authenticated user is deleting their own data
        if request.current_user != username:
            return jsonify({'error': 'Unauthorized access'}), 403
        
        # Delete user directory
        user_dirs = get_user_directory(username)
        if os.path.exists(user_dirs['root']):
            shutil.rmtree(user_dirs['root'])
        
        # Remove from collections and history
        if username in user_collections:
            del user_collections[username]
            save_user_data(user_collections)
        
        if username in conversation_history:
            del conversation_history[username]
            save_conversation_history(conversation_history)
        
        return jsonify({'message': 'All user data deleted successfully'})
    except Exception as e:
        return jsonify({'error': f'Failed to delete user data: {str(e)}'}), 500

# ======= Run Server =======
if __name__ == '__main__':
    app.run(port=5050, debug=True)

