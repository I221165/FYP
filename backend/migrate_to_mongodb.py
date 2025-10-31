#!/usr/bin/env python3
"""
Migration script to transfer JSON data to MongoDB
Run this script to migrate existing conversation_history.json and user_collections.json to MongoDB
"""

import os
import json
from datetime import datetime
from pymongo import MongoClient

# MongoDB Configuration
MONGO_URI = os.getenv('MONGO_URI', 'mongodb+srv://hamza:j31ZUjWLAvYW0xa6@cluster0.qtwdupq.mongodb.net/FYP?retryWrites=true&w=majority&appName=Cluster0')

def migrate_json_to_mongodb():
    """Migrate JSON files to MongoDB"""
    try:
        # Connect to MongoDB
        client = MongoClient(MONGO_URI)
        db = client['FYP']
        conversations_collection = db['conversations']
        user_collections_collection = db['user_collections']
        
        # Test connection
        client.admin.command('ping')
        print("✅ MongoDB connected successfully!")
        
        # Migrate conversation history
        conversation_file = 'conversation_history.json'
        if os.path.exists(conversation_file):
            print(f"\n📄 Migrating {conversation_file}...")
            with open(conversation_file, 'r', encoding='utf-8') as f:
                conversation_data = json.load(f)
            
            # Clear existing conversations
            conversations_collection.delete_many({})
            
            # Insert conversations
            for username, conversations in conversation_data.items():
                conversations_collection.insert_one({
                    'username': username,
                    'conversations': conversations,
                    'migrated_at': datetime.now(),
                    'created_at': datetime.now()
                })
                print(f"  ✅ Migrated {len(conversations)} conversations for user: {username}")
        else:
            print(f"⚠️  {conversation_file} not found, skipping...")
        
        # Migrate user collections
        user_collections_file = 'user_collections.json'
        if os.path.exists(user_collections_file):
            print(f"\n📄 Migrating {user_collections_file}...")
            with open(user_collections_file, 'r', encoding='utf-8') as f:
                user_collections_data = json.load(f)
            
            # Clear existing user collections
            user_collections_collection.delete_many({})
            
            # Insert user collections
            for username, user_data in user_collections_data.items():
                user_collections_collection.insert_one({
                    'username': username,
                    'data': user_data,
                    'migrated_at': datetime.now(),
                    'created_at': datetime.now()
                })
                print(f"  ✅ Migrated user collection for: {username}")
                if 'files' in user_data:
                    print(f"     - Files: {len(user_data['files'])}")
        else:
            print(f"⚠️  {user_collections_file} not found, skipping...")
        
        # Create indexes for better performance
        print("\n🔍 Creating indexes...")
        conversations_collection.create_index("username", unique=True)
        user_collections_collection.create_index("username", unique=True)
        conversations_collection.create_index("updated_at")
        user_collections_collection.create_index("updated_at")
        print("  ✅ Indexes created successfully!")
        
        # Show migration summary
        print(f"\n📊 Migration Summary:")
        print(f"  - Conversations migrated: {conversations_collection.count_documents({})}")
        print(f"  - User collections migrated: {user_collections_collection.count_documents({})}")
        
        print(f"\n✅ Migration completed successfully!")
        print(f"💡 You can now safely delete the JSON files if everything looks good.")
        
    except Exception as e:
        print(f"❌ Migration failed: {e}")
        return False
    
    finally:
        if 'client' in locals():
            client.close()
    
    return True

def backup_json_files():
    """Create backup copies of JSON files before migration"""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    
    files_to_backup = ['conversation_history.json', 'user_collections.json']
    
    for filename in files_to_backup:
        if os.path.exists(filename):
            backup_filename = f"{filename}.backup_{timestamp}"
            with open(filename, 'r', encoding='utf-8') as original:
                with open(backup_filename, 'w', encoding='utf-8') as backup:
                    backup.write(original.read())
            print(f"📦 Created backup: {backup_filename}")

def verify_migration():
    """Verify that migration was successful"""
    try:
        client = MongoClient(MONGO_URI)
        db = client['FYP']
        conversations_collection = db['conversations']
        user_collections_collection = db['user_collections']
        
        print("\n🔍 Verifying migration...")
        
        # Check conversations
        total_conversations = 0
        for doc in conversations_collection.find():
            total_conversations += len(doc.get('conversations', []))
        
        print(f"  - Total conversations in MongoDB: {total_conversations}")
        print(f"  - Users with conversations: {conversations_collection.count_documents({})}")
        
        # Check user collections
        total_files = 0
        for doc in user_collections_collection.find():
            if 'data' in doc and 'files' in doc['data']:
                total_files += len(doc['data']['files'])
        
        print(f"  - Total files in MongoDB: {total_files}")
        print(f"  - Users with collections: {user_collections_collection.count_documents({})}")
        
        print("✅ Migration verification completed!")
        
    except Exception as e:
        print(f"❌ Verification failed: {e}")
    
    finally:
        if 'client' in locals():
            client.close()

if __name__ == "__main__":
    print("🚀 Starting JSON to MongoDB migration...")
    print("=" * 50)
    
    # Create backups first
    backup_json_files()
    
    # Run migration
    if migrate_json_to_mongodb():
        # Verify migration
        verify_migration()
        
        print("\n" + "=" * 50)
        print("🎉 Migration process completed!")
        print("📝 Next steps:")
        print("  1. Test your application to ensure everything works")
        print("  2. If everything is working, you can delete the JSON files")
        print("  3. Update your application to use MongoDB (already done in database.py)")
    else:
        print("\n❌ Migration failed. Check the error messages above.")


