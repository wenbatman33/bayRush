"""Download CC0 textures/models/HDRIs from Poly Haven. usage: python fetch_polyhaven.py <dir>"""
import json,os,sys,urllib.request,concurrent.futures as cf
D=sys.argv[1]
MODELS="concrete_road_barrier concrete_road_barrier_02 fire_hydrant street_lamp_01 metal_trash_can trashbag planter_box_01 planter_box_02 planter_box_03 shrub_02 shrub_03 water_manhole_cover painted_wooden_bench wooden_crate_02 cardboard_box_01 covered_car utility_box_02 outdoor_table_chair_set_01 CoffeeCart_01 modular_fire_escape periwinkle_plant potted_plant_02 flower_gazania".split()
TEX="asphalt_02 asphalt_04 worn_asphalt clean_asphalt concrete_pavement concrete_pavement_02 concrete_floor_worn_001 red_brick herringbone_brick red_brick_pavers brick_pavement_02 brick_wall_10 white_stucco painted_plaster_wall beige_wall_001 white_planks_clean grey_roof_tiles leafy_grass dark_wooden_planks oak_wood_planks fabric_pattern_05 fabric_pattern_07 rough_linen denim_fabric cotton_jersey forest_leaves_03 roof_slates_02 painted_brick cobblestone_floor_08 herringbone_brick clay_roof_tiles_02 medieval_blocks_05 grey_roof_tiles_02 stone_tiles_02 brick_pavement_02".split()
def get(u,t=None):
    r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'bayRush-build'}),timeout=120).read()
    if t: os.makedirs(os.path.dirname(t),exist_ok=True); open(t,'wb').write(r)
    return r
def model(i):
    g=json.loads(get('https://api.polyhaven.com/files/'+i))['gltf']['1k']['gltf']; get(g['url'],f'{D}/m/{i}/{i}.gltf')
    for k,x in g['include'].items(): get(x['url'],f'{D}/m/{i}/{k}')
    return i
def tex(i):
    j=json.loads(get('https://api.polyhaven.com/files/'+i))
    for k,n in(('Diffuse','diff'),('nor_gl','nor'),('arm','arm'),('Rough','rough'),('AO','ao')):
        if k in j: get(j[k]['1k']['jpg']['url'],f'{D}/t/{i}_{n}.jpg')
    return i
def safe(f,i):
    try: return f(i)
    except Exception as e: return f'FAIL {i} {e}'
with cf.ThreadPoolExecutor(8) as ex:
    r=list(ex.map(lambda i:safe(model,i),MODELS))+list(ex.map(lambda i:safe(tex,i),TEX))
print([x for x in r if 'FAIL' in x])
