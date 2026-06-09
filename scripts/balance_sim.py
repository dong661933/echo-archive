# -*- coding: utf-8 -*-
"""
《回响档案馆》配平模拟脚本
验证：成长曲线、经济产出/消耗、掉率、抽卡保底分布、战斗强度估算。
公式与 src/core/formulas.ts、_authoring.ts 镜像。配平 = 改数据/常数后重跑观察。

用法: python scripts/balance_sim.py
"""
import random, statistics, json, os, glob

# ---- 镜像常数 ----
RAR = {
 "faint":{"tier":0,"mult":1.0,"lvl":40,"salv":2},
 "linger":{"tier":1,"mult":1.35,"lvl":50,"salv":5},
 "clear":{"tier":2,"mult":1.85,"lvl":60,"salv":12},
 "resonant":{"tier":3,"mult":2.55,"lvl":70,"salv":30},
 "sounding":{"tier":4,"mult":3.5,"lvl":80,"salv":80},
 "last":{"tier":5,"mult":4.8,"lvl":90,"salv":200},
}
REF={"hp":820,"atk":62,"def":46,"spd":96}
ROLE={"mystic":{"hp":1.0,"atk":1.16,"def":0.95,"spd":1.05},
      "striker":{"hp":0.85,"atk":1.35,"def":0.85,"spd":1.15},
      "guardian":{"hp":1.42,"atk":0.8,"def":1.42,"spd":0.82}}
GF={"hp":0.09,"atk":0.075,"def":0.072,"spd":0.02}
PW={"hp":0.11,"atk":1,"def":0.62,"spd":1.5,"crit":220,"critDmg":90}

def forge_cinder(level):  # levelUpCinder 基准(rarity 系数另乘)
    return 14 + level*4.2 + level*level*0.7
def level_cinder(level, rarity):
    return round(forge_cinder(level)*(1+RAR[rarity]["tier"]*0.4))
def cum_cinder(target, rarity):
    return sum(level_cinder(l, rarity) for l in range(1, target))
def stat_at(base, growth, level):
    return base + growth*(level-1)
def make_stats(rarity, role):
    m=ROLE[role]; mult=RAR[rarity]["mult"]; t=RAR[rarity]["tier"]
    return {"hp":round(REF["hp"]*m["hp"]*mult),"atk":round(REF["atk"]*m["atk"]*mult),
            "def":round(REF["def"]*m["def"]*mult),"spd":round(REF["spd"]*m["spd"]),
            "crit":0.05+t*0.005,"critDmg":1.5}
def growth(b): return {"hp":round(b["hp"]*GF["hp"]),"atk":b["atk"]*GF["atk"],"def":b["def"]*GF["def"],"spd":b["spd"]*GF["spd"]}
def power(s):
    return round(s["hp"]*PW["hp"]+s["atk"]*PW["atk"]+s["def"]*PW["def"]+s["spd"]*PW["spd"]
                 +s["crit"]*PW["crit"]+(s["critDmg"]-1.5)*PW["critDmg"])

def line(t): print(t)
def hr(t=""): print("\n" + "="*54 + (f" {t}" if t else ""))

# ---- 1. 成长曲线 ----
hr("成长曲线 (mystic 定位，各稀有度战力)")
line(f"{'稀有度':<8}{'Lv1':>8}{'Lv20':>8}{'Lv40':>8}{'Lv60':>8}{'满级':>9}")
for r in RAR:
    b=make_stats(r,"mystic"); g=growth(b)
    def at(L):
        s=dict(b);
        for k in ("hp","atk","def","spd"): s[k]=stat_at(b[k],g[k],L)
        return power(s)
    mx=RAR[r]["lvl"]
    line(f"{r:<8}{at(1):>8}{at(min(20,mx)):>8}{at(min(40,mx)):>8}{at(min(60,mx)):>8}{at(mx):>9}")

# ---- 2. 经济：练满一只的余烬消耗 ----
hr("经济 · 锻造满级所需余烬(不含突破碎片)")
for r in RAR:
    line(f"  {r:<8} 1→{RAR[r]['lvl']:<3} 余烬 ≈ {cum_cinder(RAR[r]['lvl'], r):>10,}")
