from timeline import *
from fileops import *
aid,meta,lines=[x for x in agents() if x[0].startswith('a81c')][0]
a=analyse(aid,lines)
for tid,t in sorted(a['tools'].items(),key=lambda x:x[1]['ts'])[:25]:
    if t['name']=='Bash':
        r,w,mv,c=bash_fileops(t['input']['command'])
        print('R',r[:12]); print('W',[(x[0],x[1]) for x in w], 'mv',mv)
