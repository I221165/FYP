# MongoDB Migration Guide

## 🚀 Overview

This guide explains how to migrate your EasyLearn AI system from JSON file storage to MongoDB for conversation history and user collections data.

## 📋 What's Changed

### ✅ **MongoDB Collections Created:**
- **`conversations`**: Stores conversation history for all users
- **`user_collections`**: Stores user file metadata and collection information

### ✅ **Database Schema:**

#### Conversations Collection:
```json
{
  "_id": ObjectId,
  "username": "string",
  "conversations": [
    {
      "question": "string",
      "answer": "string", 
      "timestamp": "ISO string"
    }
  ],
  "updated_at": "datetime",
  "migrated_at": "datetime"
}
```

#### User Collections Collection:
```json
{
  "_id": ObjectId,
  "username": "string",
  "data": {
    "collection_name": "string",
    "files": [
      {
        "filename": "string",
        "upload_time": "ISO string",
        "page_count": "number",
        "local_path": "string"
      }
    ]
  },
  "updated_at": "datetime",
  "migrated_at": "datetime"
}
```

## 🔧 Migration Process

### **Step 1: Run Migration Script**
```bash
cd backend
python migrate_to_mongodb.py
```

This script will:
- ✅ Create backup copies of your JSON files
- ✅ Transfer all conversation history to MongoDB
- ✅ Transfer all user collections data to MongoDB
- ✅ Create database indexes for performance
- ✅ Verify the migration was successful

### **Step 2: Test the Migration**
```bash
python test_mongodb_migration.py
```

This will verify:
- ✅ MongoDB connection is working
- ✅ Conversation history functionality
- ✅ User collections functionality
- ✅ Chatbot integration

### **Step 3: Restart Your Backend**
```bash
# Stop your current backend
# Then restart it
python f_server.py
```

## 📊 Features

### **✅ Automatic Fallback:**
- If MongoDB is unavailable, the system automatically falls back to JSON files
- No data loss during migration
- Seamless operation in both modes

### **✅ Performance Optimizations:**
- Database indexes on `username` and `updated_at` fields
- Efficient queries for conversation history
- Optimized user data retrieval

### **✅ Data Retention:**
- **Conversation History**: Last 5 conversations per user (same as before)
- **User Collections**: All file metadata preserved
- **Automatic Cleanup**: Old conversations automatically trimmed

## 🔍 Monitoring

### **Check MongoDB Status:**
```python
from database import db_manager

if db_manager.use_mongodb:
    print("✅ Using MongoDB")
    print(f"Collections: {db_manager.db.list_collection_names()}")
else:
    print("⚠️ Using JSON fallback")
```

### **View Data in MongoDB:**
```bash
# Connect to your MongoDB Atlas cluster
# Navigate to your FYP database
# Check conversations and user_collections collections
```

## 🛠️ Configuration

### **Environment Variables:**
```bash
MONGO_URI=mongodb+srv://hamza:j31ZUjWLAvYW0xa6@cluster0.qtwdupq.mongodb.net/FYP?retryWrites=true&w=majority&appName=Cluster0
```

### **Connection Settings:**
- **Database**: `FYP`
- **Collections**: `conversations`, `user_collections`
- **Indexes**: Auto-created for performance

## 🧹 Cleanup

### **After Successful Migration:**
1. **Test thoroughly** to ensure everything works
2. **Keep JSON backups** for a few days
3. **Delete JSON files** when confident:
   ```bash
   rm conversation_history.json
   rm user_collections.json
   ```

### **Backup Files:**
Migration creates timestamped backups:
- `conversation_history.json.backup_YYYYMMDD_HHMMSS`
- `user_collections.json.backup_YYYYMMDD_HHMMSS`

## 🚨 Troubleshooting

### **Common Issues:**

#### **MongoDB Connection Failed:**
```
❌ MongoDB connection failed: [error]
```
**Solution**: Check your `MONGO_URI` and network connection

#### **Migration Errors:**
```
❌ Migration failed: [error]
```
**Solution**: 
1. Check MongoDB permissions
2. Verify JSON files exist
3. Check network connectivity

#### **Fallback to JSON:**
```
⚠️ Using JSON fallback
```
**Solution**: MongoDB connection issue - check logs and connection string

### **Recovery:**
If migration fails, the system automatically uses JSON files. You can:
1. Fix the MongoDB connection issue
2. Re-run the migration script
3. Or continue using JSON files (no data loss)

## 📈 Benefits

### **✅ Scalability:**
- Handle more users and conversations
- Better performance with indexes
- Cloud-native storage

### **✅ Reliability:**
- MongoDB Atlas backup and replication
- Better error handling
- Automatic failover

### **✅ Features:**
- All conversation history preserved (not just last 5)
- Better querying capabilities
- Easier data management

## 🎯 Next Steps

After successful migration:
1. **Monitor performance** in MongoDB Atlas
2. **Set up alerts** for connection issues
3. **Consider data retention policies** for old conversations
4. **Plan for scaling** as user base grows

## 📞 Support

If you encounter issues:
1. Check the logs in your backend console
2. Run the test script to diagnose problems
3. Verify MongoDB Atlas cluster status
4. Check network connectivity to MongoDB

---

**🎉 Congratulations! Your EasyLearn AI system is now using MongoDB for better scalability and reliability!**


