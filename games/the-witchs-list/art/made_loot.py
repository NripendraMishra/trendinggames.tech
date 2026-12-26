# The valuables that the thief can take besides the four things, the match boxes, and the thief's bag. Made by us, but for the lion and the elephant, which come from She Moves
# in the Dark and are gilded here: see props.py for the folders. No pictures but theirs: any of them may lie in any room, so all of them stay in memory.
# They look towards -y here, +z in the game, and stand on z = 0. Gold and silver, so that they catch the candle and nobody takes the furniture for them.
import bpy, math, random
from mathutils import Matrix, Vector

from made import joined
from made_chain import ring_of, whole_from
from building import add, ball, boxes, material, tube

# Not all of it metal: a whole one mirrors nothing but the dark house, and a coin that lies flat is black.
GOLD, SILVER = ("loot_gold", (.90, .56, .14), .30, .7), ("loot_silver", (.84, .84, .80), .27, .75)
LYING = Matrix.Rotation(math.radians(90), 3, 'X')


def turned(name, outline, mat, sides=28, at=(0, 0, 0)):
    """What comes from a lathe. outline: (radius, height) from its foot, up on the outside and down again on the inside."""
    rows, points, faces = len(outline), [], []
    for r, z in outline:
        points += [(at[0] + r * math.cos(2 * math.pi * k / sides), at[1] + r * math.sin(2 * math.pi * k / sides), at[2] + z) for k in range(sides)]
    for i in range(rows - 1):
        for k in range(sides):
            n = (k + 1) % sides
            faces.append((i * sides + k, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + k))
    faces += [tuple(range(sides))[::-1], tuple(range((rows - 1) * sides, rows * sides))]
    whole = add(name, points, faces, [(0, 0)] * sum(map(len, faces)), mat, smooth=True)
    edges = whole.modifiers.new("edges", 'EDGE_SPLIT')
    edges.split_angle = math.radians(42)
    return whole


def coins():
    """A little heap, and some that have rolled away."""
    chance, gold = random.Random(5), material(*GOLD)
    whole = []
    piles = [((-.022, .010), 7), ((.016, .020), 5), ((.004, -.020), 3), ((.046, -.004), 2), ((-.050, -.018), 1), ((.030, -.040), 1), ((-.020, -.046), 1), ((.062, .026), 1)]
    for (x, y), count in piles:
        for i in range(count):
            at = (x + chance.uniform(-.003, .003), y + chance.uniform(-.003, .003), i * .0036)
            whole.append(turned("coin", [(.0150, 0), (.0160, .0008), (.0160, .0024), (.0150, .0032), (.0128, .0032), (.0122, .0026)], gold, 18, at))
    joined("coins", whole)


def pocket_watch():
    gold, white, black = material(*GOLD), material("watch_face", (.72, .67, .55), .4), material("watch_hands", (.01, .01, .01), .4)
    whole = [turned("watch", [(.024, 0), (.031, .003), (.034, .008), (.031, .013), (.028, .0145), (.027, .0105)], gold, 32), turned("face", [(.0272, .0112), (.0272, .0118)], white, 28)]
    ticks = [((-.0008, .008, .0118), (.0008, .0215, .0126)), ((.000, -.0006, .0118), (.0135, .0006, .0126))]
    whole.append(boxes("hands", ticks, black, bevel=0))
    whole.append(boxes("hours", [((x - .0011, y - .0011, .0118), (x + .0011, y + .0011, .0122)) for x, y in ((math.sin(math.pi * k / 6) * .023, math.cos(math.pi * k / 6) * .023) for k in range(12))], black, bevel=0))
    whole += [ball("crown", (0, .0385, .008), (.0045, .0055, .0045), gold, 6), ring_of("bow", (0, .047, .008), .008, .0014, gold, 16, turned=LYING)]
    chain = [Vector((.004 + .030 * math.sin(k * .42), .054 - .0046 * k + .012 * math.cos(k * .33), .0025)) for k in range(26)]
    chain = [Vector((p.x + .050 * min(1, k / 6), p.y, p.z)) for k, p in enumerate(chain)]
    for k, (a, b) in enumerate(zip(chain, chain[1:])):
        along = (b - a).normalized()
        turn = along.to_track_quat('X', 'Z').to_matrix() @ (LYING if k % 2 else Matrix.Rotation(math.radians(50), 3, 'X'))
        whole.append(ring_of("link", (a + b) / 2, .0024, .0007, gold, 8, 1.5, turn))
    joined("pocket_watch", whole)


