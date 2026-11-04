# API list prices per MTok (platform.claude.com pricing, read 2026-11-04)
P={'opus':dict(inp=4,cw5=5,cw1h=8,cr=0.20,out=20),
   'opus_fast':dict(inp=8,cw5=10,cw1h=16,cr=0.40,out=40),
   'sonnet':dict(inp=2,cw5=2.5,cw1h=4,cr=0.10,out=10),
   'haiku':dict(inp=0.10,cw5=0.125,cw1h=0.20,cr=0.01,out=0.50)}
def cost(m,inp=0,cw5=0,cw1h=0,cr=0,out=0):
    p=P[m];return (inp*p['inp']+cw5*p['cw5']+cw1h*p['cw1h']+cr*p['cr']+out*p['out'])/1e6
# measured, session 734477d4 window 03:06:27-04:49
main=dict(inp=296,cw1h=268190,cr=24362258,out=143321)
bld=dict(inp=452,cw5=1025848,cr=23468005,out=401473)
exp=dict(inp=68,cw5=114731,cr=840949,out=23618)
m=cost('opus',**main); b=cost('sonnet',**bld); e=cost('opus',**exp)
print(f"001 measured: main {m:.2f} builders {b:.2f} explore {e:.2f} total {m+b+e:.2f}")
# same on API key: main writes 5m instead of 1h
m5=cost('opus',inp=296,cw5=268190,cr=24362258,out=143321); print(f"  main on API key (5m TTL): {m5:.2f} -> total {m5+b+e:.2f}")
# reset attempt 959d7e09
m2=cost('opus',inp=116,cw1h=143869,cr=6502986,out=63777); b2=cost('sonnet',inp=174,cw5=290074,cr=16588784,out=180540); e2=cost('opus',inp=16,cw5=44284,cr=213516,out=6358)
print(f"reset attempt: {m2+b2+e2:.2f}; both {m+b+e+m2+b2+e2:.2f}")
# per-output-token share
print(f"  output share of builder cost {cost('sonnet',out=401473)/b:.0%}; cache-read share {cost('sonnet',cr=23468005)/b:.0%}")
print(f"  output share of main cost {cost('opus',out=143321)/m:.0%}; cache-read share {cost('opus',cr=24362258)/m:.0%}")
# Scenario B-med: builders at medium; assume thinking 232k cut 60% -> output 401k-139k
think=232000; outB=401473-0.6*think
bm=cost('sonnet',inp=452,cw5=1025848,cr=23468005*0.8,out=outB)
print(f"B-med builders medium: builders {bm:.2f} total {m+bm+e:.2f}; builder serial gen min @140tok/s {outB/140/60:.1f} (xhigh {401473/140/60:.1f})")
# Haiku lane for same builder work at medium
bh=cost('haiku',inp=452,cw5=1025848,cr=23468005*0.8,out=outB)
print(f"C-haiku builders: {bh:.2f} total {m+bh+e:.2f}; serial gen min @200tok/s {outB/200/60:.1f}")
# Lane A: main Opus fills boxes. Builder output at medium moves to main; builder new content (~1.03M cw minus 9x~30k startup) becomes main 1h writes;
# extra main requests = 223 at avg main context 250k (assumption) read from cache
newc=1025848-9*30000; extra_req=223; ctx=250000
aA=cost('opus',cw1h=newc,cr=extra_req*ctx,out=outB)
print(f"A main-direct: extra main {aA:.2f} total {m+aA+e:.2f}; serial gen min @112tok/s {outB/112/60:.1f}")
aF=cost('opus_fast',cw1h=newc+ctx,cr=(extra_req+142)*ctx*0.8,out=outB+143321)  # whole main session in fast mode (rough)
print(f"A+fast main-direct whole main in fast mode approx: main {aF:.2f} total {aF+e:.2f}; serial gen min @280tok/s {(outB+143321)/280/60:.1f}")
# per small change
for name,mm,ctxk,outk,req in [('main opus medium',  'opus',170,1.5,2),('main opus fast','opus_fast',170,1.5,2),('fresh sonnet builder (bake-size)','sonnet',None,None,None),('fresh haiku subagent','haiku',None,None,None)]:
    if ctxk:
        c=req*cost(mm,cr=ctxk*1e3,cw1h=3e3,out=outk*1e3); print(f"small change {name}: ${c:.3f}")
print("bake builder ad95d2 (0.42M in/5k out) sonnet: $%.3f haiku: $%.3f" % (cost('sonnet',cr=380e3,cw5=40e3,out=5e3), cost('haiku',cr=380e3,cw5=40e3,out=5e3)))
