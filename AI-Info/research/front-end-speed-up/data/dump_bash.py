from common import *
with open('bash_commands.txt','w') as w:
    for aid,meta,lines in agents():
        for o in lines:
            if o['type']=='assistant':
                for c in o['message']['content']:
                    if c['type']=='tool_use' and c['name']=='Bash':
                        cmd=c['input'].get('command','')
                        w.write('%s %-6s %s\n'%(aid[:6],bash_cat(cmd),cmd.replace('\n',' \\n ')[:220]))
