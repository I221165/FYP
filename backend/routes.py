from flask import request, jsonify
from auth import token_required, register_user, login_user, get_user_stats, update_user_stats, get_all_users
from pdf_processor import PDFProcessor
from chatbot import ChatbotProcessor
from database import db_manager
from auth import update_user_stats

class Routes:
    @staticmethod
    def register_routes(app):
        """Register all routes with the Flask app"""
        
        # ======= Authentication Routes =======
        @app.route('/register', methods=['POST'])
        def register():
            try:
                data = request.get_json()
                if not data:
                    return jsonify({'error': 'No data provided'}), 400
                
                username = data.get('username', '').strip()
                email = data.get('email', '').strip()
                password = data.get('password', '')
                
                if not username or not email or not password:
                    return jsonify({'error': 'Username, email and password are required'}), 400
                
                success, message = register_user(username, email, password)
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

        @app.route('/user-stats', methods=['GET'])
        @token_required
        def get_user_statistics():
            try:
                username = request.current_user
                stats = get_user_stats(username)
                if stats:
                    return jsonify(stats), 200
                else:
                    return jsonify({'error': 'User not found'}), 404
            except Exception as e:
                return jsonify({'error': f'Failed to get user stats: {str(e)}'}), 500

        @app.route('/admin/users', methods=['GET'])
        @token_required
        def admin_get_users():
            try:
                # For now, allow any authenticated user to see all users
                # In production, you'd want to check for admin role
                users = get_all_users()
                return jsonify({'users': users}), 200
            except Exception as e:
                return jsonify({'error': f'Failed to get users: {str(e)}'}), 500

        # ======= PDF Management Routes =======
        @app.route('/upload', methods=['POST'])
        @token_required
        def upload_file():
            try:
                if 'file' not in request.files:
                    return jsonify({'error': 'No file uploaded'}), 400
                if 'username' not in request.form:
                    return jsonify({'error': 'Username is required'}), 400
                
                username = request.form['username'].strip()
                if not username:
                    return jsonify({'error': 'Username cannot be empty'}), 400
                
                # Verify that the authenticated user is uploading to their own account
                if request.current_user != username:
                    return jsonify({'error': 'Unauthorized access'}), 403
                
                file = request.files['file']
                result = PDFProcessor.process_pdf_upload(file, username)
                return jsonify(result)
                
            except ValueError as e:
                return jsonify({'error': str(e)}), 400
            except Exception as e:
                return jsonify({'error': f'Failed to process PDF: {str(e)}'}), 500

        @app.route('/list-pdfs/<username>', methods=['GET'])
        @token_required
        def list_pdfs(username):
            # Verify that the authenticated user is requesting their own files
            if request.current_user != username:
                return jsonify({'error': 'Unauthorized access'}), 403
            
            files = PDFProcessor.list_user_pdfs(username)
            return jsonify({'files': files})

        @app.route('/collections/<username>', methods=['GET'])
        @token_required
        def get_user_collections(username):
            # Verify that the authenticated user is requesting their own collections
            if request.current_user != username:
                return jsonify({'error': 'Unauthorized access'}), 403
            
            files = db_manager.get_user_files(username)
            return jsonify({'files': files})

        # ======= Chatbot Routes =======
        @app.route('/query', methods=['POST'])
        @token_required
        def query_pdf():
            try:
                data = request.get_json() or {}
                username = data.get('username', '').strip()
                question = data.get('question', '')
                use_qdrant = data.get('use_qdrant', True)
                
                if not username or not question:
                    return jsonify({'error': 'Question and username required'}), 400
                
                # Verify that the authenticated user is querying their own data
                if request.current_user != username:
                    return jsonify({'error': 'Unauthorized access'}), 403
                
                result = ChatbotProcessor.query_pdf(username, question, use_qdrant=use_qdrant)
                return jsonify(result)
                
            except Exception as e:
                return jsonify({'error': f'Failed to query PDF: {str(e)}'}), 500

        # ======= File Management Routes =======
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
                
                db_manager.delete_file(username, filename)
                
                # Update user stats in MongoDB
                current_pdf_count = len(db_manager.user_collections[username]['files'])
                update_user_stats(username, pdf_count=current_pdf_count)
                
                return jsonify({'message': f'File {filename} deleted successfully'})
            except Exception as e:
                return jsonify({'error': f'Failed to delete file: {str(e)}'}), 500

        @app.route('/delete-collection', methods=['POST'])
        @token_required
        def delete_collection():
            data = request.get_json()
            if not data or not data.get('username'):
                return jsonify({'error': 'Username is required'}), 400
            
            username = data['username'].strip()
            
            # Verify that the authenticated user is deleting their own collection
            if request.current_user != username:
                return jsonify({'error': 'Unauthorized access'}), 403
            
            db_manager.delete_collection(username)
            return jsonify({'message': 'Collection deleted successfully'})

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
                
                db_manager.delete_user_data(username)
                return jsonify({'message': 'All user data deleted successfully'})
            except Exception as e:
                return jsonify({'error': f'Failed to delete user data: {str(e)}'}), 500 

        @app.route('/logout', methods=['POST'])
        @token_required
        def logout():
            # Get the token from the Authorization header
            auth_header = request.headers.get('Authorization', '')
            token = None
            if auth_header.startswith('Bearer '):
                token = auth_header.split(' ')[1]
            if token:
                from auth import blacklist_token
                blacklist_token(token)
            return jsonify({'message': 'Logged out successfully'}), 200 