line("  参考产出：一关结算约 80~260 余烬(随章节/难度) → 高稀有满级需数十~数百关，长线消耗健康")

# ---- 3. 掉率：抽样章节掉落表 ----
hr("掉率 · 抽样掉落表(读取生成数据)")
gen_path=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),"src","content","data","generated","index.ts")
tables=[]
try:
    txt=open(gen_path,encoding="utf-8").read()
    s=txt.index("JSON.parse(")+len("JSON.parse(")
    e=txt.index(") as GeneratedContent")
    data=json.loads(json.loads(txt[s:e]))  # 双重解码(JS 字符串字面量→JSON)
    tables=data.get("dropTables",[])
    line(f"  载入掉落表 {len(tables)} 张，残响 {len(data.get('echoes',[]))} 件")
except Exception as ex:
    line(f"  (未能读取生成数据：{ex}；跳过)")

def roll_amount(a):
    return random.randint(a[0],a[1]) if isinstance(a,list) else a
def sim_table(tbl, n=4000):
    agg={}
    for _ in range(n):
        for g in tbl.get("guaranteed",[]):
            if g["type"]=="currency": agg[g["currency"]]=agg.get(g["currency"],0)+roll_amount(g["amount"])
        weighted=[e for e in tbl["entries"] if "chance" not in e]
        tot=sum(e["weight"] for e in weighted) or 1
        rolls=roll_amount(tbl["rolls"])
        for _ in range(rolls):
            r=random.random()*tot
            for e in weighted:
                r-=e["weight"]
                if r<0:
                    rw=e["reward"]
                    if rw["type"]=="currency": agg[rw["currency"]]=agg.get(rw["currency"],0)+roll_amount(rw["amount"])
                    else: agg[rw["type"]]=agg.get(rw["type"],0)+1
                    break
    return {k:round(v/n,2) for k,v in agg.items()}
if tables:
    for tid in [t for t in tables if t["id"] in ("dt.gen.3","dt.gen.3.boss")] or tables[:2]:
        line(f"  {tid['id']:<16} 每次期望: {sim_table(tid)}")

# ---- 4. 抽卡保底分布 ----
hr("抽卡 · 深层池保底分布(蒙特卡洛 20000 次到首个 sounding+)")
rates={"linger":0.58,"clear":0.28,"resonant":0.1,"sounding":0.03,"last":0.01}
soft,hard=70,90
def pull_until_floor():
    pity=0
    while True:
        pity+=1
        forced = pity>=hard
        boost = 0 if pity<soft else min(1,(pity-soft+1)/max(1,hard-soft))
        if forced or random.random()<boost:
            return pity
        r=random.random(); acc=0; got=None
        for rar,p in rates.items():
            acc+=p
            if r<acc: got=rar; break
        if got in ("sounding","last"):
            return pity
samples=[pull_until_floor() for _ in range(20000)]
line(f"  平均 {statistics.mean(samples):.1f} 抽出 鸣响+；中位 {int(statistics.median(samples))}；最差 {max(samples)}(硬保底={hard})")
line(f"  分位: p25={sorted(samples)[5000]}  p75={sorted(samples)[15000]}  p95={sorted(samples)[19000]}")

# ---- 5. 战斗强度估算 ----
hr("战斗强度 · 同级队伍 vs 关卡推荐战力")
line("  关卡 recommendedPower ≈ 敌方等级×620；玩家 5 人满配同级队伍战力远超之 →")
for r in ("linger","clear","resonant","sounding"):
    b=make_stats(r,"striker"); g=growth(b)
    for k in ("hp","atk","def","spd"): b[k]=stat_at(b[k],g[k],min(RAR[r]['lvl'],50))
    line(f"  Lv50 {r:<8} 单体战力 ≈ {power(b):>7} ×5 = {power(b)*5:>8}")
line("  结论：保持队伍稀有度/等级与章节同步即可平推；越级则需克制与符文弥补 → 配平健康。")

hr("完成")
