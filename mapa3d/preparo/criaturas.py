# Criaturas do mapa 3D: abre cada modelo no Blender, limpa, junta os materiais, reduz a malha e grava public/mapa3d/criaturas/<nome>.glb
# com movimentos de nome fixo (parado, andar, atacar, atacar2, dano, morrer) e as medidas em <saida>/<nome>.json.
# Uso: blender -b --factory-startup --disable-autoexec --python criaturas.py -- <pasta dos originais> <saida> <nome>...
import bpy, sys, os, json, math
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]; ORIG, SAIDA, NOMES = args[0], args[1], args[2:]
os.makedirs(SAIDA, exist_ok=True)

def quatro(ataque='Attack', dano='Idle_HitReact_Left', **k): return dict(parado='Idle', andar='Walk', correr='Gallop', atacar=ataque, dano=dano, morrer='Death', **k)
BICHOS = {
  'lobo': dict(arq='poly-pizza/lobo.glb', acoes=quatro()), 'cao': dict(arq='poly-pizza/husky.glb', acoes=quatro()), 'raposa': dict(arq='poly-pizza/raposa.glb', acoes=quatro()),
  'touro': dict(arq='poly-pizza/touro.glb', acoes=quatro('Attack_Headbutt')), 'cavalo': dict(arq='poly-pizza/cavalo.glb', acoes=quatro('Attack_Kick', atacar2='Attack_Headbutt')),
  'aranha': dict(arq='poly-pizza/aranha.glb', acoes=dict(parado='Spider_Idle', andar='Spider_Walk', atacar='Spider_Attack', atacar2='Spider_Jump', morrer='Spider_Death')),
  'cobra': dict(arq='poly-pizza/cobra.glb', acoes=dict(parado='Snake_Idle', andar='Snake_Walk', atacar='Snake_Attack')),
  'vespa': dict(arq='poly-pizza/vespa.glb', tris=2600, acoes=dict(parado='Wasp_Flying', atacar='Wasp_Attack', morrer='Wasp_Death')),
  'sapo': dict(arq='poly-pizza/sapo.glb', tris=2600, acoes=dict(parado='Frog_Idle', andar='Frog_Jump', atacar='Frog_Attack', morrer='Frog_Death')),
  'trex': dict(arq='poly-pizza/trex.glb', acoes=dict(parado='TRex_Idle', andar='TRex_Walk', correr='TRex_Run', atacar='TRex_Attack', morrer='TRex_Death')),
  'raptor': dict(arq='poly-pizza/raptor.glb', acoes=dict(parado='Velociraptor_Idle', andar='Velociraptor_Run', atacar='Velociraptor_Attack', morrer='Velociraptor_Death')),
  'tubarao': dict(arq='poly-pizza/tubarao.glb', acoes=dict(parado='Swim')),
  'tentaculo': dict(arq='poly-pizza/tentaculo.glb', tris=2400, acoes=dict(atacar='#0', dano='#1', parado='#2', atacar2='#3')),
  'robo': dict(arq='poly-pizza/robo.glb', tris=4400, acoes=dict(parado='Idle', andar='Walk', atacar='Attack', atirar='Shoot', morrer='Death')),
  'drone': dict(arq='poly-pizza/drone.glb', tris=3400, acoes=dict(parado='Idle', andar='Run', atacar='Attack', atirar='Shoot', morrer='Dead')),
  'torreta': dict(arq='poly-pizza/torreta.glb', acoes={}),
  'combate': dict(arq='mechs/x/Animated Mech Pack - March 2021/FBX/George.fbx', img='mechs/x/Animated Mech Pack - March 2021/Textures/George_Texture.png', tris=3000, acoes=dict(parado='Idle', andar='Walk', correr='Run', atacar='Punch', atacar2='Kick', atirar='SwordSlash|Shoot', dano='HitRecieve_1', morrer='Death')),
  'mech': dict(arq='mechs/x/Animated Mech Pack - March 2021/FBX/Mike.fbx', img='mechs/x/Animated Mech Pack - March 2021/Textures/Mike_Texture.png', tris=3000, acoes=dict(parado='Idle', andar='Walk', correr='Run', atacar='Punch', atacar2='Kick', atirar='SwordSlash|Shoot', dano='HitRecieve_1', morrer='Death')),
  'dragao': dict(modo='ACTIONS', arq='dragao/x/dragon-2_80.blend', malhas=['dragon'], img='dragao/x/dragon.png', acoes=dict(parado='Idle', andar='Walk', atacar='Attack', morrer='Die')),
  'golem': dict(arq='golem/x/golem_clean.blend', malhas=['golem'], img='diff', brilho='golem_emit.png', tris=4000, acoes=dict(parado='idle', andar='walk', atacar='smash')),
  'arvore': dict(arq='monstro-arvore/x/forest-monster-final.blend', malhas=['Monster', 'Tree'], img={'Monster': 'forest-monster-skin1.png', 'Tree': 'monstro-arvore/x/texture/tree.png'}, recorte=['Tree'], tris=4200, acoes=dict(parado='Idle', andar='Walk', atacar='Attack', morrer='Dying')),
  'morcego': dict(arq='morcego/x/bat_v5.blend', malhas=['Bat_LP_Anim'], img={'bat': 'morcego/x/bat_tex.jpg', 'bat_parts': 'morcego/x/bat_parts.jpg'}, tris=2400, acoes=dict(parado='Bat_Flying', atacar='Bat_Attack', morrer='Bat_Die')),
  'rato': dict(arq='rato/rat_2.blend', malhas=['Body', 'Eyes', 'Head', 'Teeth'], img={'body': 'rat-body', 'head': 'rat-head', 'head.001': 'rat-head', 'Teeth': '#d9cfae', 'Material.002': '#c03a1c'}, tris=2800, acoes=dict(parado='Idle.001', andar='Run', atacar='Attack.000', atacar2='Attack.002', dano='Hit', morrer='Die')),
  'inseto': dict(arq='inseto/x/bug.blend', malhas=['AlienBug'], img='bug-d', acoes=dict(parado='Idle', andar='Run', atacar='Attack.001', atacar2='Attack.000')),
  'caranguejo': dict(arq='caranguejo/x/crab/crab.blend', malhas=['crab'], img='caranguejo/x/crab/crab.png', acoes=dict(parado='idle', andar='walk')),
  'gosma': dict(faz='gosma'),
}
TEX = 512

