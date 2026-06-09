# -*- coding: utf-8 -*-
"""
《回响档案馆》内容生成器
读取 scripts/wordbanks/*.json（多 agent 产出的中文创意文本），
按与 src/content/data/_authoring.ts 完全一致的公式，批量生成 1000+ 残响
及配套共鸣套组/碎片/深层卡池/章节战役/敌人/掉落表/符文/成就/主线叙事，
输出类型化 TS 到 src/content/data/generated/index.ts。

用法: python scripts/generate_content.py
配平 = 改这里的常数或词库数据，不改游戏代码。
"""
import json, glob, os, random, hashlib, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WB = os.path.join(ROOT, "scripts", "wordbanks")
OUT = os.path.join(ROOT, "src", "content", "data", "generated", "index.ts")

# ---------- 与 TS 镜像的常数 ----------
CATS = ["ember", "verdure", "terra", "tide", "gale", "aether", "lumen", "umbra"]
CAT_HUE = {"ember":16,"verdure":132,"terra":34,"tide":202,"gale":168,"aether":268,"lumen":46,"umbra":300}
CAT_GLYPHS = {
 "ember":["焰","烬","炎","燎","灼","焚","燧","煌","熹","燃"],
 "verdure":["茵","苔","蘅","荏","蔓","萌","蓁","荟","蕤","芔"],
 "terra":["垠","砾","磐","壤","峦","嶂","碑","堮","塬","碛"],
 "tide":["汐","潮","澜","涟","溟","沧","潋","汜","渺","泬"],
 "gale":["翎","籁","飔","翔","翼","鸣","箫","哨","翙","翯"],
 "aether":["枢","玑","篆","轴","阙","章","律","纹","畿","璇"],
 "lumen":["曜","晖","曦","皎","耀","熠","灿","昭","晛","暳"],
 "umbra":["翳","黯","幽","晦","霭","黛","冥","魅","曀","黦"],
}
CAT_PATTERN = {
 "ember":["flame","rays"],"verdure":["leaf","orbit"],"terra":["strata","lattice"],
 "tide":["tide","echo"],"gale":["plume","echo"],"aether":["lattice","orbit"],
 "lumen":["rays","orbit"],"umbra":["veil","echo"],
}
CAT_ROLE = {
 "ember":["striker","striker","mystic"],"tide":["mystic","skirmisher","mender"],
 "verdure":["mender","guardian","mystic"],"terra":["guardian","guardian","striker"],
 "gale":["skirmisher","skirmisher","striker"],"aether":["mystic","mystic","mender"],
 "lumen":["striker","mystic","mender"],"umbra":["skirmisher","striker","mystic"],
}
CAT_SKILLS = {c: {"atk": f"sk.{c}.atk", "ult": f"sk.{c}.ult"} for c in CATS}
PASSIVES = ["sk.pas.guard","sk.pas.fervor","sk.pas.requiem"]

RARITY = {
 "faint":   {"tier":0,"mult":1.0, "salv":2,  "lvl":40,"aw":3},
 "linger":  {"tier":1,"mult":1.35,"salv":5,  "lvl":50,"aw":4},
 "clear":   {"tier":2,"mult":1.85,"salv":12, "lvl":60,"aw":5},
 "resonant":{"tier":3,"mult":2.55,"salv":30, "lvl":70,"aw":6},
 "sounding":{"tier":4,"mult":3.5, "salv":80, "lvl":80,"aw":6},
 "last":    {"tier":5,"mult":4.8, "salv":200,"lvl":90,"aw":6},
}
REF = {"hp":820,"atk":62,"def":46,"spd":96}
ROLE_MULT = {
 "striker":{"hp":0.85,"atk":1.35,"def":0.85,"spd":1.15},
 "guardian":{"hp":1.42,"atk":0.8,"def":1.42,"spd":0.82},
 "mystic":{"hp":1.0,"atk":1.16,"def":0.95,"spd":1.05},
 "mender":{"hp":1.26,"atk":0.86,"def":1.04,"spd":0.98},
 "skirmisher":{"hp":0.9,"atk":1.12,"def":0.86,"spd":1.36},
}
GF = {"hp":0.09,"atk":0.075,"def":0.072,"spd":0.02}