def pearls():
    """A necklace, thrown down, with a red stone."""
    pearl, gold, red = material("pearl", (.86, .80, .70), .22), material(*GOLD), material("loot_ruby", (.30, .004, .012), .08)
    whole = [turned("pearls", [(.0085, 0), (.0115, .003), (.0115, .006), (.0085, .0075)], gold, 20, (0, -.052, 0)), ball("stone", (0, -.052, .0075), (.0080, .0080, .0045), red, 8)]
    count = 40
    for k in range(count):
        a = 2 * math.pi * k / count
        r = 1 + .16 * math.sin(2 * a + .6) + .10 * math.sin(3 * a)
        size = .0050 + .0014 * max(0, -math.sin(a))
        whole.append(ball("pearl", (.066 * r * math.cos(a), .046 * r * math.sin(a), size), (size,) * 3, pearl, 6))
    joined("pearls", whole)


def goblet():
    silver, gold = material(*SILVER), material(*GOLD)
    cup = [(.036, 0), (.038, .004), (.030, .008), (.012, .016), (.0075, .026), (.0070, .040), (.013, .047), (.013, .052), (.0075, .058), (.010, .070), (.030, .078), (.041, .094), (.044, .115), (.042, .150), (.045, .160),
           (.043, .160), (.040, .150), (.041, .115), (.037, .096), (.024, .083)]
    whole = [turned("goblet", cup, silver, 32)]
    whole += [ring_of("band", (0, 0, z), r, .0018, gold, 32, turned=LYING) for z, r in ((.136, .0432), (.098, .0425))]
    joined("goblet", whole)


def candlestick():
    silver, wax = material(*SILVER), material("loot_wax", (.62, .55, .42), .6)
    stick = [(.056, 0), (.058, .005), (.050, .010), (.047, .016), (.024, .024), (.013, .036), (.010, .052), (.017, .062), (.017, .068), (.010, .076), (.0085, .110), (.012, .142), (.020, .152), (.012, .162), (.014, .172), (.028, .182), (.030, .187), (.016, .190), (.016, .204), (.013, .204)]
    joined("candlestick", [turned("candlestick", stick, silver, 28), turned("stump", [(.0125, .195), (.0125, .232), (.009, .238), (.003, .236)], wax, 14)])


def jewel_box():
    """Its lid stands open a little, and what is in it hangs over the edge."""
    w, d, h = .085, .058, .052
    wood, gold, pearl, red = material("jewel_box_wood", (.10, .022, .012), .3), material(*GOLD), material("pearl", (.86, .80, .70), .22), material("loot_ruby", (.30, .004, .012), .08)
    whole = [boxes("jewel_box", [((-w, -d, .008), (w, -d + .006, h)), ((-w, d - .006, .008), (w, d, h)), ((-w, -d, .008), (-w + .006, d, h)), ((w - .006, -d, .008), (w, d, h)), ((-w, -d, .008), (w, d, .014))], wood, bevel=.0014)]
    lid = boxes("lid", [((-w - .002, -2 * d - .002, 0), (w + .002, .002, .012))], wood, bevel=.003)
    edge = boxes("lid_edge", [((-w - .003, -2 * d - .003, -.001), (w + .003, -2 * d + .004, .004)), ((-w - .003, -2 * d, -.001), (-w + .004, .002, .004)), ((w - .004, -2 * d, -.001), (w + .003, .002, .004)), ((-.020, -d - .012, .0118), (.020, -d + .012, .0135))], gold, bevel=.001)
    for part in (lid, edge):
        part.data.transform(Matrix.Translation((0, d, h + .001)) @ Matrix.Rotation(math.radians(-48), 4, 'X'))
    corners = [((a * w - (.012 if a > 0 else .0015), b * d - (.012 if b > 0 else .0015), .006), (a * w + (.0015 if a > 0 else .012), b * d + (.0015 if b > 0 else .012), h + .001)) for a in (-1, 1) for b in (-1, 1)]
    whole += [lid, edge, boxes("corners", corners, gold, bevel=.001)] + [ball("foot", (a * (w - .008), b * (d - .008), .006), (.007, .007, .006), gold, 6) for a in (-1, 1) for b in (-1, 1)]
    whole.append(boxes("velvet", [((-w + .006, -d + .006, .014), (w - .006, d - .006, .036))], material("jewel_box_velvet", (.16, .005, .014), .95), bevel=.004))
    chance = random.Random(2)
    for _ in range(22):
        whole.append(ball("treasure", (chance.uniform(-w + .016, w - .016), chance.uniform(-d + .014, d - .014), .040 + chance.uniform(0, .006)), (.0062,) * 3, chance.choice([gold, gold, pearl, red]), 5))
    path = [(-.034, -d + .016, .047), (-.036, -d + .004, .0565), (-.037, -d - .005, .050), (-.036, -d - .006, .040), (-.033, -d - .006, .031), (-.028, -d - .006, .024), (-.022, -d - .006, .022), (-.016, -d - .006, .026), (-.012, -d - .006, .034), (-.010, -d - .006, .043), (-.010, -d - .004, .0535), (-.010, -d + .008, .0555), (-.010, -d + .018, .047)]
    joined("jewel_box", whole + [ball("hanging", p, (.0050,) * 3, pearl, 5) for p in path])


