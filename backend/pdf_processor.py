import os
import re
from datetime import datetime
def secure_filename(filename):
    """Simple secure filename — strips path components and replaces unsafe chars."""
    import re as _re
    filename = os.path.basename(filename)
    filename = _re.sub(r'[^\w\s\-.]', '_', filename)
    filename = filename.strip('. ')
    return filename or 'upload'
import pdfplumber
from .config import Config
from .database import db_manager
from .auth import update_user_stats

class PDFProcessor:
    @staticmethod
    def allowed_file(filename):
        """Check if file extension is allowed"""
        return '.' in filename and filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS
    
    @staticmethod
    def split_text_into_chunks(text, chunk_size=1000, overlap=200):
        """Split text into overlapping chunks for better context"""
        text = re.sub(r"\s+", ' ', text).strip()
        chunks, start = [], 0
        while start < len(text):
            end = start + chunk_size
            if start > 0:
                start -= overlap
            if end >= len(text):
                chunks.append(text[start:])
                break
            last_space = text.rfind(' ', start, end)
            if last_space != -1:
                end = last_space
            chunks.append(text[start:end])
            start = end
        return chunks
    
    @staticmethod
    def extract_text_from_pdf(filepath):
        """Extract text from PDF file"""
        with pdfplumber.open(filepath) as pdf:
            text = '\n\n'.join(
                f"[Page {i+1}] {page.extract_text() or ''}" 
                for i, page in enumerate(pdf.pages)
            )
        return text, len(pdf.pages)
    
    @staticmethod
    def process_pdf_upload(file, username):
        """Process uploaded PDF file.
        Supports both Flask's FileStorage (has .save) and FastAPI's UploadFile (has .file).
        """
        if not getattr(file, 'filename', None) or not PDFProcessor.allowed_file(file.filename):
            raise ValueError('Invalid file type')
        
        # Get user directories and save file
        user_dirs = db_manager.get_user_directory(username)
        filename = secure_filename(file.filename)
        filepath = os.path.join(user_dirs['pdfs'], filename)
        # Save depending on interface
        if hasattr(file, 'save'):
            file.save(filepath)
        else:
            # Assume FastAPI UploadFile
            file.file.seek(0)
            with open(filepath, 'wb') as out:
                out.write(file.file.read())
        
        # Extract text and metadata
        text, page_count = PDFProcessor.extract_text_from_pdf(filepath)
        if not text.strip():
            raise ValueError('No text found in PDF')
        
        # Create metadata
        metadata = {
            'filename': filename,
            'page_count': page_count,
            'upload_time': datetime.now().isoformat(),
            'username': username,
            'local_path': filepath
        }
        
        # Split text into chunks
        chunks = PDFProcessor.split_text_into_chunks(text)
        
        # Add to database
        db_manager.add_file_to_collection(username, filename, metadata, chunks)
        
        # Update user stats
        files = db_manager.get_user_files(username)
        current_pdf_count = len(files)
        update_user_stats(username, pdf_count=current_pdf_count)
        
        return {
            'message': 'PDF processed successfully',
            'metadata': metadata,
            'text_length': len(text),
            'chunks_count': len(chunks)
        }
    
    @staticmethod
    def list_user_pdfs(username):
        """List all PDF files for a user, sorted by upload time (newest first)"""
        user_dirs = db_manager.get_user_directory(username)
        pdf_dir = user_dirs['pdfs']
        files = []
        
        # Check if directory exists
        if not os.path.exists(pdf_dir):
            return files
        
        for filename in os.listdir(pdf_dir):
            if PDFProcessor.allowed_file(filename):
                full_path = os.path.join(pdf_dir, filename)
                mtime = datetime.fromtimestamp(os.path.getmtime(full_path)).isoformat()
                files.append({
                    'filename': filename, 
                    'upload_time': mtime
                })
        
        # Sort by upload time (newest first)
        files.sort(key=lambda x: x['upload_time'], reverse=True)
        
        return files 