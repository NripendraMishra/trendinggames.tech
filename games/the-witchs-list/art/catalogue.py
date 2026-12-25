# The furniture that She Moves in the Dark does not have: models from polyhaven.com (CC0), by room. The rest comes from there:
# <room>-props.glb of commit 254f46d, before its pictures were made smaller for a player who never moves.
# name: (model, most triangles, picture size, how it is placed, only the parts with this in their name)
STANDS, HANGS = "stands", "hangs on a wall"
HANGS_FROM_CEILING = "hangs from the ceiling"

ROOMS = {
    "hall": {
        "main_door": ("large_castle_door", 9000, 1024, STANDS, ""),
        "bench": ("painted_wooden_bench", 630, 1024, STANDS, ""),
        "screen": ("chinese_screen_panels", 784, 1024, STANDS, ""),
    },
    "dining": {
        "dining_table": ("dining_table", 1048, 1024, STANDS, ""),
        "dining_chair": ("dining_chair_02", 5000, 1024, STANDS, ""),
        "sideboard": ("vintage_cabinet_01", 14000, 1024, STANDS, ""),
        "chandelier": ("Chandelier_01", 9000, 512, HANGS_FROM_CEILING, ""),
        "plate": ("carved_wooden_plate", 1200, 512, STANDS, ""),
        "candlestick": ("wooden_candlestick", 2000, 256, STANDS, ""),
    },
    "store": {
        "shelf": ("wooden_bookshelf_worn", 2200, 1024, STANDS, ""),
        "ladder": ("wooden_ladder_02", 2600, 1024, STANDS, ""),
        "spade": ("rusted_spade_01", 1800, 512, STANDS, ""),
    },
    "child": {
        "day_bed": ("vintage_day_bed", 2715, 1024, STANDS, ""),
        "nightstand": ("painted_wooden_nightstand", 470, 512, STANDS, ""),
    },
}