def srgb(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]
def cor_do(m):
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                s = n.inputs['Base Color']; return None if s.is_linked else list(s.default_value)
    return list(m.diffuse_color) if m else [.8, .8, .8, 1]
def imagem(v):
    i = bpy.data.images.get(v) or (bpy.data.images.load(os.path.join(ORIG, v)) if os.path.exists(os.path.join(ORIG, v)) else None)
    if not i: raise Exception('sem imagem ' + v)
    m = max(i.size); k = TEX / m if m > TEX else 1
    if k < 1: i = i.copy(); i.scale(int(i.size[0] * k), int(i.size[1] * k)); i.pack()
    return i
def material(nome, v, brilho=None, recorte=False):
    m = bpy.data.materials.new('p_' + nome); m.use_nodes = True; t = m.node_tree; p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = .82; p.inputs['Metallic'].default_value = 0
    if v == 'cores': n = t.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Cor'; t.links.new(n.outputs[0], p.inputs['Base Color'])
    elif v[0] == '#': p.inputs['Base Color'].default_value = srgb(v)
    else:
        n = t.nodes.new('ShaderNodeTexImage'); n.image = imagem(v); t.links.new(n.outputs[0], p.inputs['Base Color'])
        if recorte: t.links.new(n.outputs[1], p.inputs['Alpha']); m.use_backface_culling = False
        else: m.use_backface_culling = True
    if brilho: n = t.nodes.new('ShaderNodeTexImage'); n.image = imagem(brilho); t.links.new(n.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1
    return m
def ativo(o):
    v = bpy.context.view_layer.objects
    if v.active and v.active.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    for x in v: x.select_set(False)
    o.hide_viewport = False; o.hide_set(False); o.hide_select = False; o.select_set(True); v.active = o

def gosma():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=.5); o = bpy.context.object
    for v in o.data.vertices:
        c = v.co; z = c.z; f = 1 + .06 * math.sin(c.x * 9 + 1) * math.cos(c.y * 8); c.x *= f * (1.25 - .3 * (z + .5)); c.y *= f * (1.2 - .3 * (z + .5)); c.z = max(0, (z + .32) * .95) if z < .4 else (z + .32) * .95
    c = o.data.color_attributes.new('Cor', 'FLOAT_COLOR', 'POINT')
    for v in o.data.vertices: k = min(1, v.co.z / .75); c.data[v.index].color = (.05 + .16 * k, .2 + .34 * k, .07 + .1 * k, 1)
    bpy.ops.object.shade_smooth(); o.data.materials.append(material('gosma', 'cores'))
    # um núcleo escuro e dois olhos dentro da gelatina
    for p, r, cor in [((0, .02, .3), .16, (.03, .1, .04, 1)), ((-.13, -.36, .42), .055, (.9, .95, .7, 1)), ((.13, -.36, .42), .055, (.9, .95, .7, 1)), ((-.13, -.405, .42), .025, (.01, .01, .01, 1)), ((.13, -.405, .42), .025, (.01, .01, .01, 1))]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=r, location=p); e = bpy.context.object; bpy.ops.object.transform_apply(location=True); bpy.ops.object.shade_smooth(); q = e.data.color_attributes.new('Cor', 'FLOAT_COLOR', 'POINT')
        for x in q.data: x.color = cor
        e.data.materials.append(bpy.data.materials.get('p_dentro') or material('dentro', 'cores')); e.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    bpy.ops.object.armature_add(location=(0, 0, 0)); a = bpy.context.object; a.data.bones[0].name = 'corpo'; g = o.vertex_groups.new(name='corpo'); g.add(range(len(o.data.vertices)), 1, 'REPLACE'); o.parent = a; o.modifiers.new('a', 'ARMATURE').object = a
    b = a.pose.bones['corpo']; b.rotation_mode = 'XYZ'
    def acao(nome, qs):
        x = bpy.data.actions.new(nome); a.animation_data_create(); a.animation_data.action = x
        for f, (l, y, frente, alto) in qs: b.scale = (l, y, l); b.location = (0, alto, -frente); b.keyframe_insert('scale', frame=f); b.keyframe_insert('location', frame=f)
    acao('parado', [(0, (1, 1, 0, 0)), (12, (1.05, .92, 0, 0)), (24, (1, 1, 0, 0)), (36, (.96, 1.07, 0, 0)), (48, (1, 1, 0, 0))])
    acao('andar', [(0, (1.15, .78, 0, 0)), (5, (.86, 1.25, 0, .16)), (10, (.95, 1.08, 0, .1)), (14, (1.15, .78, 0, 0))])
    acao('atacar', [(0, (1, 1, 0, 0)), (6, (1.2, .7, -.1, 0)), (12, (.82, 1.35, .45, .12)), (18, (1.15, .8, .2, 0)), (26, (1, 1, 0, 0))])
    acao('dano', [(0, (1, 1, 0, 0)), (4, (1.25, .68, -.12, 0)), (9, (.92, 1.12, 0, 0)), (14, (1, 1, 0, 0))])
    acao('morrer', [(0, (1, 1, 0, 0)), (6, (.85, 1.25, 0, 0)), (20, (1.22, .16, 0, 0)), (30, (1.28, .09, 0, 0))])
    return o, a, {n: n for n in ('parado', 'andar', 'atacar', 'dano', 'morrer')}

