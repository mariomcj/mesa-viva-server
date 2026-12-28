# Versão leve das peças, para o combate no celular: menos triângulos, a mesma imagem e a mesma luz (as normais vêm da peça completa).
# Uso: blender -b -P leve.py -- <proporção> <saida> <peça.bin> [...]
import bpy, sys, os
a = sys.argv[sys.argv.index('--') + 1:]; prop, saida = float(a[0]), a[1]
for f in a[2:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); n = os.path.basename(f)[:-4]; tmp = os.path.join(saida, n + '_entra.glb'); open(tmp, 'wb').write(open(f, 'rb').read())
    bpy.ops.import_scene.gltf(filepath=tmp, merge_vertices=True); os.remove(tmp); t0 = t1 = 0
    for o in [x for x in bpy.data.objects if x.type == 'MESH']:
        bpy.context.view_layer.objects.active = o; antes = len(o.data.polygons); t0 += antes
        molde = o.copy(); molde.data = o.data.copy(); bpy.context.collection.objects.link(molde)
        # peça pequena já é barata: corta menos
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(prop, min(1, 700 / antes)); d.use_collapse_triangulate = True
        m = o.modifiers.new('n', 'DATA_TRANSFER'); m.object = molde; m.use_loop_data = True; m.data_types_loops = {'CUSTOM_NORMAL'}; m.loop_mapping = 'NEAREST_POLYNOR'
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.modifier_apply(modifier='n')
        bpy.data.objects.remove(molde); t1 += len(o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=os.path.join(saida, n + '.glb'), export_format='GLB', export_materials='NONE', export_animations=False, export_yup=True, export_apply=False, export_tangents=False)
    print('LEVE', n, t0, '->', t1, flush=True)