def rng_for(s):
    h = int(hashlib.md5(s.encode("utf-8")).hexdigest(), 16)
    return random.Random(h)

def make_stats(rarity, role):
    m = ROLE_MULT[role]; mult = RARITY[rarity]["mult"]; tier = RARITY[rarity]["tier"]
    return {
        "hp": round(REF["hp"]*m["hp"]*mult),
        "atk": round(REF["atk"]*m["atk"]*mult),
        "def": round(REF["def"]*m["def"]*mult),
        "spd": round(REF["spd"]*m["spd"]),
        "crit": round(0.05 + tier*0.005, 3),
        "critDmg": 1.5,
    }
def make_growth(base):
    return {
        "hp": round(base["hp"]*GF["hp"]),
        "atk": round(base["atk"]*GF["atk"],1),
        "def": round(base["def"]*GF["def"],1),
        "spd": round(base["spd"]*GF["spd"],2),
    }
def make_visual(eid, cat, r):
    hue = (CAT_HUE[cat] + round((r.random()-0.5)*36) + 360) % 360
    return {
        "hue": hue,
        "accent": (CAT_HUE[cat] + 40 + round(r.random()*60)) % 360,
        "pattern": r.choice(CAT_PATTERN[cat]),
        "glyph": r.choice(CAT_GLYPHS[cat]),
        "seed": r.randint(1, 999999999),
    }

def skills_for(cat, rarity, r):
    sk = ["sk.strike", CAT_SKILLS[cat]["atk"], CAT_SKILLS[cat]["ult"]]
    if RARITY[rarity]["tier"] >= 3:
        sk.append(r.choice(PASSIVES))
    return sk

def slug(s):
    base = "".join(ch if ch.isalnum() else "-" for ch in s.lower()).strip("-")
    return base or "x"

# 稀有度分布
def pick_rarity_set(r, idx, size):
    # 套组成员：linger..last，越靠后越可能高稀有，每组保证一个高光
    if idx == 0:
        return r.choices(["sounding","resonant","clear"], weights=[2,4,4])[0]
    roll = r.random()
    if roll < 0.42: return "linger"
    if roll < 0.74: return "clear"
    if roll < 0.92: return "resonant"
    if roll < 0.985: return "sounding"
    return "last"
def pick_rarity_standalone(r):
    roll = r.random()
    if roll < 0.30: return "faint"
    if roll < 0.62: return "linger"
    if roll < 0.85: return "clear"
    if roll < 0.96: return "resonant"
    if roll < 0.995: return "sounding"
    return "last"

def make_echo(eid, name, cat, rarity, lore, *, setId=None, origin=None, whisper=None, tags=None, sources=None):
    r = rng_for(eid)
    role = r.choice(CAT_ROLE[cat])
    base = make_stats(rarity, role)
    meta = RARITY[rarity]
    e = {
        "id": eid, "name": name, "lore": lore,
        "rarity": rarity, "category": cat,
        "visual": make_visual(eid, cat, r),
        "base": base, "growth": make_growth(base),
        "skills": skills_for(cat, rarity, r),
        "slots": min(4, 1+meta["tier"]),
        "maxLevel": meta["lvl"], "maxAwaken": meta["aw"],
        "salvage": {"currency":"shard","amount":meta["salv"]},
        "tags": tags or [], "sources": sources or (["gacha","drop"] if rarity!="faint" else ["drop","explore"]),
    }
    if setId: e["setId"] = setId
    if origin: e["origin"] = origin
    if whisper: e["whisper"] = whisper
    return e

