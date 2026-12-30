"""本編の gamegrid をLAN用のテンプレートとして同期。file:// でも利用可能。
本編のゲーム画面を変更した時はこのスクリプトを実行して再生成する。
"""
from html.parser import HTMLParser
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
class GridParser(HTMLParser):
    void=set('area base br col embed hr img input link meta param source track wbr'.split())
    def __init__(self,source):
        super().__init__(convert_charrefs=False)
        self.source=source; self.offsets=[0]
        for line in source.splitlines(keepends=True):self.offsets.append(self.offsets[-1]+len(line))
        self.start=None;self.end=None;self.stack=[];self.depth=0
    def pos(self):
        l,c=self.getpos();return self.offsets[l-1]+c
    def handle_starttag(self,tag,attrs):
        if self.start is None and 'gamegrid' in dict(attrs).get('class','').split():
            self.start=self.pos();self.depth=len(self.stack)
        if tag not in self.void:self.stack.append(tag)
    def handle_startendtag(self,tag,attrs):
        pass
    def handle_endtag(self,tag):
        if tag in self.stack:
            while self.stack.pop()!=tag:pass
        if self.start is not None and self.end is None and len(self.stack)==self.depth:
            self.end=self.source.index('>',self.pos())+1
    def grid(self):
        self.feed(self.source)
        if not self.start or not self.end:raise ValueError('gamegrid not found')
        return self.source[self.start:self.end]
layouts={}
for name,filename in [('poker','poker'),('df','daifugo'),('seven','seven'),('bridge','bridge'),('snack','snack'),('sweets','sweets'),('blackjack','blackjack')]:
    layouts[name]=GridParser((ROOT/(filename+'.html')).read_text()).grid()
    # Native templates are identical; LAN JS resolves the originals' IDs directly.
(ROOT/'js/lan-layouts.js').write_text('"use strict";\n// Generated from the native gamegrid HTML; tools/sync-lan-layouts.py\nconst LAN_LAYOUTS='+json.dumps(layouts,ensure_ascii=False,indent=1)+';\n')
print('Extracted',len(layouts),'native gamegrid templates')
