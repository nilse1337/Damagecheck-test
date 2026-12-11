import onnxruntime as ort, numpy as np, sys
from PIL import Image
D=open('rec_en_dict.txt',encoding='utf-8').read().split('\n')
def rec(sess, im):
    im=im.convert('RGB'); h=48; w=max(16,int(im.width*h/im.height)); im=im.resize((w,h),Image.BILINEAR)
    x=(np.asarray(im).astype(np.float32)/255-0.5)/0.5; x=x.transpose(2,0,1)[None]
    o=sess.run(None,{'x':x})[0][0]; ids=o.argmax(1); out=[];prev=0
    for i in ids:
        if i!=prev and i!=0: out.append(D[i])
        prev=i
    return ''.join(out)
if __name__=='__main__':
    for m in sys.argv[1].split(','):
        s=ort.InferenceSession(m)
        print(m)
        for f in sys.argv[2:]: print('  ',rec(s,Image.open(f)))
