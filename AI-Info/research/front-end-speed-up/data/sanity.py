from timeline import *
import datetime
for aid,meta,lines in agents():
    if meta['agentType']!='frontend-builder': continue
    a=analyse(aid,lines)
    print('==',aid[:6],meta['description'], 'fw=',datetime.datetime.utcfromtimestamp(a['fw']).strftime('%H:%M:%S') if a['fw'] else None)
    # first write tool
    for tid,t in sorted(a['tools'].items(), key=lambda x:x[1]['ts']):
        if gen_writes(t['name'],t['input']):
            print('  first write:',t['name'],str(t['input'].get('command',t['input'].get('file_path','')))[:160].replace('\n',' | ')); break
    # top 6 intervals
    for s,e,b in sorted(a['iv'],key=lambda x:x[0]-x[1])[:6]:
        print('   %5.0fs %s %s'%(e-s,b,datetime.datetime.utcfromtimestamp(s).strftime('%H:%M:%S')))
    # tool exec durations > 5s
    for tid,t in a['tools'].items():
        r=a['results'].get(tid)
        if r and r['ts']-t['ts']>5: print('   exec %4.0fs %s %s'%(r['ts']-t['ts'],t['name'],str(t['input'].get('command',''))[:120].replace('\n',' | ')))
