<<<<<<< HEAD
```python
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
def list_pdfs(username):  # ======= List PDFs Endpoint =======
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
def delete_collection():  # ======= Delete Collection Endpoint =======
    data = request.get_json()
    if not data or not data.get('username'):
        return jsonify({'error': 'Username is required'}), 400
    username = data['username'].strip()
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
def upload_file():
    try:
        if 'file' not in request.files: return jsonify({'error':'No file uploaded'}),400
        if 'username' not in request.form: return jsonify({'error':'Username is required'}),400
        username = request.form['username'].strip()
        if not username: return jsonify({'error':'Username cannot be empty'}),400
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
def query_pdf():
    try:
        data = request.get_json() or {}
        username, question = data.get('username','').strip(), data.get('question','')
        if not username or not question: return jsonify({'error':'Question and username required'}),400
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
def get_user_collections(username):
    return jsonify({'files': user_collections.get(username, {}).get('files', [])})

# ======= Delete Single File Endpoint =======
@app.route('/delete-file', methods=['POST'])
def delete_file():
    try:
        data=request.get_json() or {}
        u,f=data.get('username','').strip(),data.get('filename','')
        if not u or not f: return jsonify({'error':'Username and filename required'}),400
        dirs=get_user_directory(u); path=os.path.join(dirs['pdfs'],f)
        if not os.path.exists(path): return jsonify({'error':'File not found'}),404
        os.remove(path)
        coll=get_user_collection(u); coll.delete(where={'filename':f})
        user_collections[u]['files']=[x for x in user_collections[u]['files'] if x['filename']!=f]
        save_user_data(user_collections)
        return jsonify({'message':'File deleted successfully'})
    except Exception as e:
        return jsonify({'error':f'Failed to delete file: {e}'},),500

# ======= Delete All User Data Endpoint =======
@app.route('/delete-user-data', methods=['POST'])
def delete_user_data():
    try:
        data=request.get_json() or {}
        u=data.get('username','').strip()
        if not u: return jsonify({'error':'Username required'}),400
        dirs=get_user_directory(u)
        if os.path.exists(dirs['pdfs']): shutil.rmtree(dirs['pdfs'])
        client=PersistentClient(path=dirs['db'],settings=Settings(anonymized_telemetry=False))
        try: client.delete_collection(name=f'user_collection_{u}')
        except: pass
        user_collections.pop(u,None); save_user_data(user_collections)
        conversation_history.pop(u,None); save_conversation_history(conversation_history)
        return jsonify({'message':'All user data deleted successfully'})
    except Exception as e:
        return jsonify({'error':f'Failed to delete user data: {e}'}),500

# ======= Run Server =======
if __name__ == '__main__':
    app.run(port=5050, debug=True)

=======
```python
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
def list_pdfs(username):  # ======= List PDFs Endpoint =======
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
def delete_collection():  # ======= Delete Collection Endpoint =======
    data = request.get_json()
    if not data or not data.get('username'):
        return jsonify({'error': 'Username is required'}), 400
    username = data['username'].strip()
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
def upload_file():
    try:
        if 'file' not in request.files: return jsonify({'error':'No file uploaded'}),400
        if 'username' not in request.form: return jsonify({'error':'Username is required'}),400
        username = request.form['username'].strip()
        if not username: return jsonify({'error':'Username cannot be empty'}),400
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
def query_pdf():
    try:
        data = request.get_json() or {}
        username, question = data.get('username','').strip(), data.get('question','')
        if not username or not question: return jsonify({'error':'Question and username required'}),400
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
def get_user_collections(username):
    return jsonify({'files': user_collections.get(username, {}).get('files', [])})

# ======= Delete Single File Endpoint =======
@app.route('/delete-file', methods=['POST'])
def delete_file():
    try:
        data=request.get_json() or {}
        u,f=data.get('username','').strip(),data.get('filename','')
        if not u or not f: return jsonify({'error':'Username and filename required'}),400
        dirs=get_user_directory(u); path=os.path.join(dirs['pdfs'],f)
        if not os.path.exists(path): return jsonify({'error':'File not found'}),404
        os.remove(path)
        coll=get_user_collection(u); coll.delete(where={'filename':f})
        user_collections[u]['files']=[x for x in user_collections[u]['files'] if x['filename']!=f]
        save_user_data(user_collections)
        return jsonify({'message':'File deleted successfully'})
    except Exception as e:
        return jsonify({'error':f'Failed to delete file: {e}'},),500

# ======= Delete All User Data Endpoint =======
@app.route('/delete-user-data', methods=['POST'])
def delete_user_data():
    try:
        data=request.get_json() or {}
        u=data.get('username','').strip()
        if not u: return jsonify({'error':'Username required'}),400
        dirs=get_user_directory(u)
        if os.path.exists(dirs['pdfs']): shutil.rmtree(dirs['pdfs'])
        client=PersistentClient(path=dirs['db'],settings=Settings(anonymized_telemetry=False))
        try: client.delete_collection(name=f'user_collection_{u}')
        except: pass
        user_collections.pop(u,None); save_user_data(user_collections)
        conversation_history.pop(u,None); save_conversation_history(conversation_history)
        return jsonify({'message':'All user data deleted successfully'})
    except Exception as e:
        return jsonify({'error':f'Failed to delete user data: {e}'}),500

# ======= Run Server =======
if __name__ == '__main__':
    app.run(port=5050, debug=True)

>>>>>>> 1f9bf88c62fbfc2565339bc2d9b5dc9fa77e39df

