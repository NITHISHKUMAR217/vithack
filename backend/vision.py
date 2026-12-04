"""Real image processing; semantic detections require custom trained weights."""
import os
import threading
import uuid
import cv2
import numpy as np
from .schemas import BUILDINGS
from .config import MAX_IMAGE_BYTES

class Vision:
    def __init__(self):
        self.model = None
        self.model_error = None
        self.lock = threading.Lock()
        self.ocr = None
        path = os.getenv('MODEL_PATH','')
        if path:
            try:
                if not os.path.isfile(path):
                    raise ValueError('MODEL_PATH does not point to a local trained model')
                from ultralytics import YOLO
                self.model = YOLO(path)
            except Exception as exc:
                self.model_error = type(exc).__name__ + ': custom model unavailable'
        if os.getenv('OCR_ENABLED','false').lower() == 'true':
            try:
                import pytesseract
                if os.getenv('TESSERACT_CMD'):
                    pytesseract.pytesseract.tesseract_cmd = os.environ['TESSERACT_CMD']
                pytesseract.get_tesseract_version()
                self.ocr = pytesseract
            except Exception:
                self.ocr = None

    def health(self):
        return {'detector': 'custom_yolo' if self.model else 'manual_annotations', 'ocr': bool(self.ocr), 'model_error':self.model_error}

    def decode(self, raw):
        if len(raw) > MAX_IMAGE_BYTES:
            raise ValueError('Image exceeds 8 MB limit')
        # Check header dimensions before decoding to bound decompression work.
        frame = cv2.imdecode(np.frombuffer(raw,dtype=np.uint8),cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError('Upload a valid PNG, JPEG or WebP image')
        h,w = frame.shape[:2]
        if w*h > 20_000_000 or min(h,w)<32:
            raise ValueError('Image must be at least 32 px per side and below 20 megapixels')
        if max(h,w)>1920:
            frame = cv2.resize(frame,(round(w*1920/max(h,w)),round(h*1920/max(h,w))))
        return frame

    def process(self, raw):
        frame = self.decode(raw)
        gray = cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
        h,w = gray.shape
        edges = cv2.Canny(gray,80,160)
        buildings, tokens = [], []
        warnings = []
        if self.model is None:
            warnings.append('No trained Clash detector loaded. No buildings or troops have been identified automatically. Mark buildings manually.')
        else:
            with self.lock:
                results = self.model.predict(frame,conf=float(os.getenv('MODEL_CONFIDENCE','.45')),verbose=False)
            for result in results:
                if result.boxes is None:
                    continue
                for box in result.boxes:
                    name = result.names[int(box.cls.item())].replace('_',' ').strip()
                    label = next((b for b in BUILDINGS if b.lower()==name.lower()),None)
                    if not label:
                        continue
                    x1,y1,x2,y2 = box.xyxyn[0].tolist()
                    buildings.append({'id':uuid.uuid4().hex,'label':label,'x':max(0,min(1,(x1+x2)/2)),'y':max(0,min(1,(y1+y2)/2)),'width':max(.001,min(1,x2-x1)),'height':max(.001,min(1,y2-y1)),'confidence':float(box.conf.item()),'source':'model'})
        if self.ocr:
            try:
                data = self.ocr.image_to_data(gray,output_type=self.ocr.Output.DICT,config='--psm 11',timeout=5)
                for i,word in enumerate(data['text']):
                    confidence = float(data['conf'][i])
                    if word.strip() and confidence >= 45:
                        tokens.append({'text':word[:100],'confidence':round(confidence/100,2),'x':data['left'][i]/w,'y':data['top'][i]/h})
                warnings.append('OCR text is unverified; enter timer and destruction manually after checking the screen.')
            except Exception:
                warnings.append('OCR unavailable for this frame.')
        sharpness = round(float(cv2.Laplacian(gray,cv2.CV_64F).var()),2)
        if sharpness<40:
            warnings.append('Low image sharpness may reduce model accuracy.')
        return frame, {'width':w,'height':h,'brightness':round(float(gray.mean()),1),'sharpness':sharpness,'edge_density':round(float(np.count_nonzero(edges)/edges.size),4),'buildings':buildings,'ocr_tokens':tokens,'warnings':warnings,'detector':self.health()['detector']}

    @staticmethod
    def signature(frame):
        return cv2.resize(cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY),(32,18)).astype(np.float32)
