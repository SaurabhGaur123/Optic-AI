import os
import uuid
import uvicorn
import google.generativeai as genai
from gtts import gTTS
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from typing import Optional

load_dotenv()


BASE_IP = "10.167.28.182" 

app = FastAPI()

r
STATIC_DIR = "static"
if not os.path.exists(STATIC_DIR):
    os.makedirs(STATIC_DIR)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

@app.on_event("startup")
async def list_models():
    print("🔍 Checking available models for your API Key...")
    for m in genai.list_models():
        if 'generateContent' in m.supported_generation_methods:
            print(f"✅ Available: {m.name}")

@app.post("/summarize-pdf")
async def summarize_pdf(file: Optional[UploadFile] = File(None), prompt: str = Form(...)):
    print(f"📥 Received Prompt: {prompt}")
    try:
        
        model = genai.GenerativeModel('gemini-2.5-flash')
        
        if file:
            pdf_data = await file.read()
            
            response = model.generate_content([
                {'mime_type': 'application/pdf', 'data': pdf_data},
                prompt
            ])
        else:
            response = model.generate_content(prompt)

        summary_text = response.text.strip()
        print(f"✅ AI Success")

        
        audio_filename = f"{uuid.uuid4()}.mp3"
        audio_path = os.path.join(STATIC_DIR, audio_filename)
        tts = gTTS(text=summary_text, lang='en')
        tts.save(audio_path)
        
        audio_url = f"http://{BASE_IP}:8000/static/{audio_filename}"

        return {"summary": summary_text, "audio_url": audio_url}

    except Exception as e:
        print(f"❌ Backend Error: {e}")
        return {"summary": f"AI is busy: {str(e)}", "audio_url": None}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)