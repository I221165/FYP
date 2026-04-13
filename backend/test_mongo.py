import os
from pymongo import MongoClient
import sys

MONGO_URI = 'mongodb+srv://hamza:j31ZUjWLAvYW0xa6@cluster0.qtwdupq.mongodb.net/FYP?retryWrites=true&w=majority&appName=Cluster0'

try:
    print("Attempting to connect...")
    mongo_client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    mongo_client.admin.command('ping')
    print("✅ MongoDB connected successfully!")
except Exception as e:
    print(f"❌ MongoDB connection failed: {e}")
    print(f"Error Type: {type(e)}")