def clock():
    """For a mantelpiece: a gold drum on a base, with an urn on top. It stopped at ten to four."""
    gold, dark, white, black = material(*GOLD), material("loot_clock_stone", (.018, .020, .022), .18), material("watch_face", (.72, .67, .55), .4), material("watch_hands", (.01, .01, .01), .4)
    stone = [((-.150, -.060, .010), (.150, .060, .034)), ((-.128, -.050, .034), (.128, .050, .050)), ((-.062, -.040, .050), (.062, .040, .086))]
    whole = [boxes("clock", stone, dark, bevel=.004), boxes("trim", [((-.153, -.063, .030), (.153, .063, .036)), ((-.066, -.044, .082), (.066, .044, .089))], gold, bevel=.002)]
    whole += [ball("foot", (a * .130, b * .045, .008), (.013, .013, .009), gold, 6) for a in (-1, 1) for b in (-1, 1)]
    ahead = Matrix.Translation((0, .038, .172)) @ Matrix.Rotation(math.radians(90), 4, 'X')
    drum = [turned("drum", [(.078, 0), (.084, .004), (.084, .066), (.090, .070), (.090, .078), (.080, .084), (.074, .0755)], gold, 40), turned("face", [(.0745, .0772), (.0745, .0780)], white, 36)]
    marks = [((x - .003, y - .003, .078), (x + .003, y + .003, .0786)) for x, y in ((math.sin(math.pi * k / 6) * .062, math.cos(math.pi * k / 6) * .062) for k in range(12))]
    drum.append(boxes("hours", marks, black, bevel=0))
    for angle, long, wide in ((-math.radians(115), .036, .0030), (-math.radians(300), .054, .0020)):
        hand = boxes("hand", [((-wide, -.008, .0790), (wide, long, .0802))], black, bevel=0)
        hand.data.transform(Matrix.Rotation(angle, 4, 'Z'))
        drum.append(hand)
    for part in drum:
        part.data.transform(ahead)
    whole += drum
    for a in (-1, 1):  # scrolls to both sides
        path = [(a * (.060 + .068 * math.sin(k / 12 * math.pi * .62)), 0, .176 - .118 * k / 12) for k in range(13)]
        whole.append(tube("scroll", path, [.006 + .007 * math.sin(k / 12 * math.pi) + .003 * k / 12 for k in range(13)], gold, 12))
        whole.append(ball("scroll_end", (a * .124, 0, .062), (.015, .020, .015), gold, 8))
    whole.append(turned("urn", [(.022, 0), (.022, .006), (.010, .012), (.008, .020), (.024, .034), (.028, .050), (.022, .062), (.026, .066), (.018, .074), (.006, .084), (.007, .092), (.002, .098)], gold, 24, (0, 0, .252)))
    joined("clock", whole)


def gilded(room, name, size, colour):
    """Keeps the picture of its wrinkles and curls."""
    whole = whole_from(room, name)
    whole.data.transform(Matrix.Scale(size, 4))
    for mat in whole.data.materials:
        shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for field, value in (('Base Color', (*colour[1], 1)), ('Roughness', colour[2] + .04), ('Metallic', colour[3])):
            for link in list(shader.inputs[field].links):
                mat.node_tree.links.remove(link)
            shader.inputs[field].default_value = value
    print("GILDED", name, len(whole.children_recursive), [round(s, 3) for s in whole.dimensions], [round(v, 4) for v in whole.location])


def elephant():
    gilded("bedroom", "elephant", 1.65, GOLD)


