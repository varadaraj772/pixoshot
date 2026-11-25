import firebase_admin
from firebase_admin import credentials, firestore, auth
import os

# Initialize Firebase Admin SDK
def initialize_firebase():
    if not firebase_admin._apps:
        try:
            # Try to use service account key file first
            if os.path.exists('pixoshot_service_key.json'):
                # Check if it's a real key (not mock)
                with open('pixoshot_service_key.json', 'r') as f:
                    key_data = f.read()
                    if 'MOCK_PRIVATE_KEY' in key_data:
                        print("Warning: Mock service account key detected. Please replace with real key.")
                        raise Exception("Mock key detected")
                
                cred = credentials.Certificate('pixoshot_service_key.json')
                firebase_admin.initialize_app(cred, {
                    'projectId': 'varada-s-projects'
                })
            else:
                # Try default credentials
                cred = credentials.ApplicationDefault()
                firebase_admin.initialize_app(cred, {
                    'projectId': 'varada-s-projects'
                })
        except Exception as e:
            print(f"Warning: Could not initialize Firebase: {e}")
            print("Using mock Firebase for development...")
            print("To use real Firebase:")
            print("1. Go to Firebase Console → Project Settings → Service Accounts")
            print("2. Generate new private key")
            print("3. Save as 'pixoshot_service_key.json' in backend directory")
            return None
    
    return firestore.client()

# Initialize Firestore
db = initialize_firebase()

# Debug Firebase connection
if db is None:
    print("⚠️ Firebase not initialized - using mock storage")
else:
    print("✅ Firebase initialized successfully")

# Collections
USERS_COLLECTION = 'users'
IMAGES_COLLECTION = 'images'
GENERATIONS_COLLECTION = 'generations'
