"""
Test CORS configuration standalone
Run with: python -m backend.test_cors
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn

app = FastAPI()

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for testing
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods
    allow_headers=["*"],  # Allow all headers
)

@app.get("/")
async def root():
    return {"message": "CORS Test Server"}

@app.options("/register")
async def register_options():
    return JSONResponse(content={"message": "OPTIONS OK"}, status_code=200)

@app.post("/register")
async def register():
    return JSONResponse(content={"message": "Register OK"}, status_code=201)

if __name__ == "__main__":
    print("🚀 Starting CORS test server on http://localhost:5050")
    print("📝 Test in browser console:")
    print("   fetch('http://localhost:5050/register', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({})})")
    uvicorn.run(app, host="0.0.0.0", port=5050)



