"""사진과 게임 화면의 얼굴 비례를 같은 검출기(MediaPipe 얼굴 기준점 478개)로 측정해 나란히 적는다(고증 4.9.19).

  uv venv --python 3.12 <폴더>/mpv && uv pip install --python <폴더>/mpv/bin/python mediapipe pillow numpy
  curl -Lo <폴더>/face.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
  <폴더>/mpv/bin/python tools/face_ratio.py <폴더>/face.task 사진.jpg ... 게임.png ...

길이는 귀 앞에서 본 얼굴의 폭을 1로 둔 값이고, 고개의 방향을 풀어 앞을 본 얼굴로 바꾼 뒤 측정한다. eyeH 만 눈의 폭에 대한 비.
yaw 가 20도 안쪽인 얼굴끼리 비교한다(더 돌리면 폭의 값이 흔들림). 사진과 모델 파일은 저장소에 넣지 않는다.
"""
import sys,math,numpy as np,mediapipe as mp
from PIL import Image,ImageOps
from mediapipe.tasks import python as P
from mediapipe.tasks.python import vision as V
det=V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(base_options=P.BaseOptions(model_asset_path=sys.argv[1]),num_faces=1,min_face_detection_confidence=.2,output_facial_transformation_matrixes=True))
def run(f):
    im=ImageOps.exif_transpose(Image.open(f)).convert('RGB'); 
    r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.array(im)))
    if not r.face_landmarks: return None
    p=np.array([(l.x*im.width,l.y*im.height,l.z*im.width) for l in r.face_landmarks[0]])
    M=np.array(r.facial_transformation_matrixes[0])[:3,:3]; M=M/np.linalg.norm(M,axis=0)
    yaw=math.degrees(math.atan2(M[0,2],M[2,2])); pit=math.degrees(math.asin(-M[1,2]))
    q=p*[1,-1,-1]; q=(q-q[1])@M         # head frame
    return im,p,q,yaw,pit
D=lambda q,a,b:np.linalg.norm(q[a][:2]-q[b][:2])
def feats(q):
    W=abs(q[234][0]-q[454][0]); eyeY=(q[33][1]+q[263][1]+q[133][1]+q[362][1])/4
    w=lambda a,b:abs(q[a][0]-q[b][0])
    f={'eyeW':(w(33,133)+w(263,362))/2/W,'inner':w(133,362)/W,'eyeH':(D(q,159,145)+D(q,386,374))/2/((w(33,133)+w(263,362))/2),
    'tilt':((q[33][1]-q[133][1])+(q[263][1]-q[362][1]))/2/W,'browGap':((q[105][1]+q[334][1])/2-eyeY)/W,'browTh':((q[105][1]-q[52][1])+(q[334][1]-q[282][1]))/2/W,
    'noseW':w(129,358)/W,'noseL':(eyeY-q[2][1])/W,'mouthW':w(61,291)/W,'philt':(q[2][1]-q[0][1])/W,'upLip':(q[0][1]-q[13][1])/W,'loLip':(q[14][1]-q[17][1])/W,
    'lip-chin':(q[17][1]-q[152][1])/W,'eye-chin':(eyeY-q[152][1])/W,'jawMouth':w(58,288)/W,'jawLow':w(172,397)/W,'chinW':w(149,378)/W,'foreW':w(54,284)/W}
    return f
if __name__=='__main__':
    rows={}
    for f in sys.argv[2:]:
        r=run(f)
        if r is None: print('no face',f);continue
        rows[f.split('/')[-1][:9]]=(feats(r[2]),r[3],r[4])
    ks=list(rows); print(' '*9+''.join(f'{k[:9]:>10}' for k in ks)); print('yaw/pit  '+''.join(f'{rows[k][1]:6.0f}/{rows[k][2]:3.0f}' for k in ks))
    for n in next(iter(rows.values()))[0]: print(f'{n:9}'+''.join(f'{rows[k][0][n]:10.3f}' for k in ks))
