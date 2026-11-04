from timeline import *
from checks2 import seg_checks, FAIL
import datetime
W=open('fixloops_output.txt','w')
kindsec=collections.defaultdict(list)
for aid,meta,lines in agents():
    if meta['agentType']!='frontend-builder': continue
    a=analyse(aid,lines)
    seq=[(t['ts'],tid,t) for tid,t in a['tools'].items()]; seq.sort()
    pending=None
    for ts0,tid,t in seq:
        if t['name']!='Bash': continue
        ks=seg_checks(t['input'].get('command',''))
        if not ks: continue
        r=a['results'].get(tid,{}); d=r.get('ts',ts0)-ts0
        if len(set(ks))==1: kindsec[ks[0]].append(d)
        out=r.get('text') or ''
        fail=bool(FAIL.search(out))
        if fail and pending is None: pending=(r['ts'],ks,FAIL.findall(out)[:2])
        elif not fail and pending:
            calls=sum(1 for x in seq if pending[0]<x[0]<=ts0)
            print(aid[:6],'fail at',datetime.datetime.utcfromtimestamp(pending[0]).strftime('%H:%M:%S'),pending[1],pending[2],'-> green after %.0fs, %d calls'%(r['ts']-pending[0],calls),file=W)
            pending=None
for k,v in kindsec.items(): print('single-kind runs',k,'n=',len(v),'median %.1fs max %.1fs total %.1fs'%(sorted(v)[len(v)//2],max(v),sum(v)),file=W)
W.close(); print(open('fixloops_output.txt').read())
