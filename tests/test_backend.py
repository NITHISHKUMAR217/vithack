"""Run with pytest after installing backend/requirements.txt."""
import base64
import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from backend.main import app, vision
from backend.schemas import Context, Village
from backend.orchestrator import run_rules

def test_no_fabricated_plan():
    result=run_rules(Context(),Village())
    assert result['strategies']==[]
    assert len(result['agents'])==6
    assert result['decision']['confidence']==0

def test_army_conservation():
    context=Context(buildings=[{'id':'a','label':'Town Hall','x':.5,'y':.5},{'id':'b','label':'Cannon','x':.6,'y':.4}],army=[{'name':'Giant','quantity':3},{'name':'Wizard','quantity':4}],army_confirmed=True,target_confirmed=True)
    result=run_rules(context,Village())
    for strategy in result['strategies']:
        used={}
        for step in strategy['steps']:
            if step['kind']=='troop':
                for unit in step['units']:
                    used[unit['name']]=used.get(unit['name'],0)+unit['quantity']
        assert used=={'Giant':3,'Wizard':4}

def test_bad_image():
    with pytest.raises(ValueError):
        vision.process(b'not an image')

def test_image_api_and_websocket():
    _,raw=cv2.imencode('.png',np.full((100,150,3),100,dtype=np.uint8))
    image='data:image/png;base64,'+base64.b64encode(raw).decode()
    with TestClient(app) as client:
        assert client.get('/api/health').status_code==200
        response=client.post('/api/analyze',json={'image':image})
        assert response.status_code==200
        assert response.json()['vision']['width']==150
        if vision.model is None:
            assert response.json()['buildings']==[]
        with client.websocket_connect('/ws/battle',headers={'origin':'http://127.0.0.1:5173'}) as ws:
            ws.send_json({'type':'frame','image':image,'context':{}})
            message=ws.receive_json()
            assert message['type']=='analysis'
            assert message['spatial_guidance']=='withheld_live'
