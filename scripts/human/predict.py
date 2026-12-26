"""Linear prediction of byte volumes in X-fastest scan order.
Every input to the decoder is strictly earlier than the current byte.
The residual wraps modulo 256. There is no spatial or intensity quantization.
"""
import numpy as np


def encode(field):
    assert field.dtype == np.uint8 and field.ndim == 3
    x,y=field.shape[2],field.shape[1]
    s=x*y
    a=field.ravel()
    out=a.copy()
    # Only earlier samples. Traverse a flat stream so the decoder needn't
    # special-case the first column of every scanline or the first row.
    for start in range(s+x+1,len(a),s*10):
        end=min(start+s*10,len(a))
        def at(delta):return a[start-delta:end-delta].astype('i2')
        near=at(1)+at(x)+at(s)
        edge=at(1+x)+at(1+s)+at(x+s)
        pred=(10*near-5*edge+at(1+x+s)+8)>>4
        out[start:end]-=pred.astype('u1')
    return out.tobytes()


def restore(blob, x, y):
    """Reference decoder for the preview script. The viewer runs this in a worker."""
    s=x*y
    data=bytearray(blob)
    for i in range(s+x+1,len(data)):
        near=data[i-1]+data[i-x]+data[i-s]
        edge=data[i-x-1]+data[i-s-1]+data[i-s-x]
        pred=(10*near-5*edge+data[i-s-x-1]+8)>>4
        data[i]=(data[i]+pred)&255
    return data
