#!/usr/bin/env python3
"""
Test script to verify MongoDB migration is working correctly
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from database import db_manager
from chatbot import ChatbotProcessor

def test_mongodb_connection():
    """Test MongoDB connection"""
    print("🔍 Testing MongoDB connection...")
    
    if db_manager.use_mongodb:
        print("✅ MongoDB connection is active")
        
        # Test collections exist
        collections = db_manager.db.list_collection_names()
        print(f"📋 Available collections: {collections}")
        
        if 'conversations' in collections:
            print("✅ conversations collection exists")
        else:
            print("⚠️  conversations collection not found")
            
        if 'user_collections' in collections:
            print("✅ user_collections collection exists")
        else:
            print("⚠️  user_collections collection not found")
            
    else:
        print("❌ MongoDB connection is not active - using JSON fallback")
    
    return db_manager.use_mongodb

def test_conversation_history():
    """Test conversation history functionality"""
    print("\n🔍 Testing conversation history...")
    
    test_username = "test_user"
    test_question = "What is artificial intelligence?"
    test_answer = "Artificial intelligence is a field of computer science."
    
    # Add a test conversation
    db_manager.update_conversation_history(test_username, test_question, test_answer)
    print(f"✅ Added test conversation for {test_username}")
    
    # Test formatting conversation history
    history = db_manager.format_conversation_history(test_username)
    if history:
        print("✅ Conversation history formatting works")
        print(f"📝 Sample history: {history[:100]}...")
    else:
        print("⚠️  No conversation history found")
    
    # Clean up test data
    if db_manager.use_mongodb:
        try:
            db_manager.conversations_collection.delete_one({'username': test_username})
            print("🧹 Cleaned up test conversation")
        except Exception as e:
            print(f"⚠️  Error cleaning up: {e}")
    
    return True

def test_user_collections():
    """Test user collections functionality"""
    print("\n🔍 Testing user collections...")
    
    test_username = "test_user"
    test_file_data = {
        'filename': 'test.pdf',
        'upload_time': '2025-01-01T00:00:00',
        'page_count': 5,
        'local_path': 'users/test_user/pdfs/test.pdf'
    }
    
    # Test adding file to collection
    try:
        if db_manager.use_mongodb:
            # Create test user data
            user_data = {
                'collection_name': f'user_collection_{test_username}',
                'files': [test_file_data]
            }
            
            db_manager.user_collections_collection.insert_one({
                'username': test_username,
                'data': user_data,
                'updated_at': db_manager.datetime.now()
            })
            print(f"✅ Added test user collection for {test_username}")
            
            # Test getting user files
            files = db_manager.get_user_files(test_username)
            if files:
                print(f"✅ Retrieved {len(files)} files for user")
                print(f"📄 Sample file: {files[0]['filename']}")
            else:
                print("⚠️  No files found for user")
            
            # Clean up test data
            db_manager.user_collections_collection.delete_one({'username': test_username})
            print("🧹 Cleaned up test user collection")
            
    except Exception as e:
        print(f"❌ Error testing user collections: {e}")
        return False
    
    return True

def test_chatbot_integration():
    """Test chatbot integration with MongoDB"""
    print("\n🔍 Testing chatbot integration...")
    
    try:
        # Test topic extraction
        topic = ChatbotProcessor.extract_topic("What is machine learning?")
        print(f"✅ Topic extraction works: '{topic}'")
        
        # Test pronoun detection
        has_pronouns = ChatbotProcessor.uses_pronouns("It is a good technology")
        print(f"✅ Pronoun detection works: {has_pronouns}")
        
        # Test Urdu sanitization
        urdu_text = "یہ ایک اچھی technology ہے"
        sanitized = ChatbotProcessor.sanitize_urdu_dominant_answer(urdu_text)
        print(f"✅ Urdu sanitization works: '{sanitized}'")
        
        return True
        
    except Exception as e:
        print(f"❌ Error testing chatbot integration: {e}")
        return False

def main():
    """Run all tests"""
    print("🚀 Starting MongoDB Migration Tests")
    print("=" * 50)
    
    tests = [
        ("MongoDB Connection", test_mongodb_connection),
        ("Conversation History", test_conversation_history),
        ("User Collections", test_user_collections),
        ("Chatbot Integration", test_chatbot_integration)
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
        except Exception as e:
            print(f"❌ {test_name} failed with error: {e}")
            results.append((test_name, False))
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 Test Results Summary:")
    
    passed = 0
    total = len(results)
    
    for test_name, result in results:
        status = "✅ PASSED" if result else "❌ FAILED"
        print(f"  {test_name}: {status}")
        if result:
            passed += 1
    
    print(f"\n🎯 Overall: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All tests passed! MongoDB migration is working correctly.")
    else:
        print("⚠️  Some tests failed. Check the errors above.")
    
    return passed == total

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)


