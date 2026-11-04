import json,collections,datetime
from timeline import *
from checks2 import seg_checks
rows=json.load(open('rows.json'))
W=open('final_table.txt','w')
tot=collections.Counter()
for r in rows:
    aid=r['aid']
    lines=[x for x in agents() if x[0]==aid][0][2]
    a=analyse(aid,lines)
    c=collections.Counter()
    for tid,t in a['tools'].items():
        n,i=t['name'],t['input']
        if n=='Bash':
            cmd=i.get('command','')
            if bash_writes(cmd): c['Bw']+=1
            elif seg_checks(cmd): c['Bc']+=1
            else: c['Br']+=1
        elif n in('Write','Edit'): c['W/E']+=1
        elif n=='Read': c['R']+=1
        else: c[n]+=1
    other=r['calls']+r['report']+r['other']
    st=datetime.datetime.utcfromtimestamp(float(r['start'])).strftime('%H:%M') if not isinstance(r['start'],str) else r['start']
    s=sum([r['pre'],r['write'],r['checks'],r['think'],other])
    print('%s|%s|%s|%s-%s|%.1f|%s|%.2fM|%dk (%dk think)|%s|%.1f (%.1f think)|%.1f|%.2f|%.1f|%.1f|sum=%.1f|loc=%d|ui=%d|rep_words=%d'%(
        aid[:6],r['type'],r['desc'],datetime.datetime.utcfromtimestamp(a['first']).strftime('%H:%M'),datetime.datetime.utcfromtimestamp(a['last']).strftime('%H:%M'),
        r['wall'],r['model'].replace('claude-',''),r['inp']/1e6,r['out']/1000,r['thk']/1000,' '.join('%s%d'%(k,v) for k,v in c.most_common()),
        r['pre'],r['pre_think'],r['write'],r['checks'],r['think'],other,s,r['loc'],r['uifiles'],r['report_words']),file=W)
    for k in('wall','pre','pre_think','write','checks','think','inp','out','thk'): tot[r['type']+':'+k]+=r[k]
    tot[r['type']+':other']+=other
    for k,v in c.items(): tot[r['type']+':tool:'+k]+=v
for k,v in sorted(tot.items()): print(k,round(v,2),file=W)
W.close(); print(open('final_table.txt').read())
