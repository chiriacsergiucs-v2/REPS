#!/usr/bin/env python3
"""python compose.py config.yaml  ->  assembled prompt on stdout; exits 1 on errors."""
import re, sys, yaml, pathlib
def compose(cfg, spec):
    # YAML 1.1 reads an unquoted `off:` key as the boolean False
    if False in cfg: cfg = {**cfg, 'off': cfg[False]}
    subs = {k: v for c in spec.values() if isinstance(c, dict) and 'sub' in c for k, v in c['sub'].items()}
    on = {k for k in subs if k not in cfg.get('off', [])} | set(cfg.get('switches_on', []))
    errors, out = [], []
    for k, s in subs.items():
        if k not in on: continue
        if s['kind'] != 'optional' and k in cfg.get('off', []): continue
        errors += [f'{k} requires {r}' for r in s.get('requires', []) if r not in on]
        lines = []
        for line in s['text'].split('\n'):
            m = re.match(r'\[\?([CW][\d.]+)\]', line)
            if m:
                if m[1] not in on: continue
                line = line[m.end():]
            lines.append(line)
        def fill(m):
            v = cfg.get('slots', {}).get(m[1])
            if v in (None, '', []): errors.append(f'{k}: empty slot {m[1]}'); return m[0]
            return '\n'.join(str(x) if re.match(r'(- |\d+\. )', str(x)) else f'- {x}' for x in v) if isinstance(v, list) else str(v).rstrip()
        out.append(re.sub(r'\{\{(\w+)\}\}', fill, '\n'.join(lines)))
    out += [spec['switches'][w]['text'] for w in cfg.get('switches_on', []) if 'text' in spec['switches'][w]]
    errors += [f'{k} is {subs[k]["kind"]}: turn off only optional parts' for k in cfg.get('off', []) if subs[k]['kind'] == 'core']
    return '\n\n'.join(out) + '\n', errors
if __name__ == '__main__':
    here = pathlib.Path(__file__).parent
    spec = yaml.safe_load((here / 'spec.yaml').read_text()); cfg = yaml.safe_load(pathlib.Path(sys.argv[1]).read_text())
    text, errors = compose(cfg, spec)
    if errors: sys.exit('\n'.join(errors))
    print(text)