def lion():
    gilded("study", "lion", .78, GOLD)


def matches():
    """The drawer is pushed out a little: one sees what is in it."""
    paper, inside, stick, head, side = material("match_box", (.42, .035, .022), .7), material("match_card", (.40, .30, .17), .9), material("match_wood", (.60, .42, .21), .8), material("match_head", (.10, .012, .010), .8), material("match_side", (.045, .030, .022), .95)
    w, d, h = .034, .022, .015
    label = material("match_label", (.66, .55, .30), .8)
    whole = [boxes("matches", [((-w, -d, h - .0012), (w, d, h)), ((-w, -d, 0), (w, d, .0012))], paper, bevel=0), boxes("side", [((-w, -d, .001), (w, -d + .0012, h - .001)), ((-w, d - .0012, .001), (w, d, h - .001))], side, bevel=0),
             boxes("label", [((-w + .008, -d + .006, h), (w - .008, d - .006, h + .0004))], label, bevel=0)]
    out = .020
    whole.append(boxes("drawer", [((-w + out, -d + .002, .0016), (w + out, d - .002, .0030)), ((w + out - .0014, -d + .002, .0016), (w + out, d - .002, h - .002)), ((-w + out, -d + .002, .0016), (w + out, -d + .0034, h - .002)), ((-w + out, d - .0034, .0016), (w + out, d - .002, h - .002))], inside, bevel=0))
    chance = random.Random(4)
    for i in range(7):
        y, z = -.015 + i * .005, .0050 + .0030 * (i % 2)
        whole.append(boxes("stick", [((-w + out + .010, y - .0011, z), (w + out - .005 - chance.uniform(0, .003), y + .0011, z + .0022))], stick, bevel=0))
        whole.append(ball("head", (w + out - .006, y, z + .0011), (.0032, .0021, .0021), head, 5))
    joined("matches", whole)


def sack():
    """The thief's own: it fell on its side, its neck is tied, and a few coins have slipped out all the same."""
    cloth, rope, gold = material("sack_cloth", (.30, .19, .095), .95), material("sack_rope", (.42, .31, .17), .9), material(*GOLD)
    sides, rows, points, faces = 44, 30, [], []
    for i in range(rows + 1):
        t = i / rows  # from its bottom along to its mouth
        body = .152 * math.sin(math.pi * min(1, (t + .035) / .86)) ** .52 if t < .80 else 0
        neck = .030 + .030 * max(0, (t - .82) / .18) ** 1.2
        r = max(body, neck) if t < .95 else neck
        for k in range(sides):
            a = 2 * math.pi * k / sides
            folds = .055 * math.sin(5 * a + 3 * t) + .035 * math.sin(9 * a - 5 * t + 1) + .13 * max(0, t - .45) / .55 * math.sin(13 * a)
            lumps = .06 * math.sin(3 * a + 9 * t) * math.sin(math.pi * min(1, t / .8))
            out = r * (1 + folds + lumps)
            z = out * math.sin(a)
            floor = -.085 + .055 * t  # what lies on the boards is flat
            points.append((-.19 + .43 * t, out * math.cos(a) * (1.12 if z < floor + .03 else 1), max(z * .86, floor) + .085))
    for i in range(rows):
        for k in range(sides):
            n = (k + 1) % sides
            faces.append((i * sides + k, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + k))
    faces.append(tuple(range(sides))[::-1])
    whole = [add("sack", points, faces, [(0, 0)] * sum(map(len, faces)), cloth, smooth=True)]
    standing = Matrix.Rotation(math.radians(90), 3, 'Y')
    whole += [ring_of("rope", (x, 0, .085), .031, .0065, rope, 26, turned=standing) for x in (.156, .167)]
    whole.append(tube("rope_end", [(.161, -.030, .085), (.166, -.046, .050), (.172, -.056, .012), (.184, -.066, .006)], [.0055] * 4, rope, 8))
    for x, y in ((.262, .012), (.285, -.030), (.248, .052), (.302, .024), (.330, -.008)):
        whole.append(turned("coin", [(.0150, 0), (.0160, .0008), (.0160, .0024), (.0150, .0032), (.0128, .0032), (.0122, .0026)], gold, 18, (x, y, 0)))
    joined("sack", whole)


MADE = {"loot": [coins, pocket_watch, pearls, goblet, candlestick, jewel_box, clock, elephant, lion, matches, sack]}
