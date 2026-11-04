from timeline import *
with open('check_runs.txt','w') as w:
  for aid,meta,lines in agents():
    a=analyse(aid,lines)
    for tid,t in sorted(a['tools'].items(),key=lambda x:x[1]['ts']):
        if t['name']!='Bash': continue
        cmd=t['input'].get('command','')
        ks=check_kinds(cmd)
        if not ks: continue
        r=a['results'].get(tid,{})
        w.write('=== %s %s kinds=%s exec=%.1fs err=%s\nCMD: %s\nOUT: %s\n\n'%(aid[:6],meta['description'],ks,r.get('ts',0)-t['ts'],r.get('err'),cmd[-400:],(r.get('text') or '')[-700:]))
