import os
import re

def process_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Find occurrences like: <span>{some.toFixed(2)} DH</span>
    # and replace with: <span dir="ltr">{some.toFixed(2)} DH</span>
    
    # 1. Match <span className="...">... DH</span> or <span>... DH</span>
    # We want to add dir="ltr" if it's not there.
    
    def span_replacer(match):
        span_open = match.group(1)
        inner = match.group(2)
        
        # If it already has dir="ltr", do nothing
        if 'dir="ltr"' in span_open:
            return match.group(0)
            
        return f'{span_open} dir="ltr">{inner}</span>'

    # Match <span ...> something DH </span>
    pattern1 = r'(<span\b[^>]*>)([^<]*\bDH\b\s*?)</span>'
    new_content = re.sub(pattern1, span_replacer, content)
    
    if new_content != content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated {filepath}")

for root, dirs, files in os.walk('c:\\Users\\HP\\Downloads\\GAMRA\\src'):
    for file in files:
        if file.endswith('.tsx'):
            process_file(os.path.join(root, file))
