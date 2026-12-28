# Prévia rápida no Blender, sem gravar textura (tamanho negativo em pecas.py). Armas em fila; roupa sobre o corpo.
def mostrar(saida, sexo):
    roupas = [f'{sexo}_{p}' for p in ('humano_cabeca', 'humano_maos', *BASE[QUEM], *(['simples_body', 'simples_arms'] if QUEM == 'monge' and sexo == 'F' else []))] if QUEM in BASE else []
    if roupas and sexo == 'F': veste_feminino(OBJ); saida += '_F'
    for nome, (lk, dif, em, out, no, p) in PASSES.items():
        t = bpy.data.materials[nome].node_tree; b = t.nodes.new('ShaderNodeBsdfPrincipled'); lk(p['cor'], b.inputs['Base Color']); s_ = t.nodes.new('ShaderNodeSeparateColor'); lk(p['orm'], s_.inputs[0]); lk(s_.outputs[1], b.inputs['Roughness']); lk(s_.outputs[2], b.inputs['Metallic']); lk(b.outputs[0], out.inputs[0])
        if nome in ('pano', 'tinta'): b.inputs['Base Color'].default_value = (.4, .05, .04, 1); [t.links.remove(l) for l in list(b.inputs['Base Color'].links)]
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 8; s.cycles.use_denoising = True; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .7, 1); s.view_settings.view_transform = 'Standard'
    def luz(p, e, t):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = t; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector((0, 0, p[2]*.4))-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(co); s.camera = co; c.type = 'ORTHO'; nomes = []
    for o in OBJ:
        n = o.name.split('|')[0]
        if n not in nomes: nomes.append(n)
    if roupas:
        luz((1.8, -3, 3.4), 160, 2); luz((-2, 3, 3), 120, 2); pele = bpy.data.materials.new('pele'); pele.use_nodes = True; pele.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.35, .32, .30, 1)
        for n in roupas:
            v = Z[n+'|v']; t = Z[n+'|t']; me = bpy.data.meshes.new(n); me.from_pydata([G(tuple(map(float, a))) for a in v], [], [tuple(map(int, f)) for f in t]); me.materials.append(pele); me.shade_smooth(); bpy.context.collection.objects.link(bpy.data.objects.new(n, me))
        for o in list(OBJ):
            if o.name.split('|')[0].endswith('_l'): e = o.copy(); e.scale = (-1, 1, 1); bpy.context.collection.objects.link(e)
        s.render.resolution_x = 760; s.render.resolution_y = 900
        for k, (p, a, e) in {'frente': ((.9, -5, 1.35), (0, 0, 1.0), 2.05), 'costas': ((-1.2, 5, 1.6), (0, 0, 1.0), 2.05)}.items(): co.location = p; co.rotation_euler = (Vector(a)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.ortho_scale = e; s.render.filepath = saida+'_'+k+'.png'; bpy.ops.render.render(write_still=True)
        return
    x = 0
    for n in nomes:   # cada arma no seu lugar, comprimento para cima
        l = [o for o in OBJ if o.name.split('|')[0] == n]; P = [o.matrix_world @ v.co for o in l for v in o.data.vertices]; a = min(p.x for p in P); b = max(p.x for p in P); [setattr(o, 'location', (x-a, 0, 0)) for o in l]; x += b-a+.09
    ys = [(o.matrix_world @ v.co).y for o in OBJ for v in o.data.vertices]; m = (min(ys)+max(ys))/2; h = max(ys)-min(ys)+.1; s.render.resolution_x = 1500; s.render.resolution_y = int(min(1500, 1500*h/x)); c.ortho_scale = max(x, h)+.02
    luz((x*.2, -h*.6+m, 2.5), 60*x, 1.5); luz((x*.9, h*.5+m, 2), 30*x, 1); d = Vector((.0, .55, 3)); co.location = Vector((x/2-.04, m, 0))+d; co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); co.rotation_euler.rotate_axis('Z', pi); s.render.filepath = saida+'.png'; bpy.ops.render.render(write_still=True)
