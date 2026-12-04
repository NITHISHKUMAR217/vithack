import asyncio
import base64
import json
import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
os.environ.setdefault('OPENCV_IO_MAX_IMAGE_PIXELS','20000000')
import cv2
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ValidationError
from .config import ROOT, UPLOADS, ORIGINS, MAX_IMAGE_BYTES
from . import database as db
from .schemas import Context, Village, Battle, Building, BUILDINGS, TROOPS, SPELLS
from .vision import Vision
from .orchestrator import orchestrate
from .agents import upgrade

vision=Vision()
@asynccontextmanager
async def lifespan(app):
    db.init_db()
    yield

app=FastAPI(title='ClashMind AI War Room',version='1.0.0',lifespan=lifespan,description='Observation-only companion. No game controls or input injection.')
app.add_middleware(CORSMiddleware,allow_origins=ORIGINS,allow_methods=['GET','POST','PUT'],allow_headers=['Content-Type'])

@app.middleware('http')
async def local_origin(request:Request,call_next):
    origin=request.headers.get('origin')
    if origin and origin not in ORIGINS:
        from fastapi.responses import JSONResponse
        return JSONResponse({'detail':'Origin not allowed'},status_code=403)
    if request.headers.get('content-length','0').isdigit() and int(request.headers.get('content-length','0'))>12*1024*1024:
        from fastapi.responses import JSONResponse
        return JSONResponse({'detail':'Request exceeds 12 MB'},status_code=413)
    return await call_next(request)

class ImageRequest(BaseModel):
    image:str=Field(max_length=12*1024*1024)
    metrics:dict=Field(default_factory=dict)

class AnnotationRequest(BaseModel):
    buildings:list[Building]=Field(max_length=300)

class OrchestrateRequest(BaseModel):
    context:Context

def decode_image(data):
    if not data.startswith(('data:image/png;base64,','data:image/jpeg;base64,','data:image/webp;base64,')):
        raise ValueError('Upload a PNG, JPEG or WebP image')
    raw=base64.b64decode(data.split(',',1)[1],validate=True)
    if len(raw)>MAX_IMAGE_BYTES:
        raise ValueError('Image exceeds 8 MB')
    return raw

@app.get('/api/health')
async def health():
    return {'status':'ok','runtime':'fastapi','database':'sqlite','observation_only':True,**vision.health()}

@app.get('/api/catalog')
async def catalog():
    return {'buildings':BUILDINGS,'troops':TROOPS,'spells':SPELLS}

@app.get('/api/demo')
async def demo():
    folder=ROOT/'demo'
    if not (folder/'gameplay.mp4').is_file():
        return {'available':False}
    return {'available':True,'name':'User-provided gameplay replay','video_url':'/demo/gameplay.mp4','reference':'/demo/base-reference.jpeg','marks':json.loads((folder/'reference-markers.json').read_text(encoding='utf-8'))}

@app.post('/api/analyze')
async def analyze(payload:ImageRequest):
    try:
        frame,result=await asyncio.to_thread(vision.process,decode_image(payload.image))
    except (ValueError,TypeError) as exc:
        raise HTTPException(400,str(exc))
    identifier=uuid.uuid4().hex
    await asyncio.to_thread(cv2.imwrite,str(UPLOADS/(identifier+'.png')),frame)
    response={'id':identifier,'image_url':'/uploads/'+identifier+'.png','created_at':db.now(),'vision':result,'buildings':result['buildings']}
    db.save_analysis(response)
    return response

@app.get('/api/analyses')
async def analyses():
    return db.list_analyses()

@app.put('/api/analyses/{identifier}')
async def annotate(identifier:str,payload:AnnotationRequest):
    existing=db.get_analysis(identifier)
    if not existing:
        raise HTTPException(404,'Analysis not found')
    existing['buildings']=[b.model_dump() for b in payload.buildings]
    db.save_analysis(existing)
    return existing

@app.post('/api/orchestrate')
async def run(payload:OrchestrateRequest):
    return await orchestrate(payload.context,Village(**(db.get_setting('village') or {})))

@app.get('/api/village')
async def village():
    return db.get_setting('village')

@app.post('/api/village')
async def save_village(payload:Village):
    db.save_setting('village',payload.model_dump())
    return upgrade(payload)

@app.post('/api/upgrades')
async def upgrades(payload:Village):
    return upgrade(payload)

@app.get('/api/battles')
async def history():
    return db.battles()

@app.post('/api/battles')
async def save_battle(payload:Battle):
    return db.save_battle(payload)

@app.get('/api/export')
async def export():
    return {'version':1,'exported_at':db.now(),'battles':db.battles(),'analyses':db.list_analyses(),'village':db.get_setting('village')}

@app.websocket('/ws/battle')
async def live(ws:WebSocket):
    if ws.headers.get('origin') not in ORIGINS:
        await ws.close(code=1008)
        return
    await ws.accept()
    try:
        while True:
            message=await ws.receive_text()
            if len(message)>12*1024*1024:
                await ws.close(code=1009)
                return
            try:
                data=json.loads(message)
                if data.get('type')!='frame':
                    raise ValueError('Expected frame message')
                started=time.perf_counter()
                _,result=await asyncio.to_thread(vision.process,decode_image(data['image']))
                # Never reuse frozen-frame coordinates on a moving camera.
                context=Context(**{**data.get('context',{}),'buildings':result['buildings']})
                report=await orchestrate(context,Village(**(db.get_setting('village') or {})),include_llm=False)
                await ws.send_json({'type':'analysis','vision':result,'orchestration':report,'latency_ms':round((time.perf_counter()-started)*1000),'spatial_guidance':'withheld_live','message':'Capture a frozen frame for stable tactical guidance.'})
            except (ValueError,KeyError,ValidationError) as exc:
                await ws.send_json({'type':'error','message':str(exc)[:300]})
    except WebSocketDisconnect:
        pass

app.mount('/uploads',StaticFiles(directory=str(UPLOADS)),name='uploads')
app.mount('/shared',StaticFiles(directory=str(ROOT/'shared')),name='shared')
if (ROOT/'demo').exists():
    app.mount('/demo',StaticFiles(directory=str(ROOT/'demo')),name='demo')
# Production Vite build; portable demo pages remain usable through FastAPI.
dist=ROOT/'frontend'/'dist'
if dist.exists():
    app.mount('/',StaticFiles(directory=str(dist),html=True),name='frontend')
