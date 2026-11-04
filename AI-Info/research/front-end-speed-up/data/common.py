import json,glob,os,re,datetime
D='/home/app/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-7d9d-4ea0-b297-17be48b9e665/subagents'
EXCL={'a0e5d48c3866a946e','a436cdc783b1eb52b','aeac69eb30d16fb00','ae943d1a5ecde60e9','a069a86fcce738862','abd651849d2d3f161'}
def ts(s): return datetime.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
def agents():
    out=[]
    for m in sorted(glob.glob(D+'/agent-*.meta.json')):
        aid=os.path.basename(m)[6:-10]
        if aid in EXCL: continue
        meta=json.load(open(m))
        lines=[json.loads(l) for l in open(D+'/agent-%s.jsonl'%aid)]
        out.append((aid,meta,lines))
    out.sort(key=lambda x: x[2][0]['timestamp'])
    return out
def bash_cat(cmd):
    c=cmd.strip()
    # strip leading cd ... && 
    c2=re.sub(r'^(cd\s+\S+\s*(&&|;)\s*)+','',c)
    if re.search(r'\b(biome|lint|tsc|typecheck|vitest|playwright|test:e2e|pnpm gate|pnpm test|pnpm -r test|next build|pnpm build|run gate|\bgate\b)\b',c2): return 'check'
    if re.search(r'\bcurl\b',c2): return 'check'
    if re.search(r'(sed -i|\bmv\b|\bcp\b|\bmkdir\b|\brm\b|git mv|cat\s*>|tee\s)',c2): return 'edit'
    first=c2.split()[0] if c2.split() else ''
    if first in('cat','sed','head','tail','ls','find','grep','rg','wc','tree','awk','git','echo','diff','stat','file','jq','python3','node') : return 'read'
    return 'other'
READ_TOOLS={'Read','Grep','Glob','ToolSearch','Skill','LS'}
EDIT_TOOLS={'Edit','Write','MultiEdit','NotebookEdit'}
def tool_cat(name,inp):
    if name in EDIT_TOOLS: return 'edit'
    if name in READ_TOOLS: return 'read'
    if name=='Bash': return bash_cat(inp.get('command',''))
    return 'other'

CHECK_RES = {
 'lint': r'pnpm( --filter \S+)? (run )?lint\b|\bbiome (check|lint)\b',
 'typecheck': r'pnpm( --filter \S+)? (run )?typecheck\b|\btsc\b( |$)',
 'vitest': r'pnpm( --filter \S+)? (run )?test(?!:)\b|\bvitest( run|\b)(?!\.config)',
 'e2e': r'test:e2e|playwright test',
 'gate': r'pnpm gate',
 'curl': r'\bcurl\b',
}
def check_kinds(cmd):
    return [k for k,r in CHECK_RES.items() if re.search(r,cmd)]
WRITE_RE = r'(cat\s*>>?\s*\S|sed -i|\bgit mv\b|(^|[;&|]\s*)mv\s|\btee\s|open\([^)]*[\'"]w[\'"]|\.write_text\(|\.write\()'
def bash_writes(cmd): return bool(re.search(WRITE_RE,cmd,re.M))
READ_RE = r'(^|[;&|(]\s*|\bdo\s+)(cat|sed -n|head|tail|ls|find|grep|rg|wc|tree|awk|git (log|show|diff|status|grep))\b'
def bash_reads(cmd): return bool(re.search(READ_RE,cmd,re.M))
def exec_cat(name,inp):
    if name in EDIT_TOOLS: return 'edit'
    if name in READ_TOOLS: return 'read'
    if name=='Bash':
        cmd=inp.get('command','')
        if check_kinds(cmd): return 'check'
        if bash_reads(cmd): return 'read'
        if bash_writes(cmd): return 'edit'
        return 'other'
    return 'other'
def gen_writes(name,inp):
    if name in EDIT_TOOLS: return True
    if name=='Bash': return bash_writes(inp.get('command',''))
    return False
