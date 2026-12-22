"""Prepare the licensed HRA glomerulus in Blender. See SOURCES.md."""
import sys
from pathlib import Path
import bpy
import numpy as np

source, out = sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH':
        continue
    m = obj.data
    # The Maya export duplicates vertices across normal and UV seams.
    # Weld only coincident positions. Preserve the original winding.
    xyz = np.empty(len(m.vertices)*3, np.float32)
    idx = np.empty(len(m.loops), np.int32)
    m.vertices.foreach_get('co', xyz)
    m.loops.foreach_get('vertex_index', idx)
    world = np.array(obj.matrix_world)
    xyz = xyz.reshape(-1,3) @ world[:3,:3].T + world[:3,3]
    xyz, lookup = np.unique(xyz.round(8), axis=0, return_inverse=True)
    idx = lookup.ravel()[idx].reshape(-1,3)
    p = xyz[:,[0,2,1]] * [41.,41.,-41.]
    p[:,1] -= .11
    print(obj.name,len(p),len(idx),flush=True)
    mesh=bpy.data.meshes.new('Welded')
    mesh.from_pydata(p.tolist(),[],idx.tolist())
    mesh.update()
    obj.data=mesh
    obj.parent=None
    obj.matrix_world.identity()
    bpy.data.meshes.remove(m)
    bpy.context.view_layer.objects.active=obj
    for level,budget in [('fine', {'capillaries':126000, 'vessel':5500,'foot':4750}),
                         ('draft',{'capillaries':22000,'vessel':1200,'foot':870})]:
        kind='foot' if 'podocyte' in obj.name else ('capillaries' if obj.name=='capillaries' else 'vessel')
        ratio=min(1.,budget[kind]/len(mesh.polygons))
        if ratio < 1.:
            dec=obj.modifiers.new('Retain vascular contours','DECIMATE')
            dec.ratio=ratio
            bpy.ops.object.modifier_apply(modifier=dec.name)
            mesh=obj.data
        p=np.empty(len(mesh.vertices)*3,np.float32)
        t=np.empty(len(mesh.loops),np.int32)
        mesh.vertices.foreach_get('co',p)
        mesh.loops.foreach_get('vertex_index',t)
        np.savez(Path(out)/(level+'-'+obj.name+'.npz'),p=p.reshape(-1,3),t=t.reshape(-1,3))
