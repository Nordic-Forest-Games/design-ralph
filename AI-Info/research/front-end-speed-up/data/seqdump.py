from timeline import *
import datetime,sys
for aid,meta,lines in agents():
    a=analyse(aid,lines)
    with open('seq_%s.txt'%aid[:6],'w') as w:
        w.write('%s %s\n'%(aid,meta['description']))
        for i,r in enumerate(a['reqs']):
            bl=sorted(r['blocks']); p=r['ts']
            for (bt,k,tid,sr) in bl:
                d=bt-p; p=max(p,bt)
                desc=''
                if tid:
                    t=a['tools'][tid]; inp=t['input']
                    s=inp.get('command') or inp.get('file_path') or inp.get('pattern') or json.dumps(inp)
                    desc='%s[%s] in=%dch %s'%(t['name'],exec_cat(t['name'],inp),len(json.dumps(inp)),s[:110].replace('\n',' | '))
                    rr=a['results'].get(tid)
                    if rr: desc+=' => %.1fs%s outlen=%d'%(rr['ts']-t['ts'],' ERR' if rr['err'] else '',len(rr['text']) if isinstance(rr['text'],str) else 0)
                w.write('%s req%-2d %6.1fs %-8s %s\n'%(datetime.datetime.utcfromtimestamp(bt).strftime('%H:%M:%S'),i,d,k,desc))
            u=None
        # per message usage
        w.write('\nusage per msg:\n')
        for mid,u in a['usage'].items():
            w.write('%s in=%d cc=%d cr=%d out=%d think=%d\n'%(mid[-6:],u.get('input_tokens',0),u.get('cache_creation_input_tokens',0),u.get('cache_read_input_tokens',0),u.get('output_tokens',0),(u.get('output_tokens_details') or {}).get('thinking_tokens',0)))
