import json, sys, re, glob, os
main=sys.argv[1]; subdir=sys.argv[2]
files=[main]+sorted(glob.glob(os.path.join(subdir,'*.jsonl')))
for f in files:
    tag='MAIN' if f==main else os.path.basename(f)[:20]
    for line in open(f):
        try:o=json.loads(line)
        except: continue
        if o.get('type')!='assistant': continue
        for x in o['message'].get('content',[]):
            if x.get('type')!='tool_use': continue
            i=x['input']; n=x['name']
            s=json.dumps(i)
            if 'decisions.md' not in s: continue
            ts=o.get('timestamp','')[11:19]
            if n=='Bash':
                cmd=i['command']
                if not re.search(r'(>>|open\(p.*\)|write|subn|sed -i|perl)',cmd): continue
                appended=re.findall(r'^\*\*D(\d+)\.\*\*',cmd,re.M)
                reps=re.findall(r'rep\((\d+)',cmd)
                subs=re.findall(r'\\\*\\\*D(\d+)',cmd)
                print(tag,ts,'BASH append',appended,'rep',reps,'sub',sorted(set(subs)))
            elif n in('Edit','Write'):
                body=i.get('new_string') or i.get('content') or ''
                old=i.get('old_string','')
                print(tag,ts,n,'old',re.findall(r'\*\*D(\d+)\.',old),'new',re.findall(r'\*\*D(\d+)\.',body))
