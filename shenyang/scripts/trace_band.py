"""Shared colour-band tracing for full-resolution operating diagrams."""
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra


def interval(a,b,mask):
    # Minimum-cost eight-connected route, favouring the interior of thick bands.
    x,y = np.minimum(a,b)-75
    r,t = np.maximum(a,b)+76
    area = mask[y:t,x:r]
    cost = 1+np.maximum(0,3.8-cv2.distanceTransform(area,2,5))**2
    cost += 4*cv2.distanceTransform(1-area,2,5)
    index = np.arange(area.size).reshape(area.shape)
    edges = []
    for dx,dy in [(1,0),(0,1),(1,1),(-1,1)]:
        i = index[max(0,-dy):len(area)-dy,max(0,-dx):area.shape[1]-dx].ravel()
        j = i+dy*area.shape[1]+dx
        edges.append((i,j,(cost.flat[i]+cost.flat[j])*np.hypot(dx,dy)))
    i,j,w = map(np.concatenate,zip(*edges))
    graph = coo_matrix((w,(i,j)),shape=(area.size,area.size)).tocsr()
    start,end = (index[v-y,u-x] for u,v in (a,b))
    _,prev = dijkstra(graph,directed=False,indices=start,return_predecessors=True)
    chain = [end]
    while chain[-1]!=start:
        chain.append(prev[chain[-1]])
    return np.column_stack(np.unravel_index(chain[::-1],area.shape))[:,::-1]+[x,y]


def unit(v):
    return v / np.linalg.norm(v,axis=1)[:,None]


def trace_band(image, color, anchors):
    mask = cv2.inRange(image,tuple(max(0,c-63) for c in color),tuple(min(255,c+63) for c in color))//255
    centers = np.array([a[:2] for a in anchors])
    pixels = np.rint(centers).astype(int)
    chunks = [interval(a,b,mask)[:-1] for a,b in zip(pixels,pixels[1:])]
    indices = np.cumsum([0]+list(map(len,chunks)))
    path = np.vstack(chunks+[pixels[-1:]]).astype(float)
    # Refine with normal sections. Ignore stations, junctions and text occlusions.
    path = gaussian_filter1d(path,3,axis=0,mode='nearest')
    normal = unit(np.gradient(path,axis=0))[:,::-1]*[-1,1]
    offsets = np.arange(-6,6.01,.25)
    samples = path[:,None,:]+normal[:,None,:]*offsets[None,:,None]
    weights = map_coordinates(mask.astype(float),samples[:,:,::-1].transpose(2,0,1),order=1)
    widths = weights.sum(axis=1)/4
    valid = (widths>5.4)&(widths<9.5)
    for i in indices:
        valid[max(0,i-6):i+7] = False
    shift = (weights@offsets)/np.maximum(weights.sum(axis=1),1)
    path[valid] += normal[valid]*shift[valid,None]
    path[indices] = centers
    valid[indices] = True
    for axis in range(2):
        path[:,axis] = np.interp(np.arange(len(path)),np.where(valid)[0],path[valid,axis])
    path = gaussian_filter1d(path,3.3,axis=0,mode='nearest')
    # One smooth correction across each ring; share tangents between intervals.
    for i,delta in zip(indices,centers-path[indices]):
        path += np.exp(-.5*((np.arange(len(path))-i)/7)**2)[:,None]*delta
    knots = np.concatenate([np.linspace(a,b,round((b-a)/6),endpoint=False).round().astype(int)
                            for a,b in zip(indices,indices[1:])]+[indices[-1:]])
    coords = path[knots]
    tangent = unit(np.gradient(path,axis=0)[knots])
    def fmt(p):
        return '%.3f,%.3f' % tuple(p)
    d = 'M '+fmt(coords[0])
    for k,(a,b) in enumerate(zip(coords,coords[1:])):
        length = np.linalg.norm(b-a)/3
        d += ' C '+' '.join(map(fmt,[a+tangent[k]*length,b-tangent[k+1]*length,b]))
    return dict(anchors=anchors, color='#%02x%02x%02x'%color, path=d)