def abrir(nome, s):
    if s.get('faz'): return gosma()
    arq = os.path.join(ORIG, s['arq'])
    if arq.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=arq, use_scripts=False, load_ui=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=arq) if arq.endswith('.glb') else bpy.ops.import_scene.fbx(filepath=arq)
    ms = [o for o in bpy.data.objects if o.type == 'MESH' and (o.name in s['malhas'] if 'malhas' in s else (o.data.materials and not o.name.startswith('Icosphere')))]
    arm = next((m.object for o in ms for m in o.modifiers if m.type == 'ARMATURE' and m.object), None) or next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
    for o in bpy.data.objects:
        for c in list(o.users_collection): c.hide_viewport = False
    for l in bpy.context.view_layer.layer_collection.children: l.exclude = False; l.hide_viewport = False
    for o in ms:
        for m in list(o.modifiers):
            if m.type != 'ARMATURE': o.modifiers.remove(m)
        # materiais: cor lisa vira cor por vértice, num material só; imagem fica com a sua textura reduzida
        img = s.get('img'); usados = [(m.name if m else '') for m in o.data.materials] or ['']
        tem = [cor_do(m) for m in o.data.materials]
        if not img and any(c is None for c in tem):
            i = next(n.image for m in o.data.materials for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'); img = i.name
        if img: novos = [material(nome + str(k), img if isinstance(img, str) else img[u], s.get('brilho'), u in s.get('recorte', [])) for k, u in enumerate(usados)]
        else:
            c = o.data.color_attributes.new('Cor', 'FLOAT_COLOR', 'CORNER')
            for p in o.data.polygons:
                for l in p.loop_indices: c.data[l].color = tem[p.material_index]
            novos = [bpy.data.materials.get('p_cores') or material('cores', 'cores')] * len(usados)
        if len(set(novos)) == 1:
            for p in o.data.polygons: p.material_index = 0
            o.data.materials.clear(); o.data.materials.append(novos[0])
        else:
            for k, m in enumerate(novos): o.data.materials[k] = m
        if len(o.data.uv_layers) > 1:
            for u in [u.name for u in o.data.uv_layers if not u.active_render]: o.data.uv_layers.remove(o.data.uv_layers[u])
        for u in o.data.uv_layers: u.name = 'UV'
    o = ms[0]
    if len(ms) > 1:
        ativo(o)
        for x in ms[1:]: x.hide_set(False); x.hide_select = False; x.select_set(True)
        bpy.ops.object.join()
    return o, arm, s['acoes']

def curvas(a):
    return a.fcurves
def fazer(nome):
    s = BICHOS[nome]; o, arm, acoes = abrir(nome, s)
    for x in list(bpy.data.objects):
        if x not in (o, arm): bpy.data.objects.remove(x, do_unlink=True)
    ativo(o); t0 = sum(len(p.vertices) - 2 for p in o.data.polygons); alvo = s.get('tris', 3000)
    if t0 > alvo:
        m = o.modifiers.new('menos', 'DECIMATE'); m.ratio = alvo / t0; bpy.ops.object.modifier_move_to_index(modifier='menos', index=0); bpy.ops.object.modifier_apply(modifier='menos')
    if not s.get('faz'): bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
    o.animation_data_clear()
    if arm and arm.parent == o:   # esqueleto pendurado na malha: o exportador quer o contrário
        m = arm.matrix_world.copy(); arm.parent = None; arm.matrix_world = m; m = o.matrix_world.copy(); o.parent = arm; o.matrix_world = m
    # movimentos com o nome do jogo, cada um numa faixa
    todas = {}
    for a in bpy.data.actions: todas.setdefault(a.name.split('|')[-1].split('.0')[0] if nome not in ('rato', 'inseto') else a.name, a); todas[a.name] = a
    usa = {}
    for n, orig in acoes.items():
        if orig[0] == '#': a = [x for x in bpy.data.actions if 'entacle' in x.name][int(orig[1:])]
        else: a = next((todas[k] for k in orig.split('|') if k in todas), None)
        if not a: print('@@  sem', n, orig, [x.name for x in bpy.data.actions][:40]); continue
        usa[n] = a.copy()
    for a in list(bpy.data.actions):
        if a not in usa.values(): bpy.data.actions.remove(a)
    dur = {}
    if arm:
        arm.data.pose_position = 'POSE'; ad = arm.animation_data_create(); ad.action = None
        for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
        for n, a in usa.items():
            a.name = n; ini, fim = a.frame_range; dur[n] = round((fim - ini) / bpy.context.scene.render.fps, 3); t = ad.nla_tracks.new(); t.name = n; f = t.strips.new(n, int(ini), a)
            if hasattr(f, 'action_slot') and a.slots: f.action_slot = a.slots[0]
            f.blend_type = 'REPLACE'; f.extrapolation = 'NOTHING'; t.mute = n != 'parado'
        bpy.context.scene.frame_set(int(usa['parado'].frame_range[0]) if 'parado' in usa else 0)
    bpy.context.view_layer.update(); d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d); me = e.to_mesh(); ps = [e.matrix_world @ v.co for v in me.vertices]
    mn = [min(p[k] for p in ps) for k in range(3)]; mx = [max(p[k] for p in ps) for k in range(3)]; e.to_mesh_clear()
    if arm:
        for t in arm.animation_data.nla_tracks: t.mute = False
        arm.hide_set(False); arm.hide_viewport = False; arm.hide_select = False; arm.select_set(True)
    o.select_set(True); arq = os.path.join(SAIDA, nome + '.glb')
    bpy.ops.export_scene.gltf(filepath=arq, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=bool(arm), export_animation_mode=s.get('modo', 'NLA_TRACKS'), export_force_sampling=True, export_frame_step=max(1, round(bpy.context.scene.render.fps / 12)), export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False, export_def_bones=s.get('so_pele', True), export_anim_slide_to_zero=True,
        export_image_format='WEBP', export_image_quality=82, export_materials='EXPORT', export_vertex_color='MATERIAL', export_tangents=False, export_morph=False, export_skins=True, export_extras=False, export_cameras=False, export_lights=False)
    json.dump({'min': [round(mn[0], 4), round(mn[2], 4), round(-mx[1], 4)], 'max': [round(mx[0], 4), round(mx[2], 4), round(-mn[1], 4)], 'dur': dur}, open(os.path.join(SAIDA, nome + '.json'), 'w'))
    print('@@', nome, 'tri', t0, '→', sum(len(p.vertices) - 2 for p in o.data.polygons), 'KB', round(os.path.getsize(arq) / 1024), 'fps', bpy.context.scene.render.fps, dur)
for n in NOMES:
    try: fazer(n)
    except Exception as x:
        import traceback; print('@@ ERRO', n, x); print('@@', traceback.format_exc().replace('\n', '\n@@ '))