# ---------- 载入词库 ----------
def load(name):
    p = os.path.join(WB, name)
    if not os.path.exists(p): return None
    with open(p, encoding="utf-8") as f: return json.load(f)

set_files = sorted(glob.glob(os.path.join(WB, "sets*.json")))
cat_files = {c: load(f"category.{c}.json") for c in CATS}
narrative_wb = load("narrative.json") or {"main":[]}
chapters_wb = load("chapters.json") or {"chapters":[]}
events_wb = load("events.json") or {"events":[]}
enemies_wb = load("enemies.json") or {}
ach_wb = load("achievements.json") or {"series":[]}
runes_wb = load("runes.json") or {"sets":[],"names":[],"effects":[]}

echoes = []
resonance_sets = []
narrative = []
seen_ids = set()

def uniq(eid):
    base = eid; i = 2
    while eid in seen_ids:
        eid = f"{base}-{i}"; i += 1
    seen_ids.add(eid); return eid

def norm_aff(aff):
    a = [x for x in (aff or []) if x in CATS]
    return a or [random.choice(CATS)]

# ---------- 套组 → 成员残响 + 套组 + 碎片 ----------
for sf in set_files:
    data = json.load(open(sf, encoding="utf-8"))
    for s in data.get("sets", []):
        key = slug(s.get("key") or s.get("name",""))
        setId = uniq(f"set.gen.{key}")
        aff = norm_aff(s.get("affinity"))
        kind = s.get("kind") if s.get("kind") in ("world","life","event") else "world"
        members = s.get("members", [])
        member_ids = []
        sr = rng_for(setId)
        for i, m in enumerate(members):
            cat = aff[i % len(aff)]
            rarity = pick_rarity_set(sr, i, len(members))
            eid = uniq(f"ech.gen.{key}.{i}")
            lore = (m.get("blurb") or "") + ("" if (m.get("blurb") or "").endswith(("。","」","？","！")) else "")
            lore = lore or s.get("theme","一缕漂入档案馆的残响。")
            e = make_echo(eid, m.get("name","无名残响"), cat, rarity, lore,
                          setId=setId, origin=s.get("name"),
                          tags=[kind, s.get("name","")])
            echoes.append(e); member_ids.append(eid)
        # 碎片 → 叙事(resonance)
        frags = s.get("fragments", [])
        frag_ids = []
        for j, fr in enumerate(frags):
            nid = uniq(f"nr.gen.{key}.{j}")
            narrative.append({
                "id": nid, "title": fr.get("title", s.get("name","碎片")),
                "body": fr.get("body",""), "thread":"resonance",
                "setId": setId, "speaker":"残响",
            })
            frag_ids.append(nid)
        # 层级：在 1/2、2/3、满 处给加成
        n = len(member_ids)
        if n == 0: continue
        cat0 = aff[0]
        tiers = []
        def mk_tier(need, title, bonus, fid):
            t = {"need":need,"title":title,"bonus":bonus}
            if fid: t["fragmentId"]=fid
            return t
        tiers.append(mk_tier(max(2, n//3), "初聚",
            {"stats":{"hpPct":0.05},"note":"残响开始彼此呼应"},
            frag_ids[0] if frag_ids else None))
        tiers.append(mk_tier(max(3, (n*2)//3), "相照",
            {"categoryBoost":{"category":cat0,"allPct":0.06},"note":"愈合愈鸣"},
            frag_ids[1] if len(frag_ids)>1 else None))
        tiers.append(mk_tier(n, "重聚",
            {"stats":{"atkPct":0.08,"hpPct":0.08},"cinderBoost":0.06,"note":"一段逝去，被完整记起"},
            frag_ids[2] if len(frag_ids)>2 else (frag_ids[-1] if frag_ids else None)))
        resonance_sets.append({
            "id": setId, "name": s.get("name","共鸣套组"), "kind": kind,
            "theme": s.get("theme",""), "loreIntro": s.get("loreIntro",""),
            "members": member_ids, "tiers": tiers, "hue": CAT_HUE[cat0],
        })

# ---------- 各相独立残响 ----------
for cat in CATS:
    cd = cat_files.get(cat)
    if not cd: continue
    names = cd.get("standaloneNames", [])
    whispers = cd.get("whispers", [])
    titles = cd.get("titles", [])
    templates = cd.get("loreTemplates", [])
    cr = rng_for(f"cat:{cat}")
    for i, nm in enumerate(names):
        rarity = pick_rarity_standalone(cr)
        eid = uniq(f"ech.gen.{cat}.{i}")
        name = nm.get("name","无名残响")
        lore = nm.get("blurb") or (cr.choice(templates).replace("{name}", name) if templates else "一缕漂入档案馆的残响。")
        whisper = cr.choice(whispers) if whispers else None
        title = cr.choice(titles) if titles and cr.random()<0.5 else None
        e = make_echo(eid, name, cat, rarity, lore, whisper=whisper, tags=[cat])
        if title: e["title"] = title
        echoes.append(e)

# ---------- 深层卡池(全谱) ----------
gachaable = [e["id"] for e in echoes if "gacha" in e["sources"] and e["rarity"]!="faint"]
deep_pool = {
    "id":"pool.deep","name":"深层调谐 · 全谱","kind":"standard",
    "description":"向档案馆最深处调谐，万物的残响皆可能回应。同一件只会回应一次。",
    "currency":"tuning","cost":1,"multiCost":10,
    "entries":[{"echoId":eid} for eid in gachaable],
    "rates":{"linger":0.58,"clear":0.28,"resonant":0.1,"sounding":0.03,"last":0.01},
    "pity":{"soft":70,"hard":90,"rarityFloor":"sounding"},
    "onEmpty":"both","emptyReward":{"currency":"shard","amount":60},"featured":True,
}
pools = [deep_pool]

# ---------- 敌人(每相通用 + 章节首领) ----------
enemies = []
ADJ = enemies_wb.get("corruptAdjectives", ["褪色的","蚀蛀的","缄默的","崩解的"])
EPI = enemies_wb.get("bossEpithets", ["湮灭","无明","终焉"])
CONSTRUCTS = enemies_wb.get("constructs", ["遗忘造物"])
CLORE = enemies_wb.get("constructLore", ["遗忘最直接的形状。"])
er = rng_for("enemies")
for cat in CATS:
    for role, rar, tag in [("striker","linger","a"),("guardian","clear","b")]:
        base = make_stats(rar, role)
        eid = f"en.gen.{cat}.{tag}"
        enemies.append({
            "id":eid,"name":f"{er.choice(ADJ)}{CAT_GLYPHS[cat][0]}",
            "category":cat,"base":base,
            "skills":["sk.strike",CAT_SKILLS[cat]["atk"],CAT_SKILLS[cat]["ult"]],
            "visual":make_visual(eid,cat,rng_for(eid)),
            "ai":er.choice(["aggressive","balanced","support","trickster"]),
            "desc":er.choice(CLORE),
        })

# ---------- 章节 / 关卡 / 掉落表(generated 续接 seed 的 1-2 章，从第 3 章起) ----------
chapters = []
stages = []
drop_tables = []
wb_chapters = chapters_wb.get("chapters", [])
prev_last_stage = "st.2.3"  # seed 第二章末关
for ci, ch in enumerate(wb_chapters):
    chapter_id = ci + 3
    base_level = 18 + ci*12
    theme = norm_aff(ch.get("categoryTheme"))
    hue = CAT_HUE[theme[0]]
    stage_ids = []
    # 普通掉落表
    dt_id = f"dt.gen.{chapter_id}"
    cinder_lo = 60 + ci*30
    drop_tables.append({
        "id":dt_id,"rolls":[2,4],
        "guaranteed":[{"type":"currency","currency":"cinder","amount":[cinder_lo,cinder_lo*2]}],
        "entries":[
            {"weight":34,"reward":{"type":"currency","currency":"cinder","amount":[cinder_lo//2,cinder_lo]}},
            {"weight":22,"reward":{"type":"currency","currency":"shard","amount":[5+ci,12+ci*2]}},
            {"weight":16,"reward":{"type":"currency","currency":"runedust","amount":[6+ci,16+ci*2]}},
            {"weight":9,"reward":{"type":"currency","currency":"tuning","amount":[1,2]}},
            {"weight":9,"reward":{"type":"rune-random","rarity":"clear" if ci<4 else "resonant"}},
            {"weight":7,"reward":{"type":"echo-random","filter":{"rarity":["linger","clear"]}}},
        ],
    })
    dtb_id = f"dt.gen.{chapter_id}.boss"
    drop_tables.append({
        "id":dtb_id,"rolls":[3,5],
        "guaranteed":[
            {"type":"currency","currency":"cinder","amount":[cinder_lo*3,cinder_lo*5]},
            {"type":"currency","currency":"tuning","amount":[3,5]},
            {"type":"currency","currency":"astra","amount":[2,4+ci]},
        ],
        "entries":[
            {"weight":26,"reward":{"type":"currency","currency":"shard","amount":[12+ci*2,26+ci*3]}},
            {"weight":20,"reward":{"type":"currency","currency":"catalyst","amount":[1,2+ci//3]}},
            {"weight":20,"reward":{"type":"rune-random","rarity":"resonant" if ci<6 else "sounding"}},
            {"weight":18,"reward":{"type":"echo-random","filter":{"rarity":["clear","resonant"]}}},
            {"weight":16,"reward":{"type":"echo-random","filter":{"rarity":["resonant","sounding"]}}},
        ],
    })
    # 5 关
    sr = rng_for(f"chapter:{chapter_id}")
    for si in range(1, 6):
        sid = f"st.gen.{chapter_id}.{si}"
        is_boss = si == 5
        lvl = base_level + si*2
        if is_boss:
            boss_id = f"en.gen.boss.{chapter_id}"
            enemies.append({
                "id":boss_id,
                "name":f"{ch.get('bossName','遗忘之首')}",
                "category":theme[0],
                "base":(lambda b: {**b,"hp":round(b["hp"]*2.7),"atk":round(b["atk"]*1.3),"def":round(b["def"]*1.25)})(make_stats("resonant","guardian")),
                "skills":["sk.strike",CAT_SKILLS[theme[0]]["atk"],CAT_SKILLS[theme[0]]["ult"], "sk.pas.guard"],
                "visual":make_visual(boss_id,theme[0],rng_for(boss_id)),
                "ai":"balanced","isBoss":True,"desc":ch.get("bossFlavor",""),
            })
            waves=[
                {"enemies":[{"enemyId":f"en.gen.{theme[0]}.a","level":lvl-2},{"enemyId":f"en.gen.{theme[min(1,len(theme)-1)]}.b","level":lvl-2}]},
                {"enemies":[{"enemyId":boss_id,"level":lvl}]},
            ]
        else:
            picks = [theme[(si)%len(theme)], theme[(si+1)%len(theme)]]
            waves=[{"enemies":[{"enemyId":f"en.gen.{picks[0]}.a","level":lvl},{"enemyId":f"en.gen.{picks[1]}.b","level":lvl}]}]
            if si>=3:
                waves.append({"enemies":[{"enemyId":f"en.gen.{picks[1]}.a","level":lvl+1},{"enemyId":f"en.gen.{picks[0]}.b","level":lvl+1}]})
        st = {
            "id":sid,"chapter":chapter_id,"index":si,
            "kind":"boss" if is_boss else ("dungeon" if si==4 else "story"),
            "name":(ch.get("name","裂隙")+f" · 其{si}") if not is_boss else f"{ch.get('bossName','首领')}",
            "description": ch.get("intro","") if si==1 else (ch.get("bossFlavor","") if is_boss else "遗忘在此处愈发浓重。"),
            "waves":waves,"dropTableId":dtb_id if is_boss else dt_id,
            "baseEnemyLevel":lvl,"staminaCost":8 + (4 if is_boss else 0),
            "recommendedPower": int(lvl*620*(1.4 if is_boss else 1)),
            "firstClearReward":[{"type":"currency","currency":"tuning","amount":8 if is_boss else 4}]+([{"type":"currency","currency":"catalyst","amount":3}] if is_boss else []),
            "difficulties":["whisper","echo","dirge","oblivion"],
        }
        if si==1:
            st["unlock"]={"kind":"stageClear","stageId":prev_last_stage}
        if is_boss:
            st["bossId"]=f"en.gen.boss.{chapter_id}"
        stages.append(st); stage_ids.append(sid)
    prev_last_stage = stage_ids[-1]
    chapters.append({
        "id":chapter_id,"name":ch.get("name",f"第{chapter_id}章"),
        "subtitle":ch.get("subtitle",""),"intro":ch.get("intro",""),
        "stageIds":stage_ids,"hue":hue,
    })

# ---------- 符文(从词库) ----------
rune_bases = []
rune_sets = []
STAT_MAINS = {
 "atk":["atkPct","atk","critDmg"],"def":["defPct","def","hpPct"],
 "hp":["hpPct","hp"],"spd":["spd","spdPct"],"crit":["crit","critDmg"],"flux":["atkPct","defPct","hpPct"],
}
SUB_ALL=["hp","atk","def","spd","hpPct","atkPct","defPct","spdPct","crit","critDmg"]
rs_list = runes_wb.get("sets", [])
for i, rsd in enumerate(rs_list):
    sid = f"runeset.gen.{slug(rsd.get('key') or rsd.get('name','set')+str(i))}"
    rune_sets.append({
        "id":sid,"name":rsd.get("name","符文套组"),
        "bonuses":[
            {"pieces":2,"mods":[{"key":"atkPct","value":0.12}],"desc":"2 件：" + rsd.get("bonus2","攻击 +12%")},
            {"pieces":4,"mods":[{"key":"critDmg","value":0.2}],"desc":"4 件：" + rsd.get("bonus4","暴击伤害 +20%")},
        ],
    })
rune_names = runes_wb.get("names", [])
rune_effects = runes_wb.get("effects", [])
rr = rng_for("runes")
for i, nm in enumerate(rune_names):
    dom = rr.choice(list(STAT_MAINS.keys()))
    rid = f"rune.gen.{i}"
    rb = {
        "id":rid,"name":nm,"rarity":rr.choice(["linger","clear","resonant"]),
        "mainStatPool":STAT_MAINS[dom],"subStatPool":SUB_ALL,"maxLevel":18,
        "glyph":rr.choice(["纹","符","印","环","文","镌","篆","刻"]),"hue":rr.randint(0,359),
    }
    if rune_sets and rr.random()<0.6:
        rb["setId"]=rr.choice(rune_sets)["id"]
    if rune_effects and rr.random()<0.4:
        ef=rr.choice(rune_effects)
        rb["effect"]={"desc":ef.get("desc",ef.get("name","残留的法则")),"kind":rr.choice(["onCrit","onHit","battleStart","lowHp","flat"])}
    rune_bases.append(rb)

# ---------- 成就(从词库 series) ----------
achievements = []
THEME_COND = {
 "collection": ("codexCount",[10,40,120,320,700]),
 "battle": ("battlesWon",[5,25,80,250,600]),
 "progress": ("pulls",[10,60,200,500,1000]),
 "economy": ("fusions",[1,10,40,120,300]),
 "mastery": ("forgeLevels",[20,100,400,1000,2500]),
 "hidden": ("setCount",[1,3,8,16,30]),
}
for series in ach_wb.get("series", []):
    theme = series.get("theme","collection")
    if theme not in THEME_COND: theme="collection"
    kind, thresholds = THEME_COND[theme]
    skey = slug(series.get("key") or series.get("name","s"))
    for ti, tier in enumerate(series.get("tiers", [])):
        thr = thresholds[min(ti, len(thresholds)-1)]
        aid = f"ach.gen.{skey}.{ti}"
        reward=[{"type":"currency","currency":"tuning","amount":5+ti*5}]
        if ti>=2: reward.append({"type":"currency","currency":"catalyst","amount":2+ti})
        achievements.append({
            "id":aid,"name":tier.get("name","成就"),"description":tier.get("desc",""),
            "category":theme,"condition":{"kind":kind,"gte":thr},
            "reward":reward,"series":series.get("name",skey),"tier":ti+1,
        })

# ---------- 主线叙事(从词库, 随收集解锁) ----------
for i, m in enumerate(narrative_wb.get("main", [])):
    nid = f"nr.gen.m{i}"
    cond_n = 8 + i*30
    narrative.append({
        "id":nid,"title":m.get("title",f"第 {i+1} 页"),"body":m.get("body",""),
        "thread":"main","order":100+i,"speaker":m.get("speaker","档案馆"),
        "unlock":{"kind":"codexCount","gte":cond_n},
    })

# ---------- 事件(从词库, 附深层池入口) ----------
events = []
ev_list = events_wb.get("events", [])
for i, ev in enumerate(ev_list):
    eid = f"ev.gen.{slug(ev.get('key') or 'e'+str(i))}"
    kind = ev.get("kind") if ev.get("kind") in ("pool","stage","challenge","login","rush") else "rush"
    events.append({
        "id":eid,"name":ev.get("name","事件"),"description":ev.get("description",""),
        "kind":kind,"startDay":(i%6)+1,"durationDays":3,"cycleDays":7+i%5,
        "hue":CAT_HUE[CATS[i%8]],
    })

# ---------- 写出 TS ----------
GEN = {
    "echoes": echoes, "skills": [], "runeBases": rune_bases, "runeSets": rune_sets,
    "enemies": enemies, "stages": stages, "chapters": chapters,
    "pools": pools, "dropTables": drop_tables, "recipes": [],
    "resonanceSets": resonance_sets, "achievements": achievements,
    "narrative": narrative, "events": events,
}
meta = {"count": len(echoes), "version": 1, "generatedAt": datetime.datetime.now().strftime("%Y-%m-%d")}

# 用 JSON.parse(字面量) 形式：海量数据若以 TS 对象字面量呈现，会触发 TS2590(联合类型过复杂)。
# JSON.parse 结果为 any，转 GeneratedContent 即可，运行时仅解析一次，极快。
inner = json.dumps(GEN, ensure_ascii=False, separators=(",", ":"))
literal = json.dumps(inner, ensure_ascii=False)  # 再次编码成合法 JS 字符串字面量
ts = (
    "// 本文件由 scripts/generate_content.py 自动生成，请勿手改。\n"
    "// 重新生成: python scripts/generate_content.py\n"
    "import type { GeneratedContent } from './types'\n\n"
    "/* 海量内容以 JSON 字面量承载，运行时解析一次(规避 TS 超大联合类型检查开销)。 */\n"
    f"export const GENERATED = JSON.parse({literal}) as GeneratedContent\n\n"
    f"export const GENERATED_META = {json.dumps(meta, ensure_ascii=False)}\n"
)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(ts)

print(f"echoes={len(echoes)} sets={len(resonance_sets)} stages={len(stages)} chapters={len(chapters)} "
      f"enemies={len(enemies)} runes={len(rune_bases)} runeSets={len(rune_sets)} "
      f"achievements={len(achievements)} narrative={len(narrative)} pools={len(pools)} dropTables={len(drop_tables)} events={len(events)}")
